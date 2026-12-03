"""
ClipForge AI - Cloudflare R2 S3-Compatible Storage & Retention Service
Handles private presigned PUT/GET URLs, server-side metadata verification,
worker upload/download, and idempotent plan-based retention cleanup.
"""

import logging
import re
import uuid
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any, Optional

import boto3
from botocore.config import Config
from botocore.exceptions import ClientError
from fastapi import HTTPException, status

from app.config import settings

logger = logging.getLogger("clipforge.r2")

ALLOWED_VIDEO_MIMES = {
    "video/mp4",
    "video/quicktime",
    "video/x-matroska",
    "video/webm",
    "video/x-msvideo",
    "video/x-m4v",
    "application/octet-stream",
}


def is_r2_configured() -> bool:
    has_endpoint = bool(settings.R2_ENDPOINT or settings.R2_ACCOUNT_ID)
    return bool(
        has_endpoint
        and settings.R2_ACCESS_KEY_ID
        and settings.R2_SECRET_ACCESS_KEY
        and settings.R2_BUCKET_NAME
    )


def get_r2_endpoint() -> str:
    if settings.R2_ENDPOINT:
        return settings.R2_ENDPOINT.rstrip("/")
    return f"https://{settings.R2_ACCOUNT_ID}.r2.cloudflarestorage.com"


def get_r2_client():
    if not is_r2_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Cloudflare R2 storage is not configured on this server.",
        )
    return boto3.client(
        "s3",
        endpoint_url=get_r2_endpoint(),
        aws_access_key_id=settings.R2_ACCESS_KEY_ID,
        aws_secret_access_key=settings.R2_SECRET_ACCESS_KEY,
        region_name="auto",
        config=Config(signature_version="s3v4"),
    )


def sanitize_filename(filename: str) -> str:
    base = Path(filename or "video.mp4").name
    clean = re.sub(r"[^A-Za-z0-9._-]", "_", base)
    return clean[:120] or "video.mp4"


def build_user_object_key(user_id: str, job_id: str, filename: str, kind: str = "source") -> str:
    safe_user = re.sub(r"[^A-Za-z0-9_-]", "", str(user_id))
    safe_job = re.sub(r"[^A-Za-z0-9_-]", "", str(job_id))
    safe_kind = "clips" if kind == "clips" else "source"
    return f"users/{safe_user}/{safe_kind}/{safe_job}/{sanitize_filename(filename)}"


def validate_upload_request(filename: str, content_type: str, size_bytes: int) -> None:
    ext = Path(filename or "").suffix.lower()
    if ext not in settings.ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported extension '{ext}'. Allowed: {', '.join(settings.ALLOWED_EXTENSIONS)}",
        )
    mime = (content_type or "").split(";")[0].strip().lower()
    if mime and mime not in ALLOWED_VIDEO_MIMES:
        raise HTTPException(status_code=400, detail=f"Unsupported MIME type '{mime}'.")
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if size_bytes <= 0 or size_bytes > max_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"File size must be between 1 byte and {settings.MAX_UPLOAD_SIZE_MB} MB.",
        )


def generate_presigned_put_url(object_key: str, content_type: str, ttl: Optional[int] = None) -> str:
    client = get_r2_client()
    return client.generate_presigned_url(
        "put_object",
        Params={
            "Bucket": settings.R2_BUCKET_NAME,
            "Key": object_key,
            "ContentType": content_type or "video/mp4",
        },
        ExpiresIn=ttl or settings.R2_PRESIGN_UPLOAD_TTL_SECONDS,
    )


def generate_presigned_get_url(object_key: str, download_filename: Optional[str] = None, ttl: Optional[int] = None) -> str:
    client = get_r2_client()
    params: dict[str, Any] = {
        "Bucket": settings.R2_BUCKET_NAME,
        "Key": object_key,
    }
    if download_filename:
        params["ResponseContentDisposition"] = f'attachment; filename="{sanitize_filename(download_filename)}"'
    return client.generate_presigned_url(
        "get_object",
        Params=params,
        ExpiresIn=ttl or settings.R2_PRESIGN_DOWNLOAD_TTL_SECONDS,
    )


def head_r2_object(object_key: str) -> dict[str, Any]:
    client = get_r2_client()
    try:
        resp = client.head_object(Bucket=settings.R2_BUCKET_NAME, Key=object_key)
        return {
            "exists": True,
            "size_bytes": int(resp.get("ContentLength") or 0),
            "content_type": resp.get("ContentType") or "application/octet-stream",
            "etag": resp.get("ETag", "").strip('"'),
        }
    except ClientError as e:
        code = e.response.get("Error", {}).get("Code", "")
        if code in ("404", "NoSuchKey", "NotFound"):
            return {"exists": False, "size_bytes": 0}
        raise


def upload_file_to_r2(local_path: Path, object_key: str, content_type: str = "video/mp4") -> int:
    client = get_r2_client()
    size_bytes = local_path.stat().st_size
    client.upload_file(
        str(local_path),
        settings.R2_BUCKET_NAME,
        object_key,
        ExtraArgs={"ContentType": content_type},
    )
    return size_bytes


def download_file_from_r2(object_key: str, local_path: Path) -> Path:
    client = get_r2_client()
    local_path.parent.mkdir(parents=True, exist_ok=True)
    client.download_file(settings.R2_BUCKET_NAME, object_key, str(local_path))
    return local_path


def delete_r2_object(object_key: str) -> bool:
    client = get_r2_client()
    client.delete_object(Bucket=settings.R2_BUCKET_NAME, Key=object_key)
    return True


def run_retention_cleanup(db: Any, r2_delete_fn=None) -> dict[str, Any]:
    """
    Idempotently deletes expired storage_objects from R2 first, then updates DB records.
    Skips objects tied to active processing reservations.
    """
    deleter = r2_delete_fn or (delete_r2_object if is_r2_configured() else None)
    rows = db.execute(
        """
        SELECT so.*
        FROM storage_objects so
        WHERE so.status = 'active'
          AND so.expires_at IS NOT NULL
          AND datetime(so.expires_at) <= datetime('now')
          AND NOT EXISTS (
              SELECT 1 FROM processing_reservations pr
              WHERE pr.project_id = so.project_id AND pr.status = 'reserved'
          )
        ORDER BY so.expires_at ASC
        LIMIT 100
        """
    ).fetchall()

    scanned = len(rows)
    deleted = 0
    bytes_freed = 0
    errors = 0

    for r in rows:
        obj = dict(r)
        if deleter is None:
            continue
        try:
            deleter(obj["object_key"])
            cur = db.execute(
                "UPDATE storage_objects SET status = 'deleted', deleted_at = CURRENT_TIMESTAMP, last_error = NULL WHERE id = ? AND status = 'active'",
                (obj["id"],),
            )
            if cur.rowcount > 0:
                deleted += 1
                bytes_freed += int(obj.get("size_bytes") or 0)
        except Exception as exc:
            errors += 1
            db.execute(
                "UPDATE storage_objects SET delete_attempts = delete_attempts + 1, last_error = ? WHERE id = ?",
                (str(exc)[:250], obj["id"]),
            )

    # Also mark abandoned pending upload_sessions older than 24h as expired
    db.execute(
        "UPDATE upload_sessions SET status = 'expired' WHERE status = 'pending' AND datetime(expires_at) <= datetime('now')"
    )

    cleanup_id = f"cln_{uuid.uuid4().hex[:14]}"
    db.execute(
        """
        INSERT INTO cleanup_jobs (id, objects_scanned, objects_deleted, bytes_freed, errors_count, status)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (cleanup_id, scanned, deleted, bytes_freed, errors, "completed" if errors == 0 else "completed_with_errors"),
    )
    return {
        "cleanup_id": cleanup_id,
        "objects_scanned": scanned,
        "objects_deleted": deleted,
        "bytes_freed": bytes_freed,
        "errors_count": errors,
    }
