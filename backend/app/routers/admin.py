"""
ClipForge AI - Master Super Admin Router
Provides comprehensive, production-grade endpoints for all administrative operations:
User Intelligence, Content Management, AI Job Queue, Plans, Payments, Hardware Telemetry,
Coupons, Support Tickets, Audit Logs, Emergency Controls, and System Integrations.
Every endpoint strictly validates administrator authorization server-side.
"""

import json
import logging
import os
import shutil
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request, Response, status
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel, Field

from app.auth import get_current_admin, hash_password
from app.config import settings
from app.database import get_db, row_to_dict
from app.services.admin_service import (
    export_users_csv,
    get_live_hardware_metrics,
    get_platform_kpis,
    log_admin_action,
)

logger = logging.getLogger("clipforge.admin_router")
router = APIRouter(prefix="/admin", tags=["Super Administration"])

# ==========================================
# PYDANTIC SCHEMAS
# ==========================================

class UpdateUserRequest(BaseModel):
    full_name: Optional[str] = None
    role: Optional[str] = None
    status: Optional[str] = None
    subscription_tier: Optional[str] = None
    storage_limit_mb: Optional[int] = None
    minutes_limit: Optional[int] = None

class AdminResetPasswordRequest(BaseModel):
    new_password: str

class PlanRequest(BaseModel):
    id: str
    name: str
    amount_inr: int
    amount_usd: int
    storage_mb: int
    minutes_limit: int
    max_export_quality: Optional[str] = "1080p"
    features: Optional[list[str]] = []
    is_active: Optional[bool] = True

class CouponRequest(BaseModel):
    code: str
    discount_percent: Optional[int] = 0
    discount_amount_cents: Optional[int] = 0
    max_uses: Optional[int] = 100
    expires_at: Optional[str] = None

class SupportReplyRequest(BaseModel):
    reply: str
    status: Optional[str] = "resolved"

class EmergencyToggleRequest(BaseModel):
    key: str
    value: str

class PlatformSettingRequest(BaseModel):
    key: str
    value: str
    description: Optional[str] = None

class WatermarkSettingsRequest(BaseModel):
    watermark_text: str
    position: Optional[str] = "top-right"

class RefundRequest(BaseModel):
    reason: Optional[str] = "Customer requested refund"

# ==========================================
# 1. MAIN DASHBOARD & REAL-TIME KPI METRICS
# ==========================================

@router.get("/dashboard")
def get_admin_dashboard(admin: dict[str, Any] = Depends(get_current_admin)):
    """Aggregates all actual KPIs and genuine hardware telemetry directly from DB and OS."""
    kpis = get_platform_kpis()
    hardware = get_live_hardware_metrics()
    return {
        "kpis": kpis,
        "hardware": hardware,
        "server_time": datetime.utcnow().isoformat() + "Z",
        "admin_user": {
            "id": admin["id"],
            "email": admin["email"],
            "role": admin["role"]
        }
    }

@router.get("/stats")
def get_legacy_stats(admin: dict[str, Any] = Depends(get_current_admin)):
    """Backward compatibility stats endpoint."""
    kpis = get_platform_kpis()
    hardware = get_live_hardware_metrics()
    return {
        "users": kpis["users"]["total"],
        "projects": kpis["videos"]["total_projects"],
        "clips": kpis["videos"]["total_clips"],
        "scheduled_posts": kpis["social"]["scheduled"],
        "failed_jobs": kpis["videos"]["failed"],
        "storage": {
            "uploads_mb": hardware["storage_breakdown"]["uploads_mb"],
            "clips_mb": hardware["storage_breakdown"]["clips_mb"],
            "disk_free_gb": hardware["disk"]["free_gb"],
            "disk_total_gb": hardware["disk"]["total_gb"],
        },
        "environment": settings.ENVIRONMENT,
        "whisper_model": settings.WHISPER_MODEL_SIZE,
        "whisper_device": settings.WHISPER_DEVICE,
    }

# ==========================================
# 2. USER INTELLIGENCE & DATABASE
# ==========================================

@router.get("/users")
def list_users_intelligent(
    q: Optional[str] = Query(None),
    role: Optional[str] = Query("all"),
    status: Optional[str] = Query("all"),
    tier: Optional[str] = Query("all"),
    page: int = Query(1, ge=1),
    limit: int = Query(25, ge=1, le=200),
    sort_by: str = Query("created_at"),
    order: str = Query("desc"),
    admin: dict[str, Any] = Depends(get_current_admin)
):
    """Searchable, sortable, and filterable user database with actual usage analytics."""
    with get_db() as db:
        where_clauses = ["1=1"]
        params: list[Any] = []

        if q:
            clean_q = f"%{q.strip().lower()}%"
            where_clauses.append("(LOWER(u.email) LIKE ? OR LOWER(u.full_name) LIKE ?)")
            params.extend([clean_q, clean_q])

        if role != "all":
            where_clauses.append("u.role = ?")
            params.append(role)

        if status != "all":
            where_clauses.append("COALESCE(u.status, 'active') = ?")
            params.append(status)

        if tier != "all":
            where_clauses.append("COALESCE(u.subscription_tier, 'free') = ?")
            params.append(tier)

        where_sql = " AND ".join(where_clauses)
        total_matching = db.execute(f"SELECT COUNT(*) FROM users u WHERE {where_sql}", params).fetchone()[0]

        valid_sorts = {"created_at", "email", "full_name", "storage_limit_mb", "minutes_limit"}
        sort_col = sort_by if sort_by in valid_sorts else "created_at"
        sort_dir = "DESC" if order.lower() == "desc" else "ASC"
        offset = (page - 1) * limit

        query = f"""
            SELECT u.id, u.email, u.full_name, u.role,
                   COALESCE(u.status, 'active') AS status,
                   COALESCE(u.subscription_tier, 'free') AS subscription_tier,
                   COALESCE(u.subscription_status, 'active') AS subscription_status,
                   u.subscription_expires_at,
                   u.expiry_reminder_sent_for,
                   u.storage_limit_mb, u.minutes_limit, COALESCE(u.daily_minutes_limit, 5) AS daily_minutes_limit,
                   u.created_at, u.last_login_at, u.last_active_at,
                   COALESCE((SELECT COUNT(*) FROM projects WHERE user_id = u.id), 0) AS project_count,
                   COALESCE((SELECT COUNT(*) FROM clips WHERE user_id = u.id), 0) AS clip_count,
                   COALESCE((SELECT SUM(amount_cents) FROM payments WHERE user_id = u.id AND status = 'succeeded'), 0) AS total_spent_cents
            FROM users u
            WHERE {where_sql}
            ORDER BY u.{sort_col} {sort_dir}
            LIMIT ? OFFSET ?;
        """
        rows = db.execute(query, params + [limit, offset]).fetchall()

        from datetime import datetime, timedelta
        now_utc = datetime.utcnow()
        five_min_ago = (now_utc - timedelta(minutes=5)).strftime("%Y-%m-%d %H:%M:%S")

        users_list = []
        for r in rows:
            u_dict = dict(r)
            u_dict["total_spent_inr"] = round(u_dict.pop("total_spent_cents") / 100, 2)
            last_act = u_dict.get("last_active_at") or u_dict.get("last_login_at")
            u_dict["is_online"] = bool(last_act and str(last_act) >= five_min_ago)

            days_remaining = None
            is_expiring_soon = False
            exp_raw = u_dict.get("subscription_expires_at")
            if exp_raw and (u_dict.get("subscription_tier") or "free") != "free":
                try:
                    exp_dt = datetime.strptime(str(exp_raw)[:19], "%Y-%m-%d %H:%M:%S")
                    delta_sec = (exp_dt - now_utc).total_seconds()
                    days_remaining = max(0, int((delta_sec + 86399) // 86400)) if delta_sec > 0 else 0
                    is_expiring_soon = 0 < days_remaining <= 5
                except Exception:
                    days_remaining = None
            u_dict["days_remaining"] = days_remaining
            u_dict["is_expiring_soon"] = is_expiring_soon
            u_dict["expiry_reminder_sent"] = bool(exp_raw and u_dict.get("expiry_reminder_sent_for") == exp_raw)
            users_list.append(u_dict)

        return {
            "total": total_matching,
            "page": page,
            "limit": limit,
            "pages": (total_matching + limit - 1) // limit,
            "users": users_list
        }

@router.get("/users/export/csv")
def export_users_csv_stream(admin: dict[str, Any] = Depends(get_current_admin)):
    """Exports all registered users into a clean, downloadable CSV file."""
    csv_content = export_users_csv()
    filename = f"clipforge_users_export_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.csv"
    return Response(
        content=csv_content,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'}
    )

@router.get("/users/{user_id}/profile")
def get_user_deep_profile(user_id: str, admin: dict[str, Any] = Depends(get_current_admin)):
    """Returns comprehensive 360-degree user intelligence profile."""
    with get_db() as db:
        user_row = db.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if not user_row:
            raise HTTPException(status_code=404, detail="User not found")

        u = dict(user_row)
        u.pop("hashed_password", None)

        # Projects
        projects = [dict(r) for r in db.execute("SELECT * FROM projects WHERE user_id = ? ORDER BY created_at DESC LIMIT 20", (user_id,)).fetchall()]

        # Clips
        clips = [dict(r) for r in db.execute("SELECT id, title, duration, aspect_ratio, viral_score, status, created_at FROM clips WHERE user_id = ? ORDER BY created_at DESC LIMIT 30", (user_id,)).fetchall()]

        # Payments
        payments = [dict(r) for r in db.execute("SELECT * FROM payments WHERE user_id = ? ORDER BY created_at DESC", (user_id,)).fetchall()]

        # Connected Socials
        socials = [dict(r) for r in db.execute("SELECT id, platform, account_name, is_connected, created_at FROM social_accounts WHERE user_id = ?", (user_id,)).fetchall()]

        # Audit activity
        activity = [dict(r) for r in db.execute("SELECT * FROM audit_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 20", (user_id,)).fetchall()]

        return {
            "user": u,
            "projects": projects,
            "clips": clips,
            "payments": payments,
            "socials": socials,
            "activity": activity
        }

@router.patch("/users/{user_id}")
def update_user_details(
    user_id: str,
    req: UpdateUserRequest,
    request: Request,
    admin: dict[str, Any] = Depends(get_current_admin)
):
    """Updates user quotas, role, status, and subscription tier."""
    with get_db() as db:
        user = db.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        updates = []
        params = []
        if req.full_name is not None:
            updates.append("full_name = ?")
            params.append(req.full_name.strip())
        if req.role is not None:
            if req.role not in ("creator", "admin"):
                raise HTTPException(status_code=400, detail="Invalid role. Must be 'creator' or 'admin'.")
            updates.append("role = ?")
            params.append(req.role)
        if req.status is not None:
            if req.status not in ("active", "suspended", "banned"):
                raise HTTPException(status_code=400, detail="Invalid status.")
            updates.append("status = ?")
            params.append(req.status)
        if req.subscription_tier is not None:
            updates.append("subscription_tier = ?")
            params.append(req.subscription_tier)
        if req.storage_limit_mb is not None:
            updates.append("storage_limit_mb = ?")
            params.append(req.storage_limit_mb)
        if req.minutes_limit is not None:
            updates.append("minutes_limit = ?")
            params.append(req.minutes_limit)

        if updates:
            params.append(user_id)
            db.execute(f"UPDATE users SET {', '.join(updates)} WHERE id = ?", params)

        log_admin_action(
            admin_id=admin["id"],
            admin_email=admin["email"],
            action="update_user",
            resource_type="user",
            resource_id=user_id,
            details=f"Updated fields: {list(req.model_dump(exclude_unset=True).keys())}",
            ip_address=request.client.host if request.client else None
        )

        refreshed = db.execute("SELECT id, email, full_name, role, status, subscription_tier, storage_limit_mb, minutes_limit FROM users WHERE id = ?", (user_id,)).fetchone()
        return {"success": True, "user": dict(refreshed)}

@router.post("/users/{user_id}/reset-password")
def admin_reset_password(
    user_id: str,
    req: AdminResetPasswordRequest,
    request: Request,
    admin: dict[str, Any] = Depends(get_current_admin)
):
    """Directly sets a new password for an account."""
    if len(req.new_password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters long.")

    with get_db() as db:
        user = db.execute("SELECT id, email FROM users WHERE id = ?", (user_id,)).fetchone()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        new_hash = hash_password(req.new_password)
        db.execute("UPDATE users SET hashed_password = ? WHERE id = ?", (new_hash, user_id))

        log_admin_action(
            admin_id=admin["id"],
            admin_email=admin["email"],
            action="admin_reset_password",
            resource_type="user",
            resource_id=user_id,
            details=f"Admin reset password for {user['email']}",
            ip_address=request.client.host if request.client else None
        )
        return {"success": True, "message": f"Password reset successfully for {user['email']}"}

@router.delete("/users/{user_id}")
def delete_user_account(
    user_id: str,
    request: Request,
    admin: dict[str, Any] = Depends(get_current_admin)
):
    """Permanently deletes user account and cleans associated disk storage."""
    if user_id == admin["id"]:
        raise HTTPException(status_code=400, detail="Cannot delete your own administrator account.")

    with get_db() as db:
        user = db.execute("SELECT id, email FROM users WHERE id = ?", (user_id,)).fetchone()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        db.execute("DELETE FROM users WHERE id = ?", (user_id,))

        # Wipe user storage
        for sub in ["uploads", "clips"]:
            target_dir = settings.STORAGE_PATH / sub / user_id
            if target_dir.exists():
                shutil.rmtree(target_dir, ignore_errors=True)

        log_admin_action(
            admin_id=admin["id"],
            admin_email=admin["email"],
            action="delete_user",
            resource_type="user",
            resource_id=user_id,
            details=f"Permanently deleted user {user['email']}",
            ip_address=request.client.host if request.client else None
        )
        return {"success": True, "message": f"User {user['email']} and all assets permanently deleted."}

# ==========================================
# 3. VIDEO & CONTENT MANAGEMENT
# ==========================================

@router.get("/videos")
def list_all_content(
    kind: str = Query("clips"),  # "clips" or "projects"
    status_filter: str = Query("all"),
    q: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    admin: dict[str, Any] = Depends(get_current_admin)
):
    """Lists uploaded source videos or generated clips with status and ownership."""
    with get_db() as db:
        if kind == "projects":
            where = ["1=1"]
            params: list[Any] = []
            if status_filter != "all":
                where.append("p.status = ?")
                params.append(status_filter)
            if q:
                where.append("(LOWER(p.title) LIKE ? OR LOWER(u.email) LIKE ?)")
                params.extend([f"%{q.lower()}%", f"%{q.lower()}%"])

            where_sql = " AND ".join(where)
            query = f"""
                SELECT p.*, u.email AS owner_email
                FROM projects p
                JOIN users u ON p.user_id = u.id
                WHERE {where_sql}
                ORDER BY p.created_at DESC
                LIMIT ?;
            """
            rows = db.execute(query, params + [limit]).fetchall()
            return {"kind": "projects", "items": [dict(r) for r in rows]}
        else:
            where = ["1=1"]
            params = []
            if status_filter != "all":
                where.append("c.status = ?")
                params.append(status_filter)
            if q:
                where.append("(LOWER(c.title) LIKE ? OR LOWER(u.email) LIKE ?)")
                params.extend([f"%{q.lower()}%", f"%{q.lower()}%"])

            where_sql = " AND ".join(where)
            query = f"""
                SELECT c.*, u.email AS owner_email, p.title AS source_project_title
                FROM clips c
                JOIN users u ON c.user_id = u.id
                LEFT JOIN projects p ON c.project_id = p.id
                WHERE {where_sql}
                ORDER BY c.updated_at DESC
                LIMIT ?;
            """
            rows = db.execute(query, params + [limit]).fetchall()
            return {"kind": "clips", "items": [dict(r) for r in rows]}

@router.delete("/projects/{project_id}")
def delete_source_project(project_id: str, admin: dict[str, Any] = Depends(get_current_admin)):
    """Deletes project record and video file from disk."""
    with get_db() as db:
        proj = db.execute("SELECT id, file_path, title FROM projects WHERE id = ?", (project_id,)).fetchone()
        if not proj:
            raise HTTPException(status_code=404, detail="Project not found")

        if proj["file_path"]:
            p = Path(proj["file_path"])
            if p.exists():
                try:
                    p.unlink()
                except Exception:
                    pass

        db.execute("DELETE FROM projects WHERE id = ?", (project_id,))
        return {"success": True, "message": f"Project '{proj['title']}' deleted."}

# ==========================================
# 4. AI JOB QUEUE & RENDER CONTROL
# ==========================================

@router.get("/queue")
def get_render_queue_status(admin: dict[str, Any] = Depends(get_current_admin)):
    """Provides active rendering queue metrics, locks, and stuck job detection."""
    from app.routers.render import _active_render_locks
    with get_db() as db:
        active_jobs = [dict(r) for r in db.execute("""
            SELECT c.id, c.title, c.user_id, u.email, c.status, c.render_progress,
                   c.created_at, c.updated_at, c.duration
            FROM clips c
            JOIN users u ON c.user_id = u.id
            WHERE c.status IN ('queued', 'rendering')
            ORDER BY c.created_at ASC;
        """).fetchall()]

        recent_failed = [dict(r) for r in db.execute("""
            SELECT c.id, c.title, c.user_id, u.email, c.error_message, c.updated_at
            FROM clips c
            JOIN users u ON c.user_id = u.id
            WHERE c.status = 'failed'
            ORDER BY c.updated_at DESC
            LIMIT 25;
        """).fetchall()]

        return {
            "active_count": len(active_jobs),
            "active_locks": len(_active_render_locks),
            "active_jobs": active_jobs,
            "recent_failed": recent_failed,
        }

@router.post("/jobs/{clip_id}/retry")
def retry_render_job(clip_id: str, background_tasks: BackgroundTasks, admin: dict[str, Any] = Depends(get_current_admin)):
    """Forces retry of a failed or stuck video render job."""
    from app.routers.render import execute_render_job
    with get_db() as db:
        clip = db.execute("SELECT id, status FROM clips WHERE id = ?", (clip_id,)).fetchone()
        if not clip:
            raise HTTPException(status_code=404, detail="Clip not found")
        db.execute("UPDATE clips SET status = 'queued', render_progress = 5, error_message = NULL WHERE id = ?", (clip_id,))

    background_tasks.add_task(execute_render_job, clip_id, {"force": True})
    return {"success": True, "message": f"Render job {clip_id} re-queued successfully."}

@router.delete("/jobs/{clip_id}")
def delete_clip_job(clip_id: str, admin: dict[str, Any] = Depends(get_current_admin)):
    """Deletes a clip and rendered file from storage."""
    with get_db() as db:
        clip = db.execute("SELECT id, rendered_file_path FROM clips WHERE id = ?", (clip_id,)).fetchone()
        if not clip:
            raise HTTPException(status_code=404, detail="Clip not found")
        if clip["rendered_file_path"]:
            p = Path(clip["rendered_file_path"])
            if p.exists():
                try:
                    p.unlink()
                except Exception:
                    pass
        db.execute("DELETE FROM clips WHERE id = ?", (clip_id,))
        return {"success": True, "message": f"Clip {clip_id} deleted."}

# ==========================================
# 5. AI MODEL MANAGEMENT
# ==========================================

@router.get("/models")
def list_ai_models(admin: dict[str, Any] = Depends(get_current_admin)):
    """Lists integrated AI models, execution device, and configuration."""
    return {
        "models": [
            {
                "id": "faster_whisper",
                "name": "Faster-Whisper ASR",
                "purpose": "Speech Transcription & Word-Level Karaoke Timestamps",
                "device": settings.WHISPER_DEVICE,
                "compute_type": settings.WHISPER_COMPUTE_TYPE,
                "model_size": settings.WHISPER_MODEL_SIZE,
                "status": "online",
                "acceleration": "CUDA Float16" if settings.WHISPER_DEVICE == "cuda" else "CPU multi-threaded"
            },
            {
                "id": "gemini_15_flash",
                "name": "Google Gemini 1.5 Flash",
                "purpose": "Viral Hook Scoring, Opus Retention Analysis & Social Descriptions",
                "api_configured": bool(os.getenv("GEMINI_API_KEY")),
                "status": "online" if os.getenv("GEMINI_API_KEY") else "fallback_active",
                "acceleration": "Cloud Google AI Studio"
            },
            {
                "id": "pixabay_video_api",
                "name": "Pixabay Video Stock Engine",
                "purpose": "Automated B-Roll Cutaway Video Overlays",
                "api_configured": bool(os.getenv("PIXABAY_API_KEY")),
                "status": "online",
                "notes": "Instant keyword video search"
            },
            {
                "id": "procedural_motion_graphics",
                "name": "FFmpeg Procedural Cutaway Synthesizer",
                "purpose": "Zero-Failure Motion Graphic & Kinetic Typography Overlay",
                "status": "online",
                "acceleration": "100% Local Hardware Synthesis"
            }
        ]
    }

# ==========================================
# 6. SUBSCRIPTION & PLAN MANAGEMENT
# ==========================================

@router.get("/plans")
def list_subscription_plans(admin: dict[str, Any] = Depends(get_current_admin)):
    """Lists all active and configured subscription tiers."""
    with get_db() as db:
        rows = db.execute("SELECT * FROM subscription_plans ORDER BY amount_inr ASC").fetchall()
        plans = []
        for r in rows:
            p = dict(r)
            if p.get("features_json"):
                try:
                    p["features"] = json.loads(p["features_json"])
                except Exception:
                    p["features"] = []
            else:
                p["features"] = []
            plans.append(p)
        return plans

@router.post("/plans")
def create_subscription_plan(req: PlanRequest, admin: dict[str, Any] = Depends(get_current_admin)):
    """Creates a new subscription plan."""
    with get_db() as db:
        features_str = json.dumps(req.features or [])
        db.execute("""
            INSERT INTO subscription_plans (id, name, amount_inr, amount_usd, storage_mb, minutes_limit, max_export_quality, features_json, is_active)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);
        """, (req.id.lower().strip(), req.name, req.amount_inr, req.amount_usd, req.storage_mb, req.minutes_limit, req.max_export_quality or "1080p", features_str, 1 if req.is_active else 0))
        return {"success": True, "message": f"Plan '{req.name}' created successfully."}

@router.patch("/plans/{plan_id}")
def update_subscription_plan(plan_id: str, req: PlanRequest, admin: dict[str, Any] = Depends(get_current_admin)):
    """Updates pricing and limits of an existing subscription plan."""
    with get_db() as db:
        features_str = json.dumps(req.features or [])
        db.execute("""
            UPDATE subscription_plans
            SET name = ?, amount_inr = ?, amount_usd = ?, storage_mb = ?,
                minutes_limit = ?, max_export_quality = ?, features_json = ?, is_active = ?
            WHERE id = ?;
        """, (req.name, req.amount_inr, req.amount_usd, req.storage_mb, req.minutes_limit, req.max_export_quality or "1080p", features_str, 1 if req.is_active else 0, plan_id))
        return {"success": True, "message": f"Plan '{plan_id}' updated successfully."}

@router.delete("/plans/{plan_id}")
def deactivate_subscription_plan(plan_id: str, admin: dict[str, Any] = Depends(get_current_admin)):
    """Deactivates a subscription plan."""
    with get_db() as db:
        db.execute("UPDATE subscription_plans SET is_active = 0 WHERE id = ?", (plan_id,))
        return {"success": True, "message": f"Plan '{plan_id}' deactivated."}

# ==========================================
# 7. PAYMENTS & REVENUE
# ==========================================

@router.get("/payments")
def list_payments(admin: dict[str, Any] = Depends(get_current_admin)):
    """Lists genuine payment transactions from the payments table."""
    with get_db() as db:
        rows = db.execute("""
            SELECT p.*, u.email AS user_email, u.full_name AS user_name
            FROM payments p
            JOIN users u ON p.user_id = u.id
            ORDER BY p.created_at DESC
            LIMIT 100;
        """).fetchall()

        totals = db.execute("""
            SELECT
                COALESCE(SUM(CASE WHEN status = 'succeeded' THEN amount_cents ELSE 0 END), 0) AS total_revenue_cents,
                COUNT(CASE WHEN status = 'succeeded' THEN 1 END) AS successful_count,
                COUNT(CASE WHEN status = 'refunded' THEN 1 END) AS refunded_count
            FROM payments;
        """).fetchone()

        return {
            "summary": {
                "total_revenue_inr": round(totals[0] / 100, 2),
                "successful_transactions": totals[1],
                "refunded_transactions": totals[2]
            },
            "payments": [dict(r) for r in rows]
        }

@router.post("/payments/{payment_id}/refund")
def refund_payment(payment_id: str, req: RefundRequest, admin: dict[str, Any] = Depends(get_current_admin)):
    """Marks a payment as refunded and logs administrative rationale."""
    with get_db() as db:
        pay = db.execute("SELECT * FROM payments WHERE id = ?", (payment_id,)).fetchone()
        if not pay:
            raise HTTPException(status_code=404, detail="Payment record not found")

        db.execute("UPDATE payments SET status = 'refunded', refund_reason = ? WHERE id = ?", (req.reason, payment_id))
        log_admin_action(
            admin_id=admin["id"],
            admin_email=admin["email"],
            action="refund_payment",
            resource_type="payment",
            resource_id=payment_id,
            details=f"Refunded payment of {pay['amount_cents']/100} {pay['currency']}. Reason: {req.reason}"
        )
        return {"success": True, "message": f"Payment {payment_id} marked as refunded."}

# ==========================================
# 8. AI COST & RESOURCE ANALYTICS
# ==========================================

@router.get("/costs")
def get_cost_analytics(admin: dict[str, Any] = Depends(get_current_admin)):
    """Calculates operational infrastructure and compute expenses based on actual usage records."""
    with get_db() as db:
        # Sum of minutes processed
        row = db.execute("SELECT COALESCE(SUM(duration), 0), COUNT(*) FROM clips WHERE status = 'ready'").fetchone()
        total_seconds = row[0]
        total_clips = row[1]
        total_minutes = round(total_seconds / 60, 1)

        # Storage consumption
        disk_usage = shutil.disk_usage(str(settings.STORAGE_PATH))
        used_gb = round((disk_usage.total - disk_usage.free) / (1024 * 1024 * 1024), 2)

        # Baseline cost model (local GPU + cloud egress + API calls)
        # GPU electric/amortized rate: ~$0.002 per minute
        # Storage local rate: ~$0.01 per GB/month
        gpu_est_cost = round(total_minutes * 0.002, 2)
        storage_est_cost = round(used_gb * 0.01, 2)
        total_est_cost = round(gpu_est_cost + storage_est_cost, 2)

        return {
            "total_minutes_processed": total_minutes,
            "total_clips_generated": total_clips,
            "storage_used_gb": used_gb,
            "estimated_gpu_cost_usd": gpu_est_cost,
            "estimated_storage_cost_usd": storage_est_cost,
            "total_estimated_operating_cost_usd": total_est_cost,
            "cost_per_clip_usd": round(total_est_cost / max(1, total_clips), 4),
            "cost_per_minute_usd": round(total_est_cost / max(1.0, total_minutes), 4),
        }

# ==========================================
# 9. COUPONS & DISCOUNTS
# ==========================================

@router.get("/coupons")
def list_coupons(admin: dict[str, Any] = Depends(get_current_admin)):
    """Lists configured marketing discount coupons."""
    with get_db() as db:
        rows = db.execute("SELECT * FROM coupons ORDER BY created_at DESC").fetchall()
        return [dict(r) for r in rows]

@router.post("/coupons")
def create_coupon(req: CouponRequest, admin: dict[str, Any] = Depends(get_current_admin)):
    """Creates a new discount promo code."""
    with get_db() as db:
        coupon_id = str(uuid.uuid4())
        clean_code = req.code.strip().upper()
        db.execute("""
            INSERT INTO coupons (id, code, discount_percent, discount_amount_cents, max_uses, times_used, expires_at, is_active)
            VALUES (?, ?, ?, ?, ?, 0, ?, 1);
        """, (coupon_id, clean_code, req.discount_percent or 0, req.discount_amount_cents or 0, req.max_uses or 100, req.expires_at))
        return {"success": True, "message": f"Coupon '{clean_code}' created successfully."}

@router.delete("/coupons/{coupon_id}")
def delete_coupon(coupon_id: str, admin: dict[str, Any] = Depends(get_current_admin)):
    """Deletes or deactivates a coupon."""
    with get_db() as db:
        db.execute("DELETE FROM coupons WHERE id = ?", (coupon_id,))
        return {"success": True, "message": "Coupon deleted."}

# ==========================================
# 10. CUSTOMER SUPPORT TICKETS
# ==========================================

@router.get("/support")
def list_support_tickets(admin: dict[str, Any] = Depends(get_current_admin)):
    """Lists customer support requests."""
    with get_db() as db:
        rows = db.execute("SELECT * FROM support_tickets ORDER BY updated_at DESC LIMIT 100").fetchall()
        return [dict(r) for r in rows]

@router.post("/support/{ticket_id}/reply")
def reply_support_ticket(ticket_id: str, req: SupportReplyRequest, admin: dict[str, Any] = Depends(get_current_admin)):
    """Submits administrative resolution to user ticket."""
    with get_db() as db:
        t = db.execute("SELECT * FROM support_tickets WHERE id = ?", (ticket_id,)).fetchone()
        if not t:
            raise HTTPException(status_code=404, detail="Ticket not found")

        db.execute("""
            UPDATE support_tickets
            SET admin_reply = ?, admin_id = ?, status = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?;
        """, (req.reply, admin["id"], req.status or "resolved", ticket_id))
        return {"success": True, "message": "Support ticket replied and updated."}

# ==========================================
# 10B. WATERMARK & PLAN RULES CONTROL
# ==========================================

@router.get("/watermark")
def get_watermark_settings(admin: dict[str, Any] = Depends(get_current_admin)):
    """Returns current platform watermark enforcement rules and tier distributions."""
    with get_db() as db:
        wm_row = db.execute("SELECT value FROM platform_settings WHERE key = 'watermark_text'").fetchone()
        pos_row = db.execute("SELECT value FROM platform_settings WHERE key = 'watermark_position'").fetchone()
        wm_text = (wm_row[0] if wm_row else "Clipforge.Ai").strip()
        pos = (pos_row[0] if pos_row else "top-right").strip()

        free_count = db.execute("SELECT COUNT(*) FROM users WHERE COALESCE(subscription_tier, 'free') = 'free' AND role != 'admin'").fetchone()[0]
        paid_count = db.execute("SELECT COUNT(*) FROM users WHERE COALESCE(subscription_tier, 'free') IN ('pro', 'agency', 'enterprise') OR role = 'admin'").fetchone()[0]

        return {
            "watermark_text": wm_text,
            "position": pos,
            "free_users_count": free_count,
            "paid_users_count": paid_count,
            "free_rule": {
                "enforced": True,
                "watermark_text": wm_text,
                "status": "ACTIVE (Burned on all Free exports)",
                "note": "All free users will automatically have the watermark burned in during rendering."
            },
            "paid_rule": {
                "enforced": False,
                "watermark_text": None,
                "status": "REMOVED (Clean Video Exports)",
                "note": "Paid subscribers (Pro & Agency) and Admins receive 100% clean video exports with zero watermarks."
            }
        }

@router.post("/watermark")
def update_watermark_settings(req: WatermarkSettingsRequest, admin: dict[str, Any] = Depends(get_current_admin)):
    """Updates the watermark overlay text and position."""
    clean_text = req.watermark_text.strip() or "Clipforge.Ai"
    clean_pos = (req.position or "top-right").strip().lower()
    with get_db() as db:
        db.execute("""
            INSERT INTO platform_settings (key, value, updated_at)
            VALUES ('watermark_text', ?, CURRENT_TIMESTAMP)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP;
        """, (clean_text,))
        db.execute("""
            INSERT INTO platform_settings (key, value, updated_at)
            VALUES ('watermark_position', ?, CURRENT_TIMESTAMP)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP;
        """, (clean_pos,))
        log_admin_action(
            admin_id=admin["id"],
            admin_email=admin["email"],
            action="update_watermark_settings",
            resource_type="platform_settings",
            resource_id="watermark",
            details=f"Updated watermark text to '{clean_text}', position '{clean_pos}'"
        )
        return {"success": True, "message": f"Watermark settings updated to '{clean_text}' ({clean_pos})."}

# ==========================================
# 11. EMERGENCY CONTROL & PLATFORM SETTINGS
# ==========================================

@router.get("/emergency")
def get_emergency_controls(admin: dict[str, Any] = Depends(get_current_admin)):
    """Returns status of master platform kill-switches and maintenance mode."""
    with get_db() as db:
        rows = db.execute("SELECT key, value, description FROM platform_settings").fetchall()
        settings_dict = {r["key"]: r["value"] for r in rows}
        return {
            "maintenance_mode": settings_dict.get("maintenance_mode", "false").lower() == "true",
            "allow_registration": settings_dict.get("allow_registration", "true").lower() == "true",
            "allow_uploads": settings_dict.get("allow_uploads", "true").lower() == "true",
            "allow_processing": settings_dict.get("allow_processing", "true").lower() == "true",
            "raw_settings": [dict(r) for r in rows]
        }

@router.post("/emergency/toggle")
def toggle_emergency_switch(req: EmergencyToggleRequest, admin: dict[str, Any] = Depends(get_current_admin)):
    """Modifies emergency platform kill-switch settings."""
    with get_db() as db:
        db.execute("""
            INSERT INTO platform_settings (key, value, updated_at)
            VALUES (?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP;
        """, (req.key, req.value.lower()))

        log_admin_action(
            admin_id=admin["id"],
            admin_email=admin["email"],
            action="emergency_toggle",
            resource_type="platform_settings",
            resource_id=req.key,
            details=f"Changed {req.key} to {req.value}"
        )
        return {"success": True, "key": req.key, "value": req.value}

@router.get("/audit-logs")
def get_audit_logs(admin: dict[str, Any] = Depends(get_current_admin)):
    """Returns chronological audit records of all administrative actions."""
    with get_db() as db:
        rows = db.execute("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100").fetchall()
        return [dict(r) for r in rows]


@router.get("/security-logs")
def get_security_logs(limit: int = 200, admin: dict[str, Any] = Depends(get_current_admin)):
    """Returns recent entries from the persistent rotating admin_security.log file."""
    from app.services.admin_service import read_security_logs
    return read_security_logs(limit=limit)


@router.get("/security-logs/download")
def download_security_log_file(admin: dict[str, Any] = Depends(get_current_admin)):
    """Downloads a consistent snapshot of the rotating admin_security.log file (Admin Only)."""
    from fastapi.responses import Response
    from app.services.admin_service import SECURITY_LOG_FILE, write_security_log

    write_security_log(
        event="download_security_log",
        actor_email=admin["email"],
        status="ADMIN_ACTION",
        details="Downloaded admin_security.log",
        resource_type="security_log_file",
    )
    content = SECURITY_LOG_FILE.read_bytes() if SECURITY_LOG_FILE.exists() else b""
    return Response(
        content=content,
        media_type="text/plain; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="admin_security.log"'},
    )

# ==========================================
# 12. SOCIAL SCHEDULER QUEUE & INTEGRATIONS
# ==========================================

@router.get("/scheduler/queue")
def list_scheduler_queue(admin: dict[str, Any] = Depends(get_current_admin)):
    """Lists scheduled social media publications across all creators."""
    with get_db() as db:
        rows = db.execute("""
            SELECT s.*, u.email, c.title AS clip_title
            FROM scheduled_posts s
            JOIN users u ON s.user_id = u.id
            LEFT JOIN clips c ON s.clip_id = c.id
            ORDER BY s.scheduled_time DESC
            LIMIT 100;
        """).fetchall()
        return [dict(r) for r in rows]

@router.post("/scheduler/{post_id}/publish-now")
def admin_publish_now(post_id: str, background_tasks: BackgroundTasks, admin: dict[str, Any] = Depends(get_current_admin)):
    """Forces immediate publication of a scheduled post."""
    from app.services.scheduler import _publish_scheduled_post
    with get_db() as db:
        post = db.execute("SELECT * FROM scheduled_posts WHERE id = ?", (post_id,)).fetchone()
        if not post:
            raise HTTPException(status_code=404, detail="Scheduled post not found")
        db.execute("UPDATE scheduled_posts SET status = 'processing', error_message = NULL WHERE id = ?", (post_id,))

    background_tasks.add_task(_publish_scheduled_post, dict(post))
    return {"success": True, "message": f"Publishing triggered for post {post_id}."}

# ==========================================
# 13. USER UPLOADS & DESTINATIONS ANALYTICS
# ==========================================

@router.get("/analytics/users-uploads")
def get_users_uploads_analytics(admin: dict[str, Any] = Depends(get_current_admin)):
    """Computes comprehensive per-user upload breakdown: where each user uploaded, video counts, durations, storage, and social destinations."""
    with get_db() as db:
        users_rows = db.execute("""
            SELECT id, email, full_name, role,
                   COALESCE(subscription_tier, 'free') AS subscription_tier,
                   COALESCE(status, 'active') AS status,
                   storage_limit_mb, minutes_limit, created_at, last_active_at, last_login_at
            FROM users
            ORDER BY created_at ASC;
        """).fetchall()

        from datetime import datetime, timedelta
        five_min_ago = (datetime.utcnow() - timedelta(minutes=5)).strftime("%Y-%m-%d %H:%M:%S")

        users_analytics = []
        platform_totals = {
            "total_projects": 0,
            "total_clips": 0,
            "total_youtube_published": 0,
            "total_instagram_published": 0,
            "total_storage_mb": 0.0
        }

        for u in users_rows:
            u_dict = dict(u)
            uid = u_dict["id"]
            
            # Projects & Durations
            proj_row = db.execute("SELECT COUNT(*), COALESCE(SUM(duration_seconds), 0) FROM projects WHERE user_id = ?", (uid,)).fetchone()
            proj_count = proj_row[0]
            proj_sec = proj_row[1]
            platform_totals["total_projects"] += proj_count

            # Clips
            clips_row = db.execute("SELECT COUNT(*), COALESCE(AVG(viral_score), 0) FROM clips WHERE user_id = ?", (uid,)).fetchone()
            clips_count = clips_row[0]
            avg_viral_score = round(float(clips_row[1]), 1) if clips_row[1] else 0.0
            platform_totals["total_clips"] += clips_count

            # Storage calculation for user
            user_storage_bytes = 0
            user_upload_dir = settings.UPLOAD_PATH / uid
            if user_upload_dir.exists():
                for f in user_upload_dir.rglob("*"):
                    if f.is_file():
                        try:
                            user_storage_bytes += f.stat().st_size
                        except Exception:
                            pass
            user_clip_dir = settings.CLIPS_PATH / uid
            if user_clip_dir.exists():
                for f in user_clip_dir.rglob("*"):
                    if f.is_file():
                        try:
                            user_storage_bytes += f.stat().st_size
                        except Exception:
                            pass
            user_storage_mb = round(user_storage_bytes / (1024 * 1024), 2)
            platform_totals["total_storage_mb"] += user_storage_mb

            # Social Accounts Connected
            soc_rows = [dict(r) for r in db.execute("""
                SELECT platform, account_name, channel_id, is_connected, created_at
                FROM social_accounts
                WHERE user_id = ?;
            """, (uid,)).fetchall()]

            # Social Posts Published & Scheduled
            posts_rows = [dict(r) for r in db.execute("""
                SELECT id, platform, title, platform_url, status, scheduled_time, published_at
                FROM scheduled_posts
                WHERE user_id = ?
                ORDER BY created_at DESC;
            """, (uid,)).fetchall()]

            yt_published = [p for p in posts_rows if p["platform"] == "youtube" and p["status"] == "published"]
            ig_published = [p for p in posts_rows if p["platform"] == "instagram" and p["status"] == "published"]
            scheduled_queue = [p for p in posts_rows if p["status"] == "scheduled"]

            platform_totals["total_youtube_published"] += len(yt_published)
            platform_totals["total_instagram_published"] += len(ig_published)

            # Recent Source Videos Uploaded
            recent_projects = [dict(r) for r in db.execute("""
                SELECT id, title, duration_seconds, file_path, status, created_at
                FROM projects
                WHERE user_id = ?
                ORDER BY created_at DESC
                LIMIT 6;
            """, (uid,)).fetchall()]

            # Recent Clips Generated
            recent_clips = [dict(r) for r in db.execute("""
                SELECT id, title, duration, viral_score, aspect_ratio, status, created_at
                FROM clips
                WHERE user_id = ?
                ORDER BY created_at DESC
                LIMIT 6;
            """, (uid,)).fetchall()]

            last_act = u_dict.get("last_active_at") or u_dict.get("last_login_at")
            is_online = bool(last_act and str(last_act) >= five_min_ago)

            users_analytics.append({
                "user_id": uid,
                "email": u_dict["email"],
                "full_name": u_dict["full_name"],
                "role": u_dict["role"],
                "subscription_tier": u_dict["subscription_tier"],
                "status": u_dict["status"],
                "is_online": is_online,
                "stats": {
                    "uploaded_videos_count": proj_count,
                    "total_uploaded_minutes": round(proj_sec / 60, 1),
                    "clips_generated_count": clips_count,
                    "average_viral_score": avg_viral_score,
                    "storage_mb_used": user_storage_mb,
                    "storage_limit_mb": u_dict["storage_limit_mb"],
                    "minutes_limit": u_dict["minutes_limit"],
                },
                "destinations": {
                    "local_storage": {
                        "path": f"/storage/uploads/{uid}",
                        "active_files_count": proj_count + clips_count,
                        "used_mb": user_storage_mb
                    },
                    "youtube": {
                        "is_connected": any(s["platform"] == "youtube" and s.get("is_connected") for s in soc_rows),
                        "channel_name": next((s["account_name"] for s in soc_rows if s["platform"] == "youtube"), "Not connected"),
                        "published_count": len(yt_published),
                        "published_shorts": yt_published
                    },
                    "instagram": {
                        "is_connected": any(s["platform"] == "instagram" and s.get("is_connected") for s in soc_rows),
                        "account_name": next((s["account_name"] for s in soc_rows if s["platform"] == "instagram"), "Not connected"),
                        "published_count": len(ig_published),
                        "published_reels": ig_published
                    },
                    "scheduled_queue_count": len(scheduled_queue)
                },
                "recent_projects": recent_projects,
                "recent_clips": recent_clips
            })

        platform_totals["total_storage_mb"] = round(platform_totals["total_storage_mb"], 2)

        return {
            "summary": platform_totals,
            "users_count": len(users_analytics),
            "users_analytics": users_analytics
        }

@router.post("/system/clean-cache")
def clean_system_cache(admin: dict[str, Any] = Depends(get_current_admin)):
    """Purges orphaned temporary files, partial downloads, and export caches."""
    cleaned_count = 0
    cleaned_bytes = 0

    temp_patterns = ["*.tmp", "*_temp.mp4", "*.part", "batch_export_*.zip"]
    for pattern in temp_patterns:
        for p in settings.STORAGE_PATH.rglob(pattern):
            if p.is_file():
                try:
                    cleaned_bytes += p.stat().st_size
                    p.unlink()
                    cleaned_count += 1
                except Exception:
                    pass

    return {
        "success": True,
        "files_removed": cleaned_count,
        "space_freed_mb": round(cleaned_bytes / (1024 * 1024), 2),
        "message": f"Cleaned {cleaned_count} temporary files, freeing {round(cleaned_bytes / (1024 * 1024), 2)} MB."
    }

@router.get("/system/integrations")
def get_integrations_health(admin: dict[str, Any] = Depends(get_current_admin)):
    """Reports configuration and connectivity status of AI & media integrations."""
    pixabay_key = os.getenv("PIXABAY_API_KEY", "")
    pexels_key = os.getenv("PEXELS_API_KEY", "")
    google_client_id = os.getenv("GOOGLE_CLIENT_ID", "")
    gemini_key = os.getenv("GEMINI_API_KEY", "")

    return {
        "faster_whisper": {
            "status": "active",
            "model": settings.WHISPER_MODEL_SIZE,
            "device": settings.WHISPER_DEVICE,
            "engine": "CUDA Float16" if settings.WHISPER_DEVICE == "cuda" else "CPU multi-threaded"
        },
        "broll_providers": {
            "pexels": {"configured": bool(pexels_key), "note": "API issuance currently paused on pexels.com"},
            "pixabay": {"configured": bool(pixabay_key), "status": "active (auto-fallback ready)"},
            "procedural_engine": {"configured": True, "status": "100% active zero-failure motion graphic cutaways"}
        },
        "social_publishing": {
            "youtube": {"configured": bool(google_client_id), "features": "4K Shorts auto-upload + timetable scheduling"},
            "instagram": {"configured": True, "features": "Reels scheduler + tailored posting packages"}
        },
        "ai_content": {
            "gemini": {"configured": bool(gemini_key), "model": "gemini-1.5-flash / generative fallback"}
        }
    }


# ==========================================
# 12. ADMIN PAYMENT GATEWAY & RECEIVING ACCOUNT CONTROL
# ==========================================

class AdminPaymentSettingsRequest(BaseModel):
    active_gateway: Optional[str] = None
    youpi_toggle: Optional[bool] = None
    youpi_api_url: Optional[str] = None
    youpi_merchant_id: Optional[str] = None
    youpi_receiving_upi: Optional[str] = None
    youpi_account_label: Optional[str] = None
    youpi_merchant_api_key: Optional[str] = None
    youpi_webhook_secret: Optional[str] = None
    razorpay_enabled: Optional[bool] = None
    razorpay_key_id: Optional[str] = None
    razorpay_key_secret: Optional[str] = None
    razorpay_account_label: Optional[str] = None
    razorpay_settlement_bank: Optional[str] = None
    stripe_enabled: Optional[bool] = None


@router.get("/payment-settings")
def admin_get_payment_settings(admin: dict[str, Any] = Depends(get_current_admin)):
    """Returns masked payment gateway settings, receiving account info, and recent transactions (Admin Only)."""
    from app.services.payment_config import get_masked_admin_payment_settings
    with get_db() as db:
        return get_masked_admin_payment_settings(db)


@router.put("/payment-settings")
def admin_update_payment_settings(
    req: AdminPaymentSettingsRequest,
    admin: dict[str, Any] = Depends(get_current_admin),
):
    """Updates payment gateway & receiving account settings (encrypts secrets at rest, Admin Only)."""
    from app.services.payment_config import get_masked_admin_payment_settings, save_admin_payment_settings

    if req.youpi_api_url and req.youpi_api_url.strip():
        u = req.youpi_api_url.strip().lower()
        if not (u.startswith("http://") or u.startswith("https://")):
            raise HTTPException(status_code=400, detail="YouPI API URL must start with http:// or https://")

    with get_db() as db:
        save_admin_payment_settings(db, req.model_dump())
        log_admin_action(
            admin_id=admin["id"],
            admin_email=admin["email"],
            action="update_payment_settings",
            resource_type="platform_settings",
            resource_id="payment_gateways",
            details=f"Updated payment config (active_gateway={req.active_gateway}, receiving_upi={req.youpi_receiving_upi})",
        )
        return get_masked_admin_payment_settings(db)


class AdminPayoutAccountRequest(BaseModel):
    gateway: str = "razorpay"
    label: str
    account_holder: str = ""
    bank_name: str = ""
    destination: str = ""
    ifsc: str = ""
    key_id: str = ""
    key_secret: str = ""
    enabled: bool = True
    is_default: bool = False


class AdminPayoutAccountPatchRequest(BaseModel):
    label: Optional[str] = None
    account_holder: Optional[str] = None
    bank_name: Optional[str] = None
    destination: Optional[str] = None
    ifsc: Optional[str] = None
    key_id: Optional[str] = None
    key_secret: Optional[str] = None
    enabled: Optional[bool] = None
    is_default: Optional[bool] = None


@router.post("/payment-accounts")
def admin_add_payment_account(
    req: AdminPayoutAccountRequest,
    admin: dict[str, Any] = Depends(get_current_admin),
):
    """Adds a new Razorpay/YouPI-PG/Stripe receiving/settlement account (Admin Only)."""
    from app.services.payment_config import add_payout_account, get_masked_admin_payment_settings

    if not req.label.strip():
        raise HTTPException(status_code=400, detail="Account label is required")

    with get_db() as db:
        acc = add_payout_account(db, req.model_dump())
        log_admin_action(
            admin_id=admin["id"],
            admin_email=admin["email"],
            action="add_payout_account",
            resource_type="platform_settings",
            resource_id=acc["id"],
            details=f"Added {acc['gateway']} account '{acc['label']}'",
        )
        return {"account": acc, "settings": get_masked_admin_payment_settings(db)}


@router.patch("/payment-accounts/{account_id}")
def admin_update_payment_account(
    account_id: str,
    req: AdminPayoutAccountPatchRequest,
    admin: dict[str, Any] = Depends(get_current_admin),
):
    """Toggles enable/disable, sets default active account, or updates details for a payout account."""
    from app.services.payment_config import get_masked_admin_payment_settings, update_payout_account

    with get_db() as db:
        acc = update_payout_account(db, account_id, req.model_dump())
        if not acc:
            raise HTTPException(status_code=404, detail="Payout account not found")
        log_admin_action(
            admin_id=admin["id"],
            admin_email=admin["email"],
            action="update_payout_account",
            resource_type="platform_settings",
            resource_id=account_id,
            details=f"Updated {acc['gateway']} account '{acc['label']}' (enabled={acc['enabled']}, default={acc['is_default']})",
        )
        return {"account": acc, "settings": get_masked_admin_payment_settings(db)}


@router.delete("/payment-accounts/{account_id}")
def admin_delete_payment_account(
    account_id: str,
    admin: dict[str, Any] = Depends(get_current_admin),
):
    """Deletes a saved payout account (Admin Only)."""
    from app.services.payment_config import delete_payout_account, get_masked_admin_payment_settings

    with get_db() as db:
        ok = delete_payout_account(db, account_id)
        if not ok:
            raise HTTPException(status_code=404, detail="Payout account not found")
        log_admin_action(
            admin_id=admin["id"],
            admin_email=admin["email"],
            action="delete_payout_account",
            resource_type="platform_settings",
            resource_id=account_id,
            details=f"Deleted payout account {account_id}",
        )
        return {"deleted": True, "settings": get_masked_admin_payment_settings(db)}


class AdminPlanPricingRequest(BaseModel):
    price_inr_rupees: int
    price_usd_dollars: float
    storage_mb: int
    minutes_limit: int
    daily_minutes_limit: Optional[int] = None
    max_duration_minutes: Optional[int] = None
    concurrency_limit: Optional[int] = None
    retention_days: Optional[int] = None
    razorpay_plan_id: Optional[str] = None


@router.put("/plans/{plan_id}")
def admin_update_plan_pricing(
    plan_id: str,
    req: AdminPlanPricingRequest,
    admin: dict[str, Any] = Depends(get_current_admin),
):
    """Updates monthly subscription price (INR/USD) and quotas for all 5 plans."""
    from app.services.payment_config import update_plan_pricing

    pid = plan_id.strip().lower()
    if pid not in ("free", "starter", "creator", "pro", "business"):
        raise HTTPException(status_code=400, detail="Plan ID must be free, starter, creator, pro, or business")
    if pid == "free" and (req.price_inr_rupees != 0 or req.price_usd_dollars != 0):
        raise HTTPException(status_code=400, detail="Free plan price must remain 0")
    if req.price_inr_rupees < 0 or req.price_usd_dollars < 0 or req.storage_mb < 100 or req.minutes_limit < 10:
        raise HTTPException(status_code=400, detail="Invalid price or quota values")

    amount_inr_paise = int(req.price_inr_rupees) * 100
    amount_usd_cents = int(round(float(req.price_usd_dollars) * 100))

    with get_db() as db:
        plans = update_plan_pricing(
            db,
            pid,
            amount_inr=amount_inr_paise,
            amount_usd=amount_usd_cents,
            storage_mb=int(req.storage_mb),
            minutes_limit=int(req.minutes_limit),
            daily_minutes_limit=req.daily_minutes_limit,
            max_duration_minutes=req.max_duration_minutes,
            concurrency_limit=req.concurrency_limit,
            retention_days=req.retention_days,
            razorpay_plan_id=req.razorpay_plan_id,
        )
        log_admin_action(
            admin_id=admin["id"],
            admin_email=admin["email"],
            action="update_plan_pricing",
            resource_type="subscription_plans",
            resource_id=pid,
            details=f"Updated {pid}: INR={req.price_inr_rupees}/mo, daily={req.daily_minutes_limit}, monthly={req.minutes_limit}",
        )
        return {"success": True, "plan": plans[pid], "plans": plans}


class AdminCreditAdjustRequest(BaseModel):
    delta_credits: int
    reason: str = Field(..., min_length=3, max_length=250)


@router.get("/billing-and-costs")
def admin_billing_and_cost_overview(admin: dict[str, Any] = Depends(get_current_admin)):
    """Returns subscription, revenue, daily/monthly processing, R2 storage, and estimated cost metrics."""
    from app.services.quota_service import get_ist_date_str
    from app.config import settings
    today_ist = get_ist_date_str()
    month_prefix = today_ist[:7]

    with get_db() as db:
        total_users = db.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        plan_counts = {
            r["subscription_tier"] or "free": r["cnt"]
            for r in db.execute("SELECT COALESCE(subscription_tier, 'free') AS subscription_tier, COUNT(*) AS cnt FROM users GROUP BY COALESCE(subscription_tier, 'free')").fetchall()
        }
        active_subs = db.execute("SELECT COUNT(*) FROM user_subscriptions WHERE status = 'active'").fetchone()[0]
        cancelled_subs = db.execute("SELECT COUNT(*) FROM user_subscriptions WHERE status = 'cancelled'").fetchone()[0]

        monthly_rev_paise = db.execute(
            "SELECT COALESCE(SUM(amount_cents), 0) FROM payments WHERE status = 'succeeded' AND currency = 'INR' AND strftime('%Y-%m', created_at) = ?",
            (month_prefix,),
        ).fetchone()[0] or 0
        payment_failures = db.execute("SELECT COUNT(*) FROM payments WHERE status = 'failed'").fetchone()[0]

        daily_minutes = db.execute(
            "SELECT COALESCE(SUM(credits_reserved), 0) FROM processing_reservations WHERE usage_date_ist = ? AND status IN ('reserved', 'consumed')",
            (today_ist,),
        ).fetchone()[0] or 0
        monthly_minutes = db.execute(
            "SELECT COALESCE(SUM(credits_reserved), 0) FROM processing_reservations WHERE billing_cycle_key LIKE ? AND status IN ('reserved', 'consumed')",
            (f"{month_prefix}%",),
        ).fetchone()[0] or 0
        total_video_hours = round(float(db.execute("SELECT COALESCE(SUM(duration_seconds), 0) / 3600.0 FROM projects").fetchone()[0] or 0.0), 2)
        avg_render_ms = round(float(db.execute("SELECT COALESCE(AVG(duration_ms), 0) FROM render_jobs WHERE duration_ms > 0").fetchone()[0] or 0.0), 1)
        failed_jobs = db.execute("SELECT COUNT(*) FROM projects WHERE status = 'failed'").fetchone()[0]

        r2_bytes = db.execute("SELECT COALESCE(SUM(size_bytes), 0) FROM storage_objects WHERE status = 'active'").fetchone()[0] or 0
        r2_gb = round(r2_bytes / (1024 ** 3), 4)
        billable_r2_gb = max(0.0, r2_gb - 10.0)  # 10 GB-month free tier
        est_r2_usd = round(billable_r2_gb * 0.015, 4)

        recent_ledger = [dict(r) for r in db.execute("SELECT * FROM credit_ledger ORDER BY created_at DESC LIMIT 25").fetchall()]
        recent_cleanups = [dict(r) for r in db.execute("SELECT * FROM cleanup_jobs ORDER BY started_at DESC LIMIT 10").fetchall()]

    return {
        "users": {
            "total": total_users,
            "free": plan_counts.get("free", 0),
            "paid_by_plan": {k: plan_counts.get(k, 0) for k in ("starter", "creator", "pro", "business")},
        },
        "subscriptions": {
            "active": active_subs,
            "cancelled": cancelled_subs,
            "monthly_revenue_inr": round(monthly_rev_paise / 100.0, 2),
            "payment_failures": payment_failures,
        },
        "processing": {
            "daily_minutes": daily_minutes,
            "monthly_minutes": monthly_minutes,
            "total_processed_hours": total_video_hours,
            "avg_render_ms": avg_render_ms,
            "failed_jobs": failed_jobs,
        },
        "storage_and_costs": {
            "r2_active_gb": r2_gb,
            "r2_free_tier_gb": 10.0,
            "estimated_r2_monthly_usd": est_r2_usd,
            "cost_note": "Estimated from stored bytes minus 10 GB free allowance ($0.015/GB-month); Railway compute requires Railway dashboard metrics.",
            "safety_limits": {
                "max_upload_size_mb": settings.MAX_UPLOAD_SIZE_MB,
                "max_global_active_jobs": settings.MAX_GLOBAL_ACTIVE_JOBS,
                "max_queue_length": settings.MAX_QUEUE_LENGTH,
                "monthly_budget_alert_inr": settings.MONTHLY_BUDGET_ALERT_INR,
            },
        },
        "credit_ledger": recent_ledger,
        "cleanup_history": recent_cleanups,
    }


@router.post("/users/{user_id}/adjust-credits")
def admin_adjust_user_credits(
    user_id: str,
    req: AdminCreditAdjustRequest,
    admin: dict[str, Any] = Depends(get_current_admin),
):
    from app.services.quota_service import admin_adjust_credits
    with get_db() as db:
        res = admin_adjust_credits(db, admin["id"], user_id, req.delta_credits, req.reason)
    return {"success": True, **res}


@router.post("/users/{user_id}/suspend")
def admin_toggle_user_suspension(
    user_id: str,
    suspended: bool = True,
    admin: dict[str, Any] = Depends(get_current_admin),
):
    if user_id == admin["id"]:
        raise HTTPException(status_code=400, detail="Cannot suspend your own admin account")
    with get_db() as db:
        cur = db.execute("UPDATE users SET is_suspended = ? WHERE id = ?", (1 if suspended else 0, user_id))
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="User not found")
        log_admin_action(admin["id"], admin["email"], "suspend_user" if suspended else "unsuspend_user", "user", user_id, f"suspended={suspended}")
    return {"success": True, "user_id": user_id, "is_suspended": suspended}


@router.post("/jobs/{project_id}/retry")
def admin_retry_failed_job(
    project_id: str,
    admin: dict[str, Any] = Depends(get_current_admin),
):
    import threading
    from app.routers.transcription import run_transcription_background
    with get_db() as db:
        proj = db.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
        if not proj:
            raise HTTPException(status_code=404, detail="Project not found")
        p = dict(proj)
        db.execute("UPDATE projects SET status = 'transcribing', error_message = NULL WHERE id = ?", (project_id,))
    threading.Thread(
        target=run_transcription_background,
        args=(project_id, p["file_path"], p["user_id"]),
        daemon=True,
    ).start()
    log_admin_action(admin["id"], admin["email"], "retry_job", "project", project_id, "Retried failed transcription job")
    return {"success": True, "project_id": project_id, "status": "transcribing"}


class AdminSetUserPlanRequest(BaseModel):
    plan_id: str
    duration_days: int = Field(default=30, ge=0, le=3650)


@router.post("/users/{user_id}/set-plan")
def admin_set_user_plan(
    user_id: str,
    req: AdminSetUserPlanRequest,
    admin: dict[str, Any] = Depends(get_current_admin),
):
    """Assigns any of the 5 plans to a user with configurable duration_days and updates quotas."""
    from app.services.payment_config import get_active_plans

    pid = req.plan_id.strip().lower()
    with get_db() as db:
        plans = get_active_plans(db)
        if pid not in plans:
            raise HTTPException(status_code=400, detail=f"Invalid plan_id '{pid}'")
        user = db.execute("SELECT id, email FROM users WHERE id = ?", (user_id,)).fetchone()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        plan = plans[pid]
        if pid == "free" or req.duration_days == 0:
            db.execute(
                """
                UPDATE users
                SET subscription_tier = ?, storage_limit_mb = ?, minutes_limit = ?, daily_minutes_limit = ?,
                    subscription_status = 'active', subscription_expires_at = NULL, expiry_reminder_sent_for = NULL
                WHERE id = ?
                """,
                (pid, plan["storage_mb"], plan["minutes"], plan.get("daily_minutes_limit", 5), user_id),
            )
            db.execute(
                "UPDATE user_subscriptions SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP WHERE user_id = ? AND status = 'active'",
                (user_id,),
            )
        else:
            db.execute(
                """
                UPDATE users
                SET subscription_tier = ?, storage_limit_mb = ?, minutes_limit = ?, daily_minutes_limit = ?,
                    subscription_status = 'active', billing_cycle_start = CURRENT_TIMESTAMP,
                    subscription_expires_at = datetime('now', ?), expiry_reminder_sent_for = NULL
                WHERE id = ?
                """,
                (pid, plan["storage_mb"], plan["minutes"], plan.get("daily_minutes_limit", 60), f"+{req.duration_days} days", user_id),
            )
            db.execute(
                "UPDATE user_subscriptions SET status = 'superseded', updated_at = CURRENT_TIMESTAMP WHERE user_id = ? AND status = 'active'",
                (user_id,),
            )
            db.execute(
                """
                INSERT INTO user_subscriptions (id, user_id, plan_id, status, gateway, current_period_start, current_period_end, cancel_at_period_end)
                VALUES (?, ?, ?, 'active', 'admin_manual', CURRENT_TIMESTAMP, datetime('now', ?), 0)
                """,
                (f"sub_{uuid.uuid4().hex[:16]}", user_id, pid, f"+{req.duration_days} days"),
            )

        updated = db.execute(
            "SELECT subscription_tier, subscription_expires_at, storage_limit_mb, minutes_limit, daily_minutes_limit FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()
        log_admin_action(
            admin["id"],
            admin["email"],
            "admin_set_user_plan",
            "user",
            user_id,
            f"plan={pid}; duration_days={req.duration_days}",
        )
        return {"success": True, "user_id": user_id, **dict(updated)}


@router.post("/subscriptions/send-expiry-reminders")
def admin_trigger_expiry_reminders(admin: dict[str, Any] = Depends(get_current_admin)):
    """Manually triggers 5-day expiry reminder emails for eligible paid users."""
    from app.services.scheduler import run_plan_expiry_reminders
    with get_db() as db:
        result = run_plan_expiry_reminders(db)
    log_admin_action(admin["id"], admin["email"], "send_expiry_reminders", "subscriptions", "batch", str(result))
    return {"success": True, **result}
