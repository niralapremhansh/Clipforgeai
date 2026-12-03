"""
ClipForge AI - Video Rendering & Export Router
Executes background rendering jobs, provides real-time progress,
serves MP4 video downloads, and generates bulk ZIP exports.
"""

import json
import logging
import uuid
import zipfile
from pathlib import Path
import threading
from typing import Any, Optional
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Response, Security, status
from fastapi.responses import FileResponse
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel
from app.auth import get_current_user, security, decode_access_token
from app.config import settings
from app.database import get_db, row_to_dict
from app.services.video_editor import render_clip

logger = logging.getLogger("clipforge.render")
router = APIRouter(prefix="/render", tags=["Rendering & Export"])

class RenderOptionsRequest(BaseModel):
    burn_subtitles: bool = True
    normalize_audio: bool = True
    trim_silence: bool = False
    volume_multiplier: float = 1.0
    auto_emojis: Optional[bool] = None
    display_mode: Optional[str] = None
    video_filter: Optional[str] = None
    playback_speed: Optional[float] = None
    progress_bar: Optional[bool] = None
    progress_bar_color: Optional[str] = None
    top_hook_banner: Optional[str] = None
    watermark_text: Optional[str] = None
    camera_animation: Optional[str] = None
    transition: Optional[str] = None
    face_keyframes: Optional[list[dict[str, Any]]] = None
    enable_stickers: Optional[bool] = None
    enable_broll: Optional[bool] = None
    enable_sfx: Optional[bool] = None
    sfx_volume: Optional[float] = None

class BatchExportRequest(BaseModel):
    clip_ids: list[str]
    quality: Optional[str] = "1080p"
    enhance: bool = True
    apply_template: bool = False
    aspect_ratio: Optional[str] = None
    framing_mode: Optional[str] = None
    burn_subtitles: Optional[bool] = None
    caption_style: Optional[dict[str, Any]] = None

_batch_jobs: dict[str, dict[str, Any]] = {}
_batch_jobs_lock = threading.Lock()

_active_render_locks: dict[str, threading.Lock] = {}
_render_master_lock = threading.Lock()

def get_clip_render_lock(clip_id: str) -> threading.Lock:
    """Returns or creates a per-clip thread lock to prevent duplicate concurrent FFmpeg renders."""
    with _render_master_lock:
        if clip_id not in _active_render_locks:
            _active_render_locks[clip_id] = threading.Lock()
        return _active_render_locks[clip_id]

def execute_render_job(clip_id: str, options: dict[str, Any]):
    """Background worker function executing the FFmpeg rendering pipeline."""
    lock = get_clip_render_lock(clip_id)
    with lock:
        try:
            with get_db() as db:
                row = db.execute("""
                    SELECT c.*, p.file_path AS source_video_path, u.subscription_tier, u.role
                    FROM clips c
                    JOIN projects p ON c.project_id = p.id
                    JOIN users u ON c.user_id = u.id
                    WHERE c.id = ?;
                """, (clip_id,)).fetchone()

                if not row:
                    logger.error(f"Render job failed: Clip {clip_id} not found.")
                    return

                clip = dict(row)

                # If options is empty (auto-render) and clip is already ready with existing file, skip re-render
                if not options and clip["status"] == "ready" and clip.get("rendered_file_path"):
                    if Path(clip["rendered_file_path"]).exists():
                        return

                source_video = Path(clip["source_video_path"])
                out_filename = f"{clip_id}_{clip['aspect_ratio'].replace(':', 'x')}.mp4"
                out_path = settings.CLIPS_PATH / clip["user_id"] / out_filename

                # Load segments
                trans_row = db.execute("SELECT id FROM transcripts WHERE project_id = ?", (clip["project_id"],)).fetchone()
                clip_segments = []
                if trans_row:
                    seg_rows = db.execute("""
                        SELECT start_time AS start, end_time AS end, text, words_json
                        FROM transcript_segments
                        WHERE transcript_id = ?
                          AND end_time >= ?
                          AND start_time <= ?
                        ORDER BY segment_index ASC;
                    """, (trans_row[0], clip["start_time"], clip["end_time"])).fetchall()

                    for sr in seg_rows:
                        s = dict(sr)
                        if s.get("words_json"):
                            try:
                                s["words"] = json.loads(s["words_json"])
                            except Exception:
                                s["words"] = []
                        clip_segments.append(s)

                caption_style = {}
                if clip.get("caption_style_json"):
                    try:
                        caption_style = json.loads(clip["caption_style_json"])
                    except Exception:
                        pass

                for opt_key in [
                    "display_mode", "video_filter", "playback_speed", "progress_bar",
                    "progress_bar_color", "top_hook_banner", "auto_emojis",
                    "camera_animation", "transition", "enable_stickers", "enable_broll",
                    "enable_sfx", "sfx_volume", "preset", "font_name", "font_size",
                    "primary_color", "highlight_color", "outline_color", "y_offset_percent",
                    "horizontal_align", "animation_style", "show_box", "script_mode",
                    "smart_caption_placement", "normalize_audio", "trim_silence",
                    "target_resolution", "enhance_quality"
                ]:
                    if options.get(opt_key) is not None:
                        caption_style[opt_key] = options[opt_key]

                # Optional script transliteration (Devanagari -> Hinglish) during batch/custom render
                if str(caption_style.get("script_mode") or "").lower() in ("hinglish", "latin"):
                    try:
                        from app.services.transliterator import transliterate_text
                        for seg in clip_segments:
                            if seg.get("text"):
                                seg["text"] = transliterate_text(seg["text"])
                            for w in seg.get("words") or []:
                                if w.get("word"):
                                    w["word"] = transliterate_text(w["word"])
                    except Exception:
                        pass

                # ANTI-COPY OWN WATERMARK FOR ALL USERS:
                # Every clipped/rendered video automatically receives the creator's own watermark
                # (Brand Kit watermark_text -> brand_name -> user full_name -> @email_handle)
                # so nobody can copy or re-upload their clips without attribution.
                brand_row = db.execute(
                    "SELECT watermark_text, brand_name, watermark_position, watermark_size, watermark_opacity, watermark_color FROM brand_kits WHERE user_id = ?",
                    (clip.get("user_id"),),
                ).fetchone()
                user_row = db.execute(
                    "SELECT full_name, email FROM users WHERE id = ?",
                    (clip.get("user_id"),),
                ).fetchone()

                own_wm = (
                    (options.get("watermark_text") or "").strip()
                    or (brand_row["watermark_text"].strip() if brand_row and brand_row["watermark_text"] else "")
                    or (brand_row["brand_name"].strip() if brand_row and brand_row["brand_name"] else "")
                    or (user_row["full_name"].strip() if user_row and user_row["full_name"] else "")
                    or f"@{(user_row['email'] if user_row and user_row['email'] else 'creator').split('@')[0]}"
                )
                caption_style["watermark_text"] = own_wm
                caption_style["watermark_position"] = options.get("watermark_position") or (brand_row["watermark_position"] if brand_row and brand_row["watermark_position"] else "top-right")
                caption_style["watermark_size"] = options.get("watermark_size") or (brand_row["watermark_size"] if brand_row and brand_row["watermark_size"] else 28)
                caption_style["watermark_opacity"] = options.get("watermark_opacity") or (brand_row["watermark_opacity"] if brand_row and brand_row["watermark_opacity"] else 70)
                caption_style["watermark_color"] = options.get("watermark_color") or (brand_row["watermark_color"] if brand_row and brand_row["watermark_color"] else "#FFFFFF")
                logger.info(f"Applying own anti-copy watermark '{own_wm}' ({caption_style['watermark_position']}) to clip {clip_id} for user {clip.get('user_id')}")

                # Parse saved keyframes if present on clip or in options
                face_keyframes = None
                if clip.get("face_keyframes_json"):
                    try:
                        face_keyframes = json.loads(clip["face_keyframes_json"])
                    except Exception:
                        face_keyframes = None
                if options.get("face_keyframes"):
                    face_keyframes = options["face_keyframes"]

                db.execute("UPDATE clips SET status = 'rendering', render_progress = 25 WHERE id = ?", (clip_id,))
                from app.services.quota_service import resolve_plan_details
                plan_info = resolve_plan_details({"subscription_tier": clip.get("subscription_tier"), "role": clip.get("role")}, db=db)
                plan_max_res = str(plan_info.get("max_export_quality") or "1080p").lower()
                if plan_info.get("watermark_enabled") and not caption_style.get("watermark_text"):
                    caption_style["watermark_text"] = "ClipForge AI"
                retention_days = int(plan_info.get("retention_days") or 1)

            import time as _time, psutil as _psutil
            _t0 = _time.monotonic()
            requested_res = str(options.get("target_resolution") or caption_style.get("target_resolution") or plan_max_res).lower()
            effective_res = "720p" if plan_max_res == "720p" else ("1080p" if requested_res in ("4k", "1080p") else requested_res)

            # Execute render OUTSIDE the database lock to allow concurrent requests
            render_result = render_clip(
                input_video_path=source_video,
                output_video_path=out_path,
                start_time=clip["start_time"],
                end_time=clip["end_time"],
                aspect_ratio=clip.get("aspect_ratio", "9:16"),
                framing_mode=clip.get("framing_mode", "center"),
                segments=clip_segments,
                caption_style=caption_style,
                burn_subtitles=options.get("burn_subtitles", True),
                normalize_audio=options.get("normalize_audio", caption_style.get("normalize_audio", True)),
                trim_silence=options.get("trim_silence", caption_style.get("trim_silence", False)),
                volume_multiplier=options.get("volume_multiplier", caption_style.get("volume_multiplier", 1.0)),
                face_keyframes=face_keyframes,
                camera_animation=options.get("camera_animation") or caption_style.get("camera_animation"),
                transition=options.get("transition") or caption_style.get("transition"),
                target_resolution=effective_res
            )
            elapsed_ms = int((_time.monotonic() - _t0) * 1000)
            ram_mb = round(_psutil.Process().memory_info().rss / (1024 * 1024), 2)

            r2_key = None
            storage_provider = "local"
            from app.services.r2_storage import build_user_object_key, is_r2_configured, upload_file_to_r2
            if is_r2_configured() and Path(render_result["output_path"]).exists():
                try:
                    r2_key = build_user_object_key(clip["user_id"], clip_id, out_filename, kind="clips")
                    upload_file_to_r2(Path(render_result["output_path"]), r2_key, content_type="video/mp4")
                    storage_provider = "r2"
                    Path(render_result["output_path"]).unlink(missing_ok=True)
                except Exception as r2_err:
                    logger.warning(f"R2 upload fallback to local for clip {clip_id}: {r2_err}")
                    r2_key = None
                    storage_provider = "local"

            with get_db() as db:
                db.execute("""
                    UPDATE clips
                    SET status = 'ready',
                        rendered_file_path = ?,
                        rendered_file_size = ?,
                        r2_object_key = ?,
                        storage_provider = ?,
                        expires_at = datetime('now', ?),
                        render_progress = 100,
                        error_message = NULL,
                        updated_at = CURRENT_TIMESTAMP
                    WHERE id = ?;
                """, (render_result["output_path"], render_result["file_size_bytes"], r2_key, storage_provider, f"+{retention_days} days", clip_id))
                db.execute("""
                    INSERT INTO render_jobs (id, clip_id, user_id, status, progress, duration_ms, ram_peak_mb, completed_at)
                    VALUES (?, ?, ?, 'completed', 100, ?, ?, CURRENT_TIMESTAMP)
                """, (f"rjob_{uuid.uuid4().hex[:14]}", clip_id, clip["user_id"], elapsed_ms, ram_mb))
                if r2_key:
                    db.execute("""
                        INSERT OR REPLACE INTO storage_objects (id, user_id, project_id, clip_id, object_key, bucket, object_type, mime_type, size_bytes, status, expires_at)
                        VALUES (?, ?, ?, ?, ?, ?, 'clip', 'video/mp4', ?, 'active', datetime('now', ?))
                    """, (f"obj_{uuid.uuid4().hex[:14]}", clip["user_id"], clip["project_id"], clip_id, r2_key, settings.R2_BUCKET_NAME, render_result["file_size_bytes"], f"+{retention_days} days"))

            logger.info(f"Clip {clip_id} successfully rendered to {out_path}.")

        except Exception as e:
            logger.error(f"Render failure for clip {clip_id}: {e}", exc_info=True)
            try:
                with get_db() as db:
                    db.execute("""
                        UPDATE clips
                        SET status = 'failed',
                            render_progress = 0,
                            error_message = ?
                        WHERE id = ?;
                    """, (str(e)[:300], clip_id))
            except Exception:
                pass

@router.post("/{clip_id}")
def start_clip_render(
    clip_id: str,
    req: RenderOptionsRequest,
    background_tasks: BackgroundTasks = None,
    current_user: dict[str, Any] = Depends(get_current_user)
):
    """Triggers rendering for a designated clip."""
    with get_db() as db:
        row = db.execute("SELECT * FROM clips WHERE id = ?", (clip_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Clip not found")

        clip = dict(row)
        if clip["user_id"] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        db.execute("UPDATE clips SET status = 'queued', render_progress = 5, error_message = NULL WHERE id = ?", (clip_id,))

        options_dict = req.model_dump()
        if background_tasks:
            background_tasks.add_task(execute_render_job, clip_id, options_dict)
        else:
            execute_render_job(clip_id, options_dict)

        return {"message": "Render job queued", "status": "queued", "clip_id": clip_id}

@router.get("/{clip_id}/status")
def get_render_status(clip_id: str, current_user: dict[str, Any] = Depends(get_current_user)):
    """Returns real-time render progress and status."""
    with get_db() as db:
        row = db.execute("SELECT id, user_id, status, render_progress, error_message, rendered_file_size FROM clips WHERE id = ?", (clip_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Clip not found")

        clip = dict(row)
        if clip["user_id"] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        return {
            "clip_id": clip["id"],
            "status": clip["status"],
            "progress": clip["render_progress"],
            "error_message": clip["error_message"],
            "is_ready": clip["status"] == "ready",
            "file_size": clip["rendered_file_size"]
        }

def _apply_quality_and_enhance(
    file_path: Path,
    quality: Optional[str],
    do_enhance: bool,
    force_rebuild: bool = False,
) -> Path:
    """Scales and enhances a rendered MP4 clip to the requested quality (720p/1080p/1440p/4k)."""
    import json as _json
    import subprocess as _subprocess

    target_heights = {
        "4k": 2160, "2160p": 2160,
        "2k": 1440, "1440p": 1440,
        "1080p": 1080, "720p": 720,
        "480p": 480, "360p": 360,
    }
    q_key = (quality or "").lower()
    target_h = target_heights.get(q_key)
    if not target_h and not do_enhance:
        return file_path

    # Probe current file dimensions; if render_clip already produced exact target resolution, avoid redundant re-encode
    src_w, src_h = 0, 0
    try:
        pr = _subprocess.run(
            ["ffprobe", "-v", "quiet", "-print_format", "json", "-show_streams", str(file_path)],
            capture_output=True, text=True, timeout=10,
        )
        strms = _json.loads(pr.stdout or "{}").get("streams", [])
        vs = next((s for s in strms if s.get("codec_type") == "video"), {})
        src_w = int(vs.get("width") or 0)
        src_h = int(vs.get("height") or 0)
    except Exception:
        pass

    if target_h and src_w > 0 and src_h > 0:
        current_short_side = src_w if src_h > src_w else src_h
        if abs(current_short_side - target_h) <= 4:
            return file_path

    tag = f"{q_key or 'orig'}_{'enh' if do_enhance else 'std'}"
    enhanced_path = file_path.with_name(f"{file_path.stem}_{tag}.mp4")
    if enhanced_path.exists() and not force_rebuild:
        return enhanced_path

    vf_parts = []
    if target_h:
        if src_w <= 0 or src_h <= 0:
            src_w, src_h = 1920, 1080
        if src_h > src_w:
            out_w = target_h if target_h % 2 == 0 else target_h + 1
            out_h = int(round(out_w * (src_h / max(1, src_w))))
            if out_h % 2 != 0:
                out_h += 1
        else:
            out_h = target_h if target_h % 2 == 0 else target_h + 1
            out_w = int(round(out_h * (src_w / max(1, src_h))))
            if out_w % 2 != 0:
                out_w += 1
        vf_parts.append(f"scale={out_w}:{out_h}:flags=lanczos")
    if do_enhance:
        vf_parts.extend([
            "unsharp=5:5:0.8:5:5:0.2",
            "eq=contrast=1.04:saturation=1.06",
        ])

    has_nvenc = False
    try:
        chk = _subprocess.run(["ffmpeg", "-encoders"], capture_output=True, text=True, timeout=5)
        has_nvenc = "h264_nvenc" in (chk.stdout or "")
    except Exception:
        has_nvenc = False

    if has_nvenc:
        cmd = [
            "ffmpeg", "-y", "-loglevel", "warning",
            "-i", str(file_path),
            "-vf", ",".join(vf_parts),
            "-c:v", "h264_nvenc",
            "-preset", "p4",
            "-cq", "18" if do_enhance else "20",
            "-b:v", "22M" if (target_h or 0) >= 2160 else "12M",
            "-maxrate", "32M" if (target_h or 0) >= 2160 else "18M",
            "-bufsize", "45M" if (target_h or 0) >= 2160 else "25M",
            "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "192k", "-ar", "44100",
            "-movflags", "+faststart",
            str(enhanced_path),
        ]
    else:
        cmd = [
            "ffmpeg", "-y", "-loglevel", "warning",
            "-i", str(file_path),
            "-vf", ",".join(vf_parts),
            "-c:v", "libx264",
            "-preset", "ultrafast" if (target_h or 0) >= 1440 else "veryfast",
            "-crf", "18" if do_enhance else "20",
            "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "192k", "-ar", "44100",
            "-movflags", "+faststart",
            str(enhanced_path),
        ]
    try:
        _subprocess.run(cmd, check=True, timeout=180)
        if enhanced_path.exists() and enhanced_path.stat().st_size > 1024:
            return enhanced_path
    except Exception as exc:
        logger.warning(f"Local quality/enhance post-process skipped: {exc}")
    return file_path


@router.get("/{clip_id}/download")
def download_clip_video(
    clip_id: str,
    token: Optional[str] = Query(None),
    quality: Optional[str] = Query(None),
    enhance: Optional[str] = Query(None),
    start: Optional[float] = Query(None),
    end: Optional[float] = Query(None),
    credentials: Optional[HTTPAuthorizationCredentials] = Security(security)
):
    """Streams and downloads the final rendered MP4 video file. Auto-renders if clip is not yet rendered, and applies quality/enhancement if requested."""
    import re
    import subprocess
    user_id = None
    if credentials:
        try:
            payload = decode_access_token(credentials.credentials)
            user_id = payload.get("sub")
        except Exception:
            pass
    if not user_id and token:
        try:
            payload = decode_access_token(token)
            user_id = payload.get("sub")
        except Exception:
            pass

    if not user_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication token required")

    clip = None
    with get_db() as db:
        row = db.execute(
            "SELECT id, user_id, title, status, start_time, end_time, rendered_file_path FROM clips WHERE id = ?",
            (clip_id,),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Clip not found")
        clip = dict(row)

    if clip["user_id"] != user_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    # Normalize FastAPI Query() defaults when download_clip_video is invoked directly in Python tests
    start = float(start) if isinstance(start, (int, float)) else None
    end = float(end) if isinstance(end, (int, float)) else None
    quality = quality if isinstance(quality, str) else None
    enhance = enhance if isinstance(enhance, str) else None

    # If explicit start/end boundaries were passed and differ from DB, update & force re-render
    bounds_changed = False
    if start is not None and end is not None and end > start:
        if abs(float(clip.get("start_time") or 0) - start) > 0.05 or abs(float(clip.get("end_time") or 0) - end) > 0.05:
            bounds_changed = True
            with get_db() as db:
                db.execute(
                    "UPDATE clips SET start_time = ?, end_time = ?, duration = ?, status = 'pending' WHERE id = ?",
                    (start, end, round(end - start, 2), clip_id),
                )
                db.commit()

    # Direct Cloudflare R2 download if clip is stored in R2 and no boundary change was requested
    if clip.get("r2_object_key") and not bounds_changed:
        from app.services.r2_storage import generate_presigned_get_url, is_r2_configured
        if is_r2_configured():
            from fastapi.responses import RedirectResponse
            signed_url = generate_presigned_get_url(
                clip["r2_object_key"],
                download_filename=f"{clip.get('title') or clip_id}.mp4",
            )
            return RedirectResponse(url=signed_url, status_code=302)

    file_path = Path(clip["rendered_file_path"]) if clip.get("rendered_file_path") else None
    eff_start = start if (start is not None and end is not None and end > start) else float(clip.get("start_time") or 0)
    eff_end = end if (start is not None and end is not None and end > start) else float(clip.get("end_time") or 30)
    expected_dur = max(1.0, eff_end - eff_start)

    # Verify cached rendered file actually matches clip duration (prevents serving full-video or stale renders)
    duration_mismatch = False
    if file_path and file_path.exists():
        try:
            probe = subprocess.run(
                ["ffprobe", "-v", "quiet", "-print_format", "json", "-show_format", "-show_streams", str(file_path)],
                capture_output=True, text=True, timeout=10,
            )
            pinfo = json.loads(probe.stdout or "{}")
            actual_dur = float(pinfo.get("format", {}).get("duration", 0) or 0)
            if actual_dur > 0 and abs(actual_dur - expected_dur) > 2.5:
                duration_mismatch = True
        except Exception:
            pass

    # Auto-render on-the-fly if not rendered yet, bounds changed, duration mismatch, or file missing
    if bounds_changed or duration_mismatch or clip["status"] != "ready" or not file_path or not file_path.exists():
        logger.info(f"Auto-rendering clip '{clip_id}' (bounds_changed={bounds_changed}, mismatch={duration_mismatch})...")
        execute_render_job(clip_id, {"force": True} if (bounds_changed or duration_mismatch) else {})
        with get_db() as db:
            refreshed = db.execute("SELECT rendered_file_path, status, error_message FROM clips WHERE id = ?", (clip_id,)).fetchone()
            if not refreshed or refreshed["status"] != "ready" or not refreshed["rendered_file_path"]:
                err = (refreshed["error_message"] if refreshed else None) or "Failed to render video"
                raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Render error: {err}")
            file_path = Path(refreshed["rendered_file_path"])

    do_enhance = str(enhance or "").lower() in ("1", "true", "yes")
    q_key = (quality or "").lower()
    out_path = _apply_quality_and_enhance(
        file_path,
        quality=quality,
        do_enhance=do_enhance,
        force_rebuild=bool(bounds_changed or duration_mismatch),
    )

    # Security: Ensure resolved file is within authorized storage directory (or pytest tmp_dir in TESTING mode)
    try:
        resolved_out = Path(out_path).resolve()
        resolved_storage = settings.STORAGE_PATH.resolve()
        in_storage = str(resolved_out).startswith(str(resolved_storage))
        in_test_tmp = (
            os.getenv("TESTING", "false").lower() == "true"
            and str(resolved_out).startswith(str(Path(tempfile.gettempdir()).resolve()))
        )
        if not in_storage and not in_test_tmp:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied: invalid file path.")
    except HTTPException:
        raise
    except Exception:
        pass

    safe_title = re.sub(r'[^\w\s-]', '', clip.get('title') or 'clip').strip().replace(' ', '_') or 'clip'
    q_suffix = f"_{q_key}" if q_key else ""
    enh_suffix = "_enhanced" if do_enhance else ""
    download_name = f"{safe_title}{q_suffix}{enh_suffix}.mp4"
    return FileResponse(
        path=str(out_path),
        media_type="video/mp4",
        filename=download_name,
        headers={
            "Content-Disposition": f'attachment; filename="{download_name}"',
            "Access-Control-Expose-Headers": "Content-Disposition"
        }
    )

def _run_batch_export_pipeline(
    req: BatchExportRequest,
    user_id: str,
    job_id: Optional[str] = None,
) -> Path:
    """
    Renders (in parallel) and scales all selected clips to the chosen quality & design,
    then packages them into an uncompressed ZIP_STORED archive for maximum speed.
    """
    import re
    from concurrent.futures import ThreadPoolExecutor, as_completed

    if not req.clip_ids:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No clip IDs provided for batch export.")

    with get_db() as db:
        placeholders = ",".join("?" for _ in req.clip_ids)
        query = f"""
            SELECT id, user_id, title, rendered_file_path, status, aspect_ratio, framing_mode, caption_style_json
            FROM clips
            WHERE id IN ({placeholders}) AND user_id = ?;
        """
        params = list(req.clip_ids) + [user_id]
        rows = db.execute(query, params).fetchall()
        selected_clips = [dict(r) for r in rows]

    if not selected_clips:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No matching clips found.")

    render_options: dict[str, Any] = {
        "target_resolution": req.quality or "4k",
        "enhance_quality": req.enhance,
    }
    if req.apply_template:
        if req.burn_subtitles is not None:
            render_options["burn_subtitles"] = req.burn_subtitles
        if req.caption_style:
            for k, v in req.caption_style.items():
                if v is not None:
                    render_options[k] = v

    if req.apply_template:
        with get_db() as db:
            for clip in selected_clips:
                cid = clip["id"]
                if req.aspect_ratio:
                    db.execute(
                        "UPDATE clips SET aspect_ratio = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?",
                        (req.aspect_ratio, cid, user_id),
                    )
                if req.framing_mode:
                    db.execute(
                        "UPDATE clips SET framing_mode = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?",
                        (req.framing_mode, cid, user_id),
                    )
                if req.caption_style:
                    existing_style = {}
                    if clip.get("caption_style_json"):
                        try:
                            existing_style = json.loads(clip["caption_style_json"])
                        except Exception:
                            existing_style = {}
                    existing_style.update({k: v for k, v in req.caption_style.items() if v is not None})
                    db.execute(
                        "UPDATE clips SET caption_style_json = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?",
                        (json.dumps(existing_style), cid, user_id),
                    )

    total = len(selected_clips)
    completed_count = 0
    progress_lock = threading.Lock()

    def _process_one(clip: dict[str, Any]) -> Optional[tuple[Path, str]]:
        nonlocal completed_count
        cid = clip["id"]
        needs_render = (
            req.apply_template
            or clip["status"] != "ready"
            or not clip.get("rendered_file_path")
            or not Path(clip["rendered_file_path"]).exists()
        )
        if needs_render:
            execute_render_job(
                cid,
                render_options
                if req.apply_template
                else {
                    "burn_subtitles": True,
                    "normalize_audio": True,
                    "target_resolution": req.quality or "4k",
                    "enhance_quality": req.enhance,
                },
            )

        with get_db() as db:
            row = db.execute(
                "SELECT id, title, rendered_file_path, status FROM clips WHERE id = ? AND user_id = ?",
                (cid, user_id),
            ).fetchone()

        if not row or row["status"] != "ready" or not row["rendered_file_path"]:
            return None

        clip_path = Path(row["rendered_file_path"])
        if not clip_path.exists():
            return None

        final_path = _apply_quality_and_enhance(
            clip_path,
            quality=req.quality,
            do_enhance=req.enhance,
            force_rebuild=req.apply_template,
        )
        q_label = (req.quality or "1080p").lower()
        safe_title = re.sub(r"[^\w\s-]", "", row["title"] or "clip").strip().replace(" ", "_")[:40] or "clip"
        arc_name = f"{safe_title}_{q_label}_{cid[:6]}.mp4"

        with progress_lock:
            completed_count += 1
            if job_id:
                with _batch_jobs_lock:
                    if job_id in _batch_jobs:
                        _batch_jobs[job_id]["completed"] = completed_count
                        _batch_jobs[job_id]["progress"] = min(95, int((completed_count / max(1, total)) * 90))
        return final_path, arc_name

    results: list[tuple[Path, str]] = []
    max_workers = max(1, min(3, total))
    with ThreadPoolExecutor(max_workers=max_workers) as pool:
        futures = [pool.submit(_process_one, c) for c in selected_clips]
        for fut in as_completed(futures):
            res = fut.result()
            if res:
                results.append(res)

    if not results:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="None of the selected clips could be rendered for export."
        )

    zip_key = (job_id or str(uuid.uuid4()))[:8]
    zip_path = settings.CLIPS_PATH / user_id / f"batch_export_{zip_key}.zip"
    zip_path.parent.mkdir(parents=True, exist_ok=True)

    # Use ZIP_STORED because MP4s are already H.264-compressed (10x faster packaging)
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_STORED) as zip_file:
        for final_path, arc_name in results:
            zip_file.write(final_path, arcname=arc_name)

    return zip_path


@router.post("/batch-export/start")
def start_batch_export_job(req: BatchExportRequest, current_user: dict[str, Any] = Depends(get_current_user)):
    """Starts an asynchronous batch render + ZIP export job so multi-clip exports never time out."""
    if not req.clip_ids:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No clip IDs provided.")

    job_id = str(uuid.uuid4())
    q_label = (req.quality or "1080p").lower()
    with _batch_jobs_lock:
        _batch_jobs[job_id] = {
            "job_id": job_id,
            "user_id": current_user["id"],
            "status": "processing",
            "progress": 5,
            "completed": 0,
            "total": len(req.clip_ids),
            "quality": q_label,
            "zip_path": None,
            "error": None,
        }

    def _worker():
        try:
            zp = _run_batch_export_pipeline(req, current_user["id"], job_id=job_id)
            with _batch_jobs_lock:
                _batch_jobs[job_id]["status"] = "ready"
                _batch_jobs[job_id]["progress"] = 100
                _batch_jobs[job_id]["zip_path"] = str(zp)
        except Exception as exc:
            logger.error(f"Batch export job {job_id} failed: {exc}")
            with _batch_jobs_lock:
                _batch_jobs[job_id]["status"] = "failed"
                _batch_jobs[job_id]["error"] = str(getattr(exc, "detail", exc))

    threading.Thread(target=_worker, daemon=True).start()
    return {"job_id": job_id, "status": "processing", "total": len(req.clip_ids)}


@router.get("/batch-export/status/{job_id}")
def get_batch_export_status(job_id: str, current_user: dict[str, Any] = Depends(get_current_user)):
    """Polls progress of an async batch ZIP export job."""
    with _batch_jobs_lock:
        job = _batch_jobs.get(job_id)
        if not job or job["user_id"] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Batch export job not found")
        return {
            "job_id": job["job_id"],
            "status": job["status"],
            "progress": job["progress"],
            "completed": job["completed"],
            "total": job["total"],
            "error": job["error"],
        }


@router.get("/batch-export/download/{job_id}")
def download_batch_export_zip(
    job_id: str,
    token: Optional[str] = Query(None),
    credentials: Optional[HTTPAuthorizationCredentials] = Security(security),
):
    """Streams the completed batch ZIP archive directly to the browser."""
    raw_token = credentials.credentials if credentials else token
    if not raw_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing authentication token")
    payload = decode_access_token(raw_token)
    user_id = payload.get("sub")
    with _batch_jobs_lock:
        job = _batch_jobs.get(job_id)
        if not job or job["user_id"] != user_id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Batch export job not found")
        if job["status"] != "ready" or not job.get("zip_path"):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Batch ZIP is not ready yet")
        zip_path = Path(job["zip_path"])
        q_label = job.get("quality", "1080p")

    if not zip_path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="ZIP file missing on disk")

    return FileResponse(
        path=str(zip_path),
        media_type="application/zip",
        filename=f"ClipForge_Batch_{q_label}_{job_id[:8]}.zip",
        headers={
            "Content-Disposition": f'attachment; filename="ClipForge_Batch_{q_label}_{job_id[:8]}.zip"',
            "Access-Control-Expose-Headers": "Content-Disposition",
        },
    )


@router.post("/batch-export/zip")
def batch_export_zip(req: BatchExportRequest, current_user: dict[str, Any] = Depends(get_current_user)):
    """Synchronous batch ZIP export endpoint (uses parallel render + ZIP_STORED)."""
    zip_path = _run_batch_export_pipeline(req, current_user["id"])
    q_label = (req.quality or "1080p").lower()
    return FileResponse(
        path=str(zip_path),
        media_type="application/zip",
        filename=f"ClipForge_Export_{q_label}_{zip_path.stem[-8:]}.zip"
    )
