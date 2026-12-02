"""Portfolio: every engagement on one page, with an explainable health score.

An *engagement* is a Jira board (fallback: project). The health score (0-100) combines five drivers, each
normalised to 0-1 and weighted; every driver is reported so the number is never a black box:

  * flow         - completed vs started over the last 4 weeks (work piling up = bad)
  * blockers     - blocked share of open work and age of the oldest block
  * timeliness   - overdue share of open work
  * commitments  - share of active commitments that are red/amber
  * budget       - burn vs plan (only when a budget exists; otherwise the weight is redistributed)

RAG: >= 70 green, >= 45 amber, else red. Week-over-week deltas use the same series as the Early-warnings tab.
"""
from __future__ import annotations

from datetime import date
from typing import Any, Dict, List, Optional

import pandas as pd

from app.services.analytics_service import AnalyticsEngine
from app.services.budget_service import BudgetService, burn_outlook
from app.services.filter_service import Filters

WEIGHTS = {"flow": 0.2, "blockers": 0.25, "timeliness": 0.25, "commitments": 0.2, "budget": 0.1}


def _clamp(x: float) -> float:
    return max(0.0, min(1.0, x))


def health_band(score: float) -> str:
    return "green" if score >= 70 else "amber" if score >= 45 else "red"


class PortfolioService:
    def __init__(self, engine: AnalyticsEngine, commitments: Any, risk: Any, budgets: Optional[BudgetService]) -> None:
        self.engine = engine
        self.commitments = commitments
        self.risk = risk
        self.budgets = budgets

    def overview(self, f: Filters) -> Dict[str, Any]:
        f = self.engine.resolve_filters(f)
        return self.engine._cached(f"portfolio:{f.cache_key()}", lambda: self._build(f))

    def engagement(self, f: Filters, board: str) -> Dict[str, Any]:
        scoped = Filters(**{**f.__dict__, "jira_board": [board]})
        ov = self.overview(scoped)
        item = next((i for i in ov["items"] if i["name"] == board), None)
        return {"engagement": item, "commitments": self.commitments.list(scoped), "generated_at": ov["generated_at"]}

    # ------------------------------------------------------------------ build
    def _build(self, f: Filters) -> Dict[str, Any]:
        today = pd.Timestamp(date.today()).normalize()
        a, r, _ = self.engine.scope(Filters(**{**f.__dict__, "start_date": None, "end_date": None, "sprint": []}))
        if not len(a):
            return {"items": [], "summary": {"engagements": 0, "green": 0, "amber": 0, "red": 0}, "generated_at": today.date().isoformat(), "weights": WEIGHTS}
        t = self.engine.ticket_table(a, r)
        t = t.copy()
        t["_done"] = pd.to_datetime(t["completed_on"], errors="coerce")
        t["_first"] = pd.to_datetime(t["first_seen_all"], errors="coerce")
        t["_remaining"] = t["is_remaining"].astype(bool)
        t["_blocked_since"] = pd.to_datetime(t["blocked_since"], errors="coerce") if "blocked_since" in t.columns else pd.NaT
        key_col = "jira_board" if t["jira_board"].notna().any() and (t["jira_board"].astype(str).str.strip() != "").any() else "project"
        budgets_all = self.budgets.all() if self.budgets else {}
        commitments = self.commitments.list(f)["items"]

        items: List[Dict[str, Any]] = []
        for name, g in t.groupby(t[key_col].astype(str), sort=False):
            if not name or name == "nan":
                continue
            items.append(self._engagement(name, key_col, g, today, budgets_all, commitments))
        items.sort(key=lambda x: (x["score"], x["name"]))
        summary = {"engagements": len(items), **{b: sum(1 for i in items if i["band"] == b) for b in ("green", "amber", "red")},
                   "open": sum(i["open"] for i in items), "blocked": sum(i["blocked"] for i in items), "overdue": sum(i["overdue"] for i in items),
                   "commitments_at_risk": sum(i["commitments"]["at_risk"] for i in items),
                   "people": int(t["latest_employee"].dropna().nunique())}
        return {"items": items, "summary": summary, "generated_at": today.date().isoformat(), "weights": WEIGHTS, "group_by": key_col}

    def _engagement(self, name: str, key_col: str, g: pd.DataFrame, today: pd.Timestamp, budgets_all: Dict[str, Dict[str, Any]],
                    commitments: List[Dict[str, Any]]) -> Dict[str, Any]:
        open_ = g[g["_remaining"]]
        n_open = int(len(open_))
        blocked = open_[open_["work_status"] == "blocked"]
        n_blocked = int(len(blocked))
        oldest_block = int((today - blocked["_blocked_since"]).dt.days.max()) if n_blocked and blocked["_blocked_since"].notna().any() else 0
        overdue = int(open_["overdue"].sum()) if "overdue" in open_.columns else 0
        wk4 = today - pd.Timedelta(weeks=4)
        wk1 = today - pd.Timedelta(weeks=1)
        wk2 = today - pd.Timedelta(weeks=2)
        completed_4w = int(((g["_done"] >= wk4) & (g["_done"] <= today)).sum())
        started_4w = int(((g["_first"] >= wk4) & (g["_first"] <= today)).sum())
        completed_w = int(((g["_done"] > wk1) & (g["_done"] <= today)).sum())
        completed_prev = int(((g["_done"] > wk2) & (g["_done"] <= wk1)).sum())
        started_w = int(((g["_first"] > wk1) & (g["_first"] <= today)).sum())
        started_prev = int(((g["_first"] > wk2) & (g["_first"] <= wk1)).sum())
        blocked_new_w = int(((g["_blocked_since"] > wk1) & (g["_blocked_since"] <= today)).sum()) if "_blocked_since" in g.columns else 0

        # commitments that belong to this engagement
        mine = [c for c in commitments if name in (c.get("boards") or []) or key_col == "project"]
        active = [c for c in mine if c["rag"] != "done"]
        at_risk = sum(1 for c in active if c["rag"] in ("red", "amber"))

        # drivers (1 = healthy)
        flow = _clamp(completed_4w / started_4w) if started_4w else (1.0 if completed_4w else 0.7)
        blockers = _clamp(1 - (n_blocked / n_open if n_open else 0) * 2) * (0.6 if oldest_block > 14 else 1.0)
        timeliness = _clamp(1 - (overdue / n_open if n_open else 0))
        commit = _clamp(1 - (at_risk / len(active))) if active else 0.85
        budget = budgets_all.get(f"{key_col}:{name.lower()}")
        outlook = burn_outlook(budget, today.date()) if budget else None
        if outlook:
            used = outlook["used_share"] or 0.0
            # healthy when spend tracks progress: compare used share with done share
            total = int(len(g))
            done_share = (total - n_open) / total if total else 0.0
            budget_driver = _clamp(1 - max(0.0, used - done_share) * 2) * (0.5 if outlook["over_budget"] else 1.0)
        else:
            budget_driver = None
        weights = dict(WEIGHTS)
        if budget_driver is None:
            w = weights.pop("budget")
            for k in weights:
                weights[k] += w * WEIGHTS[k] / (1 - WEIGHTS["budget"])
        drivers = {"flow": flow, "blockers": blockers, "timeliness": timeliness, "commitments": commit}
        if budget_driver is not None:
            drivers["budget"] = budget_driver
        score = round(100 * sum(drivers[k] * weights[k] for k in drivers), 0)

        people = sorted({str(e) for e in g["latest_employee"].dropna() if str(e) != "Unassigned"})
        projects = sorted({p for ps in g["projects"] for p in (ps or [])}) if "projects" in g.columns else []
        reasons = []
        if overdue:
            reasons.append(f"{overdue} of {n_open} open past due")
        if n_blocked:
            reasons.append(f"{n_blocked} blocked" + (f", oldest {oldest_block} days" if oldest_block else ""))
        if started_4w and completed_4w < started_4w * 0.8:
            reasons.append(f"work piling up: {started_4w} started vs {completed_4w} completed in 4 weeks")
        if at_risk:
            reasons.append(f"{at_risk} of {len(active)} commitments at risk")
        if outlook and outlook["over_budget"]:
            reasons.append("over budget")
        elif outlook and outlook["used_share"] is not None and outlook["used_share"] > 0.8:
            reasons.append(f"{int(outlook['used_share'] * 100)}% of budget used")
        return {
            "name": name, "key": key_col, "projects": projects[:3], "people": len(people), "lead": None,
            "open": n_open, "blocked": n_blocked, "oldest_block_days": oldest_block, "overdue": overdue, "total": int(len(g)),
            "completed_4w": completed_4w, "started_4w": started_4w,
            "deltas": {"completed": completed_w - completed_prev, "completed_week": completed_w, "started": started_w - started_prev,
                       "started_week": started_w, "blocked_new": blocked_new_w},
            "commitments": {"active": len(active), "at_risk": at_risk, "next_due": min((c["due_date"] for c in active if c["due_date"]), default=None),
                            "top": [{"name": c["name"], "rag": c["rag"], "due_date": c["due_date"], "probability": c["probability"]} for c in active[:3]]},
            "budget": ({**budget, **outlook} if budget and outlook else None),
            "drivers": {k: round(v, 2) for k, v in drivers.items()}, "weights": {k: round(v, 2) for k, v in weights.items()},
            "score": score, "band": health_band(score), "reasons": reasons[:4],
        }
