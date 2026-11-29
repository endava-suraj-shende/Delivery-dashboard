"""Loads every enabled non-Jira connector through the Jira analytics pipeline."""
from __future__ import annotations

import json
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

from app.core.exceptions import AppError, ValidationFailedError
from app.core.logging import get_logger
from app.processors.template_parser import ParsedReport
from app.services.connectors import CATALOG, VIA_IMPORT, ConnectorConfig, ConnectorRegistry, WorkItem, to_issue
from app.services.connectors.azure_devops import AzureDevOpsConnector
from app.services.connectors.generic_import import read_rows, to_work_items
from app.services.connectors.github_issues import GitHubIssuesConnector

log = get_logger("connectors")

# field map handed to the Jira pipeline so sprint / points come from the connector fields written by to_issue()
FIELD_MAP: Dict[str, List[str]] = {"sprint": ["connector_sprint"], "story_points": ["connector_points"]}


class ConnectorService:
    def __init__(self, registry: ConnectorRegistry, jira_source: Any, lookback_days: int = 180) -> None:
        self.registry = registry
        self.jira_source = jira_source
        self.lookback_days = lookback_days
        self._native = {"azure_devops": AzureDevOpsConnector(), "github_issues": GitHubIssuesConnector()}

    # ------------------------------------------------------------------ catalogue / status
    def catalog(self) -> Dict[str, Any]:
        return {"kinds": CATALOG, "via_import": VIA_IMPORT}

    def status(self) -> Dict[str, Any]:
        return {"items": [c.to_dict() for c in self.registry.list()], "enabled": len(self.registry.enabled())}

    # ------------------------------------------------------------------ test / import
    def test(self, cid: str) -> Dict[str, Any]:
        cfg = self.registry.get(cid)
        if cfg.kind == "import":
            p = self.registry.import_path(cfg)
            ok = p.exists()
            self.registry.record_test(cid, ok, None if ok else "No file imported yet")
            return {"ok": ok, "rows": cfg.import_rows}
        try:
            res = self._native[cfg.kind].test(cfg, self.registry.token(cfg))
            self.registry.record_test(cid, True)
            return res
        except AppError as exc:
            self.registry.record_test(cid, False, exc.message)
            return {"ok": False, "error": exc.message}
        except Exception as exc:  # network etc.
            self.registry.record_test(cid, False, str(exc))
            return {"ok": False, "error": str(exc)}

    def import_file(self, cid: str, content: bytes, filename: str, mapping: Optional[Dict[str, str]] = None) -> Dict[str, Any]:
        cfg = self.registry.get(cid)
        if cfg.kind != "import":
            raise ValidationFailedError("Only file-import connectors accept uploads")
        rows = read_rows(content, filename)
        items, used, warnings = to_work_items(rows, cfg.project or cfg.label, mapping or cfg.mapping or None)
        p = self.registry.import_path(cfg)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(json.dumps({"saved_at": datetime.now().isoformat(timespec="seconds"), "filename": filename, "mapping": used,
                                 "issues": [to_issue(w) for w in items]}, default=str), encoding="utf-8")
        self.registry.update(cid, import_rows=len(items), mapping=used)
        self.registry.record_sync(cid, len(items))
        return {"rows": len(items), "mapping": used, "warnings": warnings, "columns": list(rows[0].keys()) if rows else [],
                "sample": [{"key": w.key, "title": w.title, "status": w.status, "assignee": w.assignee} for w in items[:5]]}

    def preview(self, content: bytes, filename: str) -> Dict[str, Any]:
        rows = read_rows(content, filename)
        from app.services.connectors.generic_import import infer_mapping
        return {"columns": list(rows[0].keys()) if rows else [], "rows": len(rows), "mapping": infer_mapping(rows[0].keys()) if rows else {}}

    # ------------------------------------------------------------------ load
    def fetch_items(self, cfg: ConnectorConfig) -> List[Dict[str, Any]]:
        """Jira-shaped issues for one connector (native fetch, or the stored import)."""
        if cfg.kind == "import":
            p = self.registry.import_path(cfg)
            if not p.exists():
                return []
            return json.loads(p.read_text(encoding="utf-8")).get("issues", [])
        items: List[WorkItem] = self._native[cfg.kind].fetch(cfg, self.registry.token(cfg), self.lookback_days)
        return [to_issue(w) for w in items]

    def load(self, stats: Any) -> List[ParsedReport]:
        """Append reports for every enabled connector; errors are recorded per connector, never raised."""
        reports: List[ParsedReport] = []
        for cfg in self.registry.enabled():
            try:
                issues = self.fetch_items(cfg)
                board_reports = self.jira_source._build_reports(cfg, issues, FIELD_MAP, {}, stats)
                reports.extend(board_reports)
                stats.boards += 1
                stats.issues += len(issues)
                stats.activities += sum(len(r.work_items) for r in board_reports)
                stats.releases += sum(len(r.releases) for r in board_reports)
                self.registry.record_sync(cfg.id, len(issues))
                log.info("Connector %s (%s): %d items -> %d reports", cfg.label, cfg.kind, len(issues), len(board_reports))
            except AppError as exc:
                stats.errors.append({"scope": cfg.label, "error": exc.message})
                self.registry.record_sync(cfg.id, 0, exc.message)
                log.warning("Connector %s failed: %s", cfg.label, exc.message)
            except Exception as exc:  # network / parsing - keep the rest of the load alive
                stats.errors.append({"scope": cfg.label, "error": str(exc)})
                self.registry.record_sync(cfg.id, 0, str(exc))
                log.exception("Connector %s failed", cfg.label)
        return reports
