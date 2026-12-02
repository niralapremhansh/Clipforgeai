"""
ClipForge AI - Intelligent Clips Router
Detects candidate clips, updates boundaries & styles, and manages clip metadata.
"""

import json
import uuid
from pathlib import Path
from typing import Any, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from pydantic import BaseModel
from app.auth import get_current_user
from app.database import get_db, row_to_dict
from app.services.clip_detector import calculate_viral_score, detect_clips, detect_full_video_60s_chunks
from app.services.video_editor import detect_face_and_pose, generate_ass_subtitles
from app.services.transcription import export_srt, export_vtt
from app.services.transliteration import devanagari_to_hinglish, hinglish_to_devanagari, is_devanagari

router = APIRouter(prefix="/clips", tags=["Clips"])

class DetectClipsRequest(BaseModel):
    min_duration: float = 60.0
    max_duration: float = 150.0
    max_clips: int = 20
    mode: str = "viral_hook"  # "viral_hook", "sequential_60s", "both"
    chunk_duration: float = 60.0  # Custom duration (in seconds) per clip for full video slicer

class CreateCustomClipRequest(BaseModel):
    title: Optional[str] = None
    start_time: float
    end_time: float
    aspect_ratio: str = "9:16"
    framing_mode: str = "center"

class UpdateClipRequest(BaseModel):
    title: Optional[str] = None
    start_time: Optional[float] = None
    end_time: Optional[float] = None
    aspect_ratio: Optional[str] = None
    framing_mode: Optional[str] = None
    caption_style: Optional[dict[str, Any]] = None
    face_keyframes: Optional[list[dict[str, Any]]] = None
    last_edit_position: Optional[float] = None
    edit_timeline: Optional[dict[str, Any]] = None

class ResyncTranscriptRequest(BaseModel):
    start_time: Optional[float] = None
    end_time: Optional[float] = None

class SaveSessionRequest(BaseModel):
    last_edit_position: float
    face_keyframes: Optional[list[dict[str, Any]]] = None
    caption_style: Optional[dict[str, Any]] = None
    edit_timeline: Optional[dict[str, Any]] = None

class SaveKeyframesRequest(BaseModel):
    keyframes: list[dict[str, Any]]

@router.post("/{project_id}/detect")
def auto_detect_clips(
    project_id: str,
    req: DetectClipsRequest,
    current_user: dict[str, Any] = Depends(get_current_user)
):
    """
    Scans project transcript and generates top viral short-form clips.
    """
    with get_db() as db:
        proj_row = db.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
        if not proj_row or proj_row["user_id"] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        trans_row = db.execute("SELECT id FROM transcripts WHERE project_id = ?", (project_id,)).fetchone()
        if not trans_row:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Video must be transcribed before clip detection.")

        # Load segments
        seg_rows = db.execute("""
            SELECT start_time AS start, end_time AS end, text
            FROM transcript_segments
            WHERE transcript_id = ?
            ORDER BY segment_index ASC;
        """, (trans_row[0],)).fetchall()

        segments = [dict(r) for r in seg_rows]
        if not segments:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No transcript segments found to generate clips from.")

        proj_dict = dict(proj_row)
        duration_val = proj_dict.get("duration_seconds")
        total_duration = float(duration_val) if duration_val and float(duration_val) > 0 else (float(segments[-1]["end"]) if segments else 60.0)
        target_chunk_sec = max(10.0, float(req.chunk_duration or 60.0))

        detected = []
        if req.mode in ("sequential_60s", "sequential_full"):
            # Clean up old sequential parts to prevent stacking duplicate chapters
            db.execute("DELETE FROM clips WHERE project_id = ? AND clip_type IN ('sequential_60s', 'sequential_full')", (project_id,))
            detected = detect_full_video_60s_chunks(segments, total_duration=total_duration, target_chunk_seconds=target_chunk_sec)
        elif req.mode == "both":
            db.execute("DELETE FROM clips WHERE project_id = ? AND clip_type IN ('sequential_60s', 'sequential_full', 'viral_hook')", (project_id,))
            hook_clips = detect_clips(segments, min_duration=req.min_duration, max_duration=req.max_duration, max_clips=req.max_clips)
            seq_clips = detect_full_video_60s_chunks(segments, total_duration=total_duration, target_chunk_seconds=target_chunk_sec)
            detected = hook_clips + seq_clips
        else:
            # Default "viral_hook"
            detected = detect_clips(
                segments,
                min_duration=req.min_duration,
                max_duration=req.max_duration,
                max_clips=req.max_clips
            )

        # Fallback guarantee: If transcript is short or no high viral hooks were matched, create sequential chapters
        if not detected and segments:
            detected = detect_full_video_60s_chunks(segments, total_duration=total_duration, target_chunk_seconds=target_chunk_sec)

        created_clips = []
        default_caption_style = {
            "font_name": "Arial",
            "font_size": 22,
            "primary_color": "#FFFFFF",
            "highlight_color": "#FACC15",
            "outline_color": "#000000",
            "position": "bottom",
            "animation_style": "karaoke",
            "show_box": False
        }

        source_video_path = Path(proj_dict.get("file_path")) if proj_dict.get("file_path") else None
        cached_face_info = None

        for c in detected:
            clip_id = str(uuid.uuid4())
            breakdown_json = json.dumps(c.get("score_breakdown", {}))
            caption_style_json = json.dumps(default_caption_style)
            c_type = c.get("clip_type", "viral_hook")

            # Detect speaker/face coordinates and optimal caption clearance
            # For sequential slicing (>10 chunks), detect once and reuse to ensure instantaneous response (<1s)
            face_info = {"center_x": 0.5, "center_y": 0.35, "smart_caption_y": 78.0}
            if source_video_path and source_video_path.exists():
                try:
                    if c_type == "viral_hook":
                        face_info = detect_face_and_pose(source_video_path, c["start_time"], c["duration"])
                    else:
                        if cached_face_info is None:
                            cached_face_info = detect_face_and_pose(source_video_path, c["start_time"], c["duration"])
                        face_info = cached_face_info
                except Exception:
                    pass

            db.execute("""
                INSERT INTO clips (
                    id, project_id, user_id, title, start_time, end_time, duration,
                    hook_text, reason, viral_score, score_breakdown_json,
                    aspect_ratio, framing_mode, face_center_x, face_center_y, smart_caption_y,
                    caption_style_json, clip_type, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '9:16', 'center', ?, ?, ?, ?, ?, 'draft');
            """, (
                clip_id, project_id, current_user["id"], c["title"],
                c["start_time"], c["end_time"], c["duration"],
                c["hook_text"], c["reason"], c["viral_score"], breakdown_json,
                face_info["center_x"], face_info["center_y"], face_info["smart_caption_y"],
                caption_style_json, c_type
            ))

            clip_dict = {
                "id": clip_id,
                "project_id": project_id,
                "user_id": current_user["id"],
                "title": c["title"],
                "start_time": c["start_time"],
                "end_time": c["end_time"],
                "duration": c["duration"],
                "hook_text": c["hook_text"],
                "reason": c["reason"],
                "viral_score": c["viral_score"],
                "score_breakdown_json": breakdown_json,
                "aspect_ratio": "9:16",
                "framing_mode": "center",
                "face_center_x": face_info["center_x"],
                "face_center_y": face_info["center_y"],
                "smart_caption_y": face_info["smart_caption_y"],
                "caption_style_json": caption_style_json,
                "clip_type": c_type,
                "status": "draft",
                "score_breakdown": c.get("score_breakdown", {}),
                "caption_style": default_caption_style
            }
            created_clips.append(clip_dict)

        # Update project status
        db.execute("UPDATE projects SET status = 'ready' WHERE id = ?", (project_id,))

        return {
            "message": f"Successfully detected {len(created_clips)} high-potential clips",
            "clips": created_clips
        }

@router.post("/{project_id}/custom", status_code=status.HTTP_201_CREATED)
def create_custom_clip(
    project_id: str,
    req: CreateCustomClipRequest,
    current_user: dict[str, Any] = Depends(get_current_user)
):
    """
    Manually creates a custom clip with creator-selected start and end boundaries,
    and automatically slices and binds all transcript segments in that range.
    """
    with get_db() as db:
        proj_row = db.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
        if not proj_row or proj_row["user_id"] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        start = max(0.0, round(req.start_time, 2))
        end = max(start + 1.0, round(req.end_time, 2))
        duration = round(end - start, 2)

        # Slice relevant transcript segments
        trans_row = db.execute("SELECT id FROM transcripts WHERE project_id = ?", (project_id,)).fetchone()
        clip_segments = []
        if trans_row:
            seg_rows = db.execute("""
                SELECT * FROM transcript_segments
                WHERE transcript_id = ?
                  AND end_time >= ?
                  AND start_time <= ?
                ORDER BY segment_index ASC;
            """, (trans_row[0], start, end)).fetchall()

            for sr in seg_rows:
                s = dict(sr)
                if s.get("words_json"):
                    try:
                        s["words"] = json.loads(s["words_json"])
                    except Exception:
                        s["words"] = []
                s["start"] = s["start_time"]
                s["end"] = s["end_time"]
                clip_segments.append(s)

        # Evaluate viral score & hooks if segments exist
        if clip_segments:
            score_info = calculate_viral_score(clip_segments, duration)
            viral_score = score_info["total_score"]
            score_breakdown = score_info["breakdown"]
            hook_text = clip_segments[0]["text"].strip()
            reason = score_info["recommendation_reason"]
        else:
            viral_score = 75
            score_breakdown = {}
            hook_text = "Custom Creator Selected Clip"
            reason = "Manual creator boundary selection"

        clip_title = req.title.strip() if req.title and req.title.strip() else f"Custom Clip ({start:.1f}s - {end:.1f}s)"
        default_caption_style = {
            "font_name": "Arial",
            "font_size": 24,
            "primary_color": "#FFFFFF",
            "highlight_color": "#FFE600",
            "outline_color": "#000000",
            "position": "lower_third",
            "animation_style": "karaoke",
            "show_box": False,
            "preset": "hormozi"
        }

        clip_id = str(uuid.uuid4())
        breakdown_json = json.dumps(score_breakdown)
        caption_style_json = json.dumps(default_caption_style)

        # Detect face & pose coordinates for framing and non-colliding captions
        source_video_path = Path(proj_row["file_path"]) if proj_row["file_path"] else None
        face_info = {"center_x": 0.5, "center_y": 0.35, "smart_caption_y": 78.0}
        if source_video_path and source_video_path.exists():
            try:
                face_info = detect_face_and_pose(source_video_path, start, duration)
            except Exception:
                pass

        db.execute("""
            INSERT INTO clips (
                id, project_id, user_id, title, start_time, end_time, duration,
                hook_text, reason, viral_score, score_breakdown_json,
                aspect_ratio, framing_mode, face_center_x, face_center_y, smart_caption_y,
                caption_style_json, clip_type, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'custom', 'draft');
        """, (
            clip_id, project_id, current_user["id"], clip_title,
            start, end, duration, hook_text, reason, viral_score,
            breakdown_json, req.aspect_ratio, req.framing_mode,
            face_info["center_x"], face_info["center_y"], face_info["smart_caption_y"],
            caption_style_json
        ))

        clip_row = db.execute("SELECT * FROM clips WHERE id = ?", (clip_id,)).fetchone()
        clip_dict = dict(clip_row)
        clip_dict["score_breakdown"] = score_breakdown
        clip_dict["caption_style"] = default_caption_style
        clip_dict["segments"] = clip_segments

        return clip_dict

@router.get("/{project_id}")
def list_project_clips(project_id: str, current_user: dict[str, Any] = Depends(get_current_user)):
    """Lists all clips belonging to a specific project."""
    with get_db() as db:
        proj_row = db.execute("SELECT user_id FROM projects WHERE id = ?", (project_id,)).fetchone()
        if not proj_row or proj_row[0] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        clip_rows = db.execute("""
            SELECT * FROM clips
            WHERE project_id = ?
            ORDER BY start_time ASC;
        """, (project_id,)).fetchall()

        clips = []
        for r in clip_rows:
            c = dict(r)
            if c.get("score_breakdown_json"):
                try:
                    c["score_breakdown"] = json.loads(c["score_breakdown_json"])
                except Exception:
                    c["score_breakdown"] = {}
            if c.get("caption_style_json"):
                try:
                    c["caption_style"] = json.loads(c["caption_style_json"])
                except Exception:
                    c["caption_style"] = {}
            del c["score_breakdown_json"]
            del c["caption_style_json"]
            clips.append(c)

        return clips

@router.get("/all/user-clips")
def list_all_user_clips(current_user: dict[str, Any] = Depends(get_current_user)):
    """
    Lists all clips belonging to current user across all projects for Clip Studio hub.
    Includes project titles, source paths, session positions, and render state.
    """
    with get_db() as db:
        rows = db.execute("""
            SELECT c.*, p.title AS project_title, p.file_path AS source_video_path,
                   EXISTS(SELECT 1 FROM scheduled_posts sp WHERE sp.clip_id = c.id AND sp.status = 'published') AS is_published,
                   EXISTS(SELECT 1 FROM scheduled_posts sp WHERE sp.clip_id = c.id AND sp.status = 'scheduled') AS is_scheduled
            FROM clips c
            JOIN projects p ON c.project_id = p.id
            WHERE c.user_id = ?
            ORDER BY c.updated_at DESC;
        """, (current_user["id"],)).fetchall()

        clips = []
        for r in rows:
            c = dict(r)
            if c.get("score_breakdown_json"):
                try:
                    c["score_breakdown"] = json.loads(c["score_breakdown_json"])
                except Exception:
                    c["score_breakdown"] = {}
            if c.get("caption_style_json"):
                try:
                    c["caption_style"] = json.loads(c["caption_style_json"])
                except Exception:
                    c["caption_style"] = {}
            if c.get("face_keyframes_json"):
                try:
                    c["face_keyframes"] = json.loads(c["face_keyframes_json"])
                except Exception:
                    c["face_keyframes"] = []
            else:
                c["face_keyframes"] = []
            if c.get("edit_timeline_json"):
                try:
                    c["edit_timeline"] = json.loads(c["edit_timeline_json"])
                except Exception:
                    c["edit_timeline"] = {}
            else:
                c["edit_timeline"] = {}
            clips.append(c)

        return clips

@router.get("/clip/{clip_id}")
def get_clip(clip_id: str, current_user: dict[str, Any] = Depends(get_current_user)):
    """Retrieves a single clip with its project video context."""
    with get_db() as db:
        row = db.execute("""
            SELECT c.*, p.file_path AS source_video_path, p.title AS project_title
            FROM clips c
            JOIN projects p ON c.project_id = p.id
            WHERE c.id = ?;
        """, (clip_id,)).fetchone()

        if not row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Clip not found")

        clip = dict(row)
        if clip["user_id"] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        if clip.get("score_breakdown_json"):
            try:
                clip["score_breakdown"] = json.loads(clip["score_breakdown_json"])
            except Exception:
                clip["score_breakdown"] = {}
        if clip.get("caption_style_json"):
            try:
                clip["caption_style"] = json.loads(clip["caption_style_json"])
            except Exception:
                clip["caption_style"] = {}
        if clip.get("face_keyframes_json"):
            try:
                clip["face_keyframes"] = json.loads(clip["face_keyframes_json"])
            except Exception:
                clip["face_keyframes"] = []
        else:
            clip["face_keyframes"] = []
        if clip.get("edit_timeline_json"):
            try:
                clip["edit_timeline"] = json.loads(clip["edit_timeline_json"])
            except Exception:
                clip["edit_timeline"] = {}
        else:
            clip["edit_timeline"] = {}

        # Fetch relevant segments for this clip
        trans_row = db.execute("SELECT id FROM transcripts WHERE project_id = ?", (clip["project_id"],)).fetchone()
        clip_segments = []
        if trans_row:
            seg_rows = db.execute("""
                SELECT * FROM transcript_segments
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
                # Ensure both start/end and start_time/end_time exist for consistent access
                s["start"] = s["start_time"]
                s["end"] = s["end_time"]
                clip_segments.append(s)

        clip["segments"] = clip_segments

        # Ensure Opus Clip Virality Score, Retention Curve, and Breakdown are fully populated
        breakdown = clip.get("score_breakdown") or {}
        if clip_segments and ("retention_curve" not in breakdown or not clip.get("viral_score")):
            try:
                score_info = calculate_viral_score(clip_segments, clip["duration"])
                clip["viral_score"] = score_info["total_score"]
                clip["score_breakdown"] = score_info["breakdown"]
                clip["retention_curve"] = score_info["retention_curve"]
                clip["assessment"] = score_info["assessment"]
                full_json = json.dumps({
                    **score_info["breakdown"],
                    "retention_curve": score_info["retention_curve"],
                    "assessment": score_info["assessment"]
                })
                db.execute(
                    "UPDATE clips SET viral_score = ?, score_breakdown_json = ?, reason = ? WHERE id = ?",
                    (score_info["total_score"], full_json, score_info["recommendation_reason"], clip_id)
                )
            except Exception as e:
                logger.warning(f"Failed to auto-populate viral score breakdown: {e}")
        elif "retention_curve" in breakdown:
            clip["retention_curve"] = breakdown.get("retention_curve", [])
            clip["assessment"] = breakdown.get("assessment", {})

        # Ensure face tracking and smart caption placement coordinates exist
        if clip.get("face_center_x") is None or clip.get("face_center_x") == 0:
            source_video_path = Path(clip["source_video_path"]) if clip.get("source_video_path") else None
            if source_video_path and source_video_path.exists():
                try:
                    f_info = detect_face_and_pose(source_video_path, clip["start_time"], clip["duration"])
                    clip["face_center_x"] = f_info["center_x"]
                    clip["face_center_y"] = f_info["center_y"]
                    clip["smart_caption_y"] = f_info["smart_caption_y"]
                    db.execute("""
                        UPDATE clips SET face_center_x = ?, face_center_y = ?, smart_caption_y = ?
                        WHERE id = ?;
                    """, (f_info["center_x"], f_info["center_y"], f_info["smart_caption_y"], clip_id))
                except Exception:
                    clip["face_center_x"] = 0.5
                    clip["face_center_y"] = 0.35
                    clip["smart_caption_y"] = 78.0
            else:
                clip["face_center_x"] = 0.5
                clip["face_center_y"] = 0.35
                clip["smart_caption_y"] = 78.0

        return clip

@router.post("/clip/{clip_id}/recalculate-viral-score")
def recalculate_clip_viral_score(clip_id: str, current_user: dict[str, Any] = Depends(get_current_user)):
    """
    Recalculates Opus Clip-style Virality Score, Second-by-Second Retention Curve, and Actionable Breakdown.
    """
    with get_db() as db:
        row = db.execute("SELECT * FROM clips WHERE id = ?", (clip_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Clip not found")
        clip = dict(row)
        if clip["user_id"] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        trans_row = db.execute("SELECT id FROM transcripts WHERE project_id = ?", (clip["project_id"],)).fetchone()
        clip_segments = []
        if trans_row:
            seg_rows = db.execute("""
                SELECT * FROM transcript_segments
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
                s["start"] = s["start_time"]
                s["end"] = s["end_time"]
                clip_segments.append(s)

        score_info = calculate_viral_score(clip_segments, clip["duration"])
        full_breakdown = {
            **score_info["breakdown"],
            "retention_curve": score_info["retention_curve"],
            "assessment": score_info["assessment"]
        }
        breakdown_json = json.dumps(full_breakdown)
        reason = score_info["recommendation_reason"]
        viral_score = score_info["total_score"]

        db.execute("""
            UPDATE clips
            SET viral_score = ?, score_breakdown_json = ?, reason = ?
            WHERE id = ?;
        """, (viral_score, breakdown_json, reason, clip_id))

        return {
            "success": True,
            "clip_id": clip_id,
            "viral_score": viral_score,
            "score_breakdown": score_info["breakdown"],
            "retention_curve": score_info["retention_curve"],
            "assessment": score_info["assessment"],
            "reason": reason
        }

@router.get("/clip/{clip_id}/broll-cues")
def get_clip_broll_cues(clip_id: str, current_user: dict[str, Any] = Depends(get_current_user)):
    """
    Returns detected narrative cutaways for stock B-Roll video insertion.
    """
    with get_db() as db:
        row = db.execute("SELECT * FROM clips WHERE id = ?", (clip_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Clip not found")
        clip = dict(row)
        if clip["user_id"] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        trans_row = db.execute("SELECT id FROM transcripts WHERE project_id = ?", (clip["project_id"],)).fetchone()
        clip_segments = []
        if trans_row:
            seg_rows = db.execute("""
                SELECT * FROM transcript_segments
                WHERE transcript_id = ?
                  AND end_time >= ?
                  AND start_time <= ?
                ORDER BY segment_index ASC;
            """, (trans_row[0], clip["start_time"], clip["end_time"])).fetchall()
            for sr in seg_rows:
                s = dict(sr)
                s["start"] = s["start_time"]
                s["end"] = s["end_time"]
                clip_segments.append(s)

        from app.services.broll_engine import detect_broll_cutaways
        cues = detect_broll_cutaways(clip_segments, clip["start_time"], clip["duration"])
        return {
            "clip_id": clip_id,
            "total_cues": len(cues),
            "broll_cues": cues
        }

@router.put("/clip/{clip_id}")
def update_clip(
    clip_id: str,
    req: UpdateClipRequest,
    current_user: dict[str, Any] = Depends(get_current_user)
):
    """Updates clip boundaries, title, aspect ratio, framing mode, or subtitle styling."""
    with get_db() as db:
        row = db.execute("SELECT * FROM clips WHERE id = ?", (clip_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Clip not found")

        clip = dict(row)
        if clip["user_id"] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        updates = []
        params = []

        if req.title is not None:
            updates.append("title = ?")
            params.append(req.title.strip())

        # Get project duration to clamp boundaries safely within video limits
        proj_row = db.execute("SELECT duration_seconds FROM projects WHERE id = ?", (clip["project_id"],)).fetchone()
        max_duration = float(proj_row["duration_seconds"]) if proj_row and proj_row["duration_seconds"] else 7200.0

        raw_start = req.start_time if req.start_time is not None else clip["start_time"]
        raw_end = req.end_time if req.end_time is not None else clip["end_time"]

        new_start = max(0.0, min(float(raw_start), max_duration - 1.0))
        new_end = max(new_start + 1.0, min(float(raw_end), max_duration))

        if req.start_time is not None:
            updates.append("start_time = ?")
            params.append(new_start)

        if req.end_time is not None:
            updates.append("end_time = ?")
            params.append(new_end)

        if req.start_time is not None or req.end_time is not None:
            new_duration = round(max(1.0, new_end - new_start), 2)
            updates.append("duration = ?")
            params.append(new_duration)

        if req.aspect_ratio is not None:
            updates.append("aspect_ratio = ?")
            params.append(req.aspect_ratio)

        if req.framing_mode is not None:
            updates.append("framing_mode = ?")
            params.append(req.framing_mode)

        if req.caption_style is not None:
            updates.append("caption_style_json = ?")
            params.append(json.dumps(req.caption_style))

        if req.face_keyframes is not None:
            updates.append("face_keyframes_json = ?")
            params.append(json.dumps(req.face_keyframes))
            if req.face_keyframes:
                updates.append("face_center_x = ?")
                params.append(req.face_keyframes[0].get("center_x", 0.5))

        if req.last_edit_position is not None:
            updates.append("last_edit_position = ?")
            params.append(req.last_edit_position)

        if req.edit_timeline is not None:
            updates.append("edit_timeline_json = ?")
            params.append(json.dumps(req.edit_timeline))

        # Invalidate existing render when visual, framing, audio, or boundary properties change
        rendering_props_changed = any([
            req.start_time is not None,
            req.end_time is not None,
            req.aspect_ratio is not None,
            req.framing_mode is not None,
            req.caption_style is not None,
            req.face_keyframes is not None
        ])
        if rendering_props_changed:
            updates.append("status = 'draft'")
            updates.append("render_progress = 0")
            old_file = clip.get("rendered_file_path")
            if old_file and Path(old_file).exists():
                try:
                    Path(old_file).unlink()
                except Exception:
                    pass
            updates.append("rendered_file_path = NULL")

        if updates:
            query = f"UPDATE clips SET {', '.join(updates)}, updated_at = CURRENT_TIMESTAMP WHERE id = ?"
            params.append(clip_id)
            db.execute(query, params)

        updated_row = db.execute("SELECT * FROM clips WHERE id = ?", (clip_id,)).fetchone()
        res = dict(updated_row)
        if res.get("caption_style_json"):
            res["caption_style"] = json.loads(res["caption_style_json"])
        if res.get("face_keyframes_json"):
            try:
                res["face_keyframes"] = json.loads(res["face_keyframes_json"])
            except Exception:
                res["face_keyframes"] = []
        else:
            res["face_keyframes"] = []
        if res.get("edit_timeline_json"):
            try:
                res["edit_timeline"] = json.loads(res["edit_timeline_json"])
            except Exception:
                res["edit_timeline"] = {}
        else:
            res["edit_timeline"] = {}

        # Fetch and attach synchronized segments for the updated boundaries
        trans_row = db.execute("SELECT id FROM transcripts WHERE project_id = ?", (res["project_id"],)).fetchone()
        clip_segments = []
        if trans_row:
            seg_rows = db.execute("""
                SELECT * FROM transcript_segments
                WHERE transcript_id = ?
                  AND end_time >= ?
                  AND start_time <= ?
                ORDER BY segment_index ASC;
            """, (trans_row[0], res["start_time"], res["end_time"])).fetchall()

            for sr in seg_rows:
                s = dict(sr)
                if s.get("words_json"):
                    try:
                        s["words"] = json.loads(s["words_json"])
                    except Exception:
                        s["words"] = []
                s["start"] = s["start_time"]
                s["end"] = s["end_time"]
                clip_segments.append(s)

            # If user extended clip into an unsegmented region, auto-create a synchronized editable segment
            if not clip_segments:
                seg_id = str(uuid.uuid4())
                c_title = res.get("title") or "Custom Video Clip"
                words_list = []
                words_tokens = c_title.split()
                dur = max(1.5, res["end_time"] - res["start_time"])
                w_step = dur / max(1, len(words_tokens))
                for idx, w in enumerate(words_tokens):
                    w_s = round(res["start_time"] + idx * w_step, 2)
                    w_e = round(min(res["end_time"], w_s + w_step), 2)
                    words_list.append({"word": w, "start": w_s, "end": w_e, "probability": 0.95})
                
                db.execute("""
                    INSERT INTO transcript_segments (id, transcript_id, segment_index, start_time, end_time, text, words_json, confidence)
                    VALUES (?, ?, 9999, ?, ?, ?, ?, 1.0);
                """, (seg_id, trans_row[0], res["start_time"], res["end_time"], c_title, json.dumps(words_list)))

                clip_segments.append({
                    "id": seg_id,
                    "transcript_id": trans_row[0],
                    "segment_index": 9999,
                    "start_time": res["start_time"],
                    "end_time": res["end_time"],
                    "start": res["start_time"],
                    "end": res["end_time"],
                    "text": c_title,
                    "words": words_list,
                    "confidence": 1.0
                })

        res["segments"] = clip_segments
        return res


class ReviewClipRequest(BaseModel):
    review_status: str  # "approved" | "rejected" | "pending"
    title: Optional[str] = None
    reaction_text: Optional[str] = None


@router.patch("/clip/{clip_id}/review")
def review_clip_status(
    clip_id: str,
    req: ReviewClipRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    """Updates clip review status (approved/rejected/pending) and optional title/reaction for Swipe Review Feed."""
    status_val = req.review_status.strip().lower()
    if status_val not in ("approved", "rejected", "pending"):
        raise HTTPException(status_code=400, detail="review_status must be approved, rejected, or pending")

    with get_db() as db:
        row = db.execute("SELECT id, user_id FROM clips WHERE id = ?", (clip_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Clip not found")
        if row["user_id"] != current_user["id"]:
            raise HTTPException(status_code=403, detail="Access denied")

        updates = ["review_status = ?"]
        params: list[Any] = [status_val]
        if req.title is not None and req.title.strip():
            updates.append("title = ?")
            params.append(req.title.strip())
        if req.reaction_text is not None:
            updates.append("reaction_text = ?")
            params.append(req.reaction_text.strip()[:40])

        params.append(clip_id)
        db.execute(f"UPDATE clips SET {', '.join(updates)}, updated_at = CURRENT_TIMESTAMP WHERE id = ?", params)
        updated = db.execute("SELECT id, title, review_status, reaction_text FROM clips WHERE id = ?", (clip_id,)).fetchone()
        return {"success": True, **dict(updated)}

@router.post("/clip/{clip_id}/resync-transcript")
def resync_clip_transcript(
    clip_id: str,
    req: Optional[ResyncTranscriptRequest] = None,
    current_user: dict[str, Any] = Depends(get_current_user)
):
    """
    Re-synchronizes and re-attaches transcript segments matching the clip's current start & end times.
    Ensures that when a user manually lengthens a clip, all subtitles across the extended range
    are immediately loaded with precise word-level karaoke timestamps.
    """
    with get_db() as db:
        row = db.execute("SELECT * FROM clips WHERE id = ?", (clip_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Clip not found")
        clip = dict(row)
        if clip["user_id"] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        proj_row = db.execute("SELECT duration_seconds FROM projects WHERE id = ?", (clip["project_id"],)).fetchone()
        max_duration = float(proj_row["duration_seconds"]) if proj_row and proj_row["duration_seconds"] else 7200.0

        use_start = clip["start_time"]
        use_end = clip["end_time"]
        if req and req.start_time is not None:
            use_start = max(0.0, min(float(req.start_time), max_duration - 1.0))
        if req and req.end_time is not None:
            use_end = max(use_start + 1.0, min(float(req.end_time), max_duration))

        if req and (req.start_time is not None or req.end_time is not None):
            db.execute("UPDATE clips SET start_time = ?, end_time = ?, duration = ?, status = 'draft', rendered_file_path = NULL WHERE id = ?",
                       (use_start, use_end, round(use_end - use_start, 2), clip_id))

        trans_row = db.execute("SELECT id FROM transcripts WHERE project_id = ?", (clip["project_id"],)).fetchone()
        if not trans_row:
            return {"clip_id": clip_id, "start_time": use_start, "end_time": use_end, "segments": [], "count": 0}

        seg_rows = db.execute("""
            SELECT * FROM transcript_segments
            WHERE transcript_id = ?
              AND end_time >= ?
              AND start_time <= ?
            ORDER BY segment_index ASC;
        """, (trans_row[0], use_start, use_end)).fetchall()

        clip_segments = []
        for sr in seg_rows:
            s = dict(sr)
            if s.get("words_json"):
                try:
                    s["words"] = json.loads(s["words_json"])
                except Exception:
                    s["words"] = []
            s["start"] = s["start_time"]
            s["end"] = s["end_time"]
            clip_segments.append(s)

        # Fallback if unsegmented region: ensure full video coverage
        if not clip_segments:
            seg_id = str(uuid.uuid4())
            c_title = clip.get("title") or "Custom Video Clip"
            words_tokens = c_title.split()
            dur = max(1.5, use_end - use_start)
            w_step = dur / max(1, len(words_tokens))
            words_list = []
            for idx, w in enumerate(words_tokens):
                w_s = round(use_start + idx * w_step, 2)
                w_e = round(min(use_end, w_s + w_step), 2)
                words_list.append({"word": w, "start": w_s, "end": w_e, "probability": 0.95})
            
            db.execute("""
                INSERT INTO transcript_segments (id, transcript_id, segment_index, start_time, end_time, text, words_json, confidence)
                VALUES (?, ?, 9999, ?, ?, ?, ?, 1.0);
            """, (seg_id, trans_row[0], use_start, use_end, c_title, json.dumps(words_list)))
            clip_segments.append({
                "id": seg_id,
                "transcript_id": trans_row[0],
                "segment_index": 9999,
                "start_time": use_start,
                "end_time": use_end,
                "start": use_start,
                "end": use_end,
                "text": c_title,
                "words": words_list
            })

        return {
            "clip_id": clip_id,
            "start_time": use_start,
            "end_time": use_end,
            "segments": clip_segments,
            "count": len(clip_segments)
        }

@router.put("/clip/{clip_id}/session")
def save_clip_session(
    clip_id: str,
    req: SaveSessionRequest,
    current_user: dict[str, Any] = Depends(get_current_user)
):
    """Auto-saves user editing session (Claude-style resume timestamp, keyframes, timeline)."""
    with get_db() as db:
        row = db.execute("SELECT user_id FROM clips WHERE id = ?", (clip_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Clip not found")
        if row[0] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        updates = ["last_edit_position = ?", "updated_at = CURRENT_TIMESTAMP"]
        params = [req.last_edit_position]

        if req.face_keyframes is not None:
            updates.append("face_keyframes_json = ?")
            params.append(json.dumps(req.face_keyframes))
            if req.face_keyframes:
                updates.append("face_center_x = ?")
                params.append(req.face_keyframes[0].get("center_x", 0.5))

        if req.caption_style is not None:
            updates.append("caption_style_json = ?")
            params.append(json.dumps(req.caption_style))

        if req.edit_timeline is not None:
            updates.append("edit_timeline_json = ?")
            params.append(json.dumps(req.edit_timeline))

        params.append(clip_id)
        db.execute(f"UPDATE clips SET {', '.join(updates)} WHERE id = ?", params)

        return {
            "success": True,
            "clip_id": clip_id,
            "last_edit_position": req.last_edit_position,
            "message": "Session auto-saved successfully"
        }

@router.put("/clip/{clip_id}/keyframes")
def update_clip_keyframes(
    clip_id: str,
    req: SaveKeyframesRequest,
    current_user: dict[str, Any] = Depends(get_current_user)
):
    """Saves manual face tracking keyframes across clip timeline."""
    with get_db() as db:
        row = db.execute("SELECT user_id FROM clips WHERE id = ?", (clip_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Clip not found")
        if row[0] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        keyframes_json = json.dumps(req.keyframes)
        first_x = req.keyframes[0].get("center_x", 0.5) if req.keyframes else 0.5

        db.execute("""
            UPDATE clips
            SET face_keyframes_json = ?, face_center_x = ?, framing_mode = 'face_track', status = 'draft', render_progress = 0, rendered_file_path = NULL, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?;
        """, (keyframes_json, first_x, clip_id))

        return {
            "success": True,
            "clip_id": clip_id,
            "keyframes": req.keyframes,
            "count": len(req.keyframes),
            "message": "Face tracking keyframes updated successfully"
        }

def analyze_clip_ai_position(video_path: str, start_time: float, framing_mode: str, duration: float = 20.0) -> dict[str, Any]:
    """Analyzes video framing and facial composition to place captions where they won't obscure the subject."""
    if framing_mode in ("split_screen", "podcast_split"):
        return {
            "position": "middle",
            "y_offset_percent": 50.0,
            "horizontal_align": "center",
            "recommended_preset": "hormozi",
            "reason": "AI Vision: 2-Speaker split podcast detected. Caption placed at Center Screen (50%) aligned with divider line."
        }
    try:
        f_info = detect_face_and_pose(Path(video_path), start_time, duration)
        cy = f_info["center_y"]
        cx = f_info["center_x"]
        smart_y = f_info["smart_caption_y"]

        if cy <= 0.45:
            return {
                "position": "lower_third",
                "y_offset_percent": smart_y,
                "horizontal_align": "center",
                "face_center_x": cx,
                "face_center_y": cy,
                "recommended_preset": "submagic",
                "reason": f"AI Face Tracking: Active speaker face detected at upper frame (X: {cx*100:.0f}%, Y: {cy*100:.0f}%). Caption positioned at Lower Third ({smart_y:.0f}%) to keep face 100% unobstructed."
            }
        elif cy >= 0.60:
            return {
                "position": "top",
                "y_offset_percent": smart_y,
                "horizontal_align": "center",
                "face_center_x": cx,
                "face_center_y": cy,
                "recommended_preset": "mrbeast",
                "reason": f"AI Face Tracking: Active speaker detected in lower frame (X: {cx*100:.0f}%, Y: {cy*100:.0f}%). Caption placed at Top Header ({smart_y:.0f}%) to prevent covering the subject."
            }
        else:
            return {
                "position": "lower_third",
                "y_offset_percent": smart_y,
                "horizontal_align": "center",
                "face_center_x": cx,
                "face_center_y": cy,
                "recommended_preset": "hormozi",
                "reason": f"AI Face Tracking: Speaker in mid frame (X: {cx*100:.0f}%, Y: {cy*100:.0f}%). Captions safely placed at {smart_y:.0f}% Y-offset."
            }
    except Exception as e:
        logger.warning(f"AI position fallback: {e}")
        return {
            "position": "lower_third",
            "y_offset_percent": 74.0,
            "horizontal_align": "center",
            "recommended_preset": "hormozi",
            "reason": "AI Standard: Lower Third (74%) provides maximum clarity on vertical 9:16 mobile feeds."
        }

@router.post("/clip/{clip_id}/ai-position")
def get_ai_smart_position(clip_id: str, current_user: dict[str, Any] = Depends(get_current_user)):
    """Analyzes clip visual framing to automatically determine optimal title/subtitle placement."""
    with get_db() as db:
        row = db.execute("""
            SELECT c.*, p.file_path as source_video_path, p.user_id as project_user_id
            FROM clips c
            JOIN projects p ON c.project_id = p.id
            WHERE c.id = ?
        """, (clip_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Clip not found")
        clip = dict(row)
        if clip["project_user_id"] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        recommendation = analyze_clip_ai_position(
            clip["source_video_path"],
            clip["start_time"],
            clip.get("framing_mode", "center"),
            duration=clip.get("duration", 20.0)
        )
        if "face_center_x" in recommendation:
            db.execute("""
                UPDATE clips
                SET face_center_x = ?, face_center_y = ?, smart_caption_y = ?
                WHERE id = ?;
            """, (recommendation["face_center_x"], recommendation["face_center_y"], recommendation["y_offset_percent"], clip_id))
        return recommendation

@router.post("/clip/{clip_id}/transliterate")
def transliterate_clip_subtitles(clip_id: str, current_user: dict[str, Any] = Depends(get_current_user)):
    """Bidirectionally toggles subtitles between Devanagari and Hinglish directly from the Clip Editor."""
    from app.services.transliteration import toggle_script

    with get_db() as db:
        row = db.execute("SELECT * FROM clips WHERE id = ?", (clip_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Clip not found")
        clip = dict(row)
        if clip["user_id"] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        trans_row = db.execute("SELECT id, full_text FROM transcripts WHERE project_id = ?", (clip["project_id"],)).fetchone()
        if not trans_row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No transcript found for this video")

        transcript_id = trans_row["id"]
        full_text = trans_row["full_text"] or ""
        new_full_text, new_script = toggle_script(full_text)
        new_lang = "hi-Latn" if new_script == "hinglish" else "hi"
        db.execute("UPDATE transcripts SET full_text = ?, language = ? WHERE id = ?", (new_full_text, new_lang, transcript_id))

        # Transliterate segments
        seg_rows = db.execute(
            "SELECT id, text, words_json FROM transcript_segments WHERE transcript_id = ?",
            (transcript_id,)
        ).fetchall()

        for s in seg_rows:
            new_text, _ = toggle_script(s["text"] or "", target_script=new_script)
            words = json.loads(s["words_json"]) if s["words_json"] else []
            new_words = []
            for w in words:
                new_w = dict(w)
                converted_w, _ = toggle_script(w.get("word", ""), target_script=new_script)
                new_w["word"] = converted_w
                new_words.append(new_w)

            db.execute(
                "UPDATE transcript_segments SET text = ?, words_json = ? WHERE id = ?",
                (new_text, json.dumps(new_words), s["id"])
            )

        # Fetch updated segments for this clip
        updated_segs = db.execute("""
            SELECT * FROM transcript_segments
            WHERE transcript_id = ?
              AND end_time >= ?
              AND start_time <= ?
            ORDER BY segment_index ASC;
        """, (transcript_id, clip["start_time"], clip["end_time"])).fetchall()

        clip_segments = []
        for sr in updated_segs:
            s = dict(sr)
            if s.get("words_json"):
                try:
                    s["words"] = json.loads(s["words_json"])
                except Exception:
                    s["words"] = []
            s["start"] = s["start_time"]
            s["end"] = s["end_time"]
            clip_segments.append(s)

        return {
            "success": True,
            "script": new_script,
            "segments": clip_segments,
            "message": f"Subtitles switched to {new_script.title()} successfully!"
        }

@router.delete("/clip/{clip_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_clip(clip_id: str, current_user: dict[str, Any] = Depends(get_current_user)):
    """Deletes a clip and any associated rendered media."""
    with get_db() as db:
        row = db.execute("SELECT * FROM clips WHERE id = ?", (clip_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Clip not found")

        clip = dict(row)
        if clip["user_id"] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        if clip["rendered_file_path"]:
            try:
                import pathlib
                pathlib.Path(clip["rendered_file_path"]).unlink(missing_ok=True)
            except Exception:
                pass

        db.execute("DELETE FROM clips WHERE id = ?", (clip_id,))
        return None

class SegmentUpdateItem(BaseModel):
    id: Optional[str] = None
    start: float
    end: float
    text: str
    words: Optional[list[dict[str, Any]]] = None

class UpdateSegmentsRequest(BaseModel):
    segments: list[SegmentUpdateItem]

@router.put("/clip/{clip_id}/segments")
def update_clip_segments(
    clip_id: str,
    req: UpdateSegmentsRequest,
    current_user: dict[str, Any] = Depends(get_current_user)
):
    """Saves updated subtitle segments and word timings directly for a clip."""
    with get_db() as db:
        clip_row = db.execute("SELECT * FROM clips WHERE id = ?", (clip_id,)).fetchone()
        if not clip_row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Clip not found")
        if clip_row["user_id"] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        trans_row = db.execute("SELECT id FROM transcripts WHERE project_id = ?", (clip_row["project_id"],)).fetchone()
        if not trans_row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transcript not found")
        transcript_id = trans_row[0]

        for seg in req.segments:
            words_json = json.dumps(seg.words) if seg.words else None
            if seg.id:
                db.execute("""
                    UPDATE transcript_segments
                    SET text = ?, start_time = ?, end_time = ?, words_json = ?
                    WHERE id = ? AND transcript_id = ?;
                """, (seg.text.strip(), seg.start, seg.end, words_json, seg.id, transcript_id))
            else:
                new_id = str(uuid.uuid4())
                max_idx_row = db.execute("SELECT MAX(segment_index) FROM transcript_segments WHERE transcript_id = ?", (transcript_id,)).fetchone()
                next_idx = ((max_idx_row[0] or 0) if max_idx_row else 0) + 1
                db.execute("""
                    INSERT INTO transcript_segments (id, transcript_id, segment_index, start_time, end_time, text, words_json, confidence)
                    VALUES (?, ?, ?, ?, ?, ?, ?, 1.0);
                """, (new_id, transcript_id, next_idx, seg.start, seg.end, seg.text.strip(), words_json))

        return {"message": "Transcript segments saved successfully", "count": len(req.segments)}

@router.post("/clip/{clip_id}/analyze-face")
def analyze_clip_face(clip_id: str, current_user: dict[str, Any] = Depends(get_current_user)):
    """Runs face and speaker tracking to compute optimal framing and smart non-colliding caption placement."""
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

        source_video_path = Path(clip["source_video_path"]) if clip.get("source_video_path") else None
        if not source_video_path or not source_video_path.exists():
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Source video not found")

        face_info = detect_face_and_pose(source_video_path, clip["start_time"], clip["duration"])
        db.execute("""
            UPDATE clips
            SET face_center_x = ?, face_center_y = ?, smart_caption_y = ?
            WHERE id = ?;
        """, (face_info["center_x"], face_info["center_y"], face_info["smart_caption_y"], clip_id))

        return {
            "clip_id": clip_id,
            "face_center_x": face_info["center_x"],
            "face_center_y": face_info["center_y"],
            "smart_caption_y": face_info["smart_caption_y"],
            "face_detected": face_info["face_detected"],
            "message": "Face tracking and smart caption placement analyzed successfully"
        }

class ApplyCaptionTypeRequest(BaseModel):
    display_mode: Optional[str] = "karaoke"
    preset: Optional[str] = "hormozi"
    script: Optional[str] = None

@router.get("/clip/{clip_id}/export/{format}")
def export_clip_subtitles(
    clip_id: str,
    format: str,
    current_user: dict[str, Any] = Depends(get_current_user)
):
    """
    Exports subtitles specifically sliced for this clip in multiple formats:
    - srt: SubRip format (.srt) with timestamps relative to clip start (00:00:00,000)
    - vtt: WebVTT format (.vtt)
    - ass: Styled Advanced SubStation Alpha (.ass)
    - txt: Clean plaintext transcript
    - json: Structured segments & word tokens
    """
    import re
    fmt = format.lower().strip(".")
    if fmt not in ("srt", "vtt", "ass", "txt", "json"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Unsupported format: '{fmt}'. Supported: srt, vtt, ass, txt, json")

    with get_db() as db:
        row = db.execute("SELECT * FROM clips WHERE id = ?", (clip_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Clip not found")
        clip = dict(row)
        if clip["user_id"] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        trans_row = db.execute("SELECT id FROM transcripts WHERE project_id = ?", (clip["project_id"],)).fetchone()
        if not trans_row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transcript not ready")
        transcript_id = trans_row[0]

        start_t = float(clip["start_time"])
        end_t = float(clip["end_time"])

        seg_rows = db.execute("""
            SELECT * FROM transcript_segments
            WHERE transcript_id = ?
              AND end_time > ?
              AND start_time < ?
            ORDER BY segment_index ASC;
        """, (transcript_id, start_t, end_t)).fetchall()

        relative_segments = []
        for sr in seg_rows:
            s = dict(sr)
            words = []
            if s.get("words_json"):
                try:
                    words = json.loads(s["words_json"])
                except Exception:
                    words = []

            rel_words = []
            for w in words:
                w_start = float(w.get("start", 0.0))
                w_end = float(w.get("end", 0.0))
                if w_end > start_t and w_start < end_t:
                    rel_words.append({
                        "word": w.get("word", ""),
                        "start": round(max(0.0, w_start - start_t), 3),
                        "end": round(min(end_t - start_t, max(0.05, w_end - start_t)), 3),
                        "probability": w.get("probability", 1.0)
                    })

            s_start = round(max(0.0, float(s["start_time"]) - start_t), 3)
            s_end = round(min(end_t - start_t, max(s_start + 0.1, float(s["end_time"]) - start_t)), 3)

            relative_segments.append({
                "start": s_start,
                "end": s_end,
                "text": s.get("text", "").strip(),
                "words": rel_words
            })

    safe_title = re.sub(r'[^\w\s-]', '', clip.get('title') or 'clip').strip().replace(' ', '_') or 'clip'

    if fmt == "srt":
        content = export_srt(relative_segments)
        return Response(
            content=content,
            media_type="application/x-subrip",
            headers={"Content-Disposition": f'attachment; filename="{safe_title}.srt"'}
        )
    elif fmt == "vtt":
        content = export_vtt(relative_segments)
        return Response(
            content=content,
            media_type="text/vtt",
            headers={"Content-Disposition": f'attachment; filename="{safe_title}.vtt"'}
        )
    elif fmt == "ass":
        import tempfile
        style_cfg = {}
        if clip.get("caption_style_json"):
            try:
                style_cfg = json.loads(clip["caption_style_json"])
            except Exception:
                pass
        with tempfile.NamedTemporaryFile(suffix=".ass", delete=False) as tmp:
            tmp_path = Path(tmp.name)
        generate_ass_subtitles(relative_segments, 0.0, tmp_path, style_cfg)
        content = tmp_path.read_text(encoding="utf-8")
        tmp_path.unlink(missing_ok=True)
        return Response(
            content=content,
            media_type="text/plain; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{safe_title}.ass"'}
        )
    elif fmt == "txt":
        content = "\n".join(seg["text"] for seg in relative_segments if seg["text"])
        return Response(
            content=content,
            media_type="text/plain; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{safe_title}.txt"'}
        )
    elif fmt == "json":
        return Response(
            content=json.dumps({"clip_id": clip_id, "title": clip["title"], "duration": end_t - start_t, "segments": relative_segments}, indent=2, ensure_ascii=False),
            media_type="application/json; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{safe_title}.json"'}
        )

@router.post("/clip/{clip_id}/generate-caption-types")
def generate_multiple_caption_types(clip_id: str, current_user: dict[str, Any] = Depends(get_current_user)):
    """
    Generates multiple caption variations for a clip:
    - Display layouts: Single Word Pop, 2-3 Word Chunks, Word Karaoke, Clean Sentence
    - Scripts: Devanagari Hindi, Romanized Hinglish
    - Stylized presets: Hormozi, MrBeast, Ali Abdaal, Desi Creator, Neon, Red Alert, Golden Luxury, Submagic
    """
    with get_db() as db:
        row = db.execute("SELECT * FROM clips WHERE id = ?", (clip_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Clip not found")
        clip = dict(row)
        if clip["user_id"] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        trans_row = db.execute("SELECT id FROM transcripts WHERE project_id = ?", (clip["project_id"],)).fetchone()
        if not trans_row:
            return {"layouts": [], "presets": [], "scripts": {}}

        start_t = float(clip["start_time"])
        end_t = float(clip["end_time"])

        seg_rows = db.execute("""
            SELECT * FROM transcript_segments
            WHERE transcript_id = ?
              AND end_time > ?
              AND start_time < ?
            ORDER BY segment_index ASC;
        """, (trans_row[0], start_t, end_t)).fetchall()

        segments = []
        all_words = []
        for sr in seg_rows:
            s = dict(sr)
            words = json.loads(s["words_json"]) if s.get("words_json") else []
            s["start"] = max(0.0, float(s["start_time"]) - start_t)
            s["end"] = max(s["start"] + 0.1, float(s["end_time"]) - start_t)
            s["words"] = words
            segments.append(s)
            all_words.extend(words)

    # 1. Single Word Pop Cards
    single_word_cards = [
        {"word": w.get("word", ""), "start": max(0.0, float(w.get("start", 0.0)) - start_t), "end": max(0.05, float(w.get("end", 0.0)) - start_t)}
        for w in all_words if w.get("word")
    ]

    # 2. 2-3 Word Chunks
    chunks_cards = []
    chunk_sz = 3
    for i in range(0, len(all_words), chunk_sz):
        grp = all_words[i:i + chunk_sz]
        if grp:
            chunks_cards.append({
                "text": " ".join(w.get("word", "") for w in grp),
                "start": max(0.0, float(grp[0].get("start", 0.0)) - start_t),
                "end": max(0.1, float(grp[-1].get("end", 0.0)) - start_t),
                "words": grp
            })

    # 3. Scripts
    full_text = " ".join(s.get("text", "") for s in segments)
    devanagari_sample = hinglish_to_devanagari(full_text) if not is_devanagari(full_text) else full_text
    hinglish_sample = devanagari_to_hinglish(full_text) if is_devanagari(full_text) else full_text

    # 4. Creator Presets
    presets_catalog = [
        {"id": "hormozi", "name": "🔥 Alex Hormozi", "badge": "Viral Word Karaoke", "font": "Arial Black", "highlight": "#FFFF00", "outline": "#000000", "description": "Bold uppercase with electric yellow active highlight and thick black stroke"},
        {"id": "mrbeast", "name": "⚡ MrBeast Pop", "badge": "High CTR Bounce", "font": "Arial Black", "highlight": "#FFE600", "outline": "#00F0FF", "description": "Dynamic kinetic bounce with cyan & bright yellow contrasting pop"},
        {"id": "ali_abdaal", "name": "✨ Ali Abdaal", "badge": "Minimalist Box", "font": "Playfair Display", "highlight": "#CBD5E1", "outline": "#0F172A", "description": "Clean modern subtitle typography inside subtle translucent dark box"},
        {"id": "desi_creator", "name": "🇮🇳 Desi Creator", "badge": "Hindi/Hinglish Aesthetic", "font": "Nirmala UI", "highlight": "#FDE047", "outline": "#000000", "description": "High-contrast yellow on dark box, designed for Devanagari Hindi & Hinglish"},
        {"id": "submagic", "name": "💫 Submagic Gradient", "badge": "TikTok / Reels", "font": "Arial Black", "highlight": "#00FF66", "outline": "#000000", "description": "Electric cyan & neon green gradient with active pop"},
        {"id": "neon", "name": "💜 Cyberpunk Neon", "badge": "Vibrant Glow", "font": "Montserrat", "highlight": "#FFFF00", "outline": "#00FFFF", "description": "High-saturation cyan glow with yellow contrast for tech & gaming"},
        {"id": "red_alert", "name": "🚨 Red Alert Hook", "badge": "Urgency / Controversy", "font": "Impact", "highlight": "#FF1E27", "outline": "#000000", "description": "High-urgency red & white styling for controversial hooks & breaking news"},
        {"id": "golden_luxury", "name": "🏆 Golden Luxury", "badge": "Finance / Business", "font": "Cinzel", "highlight": "#F59E0B", "outline": "#000000", "description": "Metallic gold & champagne warm white for finance, real estate, and wealth reels"},
        {"id": "clean_reveal", "name": "🎬 Cinematic Clean", "badge": "Podcast Dialogue", "font": "Roboto", "highlight": "#38BDF8", "outline": "#000000", "description": "Crisp white text with subtle sky blue highlight for long-form podcasts"}
    ]

    return {
        "clip_id": clip_id,
        "layouts": [
            {"id": "karaoke", "name": "🎤 Word Karaoke", "description": "Sentence visible, words light up as spoken", "count": len(segments)},
            {"id": "single_word", "name": "🔥 Single Word Pop", "description": "1 dynamic word on screen at a time (TikTok style)", "count": len(single_word_cards)},
            {"id": "chunk_2_3", "name": "⚡ 2-3 Word Chunks", "description": "Punchy bite-sized 2-3 word cards (Hormozi style)", "count": len(chunks_cards)},
            {"id": "sentence", "name": "📜 Clean Sentence", "description": "Traditional clean subtitle sentence", "count": len(segments)}
        ],
        "scripts": {
            "devanagari": devanagari_sample,
            "hinglish": hinglish_sample
        },
        "presets": presets_catalog,
        "sample_segments": segments[:4]
    }

@router.post("/clip/{clip_id}/apply-caption-type")
def apply_caption_type(
    clip_id: str,
    req: ApplyCaptionTypeRequest,
    current_user: dict[str, Any] = Depends(get_current_user)
):
    """Applies the selected caption display mode, preset, and script to the clip for rendering."""
    with get_db() as db:
        row = db.execute("SELECT * FROM clips WHERE id = ?", (clip_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Clip not found")
        clip = dict(row)
        if clip["user_id"] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        style_cfg = {}
        if clip.get("caption_style_json"):
            try:
                style_cfg = json.loads(clip["caption_style_json"])
            except Exception:
                pass

        if req.display_mode:
            style_cfg["display_mode"] = req.display_mode
        if req.preset:
            style_cfg["preset"] = req.preset

        db.execute("""
            UPDATE clips
            SET caption_style_json = ?
            WHERE id = ?;
        """, (json.dumps(style_cfg), clip_id))

        return {
            "success": True,
            "clip_id": clip_id,
            "display_mode": style_cfg.get("display_mode"),
            "preset": style_cfg.get("preset"),
            "message": "Caption type applied successfully. Will be burned into video on render."
        }
