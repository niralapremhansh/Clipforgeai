"""
ClipForge AI - AI Content Assistant Router
Generates title variations, opening hook options, descriptions, hashtags,
educational summaries, and interactive MCQs.
"""

from typing import Any
from fastapi import APIRouter, Depends, HTTPException, status
from app.auth import get_current_user
from app.database import get_db, row_to_dict
from app.services.content_assistant import generate_ai_metadata
from app.services.rate_limiter import check_rate_limit

router = APIRouter(prefix="/assistant", tags=["AI Content Assistant"])

@router.post("/{clip_id}/generate")
def generate_metadata_for_clip(clip_id: str, current_user: dict[str, Any] = Depends(get_current_user)):
    """Generates viral titles, hooks, SEO descriptions, hashtags, and educational quiz for a clip."""
    check_rate_limit(f"ai:{current_user['id']}", max_attempts=20, window_seconds=300)
    with get_db() as db:
        row = db.execute("""
            SELECT c.*, p.title AS project_title
            FROM clips c
            JOIN projects p ON c.project_id = p.id
            WHERE c.id = ?;
        """, (clip_id,)).fetchone()

        if not row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Clip not found")

        clip = dict(row)
        if clip["user_id"] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        # Get clip transcript text from segments
        trans_row = db.execute("SELECT id, language FROM transcripts WHERE project_id = ?", (clip["project_id"],)).fetchone()
        clip_text = clip["title"]
        lang = "en"
        if trans_row:
            lang = trans_row["language"] or "en"
            seg_rows = db.execute("""
                SELECT text FROM transcript_segments
                WHERE transcript_id = ?
                  AND end_time >= ?
                  AND start_time <= ?
                ORDER BY segment_index ASC;
            """, (trans_row["id"], clip["start_time"], clip["end_time"])).fetchall()

            if seg_rows:
                clip_text = " ".join(s[0] for s in seg_rows)

        metadata = generate_ai_metadata(
            transcript_text=clip_text,
            clip_title=clip["title"],
            hook_text=clip.get("hook_text") or clip["title"],
            language=lang
        )

        return metadata
