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

        return {
            "total_projects": total_projects,
            "total_clips": total_clips,
            "ready_clips": ready_clips,
            "published_posts": published_posts,
            "scheduled_posts": scheduled_posts,
            "average_viral_score": round(avg_score, 1),
            "top_clips": [dict(r) for r in top_clips_rows],
            "score_distribution": score_ranges
        }

@router.get("/export")
def export_analytics_csv(current_user: dict[str, Any] = Depends(get_current_user)):
    """Exports clips and performance data to downloadable CSV."""
    with get_db() as db:
        rows = db.execute("""
            SELECT c.id, c.title, p.title AS project_title, c.duration,
                   c.viral_score, c.aspect_ratio, c.framing_mode, c.status, c.created_at
            FROM clips c
            JOIN projects p ON c.project_id = p.id
            WHERE c.user_id = ?
            ORDER BY c.created_at DESC;
        """, (current_user["id"],)).fetchall()

        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(["Clip ID", "Clip Title", "Project Title", "Duration (s)", "Viral Score", "Aspect Ratio", "Framing", "Status", "Created At"])

        for r in rows:
            writer.writerow([r["id"], r["title"], r["project_title"], r["duration"], r["viral_score"], r["aspect_ratio"], r["framing_mode"], r["status"], r["created_at"]])

        return Response(
            content=output.getvalue(),
            media_type="text/csv",
            headers={"Content-Disposition": 'attachment; filename="clipforge_analytics.csv"'}
        )
