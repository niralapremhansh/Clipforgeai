"""
ClipForge AI - Speech Transcription Router
Handles transcription execution, segment retrieval, inline manual correction,
and export to SRT, VTT, and TXT subtitle formats.
"""

import json
import logging
import uuid
from typing import Any, Optional
from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel
from app.auth import get_current_user
from app.database import get_db, row_to_dict
from app.services.transcription import export_srt, export_vtt, get_engine_status, transcribe_video

logger = logging.getLogger("clipforge.transcription")

router = APIRouter(prefix="/transcripts", tags=["Transcription"])

class SegmentUpdateRequest(BaseModel):
    text: str

def run_transcription_background(
    project_id: str,
    file_path: str,
    user_id: str,
    language: Optional[str] = None,
    speed_mode: str = "fast",
    model_size: Optional[str] = None
):
    """Executes high-speed transcription in background worker and saves results to DB."""
    # 1. Update project status to 'transcribing'
    with get_db() as db:
        db.execute("UPDATE projects SET status = 'transcribing', error_message = NULL WHERE id = ?", (project_id,))

    # 2. Execute AI speech recognition completely OUTSIDE of any database transaction
    try:
        result = transcribe_video(
            file_path,
            language=language,
            speed_mode=speed_mode,
            model_size=model_size
        )
    except Exception as e:
        logger.error(f"Transcription failed for project {project_id}: {e}", exc_info=True)
        with get_db() as db:
            from app.services.quota_service import refund_reserved_credits
            refund_reserved_credits(db, f"transcribe:{project_id}", reason="transcription_failed")
            db.execute(
                "UPDATE projects SET status = 'failed', error_message = ? WHERE id = ?",
                (str(e)[:300], project_id)
            )
        return

    # 3. Quickly persist transcript and segments to DB in an atomic transaction
    with get_db() as db:
        transcript_id = str(uuid.uuid4())

        # Delete old transcript if retrying
        db.execute("DELETE FROM transcripts WHERE project_id = ?", (project_id,))

        db.execute("""
            INSERT INTO transcripts (id, project_id, language, full_text)
            VALUES (?, ?, ?, ?);
        """, (transcript_id, project_id, result["language"], result["full_text"]))

        # Insert segments
        for seg in result["segments"]:
            seg_id = str(uuid.uuid4())
            words_json = json.dumps(seg.get("words", []))
            db.execute("""
                INSERT INTO transcript_segments (
                    id, transcript_id, segment_index, start_time, end_time,
                    text, words_json, confidence
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?);
            """, (
                seg_id, transcript_id, seg["index"], seg["start"], seg["end"],
                seg["text"], words_json, seg.get("confidence", 1.0)
            ))

        from app.services.quota_service import consume_reserved_credits
        consume_reserved_credits(db, f"transcribe:{project_id}", reason="transcription_completed")
        db.execute("UPDATE projects SET status = 'transcribed', error_message = NULL WHERE id = ?", (project_id,))
        logger.info(f"Project {project_id} successfully transcribed ({len(result['segments'])} segments).")

@router.get("/engine-status")
def get_transcription_engine_status():
    """Returns current transcription hardware acceleration status and specs."""
    return get_engine_status()

@router.post("/{project_id}/transcribe")
def start_transcription(
    project_id: str,
    language: Optional[str] = None,
    speed_mode: str = "fast",
    model_size: Optional[str] = None,
    current_user: dict[str, Any] = Depends(get_current_user)
):
    """Triggers speech-to-text transcription job with auto-hardware acceleration."""
    import threading

    with get_db() as db:
        row = db.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

        project = dict(row)
        if project["user_id"] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        from app.services.quota_service import reserve_processing_credits
        reserve_processing_credits(
            db,
            current_user,
            job_id=f"transcribe:{project_id}",
            duration_seconds=float(project.get("duration_seconds") or 60.0),
            project_id=project_id,
        )
        db.execute("UPDATE projects SET status = 'transcribing', error_message = NULL WHERE id = ?", (project_id,))

    # Launch in a dedicated background worker thread so the HTTP response returns immediately
    thread = threading.Thread(
        target=run_transcription_background,
        args=(project_id, project["file_path"], current_user["id"], language, speed_mode, model_size),
        daemon=True
    )
    thread.start()

    return {
        "message": "Transcription initiated with hardware acceleration",
        "status": "transcribing",
        "speed_mode": speed_mode
    }

@router.get("/{project_id}")
def get_project_transcript(project_id: str, current_user: dict[str, Any] = Depends(get_current_user)):
    """Retrieves full transcript and all timestamped segments."""
    with get_db() as db:
        proj_row = db.execute("SELECT user_id FROM projects WHERE id = ?", (project_id,)).fetchone()
        if not proj_row or proj_row[0] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        trans_row = db.execute("SELECT * FROM transcripts WHERE project_id = ?", (project_id,)).fetchone()
        if not trans_row:
            return {"transcript": None, "segments": []}

        transcript = dict(trans_row)
        segments_rows = db.execute("""
            SELECT * FROM transcript_segments
            WHERE transcript_id = ?
            ORDER BY segment_index ASC;
        """, (transcript["id"],)).fetchall()

        segments = []
        for r in segments_rows:
            seg = dict(r)
            if seg.get("words_json"):
                try:
                    seg["words"] = json.loads(seg["words_json"])
                except Exception:
                    seg["words"] = []
            else:
                seg["words"] = []
            seg["start"] = seg["start_time"]
            seg["end"] = seg["end_time"]
            del seg["words_json"]
            segments.append(seg)

        return {
            "transcript": transcript,
            "segments": segments
        }

@router.put("/{project_id}/segments/{segment_id}")
def update_segment_text(
    project_id: str,
    segment_id: str,
    req: SegmentUpdateRequest,
    current_user: dict[str, Any] = Depends(get_current_user)
):
    """Allows manual correction of transcribed text for any segment."""
    with get_db() as db:
        proj_row = db.execute("SELECT user_id FROM projects WHERE id = ?", (project_id,)).fetchone()
        if not proj_row or proj_row[0] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        db.execute("""
            UPDATE transcript_segments
            SET text = ?
            WHERE id = ?;
        """, (req.text.strip(), segment_id))

        # Update full_text in transcripts
        trans_row = db.execute("SELECT id FROM transcripts WHERE project_id = ?", (project_id,)).fetchone()
        if trans_row:
            all_segs = db.execute("""
                SELECT text FROM transcript_segments
                WHERE transcript_id = ?
                ORDER BY segment_index ASC;
            """, (trans_row[0],)).fetchall()
            updated_full_text = " ".join(s[0] for s in all_segs)
            db.execute("UPDATE transcripts SET full_text = ? WHERE id = ?", (updated_full_text, trans_row[0]))

        return {"message": "Segment updated successfully"}

@router.get("/{project_id}/export/srt")
def export_transcript_srt(project_id: str, current_user: dict[str, Any] = Depends(get_current_user)):
    """Exports transcript as formatted .srt subtitle file."""
    with get_db() as db:
        proj_row = db.execute("SELECT user_id, title FROM projects WHERE id = ?", (project_id,)).fetchone()
        if not proj_row or proj_row[0] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        trans_row = db.execute("SELECT id FROM transcripts WHERE project_id = ?", (project_id,)).fetchone()
        if not trans_row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transcript not ready")

        segments = db.execute("""
            SELECT start_time AS start, end_time AS end, text
            FROM transcript_segments WHERE transcript_id = ?
            ORDER BY segment_index ASC;
        """, (trans_row[0],)).fetchall()

        srt_content = export_srt([dict(s) for s in segments])
        filename = f"{proj_row[1].replace(' ', '_')}.srt"
        return Response(
            content=srt_content,
            media_type="application/x-subrip",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'}
        )

@router.get("/{project_id}/export/vtt")
def export_transcript_vtt(project_id: str, current_user: dict[str, Any] = Depends(get_current_user)):
    """Exports transcript as formatted .vtt WebVTT file."""
    with get_db() as db:
        proj_row = db.execute("SELECT user_id, title FROM projects WHERE id = ?", (project_id,)).fetchone()
        if not proj_row or proj_row[0] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        trans_row = db.execute("SELECT id FROM transcripts WHERE project_id = ?", (project_id,)).fetchone()
        if not trans_row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transcript not ready")

        segments = db.execute("""
            SELECT start_time AS start, end_time AS end, text
            FROM transcript_segments WHERE transcript_id = ?
            ORDER BY segment_index ASC;
        """, (trans_row[0],)).fetchall()

        vtt_content = export_vtt([dict(s) for s in segments])
        filename = f"{proj_row[1].replace(' ', '_')}.vtt"
        return Response(
            content=vtt_content,
            media_type="text/vtt",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'}
        )

class TransliterateRequest(BaseModel):
    target_script: Optional[str] = None  # None = auto-toggle between devanagari & hinglish

@router.post("/{project_id}/transliterate")
def transliterate_project_transcript(
    project_id: str,
    req: Optional[TransliterateRequest] = None,
    current_user: dict[str, Any] = Depends(get_current_user)
):
    """
    One-click script switcher: Bidirectionally converts Devanagari Hindi transcript and word tokens
    into Roman Hinglish (or vice versa) while preserving all millisecond timings (Clucap capability).
    """
    from app.services.transliteration import toggle_script

    target = req.target_script.lower() if (req and req.target_script) else None

    with get_db() as db:
        proj_row = db.execute("SELECT user_id FROM projects WHERE id = ?", (project_id,)).fetchone()
        if not proj_row or proj_row[0] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        trans_row = db.execute("SELECT id, full_text FROM transcripts WHERE project_id = ?", (project_id,)).fetchone()
        if not trans_row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transcript not found")

        transcript_id = trans_row["id"]
        full_text = trans_row["full_text"] or ""

        # Toggle or apply target script to full text
        new_full_text, new_script = toggle_script(full_text, target_script=target)
        new_lang = "hi-Latn" if new_script == "hinglish" else "hi"
        db.execute("UPDATE transcripts SET full_text = ?, language = ? WHERE id = ?", (new_full_text, new_lang, transcript_id))

        # Transliterate segments and word arrays
        seg_rows = db.execute(
            "SELECT id, text, words_json FROM transcript_segments WHERE transcript_id = ?",
            (transcript_id,)
        ).fetchall()

        for s in seg_rows:
            seg_text = s["text"] or ""
            new_text, _ = toggle_script(seg_text, target_script=new_script)
            words = json.loads(s["words_json"]) if s["words_json"] else []
            new_words = []
            for w in words:
                new_w = dict(w)
                raw_word = w.get("word", "")
                converted_w, _ = toggle_script(raw_word, target_script=new_script)
                new_w["word"] = converted_w
                new_words.append(new_w)

            db.execute(
                "UPDATE transcript_segments SET text = ?, words_json = ? WHERE id = ?",
                (new_text, json.dumps(new_words), s["id"])
            )

        return {
            "success": True,
            "project_id": project_id,
            "script": new_script,
            "segments_updated": len(seg_rows),
            "message": f"Transcript successfully switched to {new_script.title()}."
        }

class TranslateRequest(BaseModel):
    target_language: str = "es"

@router.post("/{project_id}/translate")
def translate_project_transcript(
    project_id: str,
    req: TranslateRequest,
    current_user: dict[str, Any] = Depends(get_current_user)
):
    """
    Translates video transcript and animated subtitle segments into 100+ global languages
    (Spanish, French, German, Japanese, Arabic, etc. - ScaleReach capability).
    """
    from app.services.translator import translate_segments, translate_text

    with get_db() as db:
        proj_row = db.execute("SELECT user_id FROM projects WHERE id = ?", (project_id,)).fetchone()
        if not proj_row or proj_row[0] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

        trans_row = db.execute("SELECT id, full_text FROM transcripts WHERE project_id = ?", (project_id,)).fetchone()
        if not trans_row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transcript not found")

        transcript_id = trans_row["id"]
        full_text = trans_row["full_text"]

        # Translate full text
        translated_full = translate_text(full_text, target_lang=req.target_language)
        db.execute(
            "UPDATE transcripts SET full_text = ?, language = ? WHERE id = ?",
            (translated_full, req.target_language, transcript_id)
        )

        # Translate segments
        seg_rows = db.execute(
            "SELECT id, segment_index, start_time, end_time, text, words_json FROM transcript_segments WHERE transcript_id = ? ORDER BY segment_index ASC",
            (transcript_id,)
        ).fetchall()

        raw_segs = [
            {
                "id": s["id"],
                "start": s["start_time"],
                "end": s["end_time"],
                "text": s["text"],
                "words": json.loads(s["words_json"]) if s["words_json"] else []
            }
            for s in seg_rows
        ]

        trans_segs = translate_segments(raw_segs, target_lang=req.target_language)

        for i, s in enumerate(trans_segs):
            seg_id = raw_segs[i]["id"]
            db.execute(
                "UPDATE transcript_segments SET text = ?, words_json = ? WHERE id = ?",
                (s["text"], json.dumps(s["words"]), seg_id)
            )

        return {
            "success": True,
            "project_id": project_id,
            "target_language": req.target_language,
            "segments_translated": len(trans_segs),
            "message": f"Transcript successfully translated to {req.target_language}."
        }
