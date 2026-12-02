"""Azure DevOps Boards connector (WIQL + work items + updates), read-only."""
from __future__ import annotations

import base64
from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional

import httpx

from app.core.exceptions import AppError
from app.services.connectors import ConnectorConfig, WorkItem

API = "7.1"
BATCH = 200
MAX_ITEMS = 3000
FIELDS = ["System.Id", "System.Title", "System.State", "System.AssignedTo", "System.WorkItemType", "System.CreatedDate",
          "System.ChangedDate", "Microsoft.VSTS.Common.ClosedDate", "Microsoft.VSTS.Common.ResolvedDate",
          "Microsoft.VSTS.Scheduling.TargetDate", "Microsoft.VSTS.Scheduling.DueDate", "System.IterationPath",
          "System.AreaPath", "System.Tags", "System.Parent", "Microsoft.VSTS.Scheduling.StoryPoints",
          "Microsoft.VSTS.Scheduling.Effort", "System.TeamProject", "System.Description"]


def _ts(v: Any) -> Optional[datetime]:
    if not v:
        return None
    try:
        return datetime.fromisoformat(str(v).replace("Z", "+00:00")).astimezone(timezone.utc).replace(tzinfo=None)
    except ValueError:
        return None


def _d(v: Any) -> Optional[date]:
    t = _ts(v)
    return t.date() if t else None


def _person(v: Any) -> Optional[str]:
    if isinstance(v, dict):
        return v.get("displayName") or v.get("uniqueName")
    return str(v) if v else None


class AzureDevOpsConnector:
    def __init__(self, timeout: float = 30.0) -> None:
        self.timeout = timeout

    # ------------------------------------------------------------------ http
    def _client(self, token: Optional[str]) -> httpx.Client:
        auth = base64.b64encode(f":{token or ''}".encode()).decode()
        return httpx.Client(timeout=self.timeout, headers={"Authorization": f"Basic {auth}", "Accept": "application/json"})

    @staticmethod
    def _check(r: httpx.Response, what: str) -> Dict[str, Any]:
        if r.status_code == 401 or r.status_code == 403:
            raise AppError(f"Azure DevOps rejected the token ({r.status_code}) while {what}")
        if r.status_code >= 400:
            raise AppError(f"Azure DevOps error {r.status_code} while {what}: {r.text[:200]}")
        return r.json()

    # ------------------------------------------------------------------ api
    def test(self, cfg: ConnectorConfig, token: Optional[str]) -> Dict[str, Any]:
        with self._client(token) as c:
            data = self._check(c.get(f"{cfg.base_url}/_apis/projects/{cfg.project}", params={"api-version": API}), "reading the project")
            return {"ok": True, "project": data.get("name"), "id": data.get("id")}

    def fetch(self, cfg: ConnectorConfig, token: Optional[str], lookback_days: int) -> List[WorkItem]:
        area = f" AND [System.AreaPath] UNDER '{cfg.query}'" if cfg.query else ""
        wiql = (f"SELECT [System.Id] FROM WorkItems WHERE [System.TeamProject] = @project AND [System.ChangedDate] >= @Today - {int(lookback_days)}"
                f" AND [System.WorkItemType] NOT IN ('Test Case', 'Test Suite', 'Test Plan', 'Shared Steps'){area} ORDER BY [System.ChangedDate] DESC")
        with self._client(token) as c:
            res = self._check(c.post(f"{cfg.base_url}/{cfg.project}/_apis/wit/wiql", params={"api-version": API, "$top": MAX_ITEMS},
                                     json={"query": wiql}), "running the WIQL query")
            ids = [w["id"] for w in res.get("workItems", [])][:MAX_ITEMS]
            items: List[Dict[str, Any]] = []
            for i in range(0, len(ids), BATCH):
                chunk = ids[i:i + BATCH]
                data = self._check(c.post(f"{cfg.base_url}/{cfg.project}/_apis/wit/workitemsbatch", params={"api-version": API},
                                          json={"ids": chunk, "fields": FIELDS}), "reading work items")
                items.extend(data.get("value", []))
            parents = {it["fields"].get("System.Parent") for it in items if it.get("fields", {}).get("System.Parent")}
            parent_titles: Dict[int, str] = {}
            pids = [p for p in parents if p and p not in {it["id"] for it in items}]
            for i in range(0, len(pids), BATCH):
                data = self._check(c.post(f"{cfg.base_url}/{cfg.project}/_apis/wit/workitemsbatch", params={"api-version": API},
                                          json={"ids": pids[i:i + BATCH], "fields": ["System.Id", "System.Title"]}), "reading parents")
                parent_titles.update({it["id"]: it["fields"].get("System.Title") for it in data.get("value", [])})
            parent_titles.update({it["id"]: it["fields"].get("System.Title") for it in items})
            out: List[WorkItem] = []
            for it in items:
                history = self._history(c, cfg, it["id"])
                out.append(self._to_item(cfg, it, parent_titles, history))
        return out

    def _history(self, c: httpx.Client, cfg: ConnectorConfig, wid: int) -> List[tuple]:
        try:
            data = self._check(c.get(f"{cfg.base_url}/{cfg.project}/_apis/wit/workItems/{wid}/updates", params={"api-version": API, "$top": 200}),
                               "reading work item history")
        except AppError:
            return []
        out = []
        for u in data.get("value", []):
            st = (u.get("fields") or {}).get("System.State")
            when = _ts(((u.get("fields") or {}).get("System.ChangedDate") or {}).get("newValue")) or _ts(u.get("revisedDate"))
            if st and st.get("newValue") and when:
                out.append((when, st["newValue"]))
        return out

    @staticmethod
    def _to_item(cfg: ConnectorConfig, it: Dict[str, Any], parents: Dict[int, str], history: List[tuple]) -> WorkItem:
        f = it.get("fields", {})
        wid = it["id"]
        iteration = (f.get("System.IterationPath") or "").split("\\")[-1] or None
        tags = [t.strip() for t in (f.get("System.Tags") or "").split(";") if t.strip()]
        area = (f.get("System.AreaPath") or "").split("\\")
        comps = [area[-1]] if len(area) > 1 else []
        pts = f.get("Microsoft.VSTS.Scheduling.StoryPoints") or f.get("Microsoft.VSTS.Scheduling.Effort")
        parent = f.get("System.Parent")
        return WorkItem(
            key=f"{(cfg.project or 'ADO')[:6].upper().replace(' ', '')}-{wid}", title=f.get("System.Title"), status=f.get("System.State"),
            assignee=_person(f.get("System.AssignedTo")), item_type=f.get("System.WorkItemType"),
            created=_ts(f.get("System.CreatedDate")), updated=_ts(f.get("System.ChangedDate")),
            resolved=_ts(f.get("Microsoft.VSTS.Common.ClosedDate") or f.get("Microsoft.VSTS.Common.ResolvedDate")),
            due=_d(f.get("Microsoft.VSTS.Scheduling.DueDate") or f.get("Microsoft.VSTS.Scheduling.TargetDate")),
            url=f"{cfg.base_url}/{cfg.project}/_workitems/edit/{wid}", project=f.get("System.TeamProject") or cfg.project,
            sprint=iteration if iteration and iteration != cfg.project else None,
            parent_key=f"{(cfg.project or 'ADO')[:6].upper().replace(' ', '')}-{parent}" if parent else None,
            parent_title=parents.get(parent) if parent else None, labels=tags, components=comps,
            story_points=float(pts) if isinstance(pts, (int, float)) else None, description=None, history=history,
        )
