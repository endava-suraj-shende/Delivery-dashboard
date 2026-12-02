"""Work-tracker connectors beyond Jira: Azure DevOps Boards, GitHub Issues and file imports (any tracker)."""
from __future__ import annotations

import json
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, File, Form, UploadFile
from pydantic import BaseModel, Field

from app.api.auth_deps import managers
from app.api.auth_deps import workspace as _ws
from app.core.exceptions import AppError, NotFoundError, ValidationFailedError
from app.db.models import ROLE_ADMIN, User
from app.services.container import Container

router = APIRouter(prefix="/connectors", tags=["Connectors"], dependencies=[Depends(managers)])

MAX_UPLOAD = 25 * 1024 * 1024


def _visible(c: Container, user: User):
    items = c.connectors.registry.list()
    return items if user.role == ROLE_ADMIN else [x for x in items if x.owner_id == user.id]


def _owned(c: Container, user: User, cid: str):
    cfg = c.connectors.registry.get(cid)
    if user.role == ROLE_ADMIN and not user.is_superuser and cfg.owner_id != user.id:
        raise AppError("Admins can view connectors but only superusers or the owner can change them")
    if user.role != ROLE_ADMIN and cfg.owner_id != user.id:
        raise NotFoundError(f"Connector '{cid}' not configured")
    return cfg


class ConnectorCreate(BaseModel):
    kind: str = Field(..., description="azure_devops | github_issues | import")
    label: Optional[str] = None
    enabled: bool = True
    base_url: Optional[str] = None
    project: Optional[str] = None
    query: Optional[str] = None
    token: Optional[str] = Field(None, description="Stored encrypted, never returned")
    token_env: Optional[str] = None
    people: Optional[List[str]] = None
    test: bool = True


class ConnectorUpdate(BaseModel):
    label: Optional[str] = None
    enabled: Optional[bool] = None
    base_url: Optional[str] = None
    project: Optional[str] = None
    query: Optional[str] = None
    token: Optional[str] = None
    token_env: Optional[str] = None
    people: Optional[List[str]] = None


@router.get("/catalog")
def catalog(c: Container = Depends(_ws)) -> Dict[str, Any]:
    return c.connectors.catalog()


@router.get("")
def list_connectors(user: User = Depends(managers), c: Container = Depends(_ws)) -> Dict[str, Any]:
    return {"items": [x.to_dict() for x in _visible(c, user)], "catalog": c.connectors.catalog()}


@router.post("")
def add_connector(body: ConnectorCreate, user: User = Depends(managers), c: Container = Depends(_ws)) -> Dict[str, Any]:
    cfg = c.connectors.registry.add(body.kind, body.label, base_url=body.base_url, project=body.project, query=body.query,
                                    token=body.token, token_env=body.token_env, people=body.people, owner_id=user.id, enabled=body.enabled)
    result: Dict[str, Any] = {"connector": cfg.to_dict()}
    if body.test and cfg.kind != "import":
        result["test"] = c.connectors.test(cfg.id)
        result["connector"] = c.connectors.registry.get(cfg.id).to_dict()
    return result


@router.put("/{cid}")
def update_connector(cid: str, body: ConnectorUpdate, user: User = Depends(managers), c: Container = Depends(_ws)) -> Dict[str, Any]:
    _owned(c, user, cid)
    cfg = c.connectors.registry.update(cid, **body.model_dump(exclude_unset=True))
    return {"connector": cfg.to_dict()}


@router.delete("/{cid}")
def delete_connector(cid: str, user: User = Depends(managers), c: Container = Depends(_ws)) -> Dict[str, Any]:
    _owned(c, user, cid)
    c.connectors.registry.remove(cid)
    return {"deleted": True}


@router.post("/{cid}/test")
def test_connector(cid: str, user: User = Depends(managers), c: Container = Depends(_ws)) -> Dict[str, Any]:
    _owned(c, user, cid)
    return c.connectors.test(cid)


@router.post("/preview")
async def preview_file(file: UploadFile = File(...), c: Container = Depends(_ws)) -> Dict[str, Any]:
    content = await file.read()
    if len(content) > MAX_UPLOAD:
        raise ValidationFailedError("File is larger than 25 MB")
    return c.connectors.preview(content, file.filename or "")


@router.post("/{cid}/import")
async def import_file(cid: str, file: UploadFile = File(...), mapping: Optional[str] = Form(None), reload: bool = Form(True),
                      user: User = Depends(managers), c: Container = Depends(_ws)) -> Dict[str, Any]:
    _owned(c, user, cid)
    content = await file.read()
    if len(content) > MAX_UPLOAD:
        raise ValidationFailedError("File is larger than 25 MB")
    try:
        mp = json.loads(mapping) if mapping else None
    except json.JSONDecodeError:
        raise ValidationFailedError("mapping must be a JSON object of field -> column")
    result = c.connectors.import_file(cid, content, file.filename or "", mp)
    if reload:
        c.data.load_all(force=True, reason=f"import: {file.filename}")
    return result


@router.post("/{cid}/sync")
def sync_connector(cid: str, user: User = Depends(managers), c: Container = Depends(_ws)) -> Dict[str, Any]:
    cfg = _owned(c, user, cid)
    status = c.data.load_all(force=True, reason=f"connector sync: {cfg.label}")
    return {"connector": c.connectors.registry.get(cid).to_dict(), "status": status}
