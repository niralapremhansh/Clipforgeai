"""
ClipForge AI - Analytics & Performance Feedback Router
Calculates aggregated clip metrics, estimated viral score distributions,
publishing history, and CSV report exports.
"""

import csv
import io
from typing import Any
from fastapi import APIRouter, Depends, Response
from app.auth import get_current_user
from app.database import get_db, row_to_dict

router = APIRouter(prefix="/analytics", tags=["Analytics"])

@router.get("/overview")
def get_analytics_overview(current_user: dict[str, Any] = Depends(get_current_user)):
    """Computes comprehensive metrics and performance breakdown."""
    with get_db() as db:
        # Total counts
        total_projects = db.execute("SELECT COUNT(*) FROM projects WHERE user_id = ?", (current_user["id"],)).fetchone()[0]
        total_clips = db.execute("SELECT COUNT(*) FROM clips WHERE user_id = ?", (current_user["id"],)).fetchone()[0]
        ready_clips = db.execute("SELECT COUNT(*) FROM clips WHERE user_id = ? AND status = 'ready'", (current_user["id"],)).fetchone()[0]
        avg_score = db.execute("SELECT COALESCE(AVG(viral_score), 0) FROM clips WHERE user_id = ?", (current_user["id"],)).fetchone()[0]

        # Scheduled & published counts
        published_posts = db.execute("SELECT COUNT(*) FROM scheduled_posts WHERE user_id = ? AND status = 'published'", (current_user["id"],)).fetchone()[0]
        scheduled_posts = db.execute("SELECT COUNT(*) FROM scheduled_posts WHERE user_id = ? AND status = 'scheduled'", (current_user["id"],)).fetchone()[0]

        # Best performing clips (by estimated viral score)
        top_clips_rows = db.execute("""
            SELECT id, title, duration, viral_score, aspect_ratio, status, created_at
            FROM clips
            WHERE user_id = ?
            ORDER BY viral_score DESC
            LIMIT 5;
        """, (current_user["id"],)).fetchall()

        # Score distribution ranges
        score_ranges = {
            "90-100": db.execute("SELECT COUNT(*) FROM clips WHERE user_id = ? AND viral_score >= 90", (current_user["id"],)).fetchone()[0],
            "80-89": db.execute("SELECT COUNT(*) FROM clips WHERE user_id = ? AND viral_score >= 80 AND viral_score < 90", (current_user["id"],)).fetchone()[0],
            "70-79": db.execute("SELECT COUNT(*) FROM clips WHERE user_id = ? AND viral_score >= 70 AND viral_score < 80", (current_user["id"],)).fetchone()[0],
            "Below 70": db.execute("SELECT COUNT(*) FROM clips WHERE user_id = ? AND viral_score < 70", (current_user["id"],)).fetchone()[0]
        }

        total_clip_secs = db.execute("SELECT COALESCE(SUM(duration), 0) FROM clips WHERE user_id = ?", (current_user["id"],)).fetchone()[0] or 0
        # Roughly 15 min manual editing saved per AI-extracted clip
        hours_saved = round((total_clips * 15.0) / 60.0, 1)
        rounded_avg = round(avg_score, 1)

        if total_clips == 0:
            beginner_tip = "Upload your first long video or paste a link in Projects to let AI find your best viral moments."
        elif ready_clips == 0:
            beginner_tip = "You have extracted clips! Open any clip in Clip Studio and click Download/Render to create your first ready-to-post MP4."
        elif rounded_avg >= 80:
            beginner_tip = "Great hooks! Your clips score 80+ on average — schedule your top 90+ clips on YouTube Shorts or Instagram Reels."
        else:
            beginner_tip = "Tip: Trim the first 2 seconds of silence and turn on Hormozi/MrBeast bold captions to push your Viral Score above 80."

        return {
            "total_projects": total_projects,
            "total_clips": total_clips,
            "ready_clips": ready_clips,
            "published_posts": published_posts,
            "scheduled_posts": scheduled_posts,
            "average_viral_score": rounded_avg,
            "hours_saved": hours_saved,
            "total_clip_minutes": round(total_clip_secs / 60.0, 1),
            "beginner_tip": beginner_tip,
            "top_clips": [dict(r) for r in top_clips_rows],
            "score_distribution": score_ranges
        }

def _score_label(score: float | int | None) -> str:
    s = float(score or 0)
    if s >= 90:
        return "Viral Hit (90+)"
    if s >= 80:
        return "Strong Clip (80-89)"
    if s >= 70:
        return "Good Potential (70-79)"
    return "Needs Stronger Hook (<70)"


@router.get("/export")
def export_analytics_csv(current_user: dict[str, Any] = Depends(get_current_user)):
    """Exports clips and beginner-friendly performance report to downloadable UTF-8 CSV."""
    with get_db() as db:
        rows = db.execute("""
            SELECT c.id, c.title, p.title AS project_title, c.duration,
                   c.viral_score, c.aspect_ratio, c.framing_mode, c.status, c.created_at
            FROM clips c
            LEFT JOIN projects p ON c.project_id = p.id
            WHERE c.user_id = ?
            ORDER BY c.created_at DESC;
        """, (current_user["id"],)).fetchall()

        output = io.StringIO()
        output.write("\ufeff")  # UTF-8 BOM for clean Excel opening
        writer = csv.writer(output)
        writer.writerow([
            "Clip Title",
            "Source Video",
            "Length (sec)",
            "Viral Score (0-100)",
            "Performance Rating",
            "Format",
            "Framing",
            "Status",
            "Created Date",
            "Clip ID",
        ])

        for r in rows:
            writer.writerow([
                r["title"],
                r["project_title"] or "Uploaded Project",
                round(float(r["duration"] or 0), 1),
                r["viral_score"],
                _score_label(r["viral_score"]),
                r["aspect_ratio"],
                r["framing_mode"],
                r["status"],
                r["created_at"],
                r["id"],
            ])

        return Response(
            content=output.getvalue(),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": 'attachment; filename="clipforge_analytics_report.csv"'}
        )
