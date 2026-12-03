"""
ClipForge AI - Database Layer
Provides high-performance persistent storage with SQLite WAL mode locally,
automatic migrations, thread-safe connection pooling, and multi-tenant schema isolation.
"""

import sqlite3
import threading
from contextlib import contextmanager
import logging
import os
from datetime import datetime
from pathlib import Path
from typing import Any, Generator
from app.config import DATA_DIR, settings

def get_db_file() -> Path:
    """Returns database path, switching to isolated test database during pytest runs."""
    custom_path = os.getenv("CLIPFORGE_DB_PATH")
    if custom_path:
        return Path(custom_path)
    if os.getenv("TESTING", "false").lower() == "true":
        return DATA_DIR / "clipforge_test.db"
    return DATA_DIR / "clipforge.db"

DB_FILE = get_db_file()
logger = logging.getLogger("clipforge.database")

_local = threading.local()

def get_connection() -> sqlite3.Connection:
    """Returns a thread-local SQLite connection with WAL mode and foreign keys enabled."""
    target_file = get_db_file()
    # If connection exists but points to different database file (e.g. switched to test mode), reset it
    current_conn = getattr(_local, "connection", None)
    if current_conn is not None:
        try:
            current_target = getattr(_local, "target_file", None)
            if current_target != str(target_file):
                current_conn.close()
                _local.connection = None
        except Exception:
            _local.connection = None

    if not hasattr(_local, "connection") or _local.connection is None:
        conn = sqlite3.connect(
            str(target_file),
            timeout=30.0,
            check_same_thread=False
        )
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode = WAL;")
        conn.execute("PRAGMA synchronous = NORMAL;")
        conn.execute("PRAGMA foreign_keys = ON;")
        conn.execute("PRAGMA busy_timeout = 30000;")
        _local.connection = conn
        _local.target_file = str(target_file)
    return _local.connection

@contextmanager
def get_db() -> Generator[sqlite3.Connection, None, None]:
    """Context manager providing a database connection with auto-commit and rollback."""
    conn = get_connection()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise

def init_db():
    """Initializes tables, indexes, and initial admin user if not present."""
    conn = get_connection()
    conn.executescript("""
    CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        hashed_password TEXT NOT NULL,
        full_name TEXT NOT NULL,
        role TEXT DEFAULT 'creator',
        language_pref TEXT DEFAULT 'en',
        storage_limit_mb INTEGER DEFAULT 2048,
        minutes_limit INTEGER DEFAULT 120,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS workspaces (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        name TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        workspace_id TEXT,
        title TEXT NOT NULL,
        description TEXT,
        original_filename TEXT NOT NULL,
        file_path TEXT NOT NULL,
        file_size_bytes INTEGER NOT NULL,
        duration_seconds REAL DEFAULT 0,
        width INTEGER DEFAULT 0,
        height INTEGER DEFAULT 0,
        fps REAL DEFAULT 0,
        video_codec TEXT,
        audio_codec TEXT,
        status TEXT DEFAULT 'uploaded',
        error_message TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS transcripts (
        id TEXT PRIMARY KEY,
        project_id TEXT UNIQUE NOT NULL,
        language TEXT DEFAULT 'en',
        full_text TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS transcript_segments (
        id TEXT PRIMARY KEY,
        transcript_id TEXT NOT NULL,
        segment_index INTEGER NOT NULL,
        start_time REAL NOT NULL,
        end_time REAL NOT NULL,
        text TEXT NOT NULL,
        words_json TEXT,
        confidence REAL DEFAULT 1.0,
        FOREIGN KEY (transcript_id) REFERENCES transcripts(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS clips (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        start_time REAL NOT NULL,
        end_time REAL NOT NULL,
        duration REAL NOT NULL,
        hook_text TEXT,
        reason TEXT,
        viral_score INTEGER DEFAULT 75,
        score_breakdown_json TEXT,
        aspect_ratio TEXT DEFAULT '9:16',
        framing_mode TEXT DEFAULT 'center',
        face_center_x REAL DEFAULT 0.5,
        face_center_y REAL DEFAULT 0.35,
        smart_caption_y REAL DEFAULT 78.0,
        face_keyframes_json TEXT,
        last_edit_position REAL DEFAULT 0.0,
        edit_timeline_json TEXT,
        clip_type TEXT DEFAULT 'viral_hook',
        caption_style_json TEXT,
        status TEXT DEFAULT 'draft',
        rendered_file_path TEXT,
        rendered_file_size INTEGER DEFAULT 0,
        render_progress INTEGER DEFAULT 0,
        error_message TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS render_jobs (
        id TEXT PRIMARY KEY,
        clip_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        status TEXT DEFAULT 'pending',
        progress INTEGER DEFAULT 0,
        error_message TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        completed_at TIMESTAMP,
        FOREIGN KEY (clip_id) REFERENCES clips(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS social_accounts (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        platform TEXT NOT NULL,
        account_name TEXT NOT NULL,
        channel_id TEXT,
        access_token TEXT,
        refresh_token TEXT,
        token_expires_at TIMESTAMP,
        profile_picture_url TEXT,
        account_type TEXT,
        is_connected INTEGER DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS oauth_states (
        state TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        platform TEXT NOT NULL,
        expires_at TIMESTAMP NOT NULL,
        used INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS scheduled_posts (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        clip_id TEXT NOT NULL,
        social_account_id TEXT,
        platform TEXT DEFAULT 'youtube',
        title TEXT NOT NULL,
        description TEXT,
        tags TEXT,
        scheduled_time TIMESTAMP NOT NULL,
        timezone TEXT DEFAULT 'UTC',
        status TEXT DEFAULT 'scheduled',
        platform_post_id TEXT,
        platform_url TEXT,
        attempts INTEGER DEFAULT 0,
        last_error TEXT,
        idempotency_key TEXT UNIQUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        published_at TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (clip_id) REFERENCES clips(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS brand_kits (
        id TEXT PRIMARY KEY,
        user_id TEXT UNIQUE NOT NULL,
        brand_name TEXT DEFAULT 'My Brand',
        logo_path TEXT,
        primary_color TEXT DEFAULT '#6366F1',
        secondary_color TEXT DEFAULT '#EC4899',
        font_family TEXT DEFAULT 'Inter',
        watermark_text TEXT,
        caption_preset_json TEXT,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS workspace_members (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        user_id TEXT,
        role TEXT DEFAULT 'editor',
        invited_email TEXT NOT NULL,
        status TEXT DEFAULT 'active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS api_keys (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        key_prefix TEXT NOT NULL,
        key_hash TEXT NOT NULL,
        name TEXT NOT NULL,
        rate_limit_per_min INTEGER DEFAULT 60,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        last_used_at TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS usage_records (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        minutes_processed REAL DEFAULT 0,
        exports_count INTEGER DEFAULT 0,
        storage_bytes_used INTEGER DEFAULT 0,
        billing_period TEXT NOT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        action TEXT NOT NULL,
        resource_type TEXT NOT NULL,
        resource_id TEXT,
        details TEXT,
        ip_address TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS email_verifications (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL,
        code TEXT NOT NULL,
        purpose TEXT DEFAULT 'registration',
        expires_at TIMESTAMP NOT NULL,
        is_verified INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        user_message TEXT NOT NULL,
        ai_reply TEXT NOT NULL,
        intent_tag TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS payments (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        amount_cents INTEGER NOT NULL,
        currency TEXT DEFAULT 'INR',
        gateway TEXT NOT NULL,
        gateway_order_id TEXT,
        gateway_payment_id TEXT,
        plan_id TEXT NOT NULL,
        status TEXT DEFAULT 'succeeded',
        refund_reason TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS subscription_plans (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        amount_inr INTEGER NOT NULL,
        amount_usd INTEGER NOT NULL,
        storage_mb INTEGER NOT NULL,
        minutes_limit INTEGER NOT NULL,
        max_export_quality TEXT DEFAULT '1080p',
        features_json TEXT,
        is_active INTEGER DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS coupon_redemptions (
        id TEXT PRIMARY KEY,
        coupon_code TEXT NOT NULL,
        user_id TEXT NOT NULL,
        redeemed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(coupon_code, user_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS coupons (
        id TEXT PRIMARY KEY,
        code TEXT UNIQUE NOT NULL,
        discount_percent INTEGER DEFAULT 0,
        discount_amount_cents INTEGER DEFAULT 0,
        max_uses INTEGER DEFAULT 100,
        times_used INTEGER DEFAULT 0,
        expires_at TIMESTAMP,
        is_active INTEGER DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS coupon_redemptions (
        id TEXT PRIMARY KEY,
        coupon_code TEXT NOT NULL,
        user_id TEXT NOT NULL,
        redeemed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(coupon_code, user_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS support_tickets (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        user_email TEXT NOT NULL,
        subject TEXT NOT NULL,
        category TEXT DEFAULT 'general',
        priority TEXT DEFAULT 'normal',
        status TEXT DEFAULT 'open',
        message TEXT NOT NULL,
        admin_reply TEXT,
        admin_id TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS platform_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        description TEXT,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS niche_playbooks (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        niche_id TEXT NOT NULL,
        name TEXT NOT NULL,
        playbook_text TEXT NOT NULL,
        trend_keywords_json TEXT,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, niche_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS stream_sources (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        platform TEXT NOT NULL,
        channel_url TEXT NOT NULL,
        niche_id TEXT DEFAULT 'gaming',
        status TEXT DEFAULT 'watching',
        last_checked_at TIMESTAMP,
        last_clip_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    -- Performance Indexes
    CREATE INDEX IF NOT EXISTS idx_projects_user ON projects(user_id);
    CREATE INDEX IF NOT EXISTS idx_clips_project ON clips(project_id);
    CREATE INDEX IF NOT EXISTS idx_clips_user ON clips(user_id);
    CREATE INDEX IF NOT EXISTS idx_scheduled_status ON scheduled_posts(status, scheduled_time);
    CREATE INDEX IF NOT EXISTS idx_segments_transcript ON transcript_segments(transcript_id, start_time);
    CREATE INDEX IF NOT EXISTS idx_chat_messages_user ON chat_messages(user_id, created_at);
    """)

    # Safe migrations for clips schema evolution
    try:
        cur = conn.cursor()
        cur.execute("PRAGMA table_info(clips)")
        existing_cols = {r[1] for r in cur.fetchall()}
        if "face_center_x" not in existing_cols:
            cur.execute("ALTER TABLE clips ADD COLUMN face_center_x REAL DEFAULT 0.5")
        if "face_center_y" not in existing_cols:
            cur.execute("ALTER TABLE clips ADD COLUMN face_center_y REAL DEFAULT 0.35")
        if "smart_caption_y" not in existing_cols:
            cur.execute("ALTER TABLE clips ADD COLUMN smart_caption_y REAL DEFAULT 78.0")
        if "face_keyframes_json" not in existing_cols:
            cur.execute("ALTER TABLE clips ADD COLUMN face_keyframes_json TEXT")
        if "last_edit_position" not in existing_cols:
            cur.execute("ALTER TABLE clips ADD COLUMN last_edit_position REAL DEFAULT 0.0")
        if "edit_timeline_json" not in existing_cols:
            cur.execute("ALTER TABLE clips ADD COLUMN edit_timeline_json TEXT")
        if "clip_type" not in existing_cols:
            cur.execute("ALTER TABLE clips ADD COLUMN clip_type TEXT DEFAULT 'viral_hook'")
        if "review_status" not in existing_cols:
            cur.execute("ALTER TABLE clips ADD COLUMN review_status TEXT DEFAULT 'pending'")
        if "reaction_text" not in existing_cols:
            cur.execute("ALTER TABLE clips ADD COLUMN reaction_text TEXT")

        # Safe migrations for users schema evolution
        cur.execute("PRAGMA table_info(users)")
        existing_user_cols = {r[1] for r in cur.fetchall()}
        if "status" not in existing_user_cols:
            cur.execute("ALTER TABLE users ADD COLUMN status TEXT DEFAULT 'active'")
        if "subscription_tier" not in existing_user_cols:
            cur.execute("ALTER TABLE users ADD COLUMN subscription_tier TEXT DEFAULT 'free'")
        if "subscription_expires_at" not in existing_user_cols:
            cur.execute("ALTER TABLE users ADD COLUMN subscription_expires_at TIMESTAMP")

        # Safe migrations for social_accounts schema evolution
        cur.execute("PRAGMA table_info(social_accounts)")
        existing_social_cols = {r[1] for r in cur.fetchall()}
        if "profile_picture_url" not in existing_social_cols:
            cur.execute("ALTER TABLE social_accounts ADD COLUMN profile_picture_url TEXT")
        if "account_type" not in existing_social_cols:
            cur.execute("ALTER TABLE social_accounts ADD COLUMN account_type TEXT")
        if "posting_mode" not in existing_social_cols:
            cur.execute("ALTER TABLE social_accounts ADD COLUMN posting_mode TEXT DEFAULT 'manual'")
        if "daily_limit" not in existing_social_cols:
            cur.execute("ALTER TABLE social_accounts ADD COLUMN daily_limit INTEGER DEFAULT 5")
        if "min_spacing_minutes" not in existing_social_cols:
            cur.execute("ALTER TABLE social_accounts ADD COLUMN min_spacing_minutes INTEGER DEFAULT 60")
        if "quiet_hours_start" not in existing_social_cols:
            cur.execute("ALTER TABLE social_accounts ADD COLUMN quiet_hours_start TEXT")
        if "quiet_hours_end" not in existing_social_cols:
            cur.execute("ALTER TABLE social_accounts ADD COLUMN quiet_hours_end TEXT")
        if "min_viral_score" not in existing_social_cols:
            cur.execute("ALTER TABLE social_accounts ADD COLUMN min_viral_score INTEGER DEFAULT 70")
        if "last_login_at" not in existing_user_cols:
            cur.execute("ALTER TABLE users ADD COLUMN last_login_at TIMESTAMP")
        if "last_active_at" not in existing_user_cols:
            cur.execute("ALTER TABLE users ADD COLUMN last_active_at TIMESTAMP")
        if "last_login_ip" not in existing_user_cols:
            cur.execute("ALTER TABLE users ADD COLUMN last_login_ip TEXT")
        if "registration_source" not in existing_user_cols:
            cur.execute("ALTER TABLE users ADD COLUMN registration_source TEXT DEFAULT 'direct'")
        if "is_verified" not in existing_user_cols:
            cur.execute("ALTER TABLE users ADD COLUMN is_verified INTEGER DEFAULT 1")

        cur.execute("""
            CREATE TABLE IF NOT EXISTS revoked_tokens (
                token_hash TEXT PRIMARY KEY,
                expires_at INTEGER NOT NULL,
                revoked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        """)
        cur.execute("""
            CREATE TABLE IF NOT EXISTS rate_limits (
                bucket_key TEXT NOT NULL,
                hit_at REAL NOT NULL
            );
        """)
        cur.execute("CREATE INDEX IF NOT EXISTS idx_rate_limits_key_time ON rate_limits (bucket_key, hit_at);")

        existing_bk_cols = {row[1] for row in cur.execute("PRAGMA table_info(brand_kits)").fetchall()}
        if "watermark_position" not in existing_bk_cols:
            cur.execute("ALTER TABLE brand_kits ADD COLUMN watermark_position TEXT DEFAULT 'top-right'")
        if "watermark_size" not in existing_bk_cols:
            cur.execute("ALTER TABLE brand_kits ADD COLUMN watermark_size INTEGER DEFAULT 28")
        if "watermark_opacity" not in existing_bk_cols:
            cur.execute("ALTER TABLE brand_kits ADD COLUMN watermark_opacity INTEGER DEFAULT 70")
        if "watermark_color" not in existing_bk_cols:
            cur.execute("ALTER TABLE brand_kits ADD COLUMN watermark_color TEXT DEFAULT '#FFFFFF'")

        # Phase 3: Additive migrations for 5-tier pricing, credit ledger, R2 storage, and billing
        def _add_col_if_missing(table: str, col: str, ddl: str) -> None:
            cols = {r[1] for r in cur.execute(f"PRAGMA table_info({table})").fetchall()}
            if col not in cols:
                cur.execute(f"ALTER TABLE {table} ADD COLUMN {col} {ddl}")

        _add_col_if_missing("subscription_plans", "daily_minutes_limit", "INTEGER DEFAULT 5")
        _add_col_if_missing("subscription_plans", "max_duration_minutes", "INTEGER DEFAULT 30")
        _add_col_if_missing("subscription_plans", "watermark_enabled", "INTEGER DEFAULT 1")
        _add_col_if_missing("subscription_plans", "concurrency_limit", "INTEGER DEFAULT 1")
        _add_col_if_missing("subscription_plans", "retention_days", "INTEGER DEFAULT 1")
        _add_col_if_missing("subscription_plans", "razorpay_plan_id", "TEXT")

        _add_col_if_missing("users", "daily_minutes_limit", "INTEGER DEFAULT 5")
        _add_col_if_missing("users", "subscription_status", "TEXT DEFAULT 'active'")
        _add_col_if_missing("users", "subscription_id", "TEXT")
        _add_col_if_missing("users", "billing_cycle_start", "TIMESTAMP")
        _add_col_if_missing("users", "is_suspended", "INTEGER DEFAULT 0")
        _add_col_if_missing("users", "expiry_reminder_sent_for", "TEXT")

        _add_col_if_missing("projects", "r2_object_key", "TEXT")
        _add_col_if_missing("projects", "expires_at", "TIMESTAMP")
        _add_col_if_missing("projects", "storage_provider", "TEXT DEFAULT 'local'")
        _add_col_if_missing("projects", "processing_credits_reserved", "INTEGER DEFAULT 0")

        _add_col_if_missing("clips", "r2_object_key", "TEXT")
        _add_col_if_missing("clips", "expires_at", "TIMESTAMP")
        _add_col_if_missing("clips", "storage_provider", "TEXT DEFAULT 'local'")

        _add_col_if_missing("render_jobs", "job_type", "TEXT DEFAULT 'render'")
        _add_col_if_missing("render_jobs", "credits_reserved", "INTEGER DEFAULT 0")
        _add_col_if_missing("render_jobs", "duration_ms", "INTEGER DEFAULT 0")
        _add_col_if_missing("render_jobs", "cpu_seconds", "REAL DEFAULT 0")
        _add_col_if_missing("render_jobs", "ram_peak_mb", "REAL DEFAULT 0")
        _add_col_if_missing("render_jobs", "attempts", "INTEGER DEFAULT 0")

        cur.execute("""
            CREATE TABLE IF NOT EXISTS user_subscriptions (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                plan_id TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'active',
                gateway TEXT NOT NULL DEFAULT 'razorpay',
                gateway_subscription_id TEXT,
                current_period_start TIMESTAMP,
                current_period_end TIMESTAMP,
                cancel_at_period_end INTEGER DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );
        """)
        cur.execute("CREATE INDEX IF NOT EXISTS idx_user_subs_user ON user_subscriptions (user_id, status);")

        cur.execute("""
            CREATE TABLE IF NOT EXISTS processing_reservations (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                job_id TEXT NOT NULL UNIQUE,
                project_id TEXT,
                plan_id TEXT NOT NULL,
                credits_reserved INTEGER NOT NULL,
                status TEXT NOT NULL DEFAULT 'reserved',
                usage_date_ist TEXT NOT NULL,
                billing_cycle_key TEXT NOT NULL,
                expires_at TIMESTAMP,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                settled_at TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );
        """)
        cur.execute("CREATE INDEX IF NOT EXISTS idx_proc_res_user_date ON processing_reservations (user_id, usage_date_ist, status);")
        cur.execute("CREATE INDEX IF NOT EXISTS idx_proc_res_user_cycle ON processing_reservations (user_id, billing_cycle_key, status);")

        cur.execute("""
            CREATE TABLE IF NOT EXISTS credit_ledger (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                job_id TEXT,
                plan_id TEXT NOT NULL,
                source_duration_seconds REAL DEFAULT 0,
                credits_reserved INTEGER DEFAULT 0,
                credits_consumed INTEGER DEFAULT 0,
                credits_refunded INTEGER DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'reserved',
                reason TEXT,
                idempotency_key TEXT UNIQUE,
                usage_date_ist TEXT NOT NULL,
                billing_cycle_key TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );
        """)
        cur.execute("CREATE INDEX IF NOT EXISTS idx_credit_ledger_user ON credit_ledger (user_id, created_at);")

        cur.execute("""
            CREATE TABLE IF NOT EXISTS storage_objects (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                project_id TEXT,
                clip_id TEXT,
                object_key TEXT NOT NULL UNIQUE,
                bucket TEXT NOT NULL,
                object_type TEXT NOT NULL DEFAULT 'source',
                mime_type TEXT,
                size_bytes INTEGER DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'active',
                expires_at TIMESTAMP,
                deleted_at TIMESTAMP,
                delete_attempts INTEGER DEFAULT 0,
                last_error TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );
        """)
        cur.execute("CREATE INDEX IF NOT EXISTS idx_storage_obj_exp ON storage_objects (status, expires_at);")
        cur.execute("CREATE INDEX IF NOT EXISTS idx_storage_obj_user ON storage_objects (user_id, status);")

        cur.execute("""
            CREATE TABLE IF NOT EXISTS upload_sessions (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                object_key TEXT NOT NULL UNIQUE,
                filename TEXT NOT NULL,
                mime_type TEXT NOT NULL,
                expected_size_bytes INTEGER DEFAULT 0,
                upload_id TEXT,
                status TEXT NOT NULL DEFAULT 'pending',
                expires_at TIMESTAMP,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                completed_at TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );
        """)

        cur.execute("""
            CREATE TABLE IF NOT EXISTS webhook_events (
                id TEXT PRIMARY KEY,
                gateway TEXT NOT NULL,
                event_id TEXT NOT NULL UNIQUE,
                event_type TEXT NOT NULL,
                payload_json TEXT NOT NULL,
                signature_verified INTEGER DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'processed',
                error_message TEXT,
                processed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        """)

        cur.execute("""
            CREATE TABLE IF NOT EXISTS cleanup_jobs (
                id TEXT PRIMARY KEY,
                objects_scanned INTEGER DEFAULT 0,
                objects_deleted INTEGER DEFAULT 0,
                bytes_freed INTEGER DEFAULT 0,
                errors_count INTEGER DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'completed',
                details_json TEXT,
                started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        """)
    except Exception as e:
        logger.warning(f"Schema migration warning for clips/users tables: {e}")

    # Seed & migrate exact 5-tier pricing plans (non-destructive)
    try:
        cur = conn.cursor()
        import json as _json
        five_plans = [
            ("free", "Free", 0, 0, 2048, 150, 5, 30, "720p", 1, 1, 1,
             _json.dumps(["5 min/day & 150 min/mo processing", "Max 30 min source video", "720p export with watermark", "1 concurrent job", "1-day file retention"])),
            ("starter", "Starter", 24900, 300, 10240, 1800, 60, 120, "1080p", 0, 1, 3,
             _json.dumps(["60 min/day & 1,800 min/mo processing", "Max 2 hours source video", "1080p export, no watermark", "1 concurrent job", "3-day file retention"])),
            ("creator", "Creator", 49900, 600, 25600, 3600, 120, 240, "1080p", 0, 2, 7,
             _json.dumps(["120 min/day & 3,600 min/mo processing", "Max 4 hours source video", "1080p export, no watermark", "2 concurrent jobs", "7-day file retention"])),
            ("pro", "Pro", 99900, 1200, 51200, 7200, 240, 240, "1080p", 0, 3, 15,
             _json.dumps(["240 min/day & 7,200 min/mo processing", "Max 4 hours source video", "1080p export, no watermark", "3 concurrent jobs", "15-day file retention"])),
            ("business", "Business", 199900, 2400, 102400, 14400, 480, 240, "1080p", 0, 5, 30,
             _json.dumps(["480 min/day & 14,400 min/mo processing", "Max 4 hours source video", "1080p export, no watermark", "5 concurrent jobs", "30-day file retention"])),
        ]
        for p in five_plans:
            cur.execute("""
                INSERT INTO subscription_plans
                    (id, name, amount_inr, amount_usd, storage_mb, minutes_limit, daily_minutes_limit, max_duration_minutes, max_export_quality, watermark_enabled, concurrency_limit, retention_days, features_json, is_active)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
                ON CONFLICT(id) DO UPDATE SET
                    name = excluded.name,
                    amount_inr = excluded.amount_inr,
                    amount_usd = excluded.amount_usd,
                    storage_mb = excluded.storage_mb,
                    minutes_limit = excluded.minutes_limit,
                    daily_minutes_limit = excluded.daily_minutes_limit,
                    max_duration_minutes = excluded.max_duration_minutes,
                    max_export_quality = excluded.max_export_quality,
                    watermark_enabled = excluded.watermark_enabled,
                    concurrency_limit = excluded.concurrency_limit,
                    retention_days = excluded.retention_days,
                    features_json = excluded.features_json,
                    is_active = 1;
            """, p)
        cur.execute("UPDATE subscription_plans SET is_active = 0 WHERE id = 'agency';")

        # Seed default platform settings if empty
        settings_count = cur.execute("SELECT COUNT(*) FROM platform_settings").fetchone()[0]
        if settings_count == 0:
            cur.executemany("""
                INSERT OR IGNORE INTO platform_settings (key, value, description)
                VALUES (?, ?, ?);
            """, [
                ("platform_name", "ClipForge AI", "Display name of the platform"),
                ("maintenance_mode", "false", "Whether the platform is in emergency maintenance mode"),
                ("allow_registration", "true", "Controls whether new user registrations are permitted"),
                ("allow_uploads", "true", "Controls whether new video uploads are permitted"),
                ("allow_processing", "true", "Controls whether background AI rendering workers process jobs"),
                ("default_storage_mb", "2048", "Default storage limit in MB for new registrations"),
                ("default_minutes_limit", "120", "Default monthly processing minutes for new users"),
                ("max_upload_size_mb", "2048", "Maximum single video upload size in MB")
            ])
    except Exception as e:
        logger.warning(f"Plan/Settings seeding warning: {e}")

    # Optional environment-driven bootstrap accounts (no hardcoded credentials)
    try:
        import os as _os, hashlib as _hashlib, uuid as _uuid
        cur = conn.cursor()
        bootstrap_specs = [
            (
                _os.getenv("BOOTSTRAP_ADMIN_EMAIL", "").strip().lower(),
                _os.getenv("BOOTSTRAP_ADMIN_PASSWORD", ""),
                "System Admin",
                "admin",
                10240,
                600,
            ),
            (
                _os.getenv("BOOTSTRAP_CREATOR_EMAIL", "").strip().lower(),
                _os.getenv("BOOTSTRAP_CREATOR_PASSWORD", ""),
                "Verified Creator",
                "creator",
                2048,
                120,
            ),
        ]
        for b_email, b_pass, b_name, b_role, b_stor, b_mins in bootstrap_specs:
            if b_email and b_pass and not cur.execute("SELECT id FROM users WHERE email = ?", (b_email,)).fetchone():
                salt = _os.urandom(16)
                derived = _hashlib.pbkdf2_hmac("sha256", b_pass.encode("utf-8"), salt, 20_000)
                hashed_pw = f"{salt.hex()}:{derived.hex()}"
                uid = str(_uuid.uuid4())
                cur.execute(
                    """
                    INSERT INTO users (id, email, hashed_password, full_name, role, language_pref, storage_limit_mb, minutes_limit)
                    VALUES (?, ?, ?, ?, ?, 'en', ?, ?);
                    """,
                    (uid, b_email, hashed_pw, b_name, b_role, b_stor, b_mins),
                )
                cur.execute(
                    """
                    INSERT INTO brand_kits (id, user_id, brand_name, primary_color, secondary_color, font_family)
                    VALUES (?, ?, ?, '#6366F1', '#EC4899', 'Inter');
                    """,
                    (str(_uuid.uuid4()), uid, f"{b_name}'s Brand"),
                )
    except Exception as e:
        logger.warning(f"Bootstrap account provisioning warning: {e}")

    conn.commit()

def row_to_dict(row: sqlite3.Row | None) -> dict[str, Any] | None:
    """Converts a SQLite Row object to a standard Python dictionary."""
    if row is None:
        return None
    return dict(row)
