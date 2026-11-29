"""Generic file import: any tracker's CSV / JSON export mapped onto WorkItem columns.

Column names are matched case-insensitively against a list of synonyms per canonical field, so exports from
GitLab, Linear, Asana, monday.com, ClickUp, Trello, ServiceNow, Rally or Shortcut usually map without any manual
mapping. Optional ``status_history`` accepts ``"2026-01-03 In Progress; 2026-01-10 Done"`` style values.
"""
from __future__ import annotations

import csv
import io
import json
import re
from datetime import date, datetime
from typing import Any, Dict, Iterable, List, Optional, Tuple

from app.core.exceptions import ValidationFailedError
from app.services.connectors import WorkItem

SYNONYMS: Dict[str, Tuple[str, ...]] = {
    "key": ("key", "id", "issue key", "issue id", "identifier", "number", "ticket", "ticket id", "work item id", "task id", "card id", "item id", "iid"),
    "title": ("title", "summary", "name", "subject", "short description", "task name", "card name", "issue"),
    "status": ("status", "state", "column", "list", "stage", "workflow state", "group"),
    "assignee": ("assignee", "assigned to", "owner", "assignees", "member", "members", "responsible", "person"),
    "item_type": ("type", "issue type", "work item type", "kind", "category"),
    "created": ("created", "created at", "created date", "creation date", "opened", "opened at", "start date", "date created"),
    "updated": ("updated", "updated at", "last updated", "modified", "changed date", "last modified", "date updated"),
    "resolved": ("resolved", "resolved at", "closed", "closed at", "completed", "completed at", "done date", "resolution date", "finished"),
    "due": ("due", "due date", "target date", "deadline", "end date", "planned end", "timeline end"),
    "url": ("url", "link", "web url", "html url", "permalink"),
    "project": ("project", "team", "board", "space", "workspace", "repository", "product", "application"),
    "sprint": ("sprint", "iteration", "cycle", "milestone", "release", "fix version"),
    "sprint_end": ("sprint end", "iteration end", "cycle end", "milestone due"),
    "parent_key": ("parent", "parent id", "parent key", "epic", "epic id", "epic link", "initiative", "feature"),
    "parent_title": ("parent title", "parent name", "epic name", "epic title", "parent summary"),
    "labels": ("labels", "tags", "label", "tag", "components"),
    "story_points": ("story points", "points", "estimate", "effort", "size", "sp"),
    "description": ("description", "details", "notes", "body"),
    "status_history": ("status history", "history", "transitions"),
}
_DATE_FORMATS = ("%Y-%m-%d", "%Y-%m-%dT%H:%M:%S", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M", "%d/%m/%Y", "%m/%d/%Y", "%d-%m-%Y", "%d %b %Y", "%b %d, %Y", "%d/%b/%y", "%d/%b/%Y %I:%M %p")


def _norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", str(s).lower()).strip()


def infer_mapping(headers: Iterable[str]) -> Dict[str, str]:
    """canonical field -> source column, by synonym (exact match first, then prefix)."""
    heads = {h: _norm(h) for h in headers}
    out: Dict[str, str] = {}
    for canon, syns in SYNONYMS.items():
        for h, n in heads.items():
            if n in syns and h not in out.values():
                out[canon] = h
                break
        else:
            for h, n in heads.items():
                if any(n.startswith(sy) for sy in syns) and h not in out.values():
                    out[canon] = h
                    break
    return out


def _ts(v: Any) -> Optional[datetime]:
    if v in (None, ""):
        return None
    if isinstance(v, (int, float)):
        try:
            return datetime.fromtimestamp(v / (1000 if v > 1e11 else 1))
        except (ValueError, OSError):
            return None
    s = str(v).strip()
    try:
        return datetime.fromisoformat(s.replace("Z", "+00:00")).replace(tzinfo=None)
    except ValueError:
        pass
    for fmt in _DATE_FORMATS:
        try:
            return datetime.strptime(s, fmt)
        except ValueError:
            continue
    return None


def _d(v: Any) -> Optional[date]:
    t = _ts(v)
    return t.date() if t else None


def _list(v: Any) -> List[str]:
    if v in (None, ""):
        return []
    if isinstance(v, list):
        return [str(x.get("name") if isinstance(x, dict) else x).strip() for x in v if x not in (None, "")]
    return [p.strip() for p in re.split(r"[;,|]", str(v)) if p.strip()]


def _person(v: Any) -> Optional[str]:
    if isinstance(v, dict):
        return v.get("displayName") or v.get("name") or v.get("login") or v.get("email")
    if isinstance(v, list):
        return _person(v[0]) if v else None
    return str(v).strip() or None if v not in (None, "") else None


def parse_history(v: Any) -> List[Tuple[datetime, str]]:
    """'2026-01-03 In Progress; 2026-01-10 Done' or a JSON list of {date,status} -> transitions."""
    if not v:
        return []
    if isinstance(v, list):
        out = [(_ts(x.get("date") or x.get("when") or x.get("at")), x.get("status") or x.get("to")) for x in v if isinstance(x, dict)]
        return [(t, s) for t, s in out if t and s]
    out = []
    for part in re.split(r"[;|\n]", str(v)):
        part = part.strip()
        if not part:
            continue
        m = re.match(r"^(\S+(?:\s\d{1,2}:\d{2}(?::\d{2})?)?)\s+(.+)$", part)
        if not m:
            continue
        t = _ts(m.group(1))
        if t:
            out.append((t, m.group(2).strip()))
    return out


def read_rows(content: bytes, filename: str = "") -> List[Dict[str, Any]]:
    """CSV (any common delimiter) or JSON (array, or object with items/issues/data/value)."""
    text = content.decode("utf-8-sig", errors="replace")
    if filename.lower().endswith(".json") or text.lstrip()[:1] in "[{":
        try:
            data = json.loads(text)
        except json.JSONDecodeError as exc:
            raise ValidationFailedError(f"JSON could not be parsed: {exc.msg}")
        if isinstance(data, dict):
            for k in ("items", "issues", "data", "value", "results", "work_items", "tasks", "cards"):
                if isinstance(data.get(k), list):
                    data = data[k]
                    break
            else:
                raise ValidationFailedError("JSON must be an array of items or an object with an 'items' array")
        rows = [r for r in data if isinstance(r, dict)]
        # flatten one level of 'fields' (Jira / ADO style exports)
        return [{**{k: v for k, v in r.items() if k != "fields"}, **(r.get("fields") or {})} for r in rows]
    try:
        dialect = csv.Sniffer().sniff(text[:4096], delimiters=",;\t|")
    except csv.Error:
        dialect = csv.excel
    reader = csv.DictReader(io.StringIO(text), dialect=dialect)
    return [dict(r) for r in reader if any((v or "").strip() for v in r.values() if isinstance(v, str))]


def to_work_items(rows: List[Dict[str, Any]], project: str, mapping: Optional[Dict[str, str]] = None, source_label: str = "import") -> Tuple[List[WorkItem], Dict[str, str], List[str]]:
    """Map rows to WorkItems. Returns (items, mapping used, warnings)."""
    if not rows:
        return [], {}, ["The file has no rows"]
    headers = list(rows[0].keys())
    m = infer_mapping(headers)
    m.update({k: v for k, v in (mapping or {}).items() if v})
    warnings: List[str] = []
    for req in ("key", "title", "status"):
        if req not in m:
            warnings.append(f"No column found for '{req}' - map it explicitly")
    if "key" not in m or "status" not in m:
        raise ValidationFailedError("; ".join(warnings))
    g = lambda r, k: r.get(m[k]) if k in m else None  # noqa: E731
    items: List[WorkItem] = []
    prefix = re.sub(r"[^A-Z0-9]", "", project.upper())[:6] or "IMP"
    for i, r in enumerate(rows, start=1):
        key = str(g(r, "key") or "").strip() or f"{prefix}-{i}"
        if key.isdigit():
            key = f"{prefix}-{key}"
        status = str(g(r, "status") or "").strip() or None
        created, updated, resolved = _ts(g(r, "created")), _ts(g(r, "updated")), _ts(g(r, "resolved"))
        history = parse_history(g(r, "status_history"))
        if not history:
            if created:
                history.append((created, "Open" if (resolved or updated) and status not in (None, "Open") else (status or "Open")))
            if resolved and status:
                history.append((resolved, status))
            elif updated and status and (not history or history[-1][1] != status):
                history.append((updated, status))
        pts = g(r, "story_points")
        try:
            pts_f = float(pts) if pts not in (None, "") else None
        except (TypeError, ValueError):
            pts_f = None
        items.append(WorkItem(
            key=key, title=(str(g(r, "title") or "").strip() or None), status=status, assignee=_person(g(r, "assignee")),
            item_type=(str(g(r, "item_type") or "").strip() or None), created=created, updated=updated or created, resolved=resolved,
            due=_d(g(r, "due")), url=(str(g(r, "url") or "").strip() or None), project=(str(g(r, "project") or "").strip() or project),
            sprint=(str(g(r, "sprint") or "").strip() or None), sprint_end=_d(g(r, "sprint_end")),
            parent_key=(str(g(r, "parent_key") or "").strip() or None), parent_title=(str(g(r, "parent_title") or "").strip() or None),
            labels=_list(g(r, "labels")), components=[], story_points=pts_f,
            description=(str(g(r, "description") or "").strip()[:300] or None), history=history,
        ))
    if not any(w.created for w in items):
        warnings.append("No 'created' dates found - flow and cycle-time charts will be limited")
    return items, m, warnings
