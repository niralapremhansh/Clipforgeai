"""
ClipForge AI - Project Management & Video Upload Router
Strict multi-user isolation on all project operations.
"""

import os
import shutil
import uuid
from pathlib import Path
from typing import Any, Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from pydantic import BaseModel, Field
from app.auth import get_current_user
from app.config import DATA_DIR, settings
from app.database import get_db, row_to_dict
from app.services.rate_limiter import check_rate_limit
from app.services.video_probe import probe_video
from app.services.url_importer import download_video_from_url

router = APIRouter(prefix="/projects", tags=["Projects"])

class ImportUrlRequest(BaseModel):
    url: str = Field(..., description="External media URL to import")
    title: Optional[str] = Field(None, max_length=120)
    description: Optional[str] = Field(None, max_length=500)
    auto_transcribe: Optional[bool] = True
    language: Optional[str] = None
    speed_mode: Optional[str] = "balanced"

@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_video(
    file: UploadFile = File(...),
    title: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    auto_transcribe: bool = Form(True),
    language: Optional[str] = Form(None),
    speed_mode: str = Form("balanced"),
    current_user: dict[str, Any] = Depends(get_current_user)
):
    """
    Accepts video upload, validates format and size, probes video metadata with ffprobe,
    and initializes project record.
    """
    check_rate_limit(f"upload:{current_user['id']}", max_attempts=10, window_seconds=600)
    filename = file.filename or "video.mp4"
    ext = Path(filename).suffix.lower()
    if ext not in settings.ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported format '{ext}'. Supported: {', '.join(settings.ALLOWED_EXTENSIONS)}"
        )

    project_id = str(uuid.uuid4())
    safe_filename = f"{project_id}_{Path(filename).name}"
    user_upload_dir = settings.UPLOAD_PATH / current_user["id"]
    user_upload_dir.mkdir(parents=True, exist_ok=True)
    destination_path = user_upload_dir / safe_filename

    # Save uploaded chunks to disk
    bytes_written = 0
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    with open(destination_path, "wb") as out_file:
        while chunk := await file.read(1024 * 1024):  # 1MB chunks
            bytes_written += len(chunk)
            if bytes_written > max_bytes:
                destination_path.unlink(missing_ok=True)
                raise HTTPException(
                    status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                    detail=f"File exceeds maximum upload limit of {settings.MAX_UPLOAD_SIZE_MB}MB"
                )
            out_file.write(chunk)

    # Probe technical metadata
    try:
        meta = probe_video(destination_path)
    except Exception as e:
        destination_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Failed to analyze video with ffprobe: {str(e)}"
        )

    project_title = title.strip() if title else Path(filename).stem.replace("_", " ").title()
    initial_status = "transcribing" if auto_transcribe else "uploaded"

    with get_db() as db:
        from app.services.quota_service import enforce_upload_quota, reserve_processing_credits, resolve_plan_details
        try:
            enforce_upload_quota(
                db,
                current_user,
                added_bytes=int(meta.get("size_bytes") or bytes_written or 0),
                added_minutes=float(meta.get("duration_seconds") or 0) / 60.0,
            )
            plan_info = resolve_plan_details(current_user, db=db)
            retention_days = int(plan_info.get("retention_days") or 1)
            credits_reserved = 0
            if auto_transcribe:
                res = reserve_processing_credits(
                    db,
                    current_user,
                    job_id=f"transcribe:{project_id}",
                    duration_seconds=float(meta.get("duration_seconds") or 60.0),
                    project_id=project_id,
                )
                credits_reserved = int(res.get("credits_reserved") or 0)
        except HTTPException:
            destination_path.unlink(missing_ok=True)
            raise

        db.execute("""
            INSERT INTO projects (
                id, user_id, title, description, original_filename, file_path,
                file_size_bytes, duration_seconds, width, height, fps,
                video_codec, audio_codec, status, expires_at, processing_credits_reserved
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?), ?);
        """, (
            project_id, current_user["id"], project_title, description, filename,
            str(destination_path), meta["size_bytes"], meta["duration_seconds"],
            meta["width"], meta["height"], meta["fps"],
            meta["video_codec"], meta["audio_codec"], initial_status,
            f"+{retention_days} days", credits_reserved
        ))

        proj_row = db.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()

    if auto_transcribe:
        import threading
        from app.routers.transcription import run_transcription_background
        clean_lang = None if not language or language.lower() in ("auto", "none") else language.strip().lower()
        t = threading.Thread(
            target=run_transcription_background,
            args=(project_id, str(destination_path), current_user["id"], clean_lang, speed_mode),
            daemon=True
        )
        t.start()

    return dict(proj_row)

@router.post("/import-url", status_code=status.HTTP_201_CREATED)
async def import_video_url(
    req: ImportUrlRequest,
    current_user: dict[str, Any] = Depends(get_current_user)
):
    """
    Imports a video file from an external URL with SSRF protection,
    probes media with ffprobe, and initializes project.
    """
    check_rate_limit(f"import:{current_user['id']}", max_attempts=10, window_seconds=600)

    # Pre-check user quota before spending time downloading external videos
    with get_db() as db:
        from app.services.quota_service import enforce_upload_quota
        enforce_upload_quota(db, current_user, added_bytes=0, added_minutes=0.0)

    project_id = str(uuid.uuid4())
    safe_filename = f"{project_id}_imported.mp4"
    user_upload_dir = settings.UPLOAD_PATH / current_user["id"]
    user_upload_dir.mkdir(parents=True, exist_ok=True)
    destination_path = user_upload_dir / safe_filename

    try:
        bytes_written = await download_video_from_url(
            url=req.url,
            output_path=destination_path,
            max_size_bytes=settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
        )
    except ValueError as e:
        destination_path.unlink(missing_ok=True)
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    except Exception as e:
        destination_path.unlink(missing_ok=True)
        err_msg = str(e)
        if "Private video" in err_msg:
            detail = "This video is private. Please ensure the video visibility is set to Public or Unlisted."
        elif "Video unavailable" in err_msg:
            detail = "The video is unavailable or was removed. Please check the URL."
        elif "Sign in to confirm" in err_msg or "bot" in err_msg.lower():
            detail = "YouTube bot protection triggered. Please export and upload cookies.txt using the button below to bypass bot detection."
        elif "Unsupported URL" in err_msg:
            detail = "This video platform or URL format is not supported. Please check the link."
        else:
            detail = f"Failed to download video: {err_msg}"
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=detail)

    try:
        meta = probe_video(destination_path)
    except Exception as e:
        destination_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Video validation failed: {e}"
        )

    project_title = req.title or f"Imported Video {project_id[:8]}"
    initial_status = "transcribing" if req.auto_transcribe else "ready"

    with get_db() as db:
        from app.services.quota_service import enforce_upload_quota, reserve_processing_credits, resolve_plan_details
        try:
            enforce_upload_quota(
                db,
                current_user,
                added_bytes=int(bytes_written or 0),
                added_minutes=float(meta.get("duration") or meta.get("duration_seconds") or 0) / 60.0,
            )
            plan_info = resolve_plan_details(current_user, db=db)
            retention_days = int(plan_info.get("retention_days") or 1)
            credits_reserved = 0
            if req.auto_transcribe:
                res = reserve_processing_credits(
                    db,
                    current_user,
                    job_id=f"transcribe:{project_id}",
                    duration_seconds=float(meta.get("duration") or meta.get("duration_seconds") or 60.0),
                    project_id=project_id,
                )
                credits_reserved = int(res.get("credits_reserved") or 0)
        except HTTPException:
            destination_path.unlink(missing_ok=True)
            raise

        db.execute(
            """
            INSERT INTO projects (
                id, user_id, title, description, original_filename,
                file_path, file_size_bytes, duration_seconds,
                width, height, fps, video_codec, audio_codec, status,
                expires_at, processing_credits_reserved
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?), ?)
            """,
            (
                project_id,
                current_user["id"],
                project_title,
                req.description or f"Imported from {req.url[:60]}",
                safe_filename,
                str(destination_path),
                bytes_written,
                meta["duration"],
                meta["width"],
                meta["height"],
                meta["fps"],
                meta["video_codec"],
                meta["audio_codec"],
                initial_status,
                f"+{retention_days} days",
                credits_reserved,
            )
        )

        proj_row = db.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()

    if req.auto_transcribe:
        import threading
        from app.routers.transcription import run_transcription_background
        clean_lang = None if not req.language or req.language.lower() in ("auto", "none") else req.language.strip().lower()
        t = threading.Thread(
            target=run_transcription_background,
            args=(project_id, str(destination_path), current_user["id"], clean_lang, req.speed_mode or "fast"),
            daemon=True
        )
        t.start()

    return dict(proj_row)

@router.get("/")
def list_projects(
    search: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    current_user: dict[str, Any] = Depends(get_current_user)
):
    """Lists projects owned by current user with search, filter, and pagination."""
    with get_db() as db:
        query = "SELECT * FROM projects WHERE user_id = ?"
        params: list[Any] = [current_user["id"]]

        if search:
            query += " AND (title LIKE ? OR description LIKE ?)"
            params.extend([f"%{search}%", f"%{search}%"])

        if status_filter:
            query += " AND status = ?"
            params.append(status_filter)

        query += " ORDER BY created_at DESC LIMIT ? OFFSET ?"
        params.extend([limit, offset])

        rows = db.execute(query, params).fetchall()
        
        # Get total count
        count_query = "SELECT COUNT(*) FROM projects WHERE user_id = ?"
        count_params: list[Any] = [current_user["id"]]
        if search:
            count_query += " AND (title LIKE ? OR description LIKE ?)"
            count_params.extend([f"%{search}%", f"%{search}%"])
        if status_filter:
            count_query += " AND status = ?"
            count_params.append(status_filter)

        total_count = db.execute(count_query, count_params).fetchone()[0]

        # Fetch clip counts for each project
        projects_data = []
        for r in rows:
            p = dict(r)
            clips_count = db.execute("SELECT COUNT(*) FROM clips WHERE project_id = ?", (p["id"],)).fetchone()[0]
            p["clips_count"] = clips_count
            projects_data.append(p)

        return {
            "total": total_count,
            "items": projects_data,
            "limit": limit,
            "offset": offset
        }

@router.get("/{project_id}")
def get_project(project_id: str, current_user: dict[str, Any] = Depends(get_current_user)):
    """Retrieves a single project ensuring cross-user isolation."""
    with get_db() as db:
        row = db.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

        project = dict(row)
        if project["user_id"] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied to this project")

        # Check transcript status
        trans_row = db.execute("SELECT id, language, created_at FROM transcripts WHERE project_id = ?", (project_id,)).fetchone()
        project["transcript"] = dict(trans_row) if trans_row else None

        # Check clips count
        clips_count = db.execute("SELECT COUNT(*) FROM clips WHERE project_id = ?", (project_id,)).fetchone()[0]
        project["clips_count"] = clips_count

        return project

@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(project_id: str, current_user: dict[str, Any] = Depends(get_current_user)):
    """Deletes project, its clips, transcripts, and cleans up disk files."""
    with get_db() as db:
        row = db.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

        project = dict(row)
        if project["user_id"] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied to this project")

        # Clean file from disk
        file_path = Path(project["file_path"])
        if file_path.exists():
            file_path.unlink(missing_ok=True)

        # Clean any rendered clips on disk
        clip_rows = db.execute("SELECT rendered_file_path FROM clips WHERE project_id = ?", (project_id,)).fetchall()
        for c in clip_rows:
            if c["rendered_file_path"]:
                Path(c["rendered_file_path"]).unlink(missing_ok=True)

        db.execute("DELETE FROM projects WHERE id = ?", (project_id,))
        return None

@router.post("/cookies")
async def upload_youtube_cookies(
    file: UploadFile = File(...),
    current_user: dict[str, Any] = Depends(get_current_user)
):
    """
    Uploads a Netscape-format cookies.txt to authenticate yt-dlp against YouTube bot challenges.
    """
    if not file.filename or not file.filename.endswith(".txt"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cookies file must be a .txt file (Netscape HTTP Cookie File format)."
        )

    settings.STORAGE_PATH.mkdir(parents=True, exist_ok=True)
    dest = settings.STORAGE_PATH / "cookies.txt"
    content = await file.read()
    with open(dest, "wb") as f:
        f.write(content)

    # Also persist encrypted in SQLite platform_settings so it survives any container swap
    try:
        from app.services.token_crypto import encrypt_token
        enc = encrypt_token(content.decode("utf-8", errors="replace"))
        with get_db() as db:
            db.execute(
                """
                INSERT INTO platform_settings (key, value, description, updated_at)
                VALUES ('youtube_cookies_txt', ?, 'Encrypted YouTube cookies.txt for yt-dlp', CURRENT_TIMESTAMP)
                ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP;
                """,
                (enc,),
            )
    except Exception:
        pass

    return {
        "message": "YouTube cookies.txt uploaded successfully!",
        "configured": True,
        "size_bytes": len(content)
    }

@router.get("/cookies/status")
def get_youtube_cookies_status(current_user: dict[str, Any] = Depends(get_current_user)):
    """Checks whether a YouTube cookies.txt file is currently installed."""
    cookie_candidates = [
        settings.STORAGE_PATH / "cookies.txt",
        DATA_DIR / "cookies.txt",
        Path("backend/storage/cookies.txt")
    ]
    existing = next((p for p in cookie_candidates if p.exists() and p.stat().st_size > 0), None)
    if existing is None:
        try:
            from app.services.token_crypto import decrypt_token
            with get_db() as db:
                row = db.execute("SELECT value FROM platform_settings WHERE key = 'youtube_cookies_txt'").fetchone()
            if row and row["value"]:
                raw = decrypt_token(row["value"])
                if raw:
                    settings.STORAGE_PATH.mkdir(parents=True, exist_ok=True)
                    dest = settings.STORAGE_PATH / "cookies.txt"
                    dest.write_text(raw, encoding="utf-8")
                    existing = dest
        except Exception:
            pass
    return {
        "configured": existing is not None,
        "path": str(existing) if existing else None,
        "size_bytes": existing.stat().st_size if existing else 0
    }

@router.delete("/cookies")
def remove_youtube_cookies(current_user: dict[str, Any] = Depends(get_current_user)):
    """Removes stored YouTube cookies.txt."""
    dest = settings.STORAGE_PATH / "cookies.txt"
    if dest.exists():
        dest.unlink(missing_ok=True)
    try:
        with get_db() as db:
            db.execute("DELETE FROM platform_settings WHERE key = 'youtube_cookies_txt'")
    except Exception:
        pass
    return {"message": "YouTube cookies.txt removed successfully.", "configured": False}
