"""
ClipForge AI - Persistent Database-Backed Scheduler
Survives application restarts and closed browser tabs.
Periodically scans for due scheduled posts, prevents duplicate publishing,
and automatically publishes to connected platforms with retry logic.
"""

import logging
import threading
import time
from datetime import datetime
from pathlib import Path
from typing import Optional
from app.database import get_db, row_to_dict
from app.services.youtube_publisher import upload_video_to_youtube, refresh_access_token

logger = logging.getLogger("clipforge.scheduler")

_scheduler_running = False
_scheduler_thread: Optional[threading.Thread] = None

def process_due_posts():
    """
    Scans for scheduled posts that are due for publication,
    locks them, and executes the publishing workflow.
    """
    with get_db() as conn:
        try:
            cursor = conn.execute("""
                SELECT sp.*, sa.access_token, sa.refresh_token, sa.token_expires_at,
                       sa.channel_id, sa.daily_limit, sa.min_spacing_minutes,
                       sa.quiet_hours_start, sa.quiet_hours_end,
                       c.rendered_file_path, c.title AS clip_title
                FROM scheduled_posts sp
                LEFT JOIN social_accounts sa ON sp.social_account_id = sa.id
                JOIN clips c ON sp.clip_id = c.id
                WHERE sp.status = 'scheduled'
                  AND datetime(sp.scheduled_time) <= datetime('now')
                LIMIT 5;
            """)
            due_posts = [dict(row) for row in cursor.fetchall()]
        except Exception as e:
            logger.error(f"Error checking due posts: {e}")
            return

    for post in due_posts:
        post_id = post["id"]

        # Enforce per-account quiet hours, daily limit, and spacing rules (Operator Clipper pacing)
        acc_id = post.get("social_account_id")
        if acc_id:
            qh_start = post.get("quiet_hours_start")
            qh_end = post.get("quiet_hours_end")
            if qh_start and qh_end:
                now_hhmm = datetime.now().strftime("%H:%M")
                in_quiet = (qh_start <= now_hhmm <= qh_end) if qh_start <= qh_end else (now_hhmm >= qh_start or now_hhmm <= qh_end)
                if in_quiet:
                    logger.info(f"Deferring post {post_id}: within quiet hours ({qh_start}-{qh_end}).")
                    continue

            daily_lim = int(post.get("daily_limit") or 5)
            spacing_min = int(post.get("min_spacing_minutes") or 0)
            with get_db() as conn:
                pub_24h = conn.execute(
                    "SELECT COUNT(*) FROM scheduled_posts WHERE social_account_id = ? AND status = 'published' AND published_at >= datetime('now', '-24 hours')",
                    (acc_id,),
                ).fetchone()[0]
                if pub_24h >= daily_lim:
                    logger.info(f"Deferring post {post_id}: daily limit ({daily_lim}) reached for account {acc_id}.")
                    continue
                if spacing_min > 0:
                    recent_pub = conn.execute(
                        "SELECT 1 FROM scheduled_posts WHERE social_account_id = ? AND status = 'published' AND published_at >= datetime('now', ?) LIMIT 1",
                        (acc_id, f"-{spacing_min} minutes"),
                    ).fetchone()
                    if recent_pub:
                        logger.info(f"Deferring post {post_id}: spacing cooldown ({spacing_min}m) active for account {acc_id}.")
                        continue

        logger.info(f"Processing scheduled post {post_id} ('{post['title']}')...")

        with get_db() as conn:
            conn.execute(
                "UPDATE scheduled_posts SET status = 'publishing', attempts = attempts + 1 WHERE id = ?",
                (post_id,)
            )

        rendered_path_str = post.get("rendered_file_path")
        if not rendered_path_str or not Path(rendered_path_str).exists():
            logger.info(f"Scheduled post {post_id}: Clip '{post['clip_id']}' has no rendered file on disk. Auto-rendering now...")
            try:
                from app.routers.render import execute_render_job
                execute_render_job(post["clip_id"], {})
                with get_db() as conn:
                    cursor = conn.execute("SELECT rendered_file_path FROM clips WHERE id = ?", (post["clip_id"],))
                    row = cursor.fetchone()
                    if row and row[0]:
                        rendered_path_str = row[0]
            except Exception as render_exc:
                logger.error(f"Auto-render failed for scheduled clip {post['clip_id']}: {render_exc}")

        if not rendered_path_str or not Path(rendered_path_str).exists():
            err_msg = f"Rendered video file not found on disk: {rendered_path_str}"
            logger.error(err_msg)
            with get_db() as conn:
                conn.execute(
                    "UPDATE scheduled_posts SET status = 'failed', last_error = ? WHERE id = ?",
                    (err_msg, post_id)
                )
            continue

        platform = post.get("platform", "youtube")
        # Fallback: if social_account_id was NULL when scheduled, look up user's active connected account
        if not post.get("access_token"):
            with get_db() as conn:
                fallback_acc = conn.execute(
                    "SELECT id, access_token, refresh_token, channel_id FROM social_accounts WHERE user_id = ? AND platform = ? AND is_connected = 1 ORDER BY created_at DESC LIMIT 1",
                    (post["user_id"], platform)
                ).fetchone()
                if fallback_acc:
                    post["social_account_id"] = fallback_acc["id"]
                    post["access_token"] = fallback_acc["access_token"]
                    post["refresh_token"] = fallback_acc["refresh_token"]
                    post["channel_id"] = fallback_acc["channel_id"]
                    conn.execute("UPDATE scheduled_posts SET social_account_id = ? WHERE id = ?", (fallback_acc["id"], post_id))

        if platform == "youtube":
            access_token = post.get("access_token")
            refresh_token = post.get("refresh_token")
            if not access_token and not refresh_token:
                err_msg = "No connected YouTube account found for this scheduled post."
                logger.error(err_msg)
                with get_db() as conn:
                    conn.execute(
                        "UPDATE scheduled_posts SET status = 'failed', last_error = ? WHERE id = ?",
                        (err_msg, post_id)
                    )
                continue

            # Auto refresh access token if refresh_token is present to guarantee fresh OAuth session
            if refresh_token:
                try:
                    from app.services.youtube_publisher import refresh_access_token
                    new_token_data = refresh_access_token(refresh_token)
                    if new_token_data.get("access_token"):
                        access_token = new_token_data["access_token"]
                        with get_db() as conn:
                            conn.execute(
                                "UPDATE social_accounts SET access_token = ? WHERE id = ?",
                                (access_token, post["social_account_id"])
                            )
                except Exception as ref_err:
                    logger.warning(f"Failed to auto-refresh YouTube access token for post {post_id}: {ref_err}")

            try:
                upload_result = upload_video_to_youtube(
                    video_path=Path(rendered_path_str),
                    access_token=access_token,
                    title=post["title"],
                    description=post.get("description", ""),
                    tags=post.get("tags", "").split(",") if post.get("tags") else None
                )

                with get_db() as conn:
                    conn.execute("""
                        UPDATE scheduled_posts
                        SET status = 'published',
                            platform_post_id = ?,
                            platform_url = ?,
                            published_at = CURRENT_TIMESTAMP,
                            last_error = NULL
                        WHERE id = ?;
                    """, (upload_result["video_id"], upload_result["url"], post_id))

                logger.info(f"Successfully published post {post_id} -> {upload_result['url']}")

            except Exception as e:
                logger.error(f"Failed to publish post {post_id}: {str(e)}")
                attempts = post.get("attempts", 1)
                new_status = "failed" if attempts >= 3 else "scheduled"
                with get_db() as conn:
                    conn.execute("""
                        UPDATE scheduled_posts
                        SET status = ?,
                            last_error = ?
                        WHERE id = ?;
                    """, (new_status, str(e)[:300], post_id))

        elif platform == "instagram":
            access_token = post.get("access_token")
            channel_id = post.get("channel_id") # IG User ID
            if not access_token or not channel_id:
                err_msg = "No connected Instagram account or credentials found for this scheduled post."
                logger.error(err_msg)
                with get_db() as conn:
                    conn.execute(
                        "UPDATE scheduled_posts SET status = 'failed', last_error = ? WHERE id = ?",
                        (err_msg, post_id)
                    )
                continue

            try:
                from app.services.instagram_publisher import publish_reel_to_instagram
                from app.services.token_crypto import decrypt_token
                caption = f"{post.get('title', '')}\n\n{post.get('description', '')}\n{post.get('tags', '')}".strip()
                ig_result = publish_reel_to_instagram(
                    video_path=Path(rendered_path_str),
                    access_token=decrypt_token(access_token),
                    ig_user_id=channel_id,
                    caption=caption
                )

                with get_db() as conn:
                    conn.execute("""
                        UPDATE scheduled_posts
                        SET status = 'published',
                            platform_post_id = ?,
                            platform_url = ?,
                            published_at = CURRENT_TIMESTAMP,
                            last_error = NULL
                        WHERE id = ?;
                    """, (ig_result["media_id"], ig_result["url"], post_id))

                logger.info(f"Successfully published post {post_id} to Instagram Reel -> {ig_result['url']}")

            except Exception as e:
                logger.error(f"Failed to publish post {post_id} to Instagram: {str(e)}")
                attempts = post.get("attempts", 1)
                new_status = "failed" if attempts >= 3 else "scheduled"
                with get_db() as conn:
                    conn.execute("""
                        UPDATE scheduled_posts
                        SET status = ?,
                            last_error = ?
                        WHERE id = ?;
                    """, (new_status, str(e)[:300], post_id))

def run_plan_expiry_reminders(conn) -> dict:
    """Sends a 5-day expiry reminder email once per cycle to paid users expiring within 5 days."""
    from app.services.email_service import send_plan_expiry_reminder_email
    rows = conn.execute(
        """
        SELECT id, email, full_name, subscription_tier, subscription_expires_at
        FROM users
        WHERE COALESCE(subscription_tier, 'free') != 'free'
          AND role != 'admin'
          AND subscription_expires_at IS NOT NULL
          AND datetime(subscription_expires_at) > datetime('now')
          AND datetime(subscription_expires_at) <= datetime('now', '+5 days')
          AND COALESCE(expiry_reminder_sent_for, '') != subscription_expires_at
        LIMIT 50
        """
    ).fetchall()

    sent_count = 0
    failed_count = 0
    for r in rows:
        u = dict(r)
        try:
            exp_dt = datetime.strptime(str(u["subscription_expires_at"])[:19], "%Y-%m-%d %H:%M:%S")
            days_left = max(1, (exp_dt - datetime.utcnow()).days + (1 if (exp_dt - datetime.utcnow()).seconds > 0 else 0))
        except Exception:
            days_left = 5

        res = send_plan_expiry_reminder_email(
            to_email=u["email"],
            user_name=u.get("full_name") or "Creator",
            plan_name=str(u.get("subscription_tier") or "Pro").title(),
            days_remaining=min(5, days_left),
            expires_at_str=str(u["subscription_expires_at"])[:10],
        )
        if res.get("sent"):
            conn.execute(
                "UPDATE users SET expiry_reminder_sent_for = ? WHERE id = ?",
                (u["subscription_expires_at"], u["id"]),
            )
            sent_count += 1
        else:
            failed_count += 1
    return {"checked": len(rows), "sent": sent_count, "failed": failed_count}


def _run_housekeeping():
    """Runs R2 retention cleanup, stale reservation recovery, and 5-day expiry reminder emails."""
    try:
        from app.services.r2_storage import run_retention_cleanup
        from app.services.quota_service import refund_reserved_credits
        with get_db() as conn:
            stale_rows = conn.execute(
                "SELECT job_id FROM processing_reservations WHERE status = 'reserved' AND expires_at IS NOT NULL AND datetime(expires_at) <= datetime('now') LIMIT 25"
            ).fetchall()
            for r in stale_rows:
                refund_reserved_credits(conn, r["job_id"], reason="stale_reservation_timeout")
            run_retention_cleanup(conn)
            run_plan_expiry_reminders(conn)
    except Exception as e:
        logger.warning(f"Scheduler housekeeping notice: {e}")


def _scheduler_loop():
    """Background worker loop executing every 10 seconds."""
    logger.info("Persistent background scheduler loop started.")
    tick = 0
    while _scheduler_running:
        try:
            process_due_posts()
            if tick % 180 == 0:
                _run_housekeeping()
        except Exception as e:
            logger.error(f"Scheduler exception: {e}")
        tick += 1
        time.sleep(10)
    logger.info("Persistent background scheduler loop stopped.")

def start_scheduler():
    """Starts the background scheduler thread if not already running."""
    global _scheduler_running, _scheduler_thread
    if not _scheduler_running:
        _scheduler_running = True
        _scheduler_thread = threading.Thread(target=_scheduler_loop, daemon=True)
        _scheduler_thread.start()

def stop_scheduler():
    """Stops the background scheduler thread."""
    global _scheduler_running
    _scheduler_running = False
