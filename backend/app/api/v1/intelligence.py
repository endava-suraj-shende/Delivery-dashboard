"""Intelligence endpoints: ML risk scoring, anomaly detection, recommendations, natural-language assistant."""
from __future__ import annotations

from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from fastapi import Body

from app.api.auth_deps import managers, viewers
from app.api.deps import filters, loaded_container
from app.services.container import Container
from app.services.filter_service import Filters

router = APIRouter(prefix="/intelligence", tags=["Intelligence"], dependencies=[Depends(viewers)])


class Question(BaseModel):
    question: str = Field(..., min_length=1, max_length=500)


@router.get("/status")
def status(c: Container = Depends(loaded_container)) -> Dict[str, Any]:
    """Model training state and metrics, LLM configuration, capabilities."""
    return c.intelligence.status()


@router.get("/risk")
def risk(f: Filters = Depends(filters), c: Container = Depends(loaded_container), limit: int = Query(50, ge=1, le=500)) -> Dict[str, Any]:
    """Open tickets ranked by predicted probability of slipping, with the factors behind each score."""
    return c.intelligence.risk.score(f, limit)


@router.get("/anomalies")
def anomalies(f: Filters = Depends(filters), c: Container = Depends(loaded_container),
              group_by: str = Query("employee", pattern="^(employee|jira_board)$")) -> Dict[str, Any]:
    """Weekly series that moved unusually versus their own recent history (robust z-scores)."""
    return c.intelligence.anomalies.detect(f, group_by)


@router.get("/recommendations")
def recommendations(f: Filters = Depends(filters), c: Container = Depends(loaded_container)) -> Dict[str, Any]:
    """Reviewable actions derived from risk and load: focus list, escalations, rebalancing, due-date risks, hygiene."""
    return c.intelligence.recommendations.recommend(f)


@router.post("/ask")
def ask(body: Question, f: Filters = Depends(filters), c: Container = Depends(loaded_container)) -> Dict[str, Any]:
    """Natural-language question -> filter spec -> engine-computed answer (the current page filters are the baseline)."""
    return c.intelligence.assistant.ask(body.question, f)


@router.get("/narrative")
def narrative(f: Filters = Depends(filters), c: Container = Depends(loaded_container)) -> Dict[str, Any]:
    """Rule-based narrative plus, when a language model is configured, a polished client-ready paragraph."""
    return c.intelligence.polish_narrative(c.narrative.summary(c.analytics.resolve_filters(f)))


@router.post("/retrain")
def retrain(c: Container = Depends(loaded_container)) -> Dict[str, Any]:
    c.intelligence.risk._trained_version = None
    return c.intelligence.risk.ensure_trained()


# ------------------------------------------------------------------ commitments & portfolio
@router.get("/commitments")
def commitments(f: Filters = Depends(filters), c: Container = Depends(loaded_container)) -> Dict[str, Any]:
    """Epics, fix versions and open sprints as client commitments: progress, due date, probability of landing, RAG."""
    return c.intelligence.commitments.list(f)


@router.get("/portfolio")
def portfolio(f: Filters = Depends(filters), c: Container = Depends(loaded_container)) -> Dict[str, Any]:
    """Every engagement (board) with an explainable health score, weekly deltas, commitments at risk and budget outlook."""
    return c.intelligence.portfolio.overview(f)


@router.get("/portfolio/{board}")
def engagement(board: str, f: Filters = Depends(filters), c: Container = Depends(loaded_container)) -> Dict[str, Any]:
    return c.intelligence.portfolio.engagement(f, board)


# ------------------------------------------------------------------ budgets (PSA bridge)
class BudgetBody(BaseModel):
    scope_type: str = Field("jira_board", pattern="^(jira_board|project)$")
    scope_value: str = Field(..., min_length=1, max_length=200)
    budget_total: float = Field(..., ge=0)
    spent_to_date: float = Field(0, ge=0)
    weekly_burn: Optional[float] = Field(None, ge=0)
    unit: str = Field("hours", pattern="^(hours|money)$")
    currency: Optional[str] = Field(None, max_length=8)
    client: Optional[str] = Field(None, max_length=200)
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    notes: Optional[str] = Field(None, max_length=500)


@router.get("/budgets", dependencies=[Depends(managers)])
def list_budgets(c: Container = Depends(loaded_container)) -> Dict[str, Any]:
    b = c.intelligence.budgets
    return {"items": sorted(b.all().values(), key=lambda x: x["scope_value"]) if b else [], "psa_connected": bool(b and b.connector)}


@router.put("/budgets", dependencies=[Depends(managers)])
def upsert_budget(body: BudgetBody, c: Container = Depends(loaded_container)) -> Dict[str, Any]:
    from app.services.budget_service import _record_from
    b = c.intelligence.budgets
    if not b:
        return {"error": "budgets unavailable in this workspace"}
    out = b.upsert(_record_from(body.model_dump()), source="manual")
    c.analytics.invalidate()  # portfolio health depends on budgets
    return out


@router.delete("/budgets/{budget_id}", dependencies=[Depends(managers)])
def delete_budget(budget_id: str, c: Container = Depends(loaded_container)) -> Dict[str, Any]:
    b = c.intelligence.budgets
    return {"deleted": bool(b and b.delete(budget_id))}


@router.post("/budgets/import", dependencies=[Depends(managers)])
def import_budgets(text: str = Body(..., media_type="text/csv"), c: Container = Depends(loaded_container)) -> Dict[str, Any]:
    b = c.intelligence.budgets
    return b.import_csv(text) if b else {"imported": 0, "errors": ["budgets unavailable"]}


@router.post("/budgets/sync", dependencies=[Depends(managers)])
def sync_budgets(c: Container = Depends(loaded_container)) -> Dict[str, Any]:
    b = c.intelligence.budgets
    return b.sync_from_psa() if b else {"synced": 0}
