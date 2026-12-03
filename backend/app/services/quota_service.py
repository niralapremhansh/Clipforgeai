"""
ClipForge AI - Plan Quota, Credit Ledger & Concurrency Service
Enforces 5-tier pricing limits, 00:00 Asia/Kolkata daily resets, monthly billing cycles,
atomic credit reservations/consumption/refunds, and per-plan concurrency caps.
"""

import math
import sqlite3
import threading
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Optional
from zoneinfo import ZoneInfo
from fastapi import HTTPException, status

try:
    IST_TZ = ZoneInfo("Asia/Kolkata")
except Exception:
    IST_TZ = timezone(timedelta(hours=5, minutes=30))
UNLIMITED_EMAILS = {"creator@gmail.com", "creater@gmail.com"}
_RESERVATION_LOCK = threading.Lock()

# Fallback plan defaults matching DEFAULT_PLANS in payment_config.py
PLAN_LIMITS_FALLBACK: dict[str, dict[str, Any]] = {
    "free":     {"storage_mb": 2048,   "daily_minutes": 5,   "monthly_minutes": 150,   "max_duration_minutes": 30,  "concurrency": 1, "retention_days": 1,  "watermark": True,  "quality": "720p"},
    "starter":  {"storage_mb": 10240,  "daily_minutes": 60,  "monthly_minutes": 1800,  "max_duration_minutes": 120, "concurrency": 1, "retention_days": 3,  "watermark": False, "quality": "1080p"},
    "creator":  {"storage_mb": 25600,  "daily_minutes": 120, "monthly_minutes": 3600,  "max_duration_minutes": 240, "concurrency": 2, "retention_days": 7,  "watermark": False, "quality": "1080p"},
    "pro":      {"storage_mb": 51200,  "daily_minutes": 240, "monthly_minutes": 7200,  "max_duration_minutes": 240, "concurrency": 3, "retention_days": 15, "watermark": False, "quality": "1080p"},
    "business": {"storage_mb": 102400, "daily_minutes": 480, "monthly_minutes": 14400, "max_duration_minutes": 240, "concurrency": 5, "retention_days": 30, "watermark": False, "quality": "1080p"},
}


def compute_credits_for_duration(duration_seconds: float) -> int:
    """1 credit = 1 minute of source video duration, always rounded UP to next whole minute."""
    secs = max(0.0, float(duration_seconds or 0.0))
    if secs <= 0:
        return 1
    return max(1, int(math.ceil(secs / 60.0)))


def get_ist_now() -> datetime:
    return datetime.now(IST_TZ)


def get_ist_date_str(dt: Optional[datetime] = None) -> str:
    now_ist = dt.astimezone(IST_TZ) if dt else get_ist_now()
    return now_ist.strftime("%Y-%m-%d")


def get_next_ist_reset_iso() -> str:
    now_ist = get_ist_now()
    next_midnight = (now_ist + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
    return next_midnight.isoformat()


def get_billing_cycle_key(user: dict[str, Any]) -> str:
    cycle_start = user.get("billing_cycle_start")
    if cycle_start:
        return str(cycle_start)[:10]
    return get_ist_now().strftime("%Y-%m")


def is_unlimited_user(user: dict[str, Any]) -> bool:
    role = (user.get("role") or "").strip().lower()
    email = (user.get("email") or "").strip().lower()
    return role == "admin" or email in UNLIMITED_EMAILS


def resolve_plan_details(user: dict[str, Any], db: Any = None) -> dict[str, Any]:
    """Resolves full plan entitlements from subscription_plans merged with safe fallbacks."""
    tier = (user.get("subscription_tier") or "free").strip().lower()
    if tier == "agency":
        tier = "business"
    base = dict(PLAN_LIMITS_FALLBACK.get(tier, PLAN_LIMITS_FALLBACK["free"]))
    unlimited = is_unlimited_user(user)

    if db is not None:
        try:
            row = db.execute(
                """
                SELECT storage_mb, minutes_limit, daily_minutes_limit, max_duration_minutes,
                       max_export_quality, watermark_enabled, concurrency_limit, retention_days
                FROM subscription_plans WHERE id = ?
                """,
                (tier,),
            ).fetchone()
            if row:
                base["storage_mb"] = int(row["storage_mb"] or base["storage_mb"])
                base["monthly_minutes"] = int(row["minutes_limit"] or base["monthly_minutes"])
                base["daily_minutes"] = int(row["daily_minutes_limit"] or base["daily_minutes"])
                base["max_duration_minutes"] = int(row["max_duration_minutes"] or base["max_duration_minutes"])
                base["concurrency"] = int(row["concurrency_limit"] or base["concurrency"])
                base["retention_days"] = int(row["retention_days"] or base["retention_days"])
                base["watermark"] = bool(row["watermark_enabled"]) if row["watermark_enabled"] is not None else base["watermark"]
                if row["max_export_quality"]:
                    base["quality"] = row["max_export_quality"]
        except Exception:
            pass

    if unlimited:
        return {
            "tier": tier,
            "is_unlimited": True,
            "storage_limit_mb": -1,
            "daily_minutes_limit": -1,
            "monthly_minutes_limit": -1,
            "max_duration_minutes": 240,
            "concurrency_limit": 10,
            "retention_days": 30,
            "watermark_enabled": False,
            "max_export_quality": "1080p",
        }

    return {
        "tier": tier,
        "is_unlimited": False,
        "storage_limit_mb": base["storage_mb"],
        "daily_minutes_limit": base["daily_minutes"],
        "monthly_minutes_limit": base["monthly_minutes"],
        "max_duration_minutes": base["max_duration_minutes"],
        "concurrency_limit": base["concurrency"],
        "retention_days": base["retention_days"],
        "watermark_enabled": base["watermark"],
        "max_export_quality": base["quality"],
    }


def resolve_plan_limits(user: dict[str, Any], db: Any = None) -> tuple[int, int, bool, str]:
    """Backwards-compatible helper returning (storage_limit_mb, monthly_minutes_limit, is_unlimited, tier)."""
    d = resolve_plan_details(user, db=db)
    return d["storage_limit_mb"], d["monthly_minutes_limit"], d["is_unlimited"], d["tier"]


def _get_credit_usage(db: Any, uid: str, today_ist: str, cycle_key: str) -> dict[str, int]:
    """Computes daily and monthly reserved + consumed - refunded credits + active job count."""
    daily_row = db.execute(
        """
        SELECT
            COALESCE(SUM(CASE WHEN status = 'reserved' THEN credits_reserved ELSE 0 END), 0) AS reserved,
            COALESCE(SUM(CASE WHEN status = 'consumed' THEN credits_reserved ELSE 0 END), 0) AS consumed
        FROM processing_reservations
        WHERE user_id = ? AND usage_date_ist = ? AND status IN ('reserved', 'consumed')
        """,
        (uid, today_ist),
    ).fetchone()

    monthly_row = db.execute(
        """
        SELECT
            COALESCE(SUM(CASE WHEN status = 'reserved' THEN credits_reserved ELSE 0 END), 0) AS reserved,
            COALESCE(SUM(CASE WHEN status = 'consumed' THEN credits_reserved ELSE 0 END), 0) AS consumed
        FROM processing_reservations
        WHERE user_id = ? AND billing_cycle_key = ? AND status IN ('reserved', 'consumed')
        """,
        (uid, cycle_key),
    ).fetchone()

    adj_row = db.execute(
        """
        SELECT COALESCE(SUM(credits_refunded - credits_consumed), 0)
        FROM credit_ledger
        WHERE user_id = ? AND status = 'admin_adjustment' AND billing_cycle_key = ?
        """,
        (uid, cycle_key),
    ).fetchone()
    admin_bonus = int(adj_row[0] or 0) if adj_row else 0

    active_row = db.execute(
        "SELECT COUNT(*) FROM processing_reservations WHERE user_id = ? AND status = 'reserved'",
        (uid,),
    ).fetchone()

    daily_used = int((daily_row["reserved"] or 0) + (daily_row["consumed"] or 0))
    monthly_used = max(0, int((monthly_row["reserved"] or 0) + (monthly_row["consumed"] or 0)) - admin_bonus)
    return {
        "daily_used": daily_used,
        "monthly_used": monthly_used,
        "active_jobs": int(active_row[0] or 0),
    }


def get_user_usage_and_limits(db: Any, user: dict[str, Any]) -> dict[str, Any]:
    uid = user["id"]
    proj_bytes = db.execute(
        "SELECT COALESCE(SUM(file_size_bytes), 0) FROM projects WHERE user_id = ?", (uid,)
    ).fetchone()[0] or 0
    clip_bytes = db.execute(
        "SELECT COALESCE(SUM(rendered_file_size), 0) FROM clips WHERE user_id = ?", (uid,)
    ).fetchone()[0] or 0
    r2_bytes = 0
    try:
        r2_bytes = db.execute(
            "SELECT COALESCE(SUM(size_bytes), 0) FROM storage_objects WHERE user_id = ? AND status = 'active'", (uid,)
        ).fetchone()[0] or 0
    except Exception:
        pass
    total_bytes = max(proj_bytes + clip_bytes, r2_bytes)

    clips_count = db.execute(
        "SELECT COUNT(*) FROM clips WHERE user_id = ? AND status = 'ready'", (uid,)
    ).fetchone()[0] or 0

    plan = resolve_plan_details(user, db=db)
    today_ist = get_ist_date_str()
    cycle_key = get_billing_cycle_key(user)
    usage = _get_credit_usage(db, uid, today_ist, cycle_key)

    unlimited = plan["is_unlimited"]
    storage_mb_used = round(total_bytes / (1024 * 1024), 2)
    daily_lim = plan["daily_minutes_limit"]
    monthly_lim = plan["monthly_minutes_limit"]
    storage_lim = plan["storage_limit_mb"]

    return {
        "storage_mb_used": storage_mb_used,
        "storage_limit_mb": storage_lim,
        "storage_percentage": 0.0 if unlimited else (round((storage_mb_used / storage_lim) * 100, 1) if storage_lim > 0 else 0.0),
        "minutes_processed": usage["monthly_used"],
        "minutes_limit": monthly_lim,
        "minutes_percentage": 0.0 if unlimited else (round((usage["monthly_used"] / monthly_lim) * 100, 1) if monthly_lim > 0 else 0.0),
        "daily_minutes_used": usage["daily_used"],
        "daily_minutes_limit": daily_lim,
        "daily_minutes_remaining": -1 if unlimited else max(0, daily_lim - usage["daily_used"]),
        "monthly_minutes_used": usage["monthly_used"],
        "monthly_minutes_limit": monthly_lim,
        "monthly_minutes_remaining": -1 if unlimited else max(0, monthly_lim - usage["monthly_used"]),
        "daily_reset_at_ist": get_next_ist_reset_iso(),
        "billing_cycle_key": cycle_key,
        "active_jobs_count": usage["active_jobs"],
        "concurrency_limit": plan["concurrency_limit"],
        "max_duration_minutes": plan["max_duration_minutes"],
        "retention_days": plan["retention_days"],
        "watermark_enabled": plan["watermark_enabled"],
        "max_export_quality": plan["max_export_quality"],
        "clips_exported": clips_count,
        "is_unlimited": unlimited,
        "subscription_tier": plan["tier"],
        "subscription_status": user.get("subscription_status") or "active",
    }


def enforce_upload_quota(
    db: Any,
    user: dict[str, Any],
    added_bytes: int = 0,
    added_minutes: float = 0.0,
) -> None:
    """Validates account status, source duration, storage, daily & monthly quotas."""
    if user.get("is_suspended"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is suspended. Contact support.")

    stats = get_user_usage_and_limits(db, user)
    if stats["is_unlimited"]:
        return

    added_credits = compute_credits_for_duration(added_minutes * 60.0) if added_minutes > 0 else 0
    if stats["max_duration_minutes"] > 0 and added_minutes > stats["max_duration_minutes"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Video exceeds your {stats['subscription_tier'].title()} plan max source duration ({stats['max_duration_minutes']} min).",
        )

    added_mb = added_bytes / (1024 * 1024)
    if stats["storage_limit_mb"] > 0 and (stats["storage_mb_used"] + added_mb) > stats["storage_limit_mb"]:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail=f"Storage limit reached ({stats['storage_mb_used']} / {stats['storage_limit_mb']} MB). Delete old clips or upgrade your plan.",
        )

    if added_credits > 0:
        if stats["daily_minutes_limit"] > 0 and (stats["daily_minutes_used"] + added_credits) > stats["daily_minutes_limit"]:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Daily processing limit reached ({stats['daily_minutes_used']} / {stats['daily_minutes_limit']} min). Resets at 00:00 Asia/Kolkata.",
            )
        if stats["monthly_minutes_limit"] > 0 and (stats["monthly_minutes_used"] + added_credits) > stats["monthly_minutes_limit"]:
            raise HTTPException(
                status_code=status.HTTP_402_PAYMENT_REQUIRED,
                detail=f"Monthly processing limit reached ({stats['monthly_minutes_used']} / {stats['monthly_minutes_limit']} min). Upgrade your plan to continue.",
            )


def reserve_processing_credits(
    db: Any,
    user: dict[str, Any],
    job_id: str,
    duration_seconds: float,
    project_id: Optional[str] = None,
    idempotency_key: Optional[str] = None,
) -> dict[str, Any]:
    """
    Atomically reserves processing credits before a job begins.
    Enforces suspension, max source duration, concurrency limit, daily quota, and monthly quota.
    """
    if user.get("is_suspended"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is suspended.")

    uid = user["id"]
    plan = resolve_plan_details(user, db=db)
    credits_needed = compute_credits_for_duration(duration_seconds)
    today_ist = get_ist_date_str()
    cycle_key = get_billing_cycle_key(user)
    idem = idempotency_key or f"reserve:{job_id}"

    with _RESERVATION_LOCK:
        # Idempotency check
        existing = db.execute(
            "SELECT id, credits_reserved, status FROM processing_reservations WHERE job_id = ?",
            (job_id,),
        ).fetchone()
        if existing:
            return {"reservation_id": existing["id"], "credits_reserved": existing["credits_reserved"], "status": existing["status"], "idempotent": True}

        if not plan["is_unlimited"]:
            duration_min = float(duration_seconds or 0.0) / 60.0
            if duration_min > plan["max_duration_minutes"]:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Source video ({duration_min:.1f} min) exceeds plan limit of {plan['max_duration_minutes']} min.",
                )

            usage = _get_credit_usage(db, uid, today_ist, cycle_key)
            if usage["active_jobs"] >= plan["concurrency_limit"]:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail=f"Concurrency limit reached ({usage['active_jobs']}/{plan['concurrency_limit']} active jobs). Wait for an active job to finish or upgrade.",
                )
            if usage["daily_used"] + credits_needed > plan["daily_minutes_limit"]:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail=f"Insufficient daily credits: need {credits_needed} min, remaining {max(0, plan['daily_minutes_limit'] - usage['daily_used'])} min (resets 00:00 IST).",
                )
            if usage["monthly_used"] + credits_needed > plan["monthly_minutes_limit"]:
                raise HTTPException(
                    status_code=status.HTTP_402_PAYMENT_REQUIRED,
                    detail=f"Insufficient monthly credits: need {credits_needed} min, remaining {max(0, plan['monthly_minutes_limit'] - usage['monthly_used'])} min.",
                )

        res_id = f"res_{uuid.uuid4().hex[:16]}"
        ledger_id = f"led_{uuid.uuid4().hex[:16]}"
        try:
            db.execute(
                """
                INSERT INTO processing_reservations
                    (id, user_id, job_id, project_id, plan_id, credits_reserved, status, usage_date_ist, billing_cycle_key, expires_at)
                VALUES (?, ?, ?, ?, ?, ?, 'reserved', ?, ?, datetime('now', '+6 hours'))
                """,
                (res_id, uid, job_id, project_id, plan["tier"], credits_needed, today_ist, cycle_key),
            )
            db.execute(
                """
                INSERT INTO credit_ledger
                    (id, user_id, job_id, plan_id, source_duration_seconds, credits_reserved, credits_consumed, credits_refunded, status, reason, idempotency_key, usage_date_ist, billing_cycle_key)
                VALUES (?, ?, ?, ?, ?, ?, 0, 0, 'reserved', 'job_started', ?, ?, ?)
                """,
                (ledger_id, uid, job_id, plan["tier"], float(duration_seconds or 0.0), credits_needed, idem, today_ist, cycle_key),
            )
            db.commit()
        except sqlite3.IntegrityError:
            existing = db.execute("SELECT id, credits_reserved, status FROM processing_reservations WHERE job_id = ?", (job_id,)).fetchone()
            if existing:
                return {"reservation_id": existing["id"], "credits_reserved": existing["credits_reserved"], "status": existing["status"], "idempotent": True}
            raise

    return {"reservation_id": res_id, "credits_reserved": credits_needed, "status": "reserved", "idempotent": False}


def consume_reserved_credits(db: Any, job_id: str, reason: str = "job_completed") -> bool:
    """Marks a reserved credit block as consumed exactly once."""
    row = db.execute(
        "SELECT id, user_id, plan_id, credits_reserved, usage_date_ist, billing_cycle_key FROM processing_reservations WHERE job_id = ? AND status = 'reserved'",
        (job_id,),
    ).fetchone()
    if not row:
        return False

    cur = db.execute(
        "UPDATE processing_reservations SET status = 'consumed', settled_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'reserved'",
        (row["id"],),
    )
    if cur.rowcount == 0:
        return False

    db.execute(
        """
        INSERT OR IGNORE INTO credit_ledger
            (id, user_id, job_id, plan_id, credits_reserved, credits_consumed, credits_refunded, status, reason, idempotency_key, usage_date_ist, billing_cycle_key)
        VALUES (?, ?, ?, ?, 0, ?, 0, 'consumed', ?, ?, ?, ?)
        """,
        (
            f"led_{uuid.uuid4().hex[:16]}",
            row["user_id"],
            job_id,
            row["plan_id"],
            row["credits_reserved"],
            reason,
            f"consume:{job_id}",
            row["usage_date_ist"],
            row["billing_cycle_key"],
        ),
    )
    return True


def refund_reserved_credits(db: Any, job_id: str, reason: str = "job_failed") -> bool:
    """Refunds a reserved credit block exactly once (prevents duplicate refunds)."""
    row = db.execute(
        "SELECT id, user_id, plan_id, credits_reserved, usage_date_ist, billing_cycle_key FROM processing_reservations WHERE job_id = ? AND status = 'reserved'",
        (job_id,),
    ).fetchone()
    if not row:
        return False

    cur = db.execute(
        "UPDATE processing_reservations SET status = 'refunded', settled_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'reserved'",
        (row["id"],),
    )
    if cur.rowcount == 0:
        return False

    db.execute(
        """
        INSERT OR IGNORE INTO credit_ledger
            (id, user_id, job_id, plan_id, credits_reserved, credits_consumed, credits_refunded, status, reason, idempotency_key, usage_date_ist, billing_cycle_key)
        VALUES (?, ?, ?, ?, 0, 0, ?, 'refunded', ?, ?, ?, ?)
        """,
        (
            f"led_{uuid.uuid4().hex[:16]}",
            row["user_id"],
            job_id,
            row["plan_id"],
            row["credits_reserved"],
            reason,
            f"refund:{job_id}",
            row["usage_date_ist"],
            row["billing_cycle_key"],
        ),
    )
    return True


def admin_adjust_credits(db: Any, admin_id: str, target_user_id: str, delta_credits: int, reason: str) -> dict[str, Any]:
    """Admin-only credit adjustment logged in credit_ledger and audit_logs."""
    user_row = db.execute("SELECT id, subscription_tier, billing_cycle_start FROM users WHERE id = ?", (target_user_id,)).fetchone()
    if not user_row:
        raise HTTPException(status_code=404, detail="Target user not found")

    today_ist = get_ist_date_str()
    cycle_key = get_billing_cycle_key(dict(user_row))
    refunded = max(0, int(delta_credits))
    consumed = max(0, -int(delta_credits))
    ledger_id = f"led_{uuid.uuid4().hex[:16]}"

    db.execute(
        """
        INSERT INTO credit_ledger
            (id, user_id, job_id, plan_id, credits_reserved, credits_consumed, credits_refunded, status, reason, idempotency_key, usage_date_ist, billing_cycle_key)
        VALUES (?, ?, NULL, ?, 0, ?, ?, 'admin_adjustment', ?, ?, ?, ?)
        """,
        (
            ledger_id,
            target_user_id,
            user_row["subscription_tier"] or "free",
            consumed,
            refunded,
            reason,
            f"admin_adj:{ledger_id}",
            today_ist,
            cycle_key,
        ),
    )
    db.execute(
        """
        INSERT INTO audit_logs (id, user_id, action, resource_type, resource_id, details)
        VALUES (?, ?, 'admin_credit_adjustment', 'user', ?, ?)
        """,
        (str(uuid.uuid4()), admin_id, target_user_id, f"delta={delta_credits}; reason={reason}"),
    )
    return {"ledger_id": ledger_id, "delta_credits": delta_credits, "reason": reason}
