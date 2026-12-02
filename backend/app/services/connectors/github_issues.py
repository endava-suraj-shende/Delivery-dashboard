"""GitHub Issues connector for one repository (REST v3), read-only."""
from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

import httpx

from app.core.exceptions import AppError
from app.services.connectors import ConnectorConfig, WorkItem

MAX_PAGES = 30
STATUS_LABEL_PREFIXES = ("status:", "state:", "status/", "s:")


def _ts(v: Any) -> Optional[datetime]:
    if not v:
        return None
    try:
        return datetime.fromisoformat(str(v).replace("Z", "+00:00")).astimezone(timezone.utc).replace(tzinfo=None)
    except ValueError:
        return None


class GitHubIssuesConnector:
    def __init__(self, timeout: float = 30.0) -> None:
        self.timeout = timeout

    def _client(self, cfg: ConnectorConfig, token: Optional[str]) -> httpx.Client:
        return httpx.Client(base_url=cfg.base_url or "https://api.github.com", timeout=self.timeout,
                            headers={"Authorization": f"Bearer {token}" if token else "", "Accept": "application/vnd.github+json",
                                     "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "delivery-ai-intelligence"})

    @staticmethod
    def _check(r: httpx.Response, what: str) -> Any:
        if r.status_code in (401, 403):
            raise AppError(f"GitHub rejected the token ({r.status_code}) while {what}")
        if r.status_code == 404:
            raise AppError(f"GitHub repository not found while {what} - check owner/repo and token scope")
        if r.status_code >= 400:
            raise AppError(f"GitHub error {r.status_code} while {what}: {r.text[:200]}")
        return r.json()

    def test(self, cfg: ConnectorConfig, token: Optional[str]) -> Dict[str, Any]:
        with self._client(cfg, token) as c:
            data = self._check(c.get(f"/repos/{cfg.project}"), "reading the repository")
            return {"ok": True, "project": data.get("full_name"), "open_issues": data.get("open_issues_count")}

    def fetch(self, cfg: ConnectorConfig, token: Optional[str], lookback_days: int) -> List[WorkItem]:
        since = (datetime.now(timezone.utc) - timedelta(days=int(lookback_days))).isoformat()
        out: List[WorkItem] = []
        with self._client(cfg, token) as c:
            for page in range(1, MAX_PAGES + 1):
                data = self._check(c.get(f"/repos/{cfg.project}/issues", params={"state": "all", "since": since, "per_page": 100, "page": page}),
                                   "listing issues")
                if not data:
                    break
                for it in data:
                    if it.get("pull_request"):
                        continue
                    out.append(self._to_item(cfg, it))
                if len(data) < 100:
                    break
        return out

    @staticmethod
    def _to_item(cfg: ConnectorConfig, it: Dict[str, Any]) -> WorkItem:
        labels = [l.get("name", "") for l in it.get("labels") or [] if isinstance(l, dict)]
        created, closed, updated = _ts(it.get("created_at")), _ts(it.get("closed_at")), _ts(it.get("updated_at"))
        # Status: closed -> Done; otherwise a "status:*" label if the repo uses them, else Open / In progress (assigned)
        status_label = next((l.split(":", 1)[-1].split("/", 1)[-1].strip().title() for l in labels if l.lower().startswith(STATUS_LABEL_PREFIXES)), None)
        if closed:
            status = "Done"
        elif status_label:
            status = status_label
        else:
            status = "In Progress" if it.get("assignee") else "Open"
        history = [(created, "Open")] if created else []
        if status != "Open" and not closed and updated:
            history.append((updated, status))
        if closed:
            history.append((closed, "Done"))
        ms = it.get("milestone") or {}
        kind = "Bug" if any(l.lower() == "bug" for l in labels) else ("Story" if any(l.lower() in ("enhancement", "feature") for l in labels) else "Task")
        repo = (cfg.project or "repo").split("/")[-1]
        assignee = (it.get("assignee") or {}).get("login")
        return WorkItem(
            key=f"{repo[:8].upper()}-{it.get('number')}", title=it.get("title"), status=status, assignee=assignee, item_type=kind,
            created=created, updated=updated, resolved=closed, due=_ts(ms.get("due_on")).date() if ms.get("due_on") else None,
            url=it.get("html_url"), project=cfg.project, sprint=ms.get("title"),
            sprint_end=_ts(ms.get("due_on")).date() if ms.get("due_on") else None,
            labels=[l for l in labels if not l.lower().startswith(STATUS_LABEL_PREFIXES)], components=[],
            description=(it.get("body") or "")[:300] or None, history=history,
        )


def milestone_due(ms: Dict[str, Any]) -> Optional[date]:
    t = _ts(ms.get("due_on"))
    return t.date() if t else None
