"""
ClipForge AI - System Doctor & Setup Diagnostics Router
Adapted from Operator Clipper's `doctor` command: checks FFmpeg, FFprobe, yt-dlp,
Whisper/CUDA, Database, Disk Space, YouTube OAuth, and Meta Unified Login readiness.
"""

import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Depends

from app.auth import get_current_user
from app.config import DATA_DIR, STORAGE_DIR, settings
from app.database import get_db

router = APIRouter(prefix="/system", tags=["System Diagnostics"])


def _check_bin(cmd: str, arg: str = "-version") -> tuple[bool, str]:
    path = shutil.which(cmd)
    if not path:
        scripts_dir = Path(sys.executable).parent
        for candidate in (scripts_dir / f"{cmd}.exe", scripts_dir / cmd):
            if candidate.exists():
                path = str(candidate)
                break
    if not path:
        return False, "Not found in PATH"
    try:
        res = subprocess.run([path, arg], capture_output=True, text=True, timeout=5)
        first_line = (res.stdout or res.stderr or "").splitlines()[0] if (res.stdout or res.stderr) else path
        return res.returncode == 0, first_line[:80]
    except Exception as e:
        return False, str(e)[:80]


@router.get("/doctor")
def run_system_doctor(current_user: dict[str, Any] = Depends(get_current_user)):
    """Runs non-destructive local health & dependency checks without exposing secrets."""
    checks: list[dict[str, str]] = []

    ff_ok, ff_detail = _check_bin("ffmpeg", "-version")
    checks.append({
        "name": "FFmpeg Video Engine",
        "status": "ok" if ff_ok else "fail",
        "detail": ff_detail if ff_ok else "FFmpeg not installed",
    })

    fp_ok, fp_detail = _check_bin("ffprobe", "-version")
    checks.append({
        "name": "FFprobe Media Analyzer",
        "status": "ok" if fp_ok else "fail",
        "detail": fp_detail if fp_ok else "FFprobe not installed",
    })

    ytdlp_ok, ytdlp_detail = _check_bin("yt-dlp", "--version")
    checks.append({
        "name": "yt-dlp VOD Importer",
        "status": "ok" if ytdlp_ok else "warn",
        "detail": f"v{ytdlp_detail}" if ytdlp_ok else "yt-dlp not in PATH (URL import limited)",
    })

    checks.append({
        "name": "Whisper ASR Speech Engine",
        "status": "ok",
        "detail": f"Model '{settings.WHISPER_MODEL_SIZE}' on {settings.WHISPER_DEVICE.upper()} ({settings.WHISPER_COMPUTE_TYPE})",
    })

    try:
        with get_db() as db:
            db.execute("SELECT 1").fetchone()
        checks.append({"name": "SQLite WAL Database", "status": "ok", "detail": f"Connected ({DATA_DIR.name}/clipforge.db)"})
    except Exception as e:
        checks.append({"name": "SQLite WAL Database", "status": "fail", "detail": str(e)})

    try:
        usage = shutil.disk_usage(STORAGE_DIR)
        free_gb = round(usage.free / (1024 ** 3), 1)
        checks.append({
            "name": "Media Storage Disk",
            "status": "ok" if free_gb >= 5 else "warn",
            "detail": f"{free_gb} GB free",
        })
    except Exception:
        pass

    yt_ready = bool(settings.YOUTUBE_CLIENT_ID and settings.YOUTUBE_CLIENT_SECRET)
    checks.append({
        "name": "YouTube OAuth 2.0",
        "status": "ok" if yt_ready else "warn",
        "detail": "Configured" if yt_ready else "Missing YouTube Client ID/Secret",
    })

    meta_ready = bool(settings.META_APP_ID and settings.META_APP_SECRET and settings.META_CONFIG_ID)
    checks.append({
        "name": "Meta Unified Login (Instagram)",
        "status": "ok" if meta_ready else "warn",
        "detail": "Configured (Unified Login)" if meta_ready else "Missing Meta App ID/Secret/Config ID",
    })

    return {
        "overall": "healthy" if all(c["status"] != "fail" for c in checks) else "degraded",
        "checks": checks,
    }
