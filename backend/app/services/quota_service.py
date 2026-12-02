"""
ClipForge AI - Plan Quota & Dynamic Usage Service
Computes live storage & processing usage, enforces Free vs Paid plan limits,
and grants unlimited quotas to creator@gmail.com and admin accounts.
"""

from typing import Any
from fastapi import HTTPException, status

UNLIMITED_EMAILS = {"creator@gmail.com", "creater@gmail.com"}

PLAN_QUOTAS: dict[str, tuple[int, int]] = {
    "free": (2048, 120),     # 2 GB storage, 120 min processing
    "pro": (10000, 500),     # 10 GB storage, 500 min processing
    "agency": (50000, 2000), # 50 GB storage, 2000 min processing
}


def is_unlimited_user(user: dict[str, Any]) -> bool:
    role = (user.get("role") or "").strip().lower()
    email = (user.get("email") or "").strip().lower()
    return role == "admin" or email in UNLIMITED_EMAILS


def resolve_plan_limits(user: dict[str, Any], db: Any = None) -> tuple[int, int, bool, str]:
    """Returns (storage_limit_mb, minutes_limit, is_unlimited, tier)."""
    tier = (user.get("subscription_tier") or "free").strip().lower()
    if is_unlimited_user(user):
        return -1, -1, True, tier

    default_storage, default_minutes = PLAN_QUOTAS.get(tier, PLAN_QUOTAS["free"])
    if db is not None:
        try:
            row = db.execute("SELECT storage_mb, minutes_limit FROM subscription_plans WHERE id = ?", (tier,)).fetchone()
            if row:
                default_storage = int(row["storage_mb"] or default_storage)
                default_minutes = int(row["minutes_limit"] or default_minutes)
        except Exception:
            pass
    db_storage = int(user.get("storage_limit_mb") or 0)
    db_minutes = int(user.get("minutes_limit") or 0)

    storage_limit = max(default_storage, db_storage) if tier != "free" else default_storage
    minutes_limit = max(default_minutes, db_minutes) if tier != "free" else default_minutes
    # Respect explicit admin overrides if raised above plan default on free tier too
    if db_storage > default_storage:
        storage_limit = db_storage
    if db_minutes > default_minutes:
        minutes_limit = db_minutes
    return storage_limit, minutes_limit, False, tier


def get_user_usage_and_limits(db: Any, user: dict[str, Any]) -> dict[str, Any]:
    uid = user["id"]
    proj_bytes = db.execute(
        "SELECT COALESCE(SUM(file_size_bytes), 0) FROM projects WHERE user_id = ?", (uid,)
    ).fetchone()[0] or 0
    clip_bytes = db.execute(
        "SELECT COALESCE(SUM(rendered_file_size), 0) FROM clips WHERE user_id = ?", (uid,)
    ).fetchone()[0] or 0
    total_bytes = proj_bytes + clip_bytes

    total_minutes = db.execute(
        "SELECT COALESCE(SUM(duration_seconds), 0) / 60.0 FROM projects WHERE user_id = ?", (uid,)
    ).fetchone()[0] or 0.0
    clips_count = db.execute(
        "SELECT COUNT(*) FROM clips WHERE user_id = ? AND status = 'ready'", (uid,)
    ).fetchone()[0] or 0

    storage_mb_used = round(total_bytes / (1024 * 1024), 2)
    minutes_processed = round(float(total_minutes), 1)
    storage_limit_mb, minutes_limit, unlimited, tier = resolve_plan_limits(user, db=db)

    return {
        "storage_mb_used": storage_mb_used,
        "storage_limit_mb": storage_limit_mb,
        "storage_percentage": 0.0 if unlimited else (round((storage_mb_used / storage_limit_mb) * 100, 1) if storage_limit_mb > 0 else 0.0),
        "minutes_processed": minutes_processed,
        "minutes_limit": minutes_limit,
        "minutes_percentage": 0.0 if unlimited else (round((minutes_processed / minutes_limit) * 100, 1) if minutes_limit > 0 else 0.0),
        "clips_exported": clips_count,
        "is_unlimited": unlimited,
        "subscription_tier": tier,
    }


def enforce_upload_quota(
    db: Any,
    user: dict[str, Any],
    added_bytes: int = 0,
    added_minutes: float = 0.0,
) -> None:
    """Enforces storage & processing minutes limits for Free/Paid plans; skips unlimited accounts."""
    stats = get_user_usage_and_limits(db, user)
    if stats["is_unlimited"]:
        return

    added_mb = added_bytes / (1024 * 1024)
    if stats["storage_limit_mb"] > 0 and (stats["storage_mb_used"] + added_mb) > stats["storage_limit_mb"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Storage limit reached ({stats['storage_mb_used']} / {stats['storage_limit_mb']} MB on {stats['subscription_tier'].title()} plan). Upgrade your plan for more storage.",
        )

    if stats["minutes_limit"] > 0 and (stats["minutes_processed"] + added_minutes) > stats["minutes_limit"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Processing limit reached ({stats['minutes_processed']} / {stats['minutes_limit']} min on {stats['subscription_tier'].title()} plan). Upgrade your plan for more minutes.",
        )
