"""
ClipForge AI - Cloudflare R2 Presigned Upload, Direct Download & Storage Retention Router
"""

import uuid
from datetime import datetime, timedelta
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.auth import get_current_admin, get_current_user
from app.config import settings
from app.database import get_db
from app.services.quota_service import enforce_upload_quota, resolve_plan_details
from app.services.r2_storage import (
    build_user_object_key,
    generate_presigned_get_url,
    generate_presigned_put_url,
    head_r2_object,
    is_r2_configured,
    run_retention_cleanup,
    validate_upload_request,
)

router = APIRouter(prefix="/storage", tags=["Cloudflare R2 Storage"])


class PresignUploadRequest(BaseModel):
    filename: str = Field(..., min_length=1, max_length=200)
    content_type: str = Field(default="video/mp4")
    size_bytes: int = Field(..., gt=0)


class CompleteUploadRequest(BaseModel):
    session_id: str
    title: Optional[str] = None
    description: Optional[str] = None
    duration_seconds: Optional[float] = 0.0


@router.get("/status")
def get_r2_status():
    """Returns whether Cloudflare R2 object storage is configured (no secrets)."""
    return {
        "r2_configured": is_r2_configured(),
        "bucket": settings.R2_BUCKET_NAME or None,
        "presign_upload_ttl_seconds": settings.R2_PRESIGN_UPLOAD_TTL_SECONDS,
        "presign_download_ttl_seconds": settings.R2_PRESIGN_DOWNLOAD_TTL_SECONDS,
    }


@router.post("/presign-upload")
def create_presigned_upload(
    req: PresignUploadRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    """Validates user quota & file constraints, then returns a short-lived R2 presigned PUT URL."""
    validate_upload_request(req.filename, req.content_type, req.size_bytes)

    with get_db() as db:
        enforce_upload_quota(db, current_user, added_bytes=req.size_bytes, added_minutes=0.0)
        session_id = f"upl_{uuid.uuid4().hex[:16]}"
        object_key = build_user_object_key(current_user["id"], session_id, req.filename, kind="source")
        upload_url = generate_presigned_put_url(object_key, req.content_type)

        db.execute(
            """
            INSERT INTO upload_sessions (id, user_id, object_key, filename, mime_type, expected_size_bytes, status, expires_at)
            VALUES (?, ?, ?, ?, ?, ?, 'pending', datetime('now', '+30 minutes'))
            """,
            (session_id, current_user["id"], object_key, req.filename, req.content_type, req.size_bytes),
        )

    return {
        "session_id": session_id,
        "object_key": object_key,
        "upload_url": upload_url,
        "expires_in": settings.R2_PRESIGN_UPLOAD_TTL_SECONDS,
    }


@router.post("/complete-upload", status_code=status.HTTP_201_CREATED)
def complete_r2_upload(
    req: CompleteUploadRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    """Verifies object existence & size in R2 before creating a project & storage_object record."""
    with get_db() as db:
        sess = db.execute(
            "SELECT * FROM upload_sessions WHERE id = ? AND user_id = ?",
            (req.session_id, current_user["id"]),
        ).fetchone()
        if not sess:
            raise HTTPException(status_code=404, detail="Upload session not found")
        sess_d = dict(sess)
        if sess_d["status"] == "completed":
            raise HTTPException(status_code=409, detail="Upload session already completed")

        head = head_r2_object(sess_d["object_key"])
        if not head.get("exists"):
            raise HTTPException(status_code=400, detail="Uploaded object not found in R2 storage.")

        actual_size = int(head.get("size_bytes") or sess_d["expected_size_bytes"])
        enforce_upload_quota(db, current_user, added_bytes=actual_size, added_minutes=0.0)
        plan = resolve_plan_details(current_user, db=db)
        retention_days = int(plan.get("retention_days") or 1)

        project_id = str(uuid.uuid4())
        obj_id = f"obj_{uuid.uuid4().hex[:16]}"
        db.execute(
            """
            INSERT INTO projects (
                id, user_id, title, description, original_filename, file_path,
                file_size_bytes, duration_seconds, status, r2_object_key, storage_provider, expires_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'uploaded', ?, 'r2', datetime('now', ?))
            """,
            (
                project_id,
                current_user["id"],
                (req.title or sess_d["filename"]).strip(),
                req.description or "",
                sess_d["filename"],
                sess_d["object_key"],
                actual_size,
                float(req.duration_seconds or 0.0),
                sess_d["object_key"],
                f"+{retention_days} days",
            ),
        )
        db.execute(
            """
            INSERT INTO storage_objects (id, user_id, project_id, object_key, bucket, object_type, mime_type, size_bytes, status, expires_at)
            VALUES (?, ?, ?, ?, ?, 'source', ?, ?, 'active', datetime('now', ?))
            """,
            (
                obj_id,
                current_user["id"],
                project_id,
                sess_d["object_key"],
                settings.R2_BUCKET_NAME,
                head.get("content_type") or sess_d["mime_type"],
                actual_size,
                f"+{retention_days} days",
            ),
        )
        db.execute(
            "UPDATE upload_sessions SET status = 'completed', completed_at = CURRENT_TIMESTAMP WHERE id = ?",
            (req.session_id,),
        )

    return {
        "project_id": project_id,
        "storage_object_id": obj_id,
        "object_key": sess_d["object_key"],
        "size_bytes": actual_size,
        "retention_days": retention_days,
    }


@router.get("/objects")
def list_user_storage_objects(current_user: dict[str, Any] = Depends(get_current_user)):
    """Lists user's active stored files with server-calculated expiration timestamps."""
    with get_db() as db:
        rows = db.execute(
            """
            SELECT id, project_id, clip_id, object_type, mime_type, size_bytes, status, expires_at, created_at
            FROM storage_objects
            WHERE user_id = ? AND status = 'active'
            ORDER BY created_at DESC
            LIMIT 100
            """,
            (current_user["id"],),
        ).fetchall()
    return {"objects": [dict(r) for r in rows]}


@router.get("/download/{object_id}")
def get_signed_download_url(
    object_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    """Enforces strict ownership check and returns a short-lived R2 presigned GET URL."""
    with get_db() as db:
        row = db.execute("SELECT * FROM storage_objects WHERE id = ?", (object_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Storage object not found")
        obj = dict(row)
        if obj["user_id"] != current_user["id"] and current_user.get("role") != "admin":
            raise HTTPException(status_code=403, detail="Access denied")
        if obj["status"] != "active":
            raise HTTPException(status_code=410, detail="File has expired or been deleted")

    url = generate_presigned_get_url(obj["object_key"], download_filename=obj["object_key"].split("/")[-1])
    return {
        "download_url": url,
        "expires_in": settings.R2_PRESIGN_DOWNLOAD_TTL_SECONDS,
    }


@router.post("/cleanup")
def trigger_storage_cleanup(admin: dict[str, Any] = Depends(get_current_admin)):
    """Admin-only manual trigger for expired storage object cleanup."""
    with get_db() as db:
        return run_retention_cleanup(db)
