"""
ClipForge AI - Persistent SQLite-backed Rate Limiter
Shared across workers and resilient to process restarts.
"""

import time
from fastapi import HTTPException, Request, status
from app.database import get_db


def get_trusted_client_ip(request: Request) -> str:
    """
    Returns the direct socket peer IP from ASGI/reverse proxy.
    Never blindly trusts the first value of X-Forwarded-For (spoofable by clients).
    """
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def check_rate_limit(key: str, max_attempts: int, window_seconds: int) -> None:
    """Sliding-window rate limiter backed by SQLite."""
    now = time.time()
    cutoff = now - window_seconds
    with get_db() as db:
        db.execute("DELETE FROM rate_limits WHERE bucket_key = ? AND hit_at < ?", (key, cutoff))
        count_row = db.execute(
            "SELECT COUNT(*) FROM rate_limits WHERE bucket_key = ? AND hit_at >= ?",
            (key, cutoff),
        ).fetchone()
        count = count_row[0] if count_row else 0
        if count >= max_attempts:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many attempts. Please wait a few minutes before trying again.",
            )
        db.execute("INSERT INTO rate_limits (bucket_key, hit_at) VALUES (?, ?)", (key, now))


def clear_rate_limit(key: str) -> None:
    """Clears rate-limit history for a key after successful auth."""
    with get_db() as db:
        db.execute("DELETE FROM rate_limits WHERE bucket_key = ?", (key,))
