"""
ClipForge AI - Thumbnail Generator Router
Extracts video frames and generates high-converting thumbnails with custom typography.
"""

import uuid
from pathlib import Path
from typing import Any, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse
from pydantic import BaseModel
from app.auth import get_current_user
from app.config import settings
from app.database import get_db, row_to_dict
from app.services.thumbnail_generator import extract_frame, generate_thumbnail_with_overlay

router = APIRouter(prefix="/thumbnails", tags=["Thumbnails"])

class FrameExtractRequest(BaseModel):
    custom_timestamp: Optional[float] = None

class ThumbnailGenerateRequest(BaseModel):
    timestamp: float
    overlay_text: str
    font_size: int = 56
    text_color: str = "#FFFFFF"
    position: str = "bottom"  # top, center, bottom
    aspect_ratio: str = "9:16"  # 9:16 or 16:9

@router.post("/{clip_id}/extract-frames")
def get_sample_frames(
    clip_id: str,
    req: FrameExtractRequest,
    current_user: dict[str, Any] = Depends(get_current_user)
):
    """Extracts candidate video frames across clip duration for thumbnail selection."""
    with get_db() as db:
        row = db.execute("""
            SELECT c.*, p.file_path AS source_video_path
            FROM clips c
            JOIN projects p ON c.project_id = p.id
            WHERE c.id = ?;
        """, (clip_id,)).fetchone()

        if not row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Clip not found")

        clip = dict(row)
        if clip["user_id"] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        source_video = Path(clip["source_video_path"])
        user_thumb_dir = settings.THUMBNAILS_PATH / current_user["id"]
        user_thumb_dir.mkdir(parents=True, exist_ok=True)

        start = clip["start_time"]
        dur = clip["duration"]

        if req.custom_timestamp is not None:
            timestamps = [req.custom_timestamp]
        else:
            timestamps = [
                start + (dur * 0.15),
                start + (dur * 0.40),
                start + (dur * 0.65),
                start + (dur * 0.85)
            ]

        frames = []
        for i, ts in enumerate(timestamps):
            frame_id = f"{clip_id[:8]}_frame_{i}_{int(ts)}"
            frame_path = user_thumb_dir / f"{frame_id}.jpg"
            try:
                extract_frame(source_video, ts, frame_path)
                frames.append({
                    "timestamp": round(ts, 2),
                    "relative_seconds": round(ts - start, 2),
                    "frame_url": f"/api/thumbnails/file/{current_user['id']}/{frame_path.name}"
                })
            except Exception as e:
                continue

        return {"frames": frames}

@router.post("/{clip_id}/generate")
def create_custom_thumbnail(
    clip_id: str,
    req: ThumbnailGenerateRequest,
    current_user: dict[str, Any] = Depends(get_current_user)
):
    """Renders customized banner thumbnail image with text overlay."""
    with get_db() as db:
        row = db.execute("""
            SELECT c.*, p.file_path AS source_video_path
            FROM clips c
            JOIN projects p ON c.project_id = p.id
            WHERE c.id = ?;
        """, (clip_id,)).fetchone()

        if not row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Clip not found")

        clip = dict(row)
        if clip["user_id"] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        source_video = Path(clip["source_video_path"])
        user_thumb_dir = settings.THUMBNAILS_PATH / current_user["id"]
        user_thumb_dir.mkdir(parents=True, exist_ok=True)

        # 1. Extract base frame
        temp_frame = user_thumb_dir / f"raw_{clip_id[:8]}_{int(req.timestamp)}.jpg"
        extract_frame(source_video, req.timestamp, temp_frame)

        # 2. Render text overlay
        final_thumb_id = str(uuid.uuid4())[:8]
        output_thumb_path = user_thumb_dir / f"thumb_{clip_id[:8]}_{final_thumb_id}.jpg"

        generate_thumbnail_with_overlay(
            frame_path=temp_frame,
            output_path=output_thumb_path,
            overlay_text=req.overlay_text,
            font_size=req.font_size,
            text_color=req.text_color,
            position=req.position,
            aspect_ratio=req.aspect_ratio
        )

        return {
            "message": "Thumbnail generated successfully",
            "thumbnail_url": f"/api/thumbnails/file/{current_user['id']}/{output_thumb_path.name}",
            "filename": output_thumb_path.name
        }

@router.get("/file/{user_id}/{filename}")
def serve_thumbnail_image(user_id: str, filename: str):
    """Serves generated thumbnail image file."""
    path = settings.THUMBNAILS_PATH / user_id / filename
    if not path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Thumbnail image not found")
    return FileResponse(path=str(path), media_type="image/jpeg")
