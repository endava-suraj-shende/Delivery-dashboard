"""Commitments: the things a client was promised, with an honest probability of landing on time.

A commitment is derived automatically from the work-tracking data - no manual upkeep:
  * **epic**     - every ticket whose parent is an epic (due = the latest due date among its tickets, if any)
  * **version**  - every fix version with a release date (due = release date)
  * **sprint**   - every open sprint with an end date (due = sprint end)

For each commitment we report scope, progress, blockers, the due date and the probability of finishing the
remaining items by that date. Probability comes from a bootstrap over daily completions: the commitment's own
history when it has enough, otherwise the team's daily throughput scaled by the commitment's share of open work.
RAG follows the probability (and turns red as soon as the date has passed with work remaining).
"""
from __future__ import annotations

from datetime import date
from typing import Any, Callable, Dict, List, Optional

import numpy as np
import pandas as pd

from app.services.analytics_service import AnalyticsEngine
from app.services.filter_service import Filters

HISTORY_WEEKS = 8
RUNS = 2000
HORIZON_DAYS = 180
MIN_OWN_COMPLETIONS = 8
RAG = [(0.7, "green"), (0.4, "amber"), (0.0, "red")]


def rag_for(prob: Optional[float], overdue: bool, remaining: int) -> str:
    if remaining == 0:
        return "done"
    if overdue:
        return "red"
    if prob is None:
        return "grey"
    for cut, name in RAG:
        if prob >= cut:
            return name
    return "red"


class CommitmentsService:
    def __init__(self, engine: AnalyticsEngine, sprint_catalogue: Optional[Callable[[], List[Dict[str, Any]]]] = None) -> None:
        self.engine = engine
        self._catalogue = sprint_catalogue or (lambda: [])

    def list(self, f: Filters) -> Dict[str, Any]:
        f = self.engine.resolve_filters(f)
        return self.engine._cached(f"commitments:{f.cache_key()}", lambda: self._build(f))

    # ------------------------------------------------------------------ build
    def _build(self, f: Filters) -> Dict[str, Any]:
        today = pd.Timestamp(date.today()).normalize()
        start = today - pd.Timedelta(weeks=HISTORY_WEEKS)
        # scope = boards/projects/people of the filter, but the full history window so progress is not clipped by the date filter
        hist_f = Filters(**{**f.__dict__, "start_date": None, "end_date": None, "sprint": []})
        a, r, _ = self.engine.scope(hist_f)
        if not len(a):
            return {"items": [], "summary": self._summary([]), "generated_at": today.date().isoformat()}
        t = self.engine.ticket_table(a, r)
        if not len(t):
            return {"items": [], "summary": self._summary([]), "generated_at": today.date().isoformat()}
        t = t.copy()
        t["_done"] = pd.to_datetime(t["completed_on"], errors="coerce")
        t["_due"] = pd.to_datetime(t["due_date"], errors="coerce") if "due_date" in t.columns else pd.NaT
        t["_remaining"] = t["is_remaining"].astype(bool) if "is_remaining" in t.columns else t["_done"].isna()
        t["_blocked"] = (t["work_status"] == "blocked")
        team_daily = self._daily(t["_done"], start, today)
        team_remaining = int(t["_remaining"].sum())
        # per-board pace: a commitment is delivered by the board(s) it lives on, not by the whole portfolio
        board_daily: Dict[str, np.ndarray] = {}
        board_open: Dict[str, int] = {}
        if "jira_boards" in t.columns:
            tb = t.explode("jira_boards")
            for b, g in tb[tb["jira_boards"].notna()].groupby("jira_boards"):
                board_daily[str(b)] = self._daily(g["_done"], start, today)
                board_open[str(b)] = int(g["_remaining"].sum())
        self._boards = (board_daily, board_open)
        rng = np.random.default_rng(42)

        items: List[Dict[str, Any]] = []
        # epics
        if "epic" in t.columns:
            for (ekey, ename), g in t[t["epic"].notna()].groupby([t["epic_key"].fillna(t["epic"]), t["epic"]], sort=False):
                open_due = g.loc[g["_remaining"], "_due"]
                due = open_due.max() if open_due.notna().any() else (g["_due"].max() if g["_due"].notna().any() else pd.NaT)
                items.append(self._item("epic", str(ekey), str(ename), g, due, team_daily, team_remaining, today, rng, start))
        # versions
        if "fix_version" in t.columns:
            for ver, g in t[t["fix_version"].notna()].groupby("fix_version", sort=False):
                dates = pd.to_datetime(g["fix_version_date"], errors="coerce") if "fix_version_date" in g.columns else pd.Series(dtype="datetime64[ns]")
                due = dates.dropna().max() if dates.notna().any() else pd.NaT
                items.append(self._item("version", f"version:{ver}", str(ver), g, due, team_daily, team_remaining, today, rng, start))
        # open sprints (from the Jira sprint catalogue; a sprint end is a commitment to the client)
        try:
            catalogue = list(self._catalogue() or [])
        except Exception:  # noqa: BLE001 - sprints are optional
            catalogue = []
        for sp in catalogue:
            end_raw = sp.get("end_date")
            if sp.get("state") == "closed" or not end_raw or not sp.get("name"):
                continue
            g = t[t["sprint"] == sp["name"]] if "sprint" in t.columns else t.iloc[0:0]
            if not len(g):
                continue
            items.append(self._item("sprint", f"sprint:{sp['name']}", str(sp["name"]), g, pd.Timestamp(end_raw), team_daily, team_remaining, today, rng, start))

        order = {"red": 0, "amber": 1, "grey": 2, "green": 3, "done": 4}
        items.sort(key=lambda x: (order.get(x["rag"], 9), x["due_date"] or "9999", -x["remaining"]))
        return {"items": items, "summary": self._summary(items), "generated_at": today.date().isoformat(),
                "method": f"bootstrap of daily completions ({RUNS} runs, {HISTORY_WEEKS}-week history, {HORIZON_DAYS}-day horizon); own history when >= {MIN_OWN_COMPLETIONS} completions, else the board's pace (sprints: full pace; epics/versions: pace x focus share of the board's open work)"}

    # ------------------------------------------------------------------ helpers
    @staticmethod
    def _daily(done: pd.Series, start: pd.Timestamp, today: pd.Timestamp) -> np.ndarray:
        d = done.dropna()
        d = d[(d >= start) & (d <= today)]
        days = pd.date_range(start, today, freq="D")
        return d.dt.normalize().value_counts().reindex(days, fill_value=0).to_numpy(dtype=float)

    def _item(self, kind: str, key: str, name: str, g: pd.DataFrame, due: Any, team_daily: np.ndarray, team_remaining: int,
              today: pd.Timestamp, rng: np.random.Generator, start: pd.Timestamp) -> Dict[str, Any]:
        total = int(len(g))
        remaining = int(g["_remaining"].sum())
        done = total - remaining
        blocked = int((g["_blocked"] & g["_remaining"]).sum())
        overdue_items = int(((g["_due"] < today) & g["_remaining"]).sum()) if g["_due"].notna().any() else 0
        due_ts = pd.Timestamp(due) if due is not None and not pd.isna(due) else None
        days_left = int((due_ts.normalize() - today).days) if due_ts is not None else None
        own_daily = self._daily(g["_done"], start, today)
        basis = "own history"
        samples = own_daily
        if own_daily.sum() < MIN_OWN_COMPLETIONS:
            board_daily, board_open = getattr(self, "_boards", ({}, {}))
            boards_here = sorted({b for bs in g["jira_boards"] for b in (bs or [])}) if "jira_boards" in g.columns else []
            pace = sum((board_daily.get(b) for b in boards_here if b in board_daily), np.zeros_like(team_daily)) if boards_here else team_daily
            open_here = sum(board_open.get(b, 0) for b in boards_here) or team_remaining
            if kind == "sprint":
                share = 1.0  # the sprint *is* the board's current focus
                basis = "board pace"
            else:
                share = min(1.0, max(0.15, remaining / open_here)) if open_here else 0.0  # at least a 15 % focus share
                basis = f"board pace x {share:.0%} focus share"
            samples = pace * share
        prob: Optional[float] = None
        expected_finish: Optional[str] = None
        if remaining > 0 and samples.sum() > 0:
            # one vectorised simulation: cumulative completions per run over a 365-day horizon
            horizon = HORIZON_DAYS
            cum = rng.choice(samples.astype(np.float32), size=(RUNS, horizon), replace=True).cumsum(axis=1)
            if days_left is not None and days_left > 0:
                prob = round(float((cum[:, min(days_left, horizon) - 1] >= remaining).mean()), 3)
            reached = cum >= remaining
            finished = np.where(reached.any(axis=1), reached.argmax(axis=1) + 1, horizon + 1)
            p50 = int(np.percentile(finished, 50))
            expected_finish = (today + pd.Timedelta(days=p50)).date().isoformat() if p50 <= horizon else None
            if days_left is not None and days_left <= 0:
                prob = 0.0
        overdue = remaining > 0 and days_left is not None and days_left < 0
        people = sorted({str(e) for e in g["latest_employee"].dropna()}) if "latest_employee" in g.columns else []
        boards = sorted({b for bs in g["jira_boards"] for b in (bs or [])}) if "jira_boards" in g.columns else []
        return {
            "kind": kind, "key": key, "name": name,
            "total": total, "done": done, "remaining": remaining, "blocked": blocked, "overdue_items": overdue_items,
            "progress": round(done / total, 3) if total else 0.0,
            "due_date": due_ts.date().isoformat() if due_ts is not None else None, "days_left": days_left,
            "probability": prob, "expected_finish": expected_finish, "basis": basis,
            "rag": rag_for(prob, overdue, remaining),
            "people": people[:6], "people_count": len(people), "boards": boards,
            "tickets_open": list(g.loc[g["_remaining"], "ticket_id"].astype(str))[:12],
        }

    @staticmethod
    def _summary(items: List[Dict[str, Any]]) -> Dict[str, Any]:
        c = {k: 0 for k in ("red", "amber", "green", "grey", "done")}
        for i in items:
            c[i["rag"]] = c.get(i["rag"], 0) + 1
        active = [i for i in items if i["rag"] != "done"]
        return {"total": len(items), "active": len(active), **c,
                "at_risk": c["red"] + c["amber"],
                "due_next_14_days": sum(1 for i in active if i["days_left"] is not None and 0 <= i["days_left"] <= 14)}
