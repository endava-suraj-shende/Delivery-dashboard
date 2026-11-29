"""Public endpoints used by the marketing/home page. No authentication, no data access.

`/public/help` answers product questions for visitors: a curated FAQ first; when a language model is configured it
may rephrase the FAQ answer, but it never sees delivery data, configuration or credentials, and every reply passes
through the security guardrails.
"""
from __future__ import annotations

import re
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.api.deps import container
from app.services.container import Container
from intelligence.guardrails import REFUSAL, is_sensitive_request, redact_secrets

router = APIRouter(prefix="/public", tags=["Public"])


class HelpQuestion(BaseModel):
    question: str = Field(..., min_length=1, max_length=400)


# keyword groups -> answer; order matters (first match wins)
FAQ: List[Dict[str, Any]] = [
    {"keys": ["what is", "what does", "about", "overview", "product", "platform"],
     "answer": "It is an AI-powered delivery intelligence platform for IT services teams. It connects to the work trackers you work in - Jira, Azure DevOps Boards, GitHub Issues, or any other tracker via file import - including your clients' - and turns them into one view: delivery health per engagement, commitments with the probability of landing on time, early warnings, recommended actions and a client-ready weekly summary.",
     "links": [{"label": "Try the demo", "url": "/demo"}]},
    {"keys": ["demo", "try", "trial", "sandbox", "test it"],
     "answer": "Yes - open the interactive demo. It runs on synthetic data (10 boards, ~60 people, ~2,500 tickets) so you can explore every screen, including AI Insights and the forecast, without connecting anything.",
     "links": [{"label": "Open the demo", "url": "/demo"}]},
    {"keys": ["jira", "connect", "integration", "azure", "devops", "data source", "excel", "source"],
     "answer": "Jira Cloud / Data Center (many sites and boards at once), Azure DevOps Boards and GitHub Issues connect live and read-only, each with its own encrypted credential. Any other tracker - GitLab, Linear, Asana, monday, ClickUp, Trello, ServiceNow - comes in through a CSV / JSON import with automatic column matching, and legacy Excel status workbooks can be imported too. Budgets can be entered, imported or pulled from a PSA. Nothing is installed in your client's tools.",
     "links": []},
    {"keys": ["ai", "machine learning", "model", "llm", "chatgpt", "hallucinat", "trust", "accurate"],
     "answer": "The AI is grounded: every number is computed by the analytics engine from your tickets, and the AI only interprets questions and explains results - it never invents a figure. Risk scores are explained factor by factor, forecasts come from your own throughput, and you can trace any sentence back to the tickets behind it. A language model is optional and works without one.",
     "links": [{"label": "How the model works", "url": "/demo"}]},
    {"keys": ["secur", "privacy", "gdpr", "data protection", "encrypt", "sso", "token", "password", "credential", "safe"],
     "answer": "Security basics are built in: single sign-on (OpenID Connect, e.g. Microsoft Entra), Argon2id password hashing, encrypted Jira credentials, role-based access, audit log, CSRF and rate limiting, and a client-safe mode that strips personal names from shared summaries. The assistant refuses to discuss credentials or configuration, and ticket text is never sent to a language model unless you enable it.",
     "links": []},
    {"keys": ["forecast", "when", "finish", "predict", "date", "monte"],
     "answer": "The forecast is a Monte-Carlo simulation (10,000 runs) over your team's real daily throughput. It gives a 'likely' date and a 'safe bet' date for the open work, the probability of finishing by a target date, and a burn-up chart that shows where the projection meets the scope - honest, not optimistic.",
     "links": []},
    {"keys": ["risk", "slip", "late", "warning", "anomal", "blocked"],
     "answer": "Each open ticket gets an explained slip-risk score trained on your own history; weekly early warnings flag unusual movements for the team, each person and each board; and recommended actions are grouped into Do today / This week / When convenient.",
     "links": []},
    {"keys": ["client", "customer", "report", "pack", "status", "weekly", "friday", "pdf"],
     "answer": "The delivery narrative, watch list, forecast and commitments add up to a weekly client pack. Today you can copy or export it as PDF; a branded client share link and an approve-and-send workflow are next on the roadmap.",
     "links": []},
    {"keys": ["people", "employee", "performance", "individual", "monitor", "track"],
     "answer": "It is team-level by default. Individual views exist to help a delivery manager coach - load, blocked time, cycle time against the team average - not to rank people. Summaries shared outside the team can hide names entirely.",
     "links": []},
    {"keys": ["price", "pricing", "cost", "licen", "pay", "subscription"],
     "answer": "Pricing is per engagement per month rather than per developer, so it fits how services teams work. Contact your account owner or sign up and we will get in touch.",
     "links": [{"label": "Sign up", "url": "/welcome?auth=signup"}]},
    {"keys": ["sign up", "signup", "register", "account", "login", "log in", "sign in", "access", "code"],
     "answer": "Use 'Sign up' with your work e-mail; delivery managers link boards with an access code from their administrator, employees join their team's board. Guests can explore the demo without an account.",
     "links": [{"label": "Sign up", "url": "/welcome?auth=signup"}, {"label": "Sign in", "url": "/welcome?auth=login"}]},
    {"keys": ["roadmap", "coming", "next", "future", "plan"],
     "answer": "Next up: a branded client share link and approve-and-send weekly pack, Azure DevOps, a portfolio view with engagement health for directors, budget burn next to forecast via a PSA bridge, and Teams/Slack delivery of early warnings.",
     "links": []},
]
DEFAULT = ("I can explain what the product does, how the AI stays grounded, security, pricing, the demo and how to get access. "
           "Try asking 'how does the forecast work?' or 'is my data safe?'.")


def _faq_answer(q: str) -> Dict[str, Any]:
    ql = q.lower()
    for item in FAQ:
        if any(k in ql for k in item["keys"]):
            return {"answer": item["answer"], "links": item["links"], "source": "faq"}
    return {"answer": DEFAULT, "links": [{"label": "Open the demo", "url": "/demo"}], "source": "faq"}


@router.post("/help")
def help_(body: HelpQuestion, c: Container = Depends(container)) -> Dict[str, Any]:
    q = re.sub(r"\s+", " ", body.question).strip()
    if is_sensitive_request(q):
        return {"question": redact_secrets(q), "answer": REFUSAL, "links": [], "source": "guardrail"}
    base = _faq_answer(q)
    llm = getattr(c.intelligence, "llm", None)
    if llm is not None and llm.enabled and base["source"] == "faq":
        system = ("You are the website assistant for a delivery-intelligence product. Answer ONLY from the provided answer text; "
                  "do not add features, numbers or claims; keep it to 2-3 sentences; friendly, professional British English.")
        polished: Optional[str] = llm.chat(system, f"Visitor question: {q}\nApproved answer: {base['answer']}", max_tokens=220, temperature=0.2)
        if polished:
            base = {**base, "answer": redact_secrets(polished.strip()), "source": "faq+llm"}
    return {"question": redact_secrets(q), **base}
