"""Budgets and the PSA bridge.

We do not try to be a PSA. We hold the minimum needed to show *budget exhaustion* next to *forecast finish*:
budget, spent to date, weekly burn. Rows come from three sources, all normalised to the same shape:

* **manual**  - a DM types it in (or edits a PSA-imported value)
* **csv**     - a one-off import (scope_type, scope_value, budget_total, spent_to_date, weekly_burn, unit, currency, end_date)
* **psa:<provider>** - a connector pulls it on refresh. `GenericJsonConnector` fetches a URL that returns our own
  schema (works with any PSA via a small export job or middleware); vendor connectors can subclass it.
"""
from __future__ import annotations

import csv
import io
from dataclasses import dataclass
from datetime import date, datetime
from typing import Any, Dict, Iterable, List, Optional, Protocol

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.logging import get_logger
from app.db.models import EngagementBudget

log = get_logger("budgets")


@dataclass
class BudgetRecord:
    scope_type: str            # jira_board | project
    scope_value: str
    budget_total: float
    spent_to_date: float
    weekly_burn: Optional[float] = None
    unit: str = "hours"
    currency: Optional[str] = None
    client: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    as_of: Optional[date] = None
    notes: Optional[str] = None


class PSAConnector(Protocol):
    name: str

    def fetch(self) -> Iterable[BudgetRecord]: ...


class GenericJsonConnector:
    """GET <url> (optional bearer token) -> {"items": [BudgetRecord-like dicts]}. Field names match BudgetRecord."""
    name = "generic"

    def __init__(self, url: str, token: Optional[str] = None, timeout: int = 20) -> None:
        self.url, self.token, self.timeout = url, token, timeout

    def fetch(self) -> Iterable[BudgetRecord]:
        headers = {"Accept": "application/json"}
        if self.token:
            headers["Authorization"] = f"Bearer {self.token}"
        r = httpx.get(self.url, headers=headers, timeout=self.timeout)
        r.raise_for_status()
        for d in (r.json() or {}).get("items", []):
            yield _record_from(d)


def _d(v: Any) -> Optional[date]:
    if v in (None, ""):
        return None
    if isinstance(v, date):
        return v
    try:
        return datetime.fromisoformat(str(v)[:10]).date()
    except ValueError:
        return None


def _record_from(d: Dict[str, Any]) -> BudgetRecord:
    return BudgetRecord(
        scope_type=str(d.get("scope_type") or "jira_board"), scope_value=str(d["scope_value"]).strip(),
        budget_total=float(d.get("budget_total") or 0), spent_to_date=float(d.get("spent_to_date") or 0),
        weekly_burn=float(d["weekly_burn"]) if d.get("weekly_burn") not in (None, "") else None,
        unit=str(d.get("unit") or "hours"), currency=d.get("currency") or None, client=d.get("client") or None,
        start_date=_d(d.get("start_date")), end_date=_d(d.get("end_date")), as_of=_d(d.get("as_of")), notes=d.get("notes") or None,
    )


class BudgetService:
    def __init__(self, session_factory: Any, connector: Optional[PSAConnector] = None) -> None:
        self._sf = session_factory
        self.connector = connector

    # ------------------------------------------------------------------ read
    def all(self) -> Dict[str, Dict[str, Any]]:
        """{scope_value.lower(): budget dict} for every scope type (boards and projects)."""
        with self._sf() as db:  # type: Session
            rows = db.execute(select(EngagementBudget)).scalars().all()
            return {f"{r.scope_type}:{r.scope_value.lower()}": r.to_dict() for r in rows}

    def for_scope(self, boards: List[str], projects: List[str]) -> Optional[Dict[str, Any]]:
        """Budget for a board (preferred) or project; several boards -> summed."""
        every = self.all()
        hits = [every[k] for k in (f"jira_board:{b.lower()}" for b in boards) if k in every]
        if not hits:
            hits = [every[k] for k in (f"project:{p.lower()}" for p in projects) if k in every]
        if not hits:
            return None
        if len(hits) == 1:
            return hits[0]
        agg = dict(hits[0])
        agg.update({"scope_value": ", ".join(h["scope_value"] for h in hits), "budget_total": sum(h["budget_total"] for h in hits),
                    "spent_to_date": sum(h["spent_to_date"] for h in hits),
                    "weekly_burn": sum(h["weekly_burn"] or 0 for h in hits) or None, "source": "aggregate"})
        return agg

    # ------------------------------------------------------------------ write
    def upsert(self, rec: BudgetRecord, source: str = "manual") -> Dict[str, Any]:
        with self._sf() as db:
            row = db.execute(select(EngagementBudget).where(EngagementBudget.scope_type == rec.scope_type,
                                                            EngagementBudget.scope_value == rec.scope_value)).scalar_one_or_none()
            if row is None:
                row = EngagementBudget(scope_type=rec.scope_type, scope_value=rec.scope_value)
                db.add(row)
            row.budget_total, row.spent_to_date, row.weekly_burn = rec.budget_total, rec.spent_to_date, rec.weekly_burn
            row.unit, row.currency, row.client, row.notes, row.source = rec.unit, rec.currency, rec.client, rec.notes, source
            row.start_date = datetime.combine(rec.start_date, datetime.min.time()) if rec.start_date else None
            row.end_date = datetime.combine(rec.end_date, datetime.min.time()) if rec.end_date else None
            row.as_of = datetime.combine(rec.as_of or date.today(), datetime.min.time())
            db.commit()
            db.refresh(row)
            return row.to_dict()

    def delete(self, budget_id: str) -> bool:
        with self._sf() as db:
            row = db.get(EngagementBudget, budget_id)
            if not row:
                return False
            db.delete(row)
            db.commit()
            return True

    def import_csv(self, text: str) -> Dict[str, Any]:
        reader = csv.DictReader(io.StringIO(text))
        ok, errors = 0, []
        for i, raw in enumerate(reader, start=2):
            try:
                self.upsert(_record_from(raw), source="csv")
                ok += 1
            except (KeyError, ValueError) as e:
                errors.append(f"line {i}: {e}")
        return {"imported": ok, "errors": errors[:20]}

    def sync_from_psa(self) -> Dict[str, Any]:
        if not self.connector:
            return {"synced": 0, "note": "No PSA connector configured"}
        n = 0
        for rec in self.connector.fetch():
            self.upsert(rec, source=f"psa:{self.connector.name}")
            n += 1
        log.info("PSA sync (%s): %d budgets", self.connector.name, n)
        return {"synced": n, "provider": self.connector.name}


# ------------------------------------------------------------------ derived figures
def burn_outlook(budget: Dict[str, Any], today: Optional[date] = None) -> Dict[str, Any]:
    """Budget exhaustion date from spent + weekly burn; share used; status versus end date."""
    today = today or date.today()
    total = float(budget.get("budget_total") or 0)
    spent = float(budget.get("spent_to_date") or 0)
    burn = budget.get("weekly_burn")
    left = max(0.0, total - spent)
    used = round(spent / total, 3) if total else None
    weeks_left = round(left / burn, 1) if burn else None
    exhaustion = (today.fromordinal(today.toordinal() + int(weeks_left * 7))).isoformat() if weeks_left is not None else None
    return {"remaining": round(left, 1), "used_share": used, "weeks_left": weeks_left, "exhaustion_date": exhaustion,
            "over_budget": spent > total > 0}
