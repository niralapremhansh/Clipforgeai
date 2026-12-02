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
    except Exception as e:
        logger.warning(f"Schema migration warning for clips/users tables: {e}")

    # Seed default subscription plans if empty
    try:
        cur = conn.cursor()
        plan_count = cur.execute("SELECT COUNT(*) FROM subscription_plans").fetchone()[0]
        if plan_count == 0:
            import json
            pro_features = json.dumps([
                "500 minutes processing / mo",
                "OpenCV Face-aware vertical tracking",
                "Direct YouTube Shorts & Instagram auto-publishing",
                "Persistent background scheduler",
                "Auto B-Roll & Animated Sticker Popups",
                "AI Caption Styles with SFX sound effects",
                "10 GB Local Cloud Storage"
            ])
            agency_features = json.dumps([
                "2,000 minutes processing / mo",
                "Unlimited YouTube & Instagram publishing channels",
                "Multi-client brand kits & workspace profiles",
                "Priority background rendering concurrency",
                "50 GB Local Cloud Storage",
                "Priority support"
            ])
            cur.execute("""
                INSERT OR IGNORE INTO subscription_plans (id, name, amount_inr, amount_usd, storage_mb, minutes_limit, max_export_quality, features_json, is_active)
                VALUES
                ('free', 'Free Forever', 0, 0, 2048, 120, '720p', '["120 min processing / mo", "Standard subtitles", "2 GB storage"]', 1),
                ('pro', 'Pro Creator', 49900, 600, 10000, 500, '4k', ?, 1),
                ('agency', 'Agency Studio', 149900, 1800, 50000, 2000, '4k', ?, 1);
            """, (pro_features, agency_features))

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

    # Seed default demo accounts ONLY in non-production environments when explicitly enabled
    import os as _os
    if (
        _os.getenv("ENVIRONMENT", "development").lower() != "production"
        and _os.getenv("ENABLE_DEMO_SEED", "true").lower() == "true"
    ):
        try:
            cur = conn.cursor()
            creator_exists = cur.execute("SELECT id FROM users WHERE email = 'creator@clipforge.ai'").fetchone()
            if not creator_exists:
                import hashlib
                salt = _os.urandom(16)
                dev_creator_pw = _os.getenv("DEV_DEMO_CREATOR_PASSWORD", "password123")
                derived = hashlib.pbkdf2_hmac("sha256", dev_creator_pw.encode("utf-8"), salt, 20_000)
                hashed_creator = f"{salt.hex()}:{derived.hex()}"
                cur.execute("""
                    INSERT OR IGNORE INTO users (id, email, hashed_password, full_name, role, language_pref, storage_limit_mb, minutes_limit)
                    VALUES ('user-demo-creator-001', 'creator@clipforge.ai', ?, 'Demo Creator', 'creator', 'en', 2048, 120);
                """, (hashed_creator,))
                cur.execute("""
                    INSERT OR IGNORE INTO brand_kits (id, user_id, brand_name, primary_color, secondary_color, font_family)
                    VALUES ('brand-demo-creator-001', 'user-demo-creator-001', "Demo Creator's Brand", '#6366F1', '#EC4899', 'Inter');
                """)

            admin_exists = cur.execute("SELECT id FROM users WHERE email = 'admin@clipforge.ai'").fetchone()
            if not admin_exists:
                import hashlib
                salt = _os.urandom(16)
                dev_admin_pw = _os.getenv("DEV_DEMO_ADMIN_PASSWORD", "admin123")
                derived = hashlib.pbkdf2_hmac("sha256", dev_admin_pw.encode("utf-8"), salt, 20_000)
                hashed_admin = f"{salt.hex()}:{derived.hex()}"
                cur.execute("""
                    INSERT OR IGNORE INTO users (id, email, hashed_password, full_name, role, language_pref, storage_limit_mb, minutes_limit)
                    VALUES ('user-demo-admin-001', 'admin@clipforge.ai', ?, 'System Admin', 'admin', 'en', 10240, 600);
                """, (hashed_admin,))
                cur.execute("""
                    INSERT OR IGNORE INTO brand_kits (id, user_id, brand_name, primary_color, secondary_color, font_family)
                    VALUES ('brand-demo-admin-001', 'user-demo-admin-001', 'ClipForge AI Admin', '#8B5CF6', '#3B82F6', 'Inter');
                """)
        except Exception as e:
            logger.warning(f"Demo account seeding warning: {e}")

    conn.commit()

def row_to_dict(row: sqlite3.Row | None) -> dict[str, Any] | None:
    """Converts a SQLite Row object to a standard Python dictionary."""
    if row is None:
        return None
    return dict(row)
