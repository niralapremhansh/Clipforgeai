"""
ClipForge AI - Live Stream & VOD Watcher Router
Adapted from Operator Clipper: monitors Twitch, YouTube, and Kick channels/VODs
and triggers VOD import + niche-aware clip scanning.
"""

import uuid
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.auth import get_current_user
from app.database import get_db

router = APIRouter(prefix="/streams", tags=["Streams & VOD Watcher"])


class AddStreamSourceRequest(BaseModel):
    channel_url: str = Field(..., min_length=8, max_length=500)
    niche_id: str = "gaming"
    platform: Optional[str] = None


def _detect_stream_platform(url: str) -> str:
    low = url.lower()
    if "twitch.tv" in low:
        return "twitch"
    if "kick.com" in low:
        return "kick"
    if "youtube.com" in low or "youtu.be" in low:
        return "youtube"
    return "custom"


@router.get("/")
def list_stream_sources(current_user: dict[str, Any] = Depends(get_current_user)):
    """Lists all stream/VOD sources configured by the authenticated user."""
    with get_db() as db:
        rows = db.execute(
            """
            SELECT id, platform, channel_url, niche_id, status, last_checked_at, last_clip_at, created_at
            FROM stream_sources
            WHERE user_id = ?
            ORDER BY created_at DESC;
            """,
            (current_user["id"],),
        ).fetchall()
        return [dict(r) for r in rows]


@router.post("/", status_code=status.HTTP_201_CREATED)
def add_stream_source(
    req: AddStreamSourceRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    """Adds a Twitch, YouTube, or Kick stream/VOD source with an assigned niche pack."""
    clean_url = req.channel_url.strip()
    if not (clean_url.startswith("https://") or clean_url.startswith("http://")):
        raise HTTPException(status_code=400, detail="Stream URL must start with https:// or http://")

    platform = (req.platform or _detect_stream_platform(clean_url)).lower()
    stream_id = str(uuid.uuid4())

    with get_db() as db:
        db.execute(
            """
            INSERT INTO stream_sources (id, user_id, platform, channel_url, niche_id, status)
            VALUES (?, ?, ?, ?, ?, 'watching');
            """,
            (stream_id, current_user["id"], platform, clean_url, req.niche_id),
        )
        row = db.execute("SELECT * FROM stream_sources WHERE id = ?", (stream_id,)).fetchone()
        return dict(row)


@router.post("/{stream_id}/scan-vod")
async def scan_stream_vod(
    stream_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    """Imports a stream/VOD URL into a ClipForge project for AI transcription & viral clip detection."""
    with get_db() as db:
        src = db.execute(
            "SELECT * FROM stream_sources WHERE id = ? AND user_id = ?",
            (stream_id, current_user["id"]),
        ).fetchone()
        if not src:
            raise HTTPException(status_code=404, detail="Stream source not found")
        db.execute(
            "UPDATE stream_sources SET last_checked_at = CURRENT_TIMESTAMP, status = 'scanning' WHERE id = ?",
            (stream_id,),
        )

    from app.routers.projects import ImportUrlRequest, import_video_url

    try:
        proj = await import_video_url(
            ImportUrlRequest(
                url=src["channel_url"],
                title=f"{src['platform'].title()} Stream ({src['niche_id']})",
                auto_transcribe=True,
            ),
            current_user=current_user,
        )
        with get_db() as db:
            db.execute(
                "UPDATE stream_sources SET status = 'watching', last_clip_at = CURRENT_TIMESTAMP WHERE id = ?",
                (stream_id,),
            )
        return {"success": True, "project": proj}
    except Exception as exc:
        with get_db() as db:
            db.execute("UPDATE stream_sources SET status = 'watching' WHERE id = ?", (stream_id,))
        raise HTTPException(status_code=400, detail=f"VOD scan failed: {str(exc)}")


@router.delete("/{stream_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_stream_source(stream_id: str, current_user: dict[str, Any] = Depends(get_current_user)):
    """Deletes a tracked stream source."""
    with get_db() as db:
        db.execute("DELETE FROM stream_sources WHERE id = ? AND user_id = ?", (stream_id, current_user["id"]))
        return None
