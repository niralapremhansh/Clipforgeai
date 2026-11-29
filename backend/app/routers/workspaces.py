"""
ClipForge AI - Workspaces & Team Collaboration Router
Provides multi-user workspace management, team invitations, role-based access,
and developer API key generation.
"""

import hashlib
import secrets
import uuid
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr, Field
from app.auth import get_current_user
from app.database import get_db

router = APIRouter(prefix="/workspaces", tags=["Workspaces & Teams"])

class CreateWorkspaceRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)

class InviteMemberRequest(BaseModel):
    email: str = Field(..., description="Email of team member to invite")
    role: str = Field("editor", pattern="^(admin|editor|viewer)$")

class CreateApiKeyRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=60)

@router.get("")
def list_workspaces(current_user: dict = Depends(get_current_user)):
    """Lists all workspaces owned by or shared with current user."""
    with get_db() as conn:
        rows = conn.execute(
            """
            SELECT w.id, w.name, w.created_at, 'owner' as role
            FROM workspaces w
            WHERE w.user_id = ?
            UNION
            SELECT w.id, w.name, w.created_at, wm.role
            FROM workspaces w
            JOIN workspace_members wm ON w.id = wm.workspace_id
            WHERE wm.invited_email = ?
            ORDER BY created_at DESC
            """,
            (current_user["id"], current_user["email"])
        ).fetchall()
        return [dict(r) for r in rows]

@router.post("", status_code=status.HTTP_201_CREATED)
def create_workspace(req: CreateWorkspaceRequest, current_user: dict = Depends(get_current_user)):
    """Creates a new workspace."""
    workspace_id = str(uuid.uuid4())
    with get_db() as conn:
        conn.execute(
            "INSERT INTO workspaces (id, user_id, name) VALUES (?, ?, ?)",
            (workspace_id, current_user["id"], req.name)
        )
        return {
            "id": workspace_id,
            "name": req.name,
            "owner_id": current_user["id"]
        }

@router.get("/{workspace_id}/members")
def list_workspace_members(workspace_id: str, current_user: dict = Depends(get_current_user)):
    """Lists members belonging to the specified workspace."""
    with get_db() as conn:
        # Tenancy check: user must own workspace or be an active member
        w = conn.execute("SELECT id, user_id, name FROM workspaces WHERE id = ?", (workspace_id,)).fetchone()
        if not w:
            raise HTTPException(status_code=404, detail="Workspace not found")

        is_owner = (w["user_id"] == current_user["id"])
        member = conn.execute(
            "SELECT id FROM workspace_members WHERE workspace_id = ? AND invited_email = ?",
            (workspace_id, current_user["email"])
        ).fetchone()

        if not is_owner and not member:
            raise HTTPException(status_code=403, detail="Access denied to this workspace")

        members = conn.execute(
            "SELECT id, role, invited_email, status, created_at FROM workspace_members WHERE workspace_id = ? ORDER BY created_at ASC",
            (workspace_id,)
        ).fetchall()
        return {
            "workspace_id": workspace_id,
            "workspace_name": w["name"],
            "is_owner": is_owner,
            "members": [dict(m) for m in members]
        }

@router.post("/{workspace_id}/invite", status_code=status.HTTP_201_CREATED)
def invite_workspace_member(workspace_id: str, req: InviteMemberRequest, current_user: dict = Depends(get_current_user)):
    """Invites a new member to the workspace."""
    with get_db() as conn:
        w = conn.execute("SELECT id, user_id FROM workspaces WHERE id = ?", (workspace_id,)).fetchone()
        if not w or w["user_id"] != current_user["id"]:
            raise HTTPException(status_code=403, detail="Only workspace owners can invite members")

        invite_id = str(uuid.uuid4())
        conn.execute(
            "INSERT INTO workspace_members (id, workspace_id, role, invited_email, status) VALUES (?, ?, ?, ?, 'active')",
            (invite_id, workspace_id, req.role, req.email.lower().strip())
        )
        return {
            "id": invite_id,
            "workspace_id": workspace_id,
            "email": req.email,
            "role": req.role,
            "status": "active"
        }

@router.get("/api-keys/list")
def list_api_keys(current_user: dict = Depends(get_current_user)):
    """Lists all active developer API keys for the current user."""
    with get_db() as conn:
        rows = conn.execute(
            "SELECT id, key_prefix, name, rate_limit_per_min, created_at, last_used_at FROM api_keys WHERE user_id = ? ORDER BY created_at DESC",
            (current_user["id"],)
        ).fetchall()
        return [dict(r) for r in rows]

@router.post("/api-keys/create", status_code=status.HTTP_201_CREATED)
def create_api_key(req: CreateApiKeyRequest, current_user: dict = Depends(get_current_user)):
    """Generates a secure API key for automated scripting & AI agents."""
    raw_key = f"clip_{secrets.token_urlsafe(32)}"
    key_prefix = raw_key[:10] + "..."
    key_hash = hashlib.sha256(raw_key.encode()).hexdigest()
    key_id = str(uuid.uuid4())

    with get_db() as conn:
        conn.execute(
            "INSERT INTO api_keys (id, user_id, key_prefix, key_hash, name) VALUES (?, ?, ?, ?, ?)",
            (key_id, current_user["id"], key_prefix, key_hash, req.name)
        )
        return {
            "id": key_id,
            "name": req.name,
            "key_prefix": key_prefix,
            "secret_api_key": raw_key,
            "message": "Copy this secret key immediately. It will not be shown again."
        }

@router.delete("/api-keys/{key_id}")
def revoke_api_key(key_id: str, current_user: dict = Depends(get_current_user)):
    """Revokes an API key."""
    with get_db() as conn:
        res = conn.execute(
            "DELETE FROM api_keys WHERE id = ? AND user_id = ?",
            (key_id, current_user["id"])
        )
        if res.rowcount == 0:
            raise HTTPException(status_code=404, detail="API key not found")
        return {"success": True, "message": "API key successfully revoked"}
