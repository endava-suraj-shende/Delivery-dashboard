"""Work-tracker connectors beyond Jira.

Every connector turns its tool's work items into :class:`WorkItem` records. ``to_issue`` then renders a
``WorkItem`` in the Jira REST issue shape (``fields`` + ``changelog``), so the existing analytics pipeline
(:meth:`JiraDataSource._build_reports`) consumes Azure DevOps, GitHub or an imported CSV exactly like a
Jira board: same standardised statuses, same risk, forecast, commitments and narrative.
"""
from __future__ import annotations

import os
import threading
import uuid
from dataclasses import asdict, dataclass, field
from datetime import date, datetime
from pathlib import Path
from typing import Any, Dict, List, Optional, Protocol, Tuple

from app.core.exceptions import NotFoundError, ValidationFailedError
from app.core.secrets import SecretBox
from app.db.repos import JsonStore


# ----------------------------------------------------------------------------- catalogue
CATALOG: List[Dict[str, Any]] = [
    {"kind": "jira", "label": "Jira Cloud / Data Center", "vendor": "Atlassian", "mode": "native", "managed_in": "jira",
     "desc": "Boards, sprints, epics and fix versions, read-only with per-board credentials.", "fields": []},
    {"kind": "azure_devops", "label": "Azure DevOps Boards", "vendor": "Microsoft", "mode": "native",
     "desc": "Work items, iterations, area paths and parents via WIQL, read-only with a PAT.",
     "fields": [{"name": "base_url", "label": "Organisation URL", "placeholder": "https://dev.azure.com/your-org", "required": True},
                {"name": "project", "label": "Project", "placeholder": "Project name", "required": True},
                {"name": "query", "label": "Area path (optional)", "placeholder": "Project\\Team A"},
                {"name": "token", "label": "Personal access token (Work Items: Read)", "secret": True, "required": True}]},
    {"kind": "github_issues", "label": "GitHub Issues", "vendor": "GitHub", "mode": "native",
     "desc": "Issues, labels and milestones for one repository, read-only with a fine-grained token.",
     "fields": [{"name": "base_url", "label": "API URL", "placeholder": "https://api.github.com", "required": False},
                {"name": "project", "label": "Repository", "placeholder": "owner/repo", "required": True},
                {"name": "token", "label": "Token (Issues: Read)", "secret": True, "required": True}]},
    {"kind": "import", "label": "File import (CSV / JSON)", "vendor": "Any tracker", "mode": "import",
     "desc": "GitLab, Linear, Asana, monday, ClickUp, Trello, ServiceNow or any export: upload a CSV / JSON and map the columns.",
     "fields": [{"name": "project", "label": "Project / team name", "placeholder": "Shown as the project", "required": True}]},
]
VIA_IMPORT = ["GitLab Issues", "Linear", "Asana", "monday.com", "ClickUp", "Trello", "ServiceNow", "Rally", "Targetprocess", "Shortcut"]
KINDS = {c["kind"] for c in CATALOG if c["kind"] != "jira"}


# ----------------------------------------------------------------------------- normalised work item
@dataclass
class WorkItem:
    key: str
    title: Optional[str]
    status: Optional[str]
    assignee: Optional[str] = None
    item_type: Optional[str] = None
    created: Optional[datetime] = None
    updated: Optional[datetime] = None
    resolved: Optional[datetime] = None
    due: Optional[date] = None
    url: Optional[str] = None
    project: Optional[str] = None
    sprint: Optional[str] = None
    sprint_end: Optional[date] = None
    parent_key: Optional[str] = None
    parent_title: Optional[str] = None
    labels: List[str] = field(default_factory=list)
    components: List[str] = field(default_factory=list)
    story_points: Optional[float] = None
    description: Optional[str] = None
    history: List[Tuple[datetime, str]] = field(default_factory=list)  # (when, status) transitions, oldest first


def _iso(v: Optional[datetime]) -> Optional[str]:
    return v.isoformat() if v else None


def to_issue(w: WorkItem) -> Dict[str, Any]:
    """Render a WorkItem in the Jira REST issue shape used by the analytics pipeline."""
    histories = []
    prev: Optional[str] = None
    for when, st in sorted(w.history, key=lambda x: x[0]):
        if not st or st == prev:
            continue
        histories.append({"created": when.isoformat(), "items": [{"field": "status", "fromString": prev, "toString": st}]})
        prev = st
    parent = None
    if w.parent_key or w.parent_title:
        parent = {"key": w.parent_key or w.parent_title, "fields": {"summary": w.parent_title, "issuetype": {"name": "Epic"}}}
    fields: Dict[str, Any] = {
        "summary": w.title, "status": {"name": w.status} if w.status else None,
        "assignee": {"displayName": w.assignee} if w.assignee else None,
        "issuetype": {"name": w.item_type or "Task"},
        "created": _iso(w.created), "updated": _iso(w.updated or w.created), "resolutiondate": _iso(w.resolved),
        "duedate": w.due.isoformat() if w.due else None,
        "project": {"name": w.project} if w.project else None,
        "labels": list(w.labels), "components": [{"name": c} for c in w.components],
        "fixVersions": [], "parent": parent, "description": w.description, "comment": None,
        # sprint + points are read by the pipeline through the connector field map (see ConnectorService)
        "connector_sprint": [{"name": w.sprint, "endDate": w.sprint_end.isoformat() if w.sprint_end else None, "state": "active"}] if w.sprint else None,
        "connector_points": w.story_points,
    }
    return {"key": w.key, "_url": w.url, "fields": fields, "changelog": {"histories": histories}}


# ----------------------------------------------------------------------------- configuration
@dataclass
class ConnectorConfig:
    id: str
    kind: str
    label: str
    enabled: bool = True
    base_url: Optional[str] = None
    project: Optional[str] = None
    query: Optional[str] = None
    token_enc: Optional[str] = None
    token_env: Optional[str] = None
    people: List[str] = field(default_factory=list)
    owner_id: Optional[str] = None
    last_test: Optional[str] = None
    last_test_ok: Optional[bool] = None
    last_error: Optional[str] = None
    last_sync: Optional[str] = None
    last_sync_items: int = 0
    import_rows: int = 0            # rows held for an import connector
    mapping: Dict[str, str] = field(default_factory=dict)  # import column mapping

    def token(self, box: Optional[SecretBox]) -> Optional[str]:
        if self.token_enc and box is not None:
            return box.decrypt(self.token_enc)
        return os.environ.get(self.token_env) if self.token_env else None

    def to_dict(self) -> Dict[str, Any]:
        d = asdict(self)
        d.pop("token_enc", None)
        d["has_token"] = bool(self.token_enc or self.token_env)
        return d

    # the analytics pipeline reads these BoardConfig attributes
    @property
    def board_id(self) -> str: return self.id
    @property
    def board_name(self) -> str: return self.label
    @property
    def board_type(self) -> str: return "kanban"
    @property
    def project_key(self) -> Optional[str]: return self.project
    @property
    def project_name(self) -> Optional[str]: return self.project
    @property
    def url(self) -> str: return self.base_url or f"connector://{self.kind}/{self.id}"


class Connector(Protocol):
    def fetch(self, cfg: ConnectorConfig, token: Optional[str], lookback_days: int) -> List[WorkItem]: ...
    def test(self, cfg: ConnectorConfig, token: Optional[str]) -> Dict[str, Any]: ...


class ConnectorRegistry:
    """Configured connectors, persisted as JSON; tokens encrypted with the installation's SecretBox."""

    def __init__(self, store: JsonStore, box: Optional[SecretBox], import_dir: Path) -> None:
        self._store = store
        self._box = box
        self._import_dir = Path(import_dir)
        self._lock = threading.RLock()
        self._items: List[ConnectorConfig] = []
        data = store.read() or {}
        for raw in data.get("connectors", []):
            raw = {k: v for k, v in raw.items() if k in ConnectorConfig.__dataclass_fields__}
            self._items.append(ConnectorConfig(**raw))

    def _save(self) -> None:
        self._store.write({"connectors": [asdict(c) for c in self._items]})

    def list(self) -> List[ConnectorConfig]:
        return list(self._items)

    def enabled(self) -> List[ConnectorConfig]:
        return [c for c in self._items if c.enabled]

    def get(self, cid: str) -> ConnectorConfig:
        for c in self._items:
            if c.id == cid:
                return c
        raise NotFoundError(f"Connector {cid} not found")

    def add(self, kind: str, label: Optional[str], *, base_url: Optional[str] = None, project: Optional[str] = None,
            query: Optional[str] = None, token: Optional[str] = None, token_env: Optional[str] = None,
            people: Optional[List[str]] = None, owner_id: Optional[str] = None, enabled: bool = True) -> ConnectorConfig:
        if kind not in KINDS:
            raise ValidationFailedError(f"kind must be one of {', '.join(sorted(KINDS))}")
        spec = next(c for c in CATALOG if c["kind"] == kind)
        given = {"base_url": base_url, "project": project, "token": token or token_env}
        for f in spec["fields"]:
            if f.get("required") and not given.get(f["name"]):
                raise ValidationFailedError(f"{f['label']} is required")
        with self._lock:
            cfg = ConnectorConfig(id=uuid.uuid4().hex[:8], kind=kind, label=label or spec["label"], enabled=enabled,
                                  base_url=(base_url or "").rstrip("/") or None, project=project, query=query or None,
                                  token_enc=self._box.encrypt(token) if (token and self._box) else None, token_env=token_env,
                                  people=[p for p in (people or []) if p], owner_id=owner_id)
            self._items.append(cfg)
            self._save()
        return cfg

    def update(self, cid: str, **changes: Any) -> ConnectorConfig:
        with self._lock:
            cfg = self.get(cid)
            if "token" in changes:
                tok = changes.pop("token")
                if tok:
                    cfg.token_enc = self._box.encrypt(tok) if self._box else None
            for k, v in changes.items():
                if v is not None and k in ConnectorConfig.__dataclass_fields__ and k not in ("id", "kind", "token_enc"):
                    setattr(cfg, k, v.rstrip("/") if k == "base_url" and isinstance(v, str) else v)
            self._save()
        return cfg

    def remove(self, cid: str) -> None:
        with self._lock:
            cfg = self.get(cid)
            self._items = [c for c in self._items if c.id != cid]
            self._save()
            p = self.import_path(cfg)
            if p.exists():
                p.unlink()

    def record_sync(self, cid: str, items: int, error: Optional[str] = None) -> None:
        with self._lock:
            cfg = self.get(cid)
            cfg.last_sync = datetime.now().isoformat(timespec="seconds")
            cfg.last_sync_items = items
            cfg.last_error = error
            self._save()

    def record_test(self, cid: str, ok: bool, error: Optional[str] = None) -> None:
        with self._lock:
            cfg = self.get(cid)
            cfg.last_test = datetime.now().isoformat(timespec="seconds")
            cfg.last_test_ok = ok
            cfg.last_error = error
            self._save()

    def token(self, cfg: ConnectorConfig) -> Optional[str]:
        return cfg.token(self._box)

    def import_path(self, cfg: ConnectorConfig) -> Path:
        return self._import_dir / f"{cfg.id}.json"


__all__ = ["CATALOG", "VIA_IMPORT", "KINDS", "WorkItem", "to_issue", "ConnectorConfig", "Connector", "ConnectorRegistry"]
