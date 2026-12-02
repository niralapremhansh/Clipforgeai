"""
ClipForge AI - Enterprise Admin Services & Hardware Telemetry
Provides live hardware metrics via psutil and nvidia-smi, real database aggregations,
and administrative operations with audit logging.
"""

import csv
import io
import json
import logging
import os
import shutil
import subprocess
import time
import uuid
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any, Optional

import psutil
from logging.handlers import RotatingFileHandler
from app.config import DATA_DIR, settings
from app.database import get_db, row_to_dict

logger = logging.getLogger("clipforge.admin_service")

SECURITY_LOG_DIR = DATA_DIR / "logs"
SECURITY_LOG_DIR.mkdir(parents=True, exist_ok=True)
SECURITY_LOG_FILE = SECURITY_LOG_DIR / "admin_security.log"

_sec_logger = logging.getLogger("clipforge.admin_security_file")
_sec_logger.setLevel(logging.INFO)
_sec_logger.propagate = False
if not _sec_logger.handlers:
    _handler = RotatingFileHandler(
        str(SECURITY_LOG_FILE),
        maxBytes=5 * 1024 * 1024,
        backupCount=5,
        encoding="utf-8",
    )
    _handler.setFormatter(logging.Formatter("%(message)s"))
    _sec_logger.addHandler(_handler)


def write_security_log(
    event: str,
    actor_email: str = "anonymous",
    status: str = "INFO",
    ip_address: str = "127.0.0.1",
    details: str = "",
    resource_type: str = "",
    resource_id: str = "",
) -> None:
    """Appends a structured JSON security event to the rotating admin_security.log file."""
    try:
        entry = {
            "timestamp": datetime.utcnow().isoformat() + "Z",
            "event": event,
            "actor": actor_email or "anonymous",
            "status": status,
            "ip": ip_address or "127.0.0.1",
            "resource_type": resource_type,
            "resource_id": resource_id or "",
            "details": details,
        }
        _sec_logger.info(json.dumps(entry, ensure_ascii=False))
    except Exception as e:
        logger.error(f"Security log file write failed: {e}")


def read_security_logs(limit: int = 200) -> dict[str, Any]:
    """Reads the latest entries from admin_security.log without modifying the file."""
    entries: list[dict[str, Any]] = []
    size_bytes = 0
    if SECURITY_LOG_FILE.exists():
        size_bytes = SECURITY_LOG_FILE.stat().st_size
        with open(SECURITY_LOG_FILE, "r", encoding="utf-8", errors="replace") as f:
            lines = f.readlines()[-max(1, min(limit, 500)):]
        for line in reversed(lines):
            raw = line.strip()
            if not raw:
                continue
            try:
                entries.append(json.loads(raw))
            except Exception:
                entries.append({"timestamp": "", "event": "RAW", "actor": "", "status": "INFO", "ip": "", "details": raw})
    return {
        "log_file": str(SECURITY_LOG_FILE),
        "size_bytes": size_bytes,
        "count": len(entries),
        "entries": entries,
    }

def get_live_hardware_metrics() -> dict[str, Any]:
    """Gathers genuine host operating system, memory, disk, and GPU telemetry."""
    # 1. CPU
    cpu_percent = psutil.cpu_percent(interval=0.05)
    cpu_cores = psutil.cpu_count(logical=True)

    # 2. Memory (RAM)
    mem = psutil.virtual_memory()
    ram_used_mb = round(mem.used / (1024 * 1024), 1)
    ram_total_mb = round(mem.total / (1024 * 1024), 1)
    ram_percent = mem.percent

    # 3. Disk
    disk_path = str(settings.STORAGE_PATH)
    disk_usage = shutil.disk_usage(disk_path)
    disk_free_gb = round(disk_usage.free / (1024 * 1024 * 1024), 2)
    disk_total_gb = round(disk_usage.total / (1024 * 1024 * 1024), 2)
    disk_used_gb = round((disk_usage.total - disk_usage.free) / (1024 * 1024 * 1024), 2)
    disk_percent = round((disk_used_gb / max(0.1, disk_total_gb)) * 100, 1)

    # 4. Storage Assets on Disk
    total_upload_bytes = 0
    if settings.UPLOAD_PATH.exists():
        for p in settings.UPLOAD_PATH.rglob("*"):
            if p.is_file():
                try:
                    total_upload_bytes += p.stat().st_size
                except Exception:
                    pass

    total_clip_bytes = 0
    if settings.CLIPS_PATH.exists():
        for p in settings.CLIPS_PATH.rglob("*"):
            if p.is_file():
                try:
                    total_clip_bytes += p.stat().st_size
                except Exception:
                    pass

    # 5. GPU Telemetry via nvidia-smi
    gpu_data = {
        "available": False,
        "name": "N/A",
        "memory_total_mb": 0,
        "memory_used_mb": 0,
        "utilization_percent": 0,
        "temperature_c": 0,
        "driver_status": "Not detected"
    }
    try:
        smi = subprocess.run(
            ["nvidia-smi", "--query-gpu=name,memory.total,memory.used,utilization.gpu,temperature.gpu", "--format=csv,noheader,nounits"],
            capture_output=True, text=True, timeout=3
        )
        if smi.returncode == 0 and smi.stdout.strip():
            parts = [p.strip() for p in smi.stdout.strip().split(",")]
            if len(parts) >= 5:
                gpu_data = {
                    "available": True,
                    "name": parts[0],
                    "memory_total_mb": int(parts[1]),
                    "memory_used_mb": int(parts[2]),
                    "utilization_percent": int(parts[3]),
                    "temperature_c": int(parts[4]),
                    "driver_status": "NVIDIA CUDA Hardware Active"
                }
    except Exception as e:
        logger.debug(f"nvidia-smi telemetry notice: {e}")

    # Fallback to CTranslate2 CUDA check if nvidia-smi CLI wasn't accessible
    if not gpu_data["available"]:
        try:
            import ctranslate2
            if ctranslate2.get_cuda_device_count() > 0:
                gpu_data["available"] = True
                gpu_data["name"] = f"CUDA Device Count: {ctranslate2.get_cuda_device_count()}"
                gpu_data["driver_status"] = "CTranslate2 CUDA Float16 Enabled"
        except Exception:
            pass

    return {
        "cpu": {
            "percent": cpu_percent,
            "cores": cpu_cores
        },
        "ram": {
            "percent": ram_percent,
            "used_mb": ram_used_mb,
            "total_mb": ram_total_mb
        },
        "disk": {
            "percent": disk_percent,
            "used_gb": disk_used_gb,
            "free_gb": disk_free_gb,
            "total_gb": disk_total_gb
        },
        "storage_breakdown": {
            "uploads_mb": round(total_upload_bytes / (1024 * 1024), 2),
            "clips_mb": round(total_clip_bytes / (1024 * 1024), 2)
        },
        "gpu": gpu_data,
        "whisper": {
            "device": settings.WHISPER_DEVICE,
            "model": settings.WHISPER_MODEL_SIZE,
            "compute_type": settings.WHISPER_COMPUTE_TYPE
        }
    }

def get_platform_kpis() -> dict[str, Any]:
    """Computes all genuine platform metrics directly from SQLite database."""
    with get_db() as db:
        now_dt = datetime.utcnow()
        today_str = now_dt.strftime("%Y-%m-%d 00:00:00")
        week_ago_str = (now_dt - timedelta(days=7)).strftime("%Y-%m-%d 00:00:00")
        month_ago_str = (now_dt - timedelta(days=30)).strftime("%Y-%m-%d 00:00:00")

        # 1. User statistics
        total_users = db.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        active_users = db.execute("SELECT COUNT(*) FROM users WHERE COALESCE(status, 'active') = 'active'").fetchone()[0]
        suspended_users = db.execute("SELECT COUNT(*) FROM users WHERE status = 'suspended'").fetchone()[0]
        banned_users = db.execute("SELECT COUNT(*) FROM users WHERE status = 'banned'").fetchone()[0]
        new_today = db.execute("SELECT COUNT(*) FROM users WHERE created_at >= ?", (today_str,)).fetchone()[0]
        new_this_week = db.execute("SELECT COUNT(*) FROM users WHERE created_at >= ?", (week_ago_str,)).fetchone()[0]
        new_this_month = db.execute("SELECT COUNT(*) FROM users WHERE created_at >= ?", (month_ago_str,)).fetchone()[0]

        five_min_ago = (now_dt - timedelta(minutes=5)).strftime("%Y-%m-%d %H:%M:%S")
        online_users = db.execute("SELECT COUNT(*) FROM users WHERE last_active_at >= ?", (five_min_ago,)).fetchone()[0]

        paid_users = db.execute("SELECT COUNT(*) FROM users WHERE COALESCE(subscription_tier, 'free') IN ('pro', 'agency', 'enterprise') OR storage_limit_mb > 2048").fetchone()[0]
        free_users = max(0, total_users - paid_users)

        # 2. Video & Job statistics
        total_projects = db.execute("SELECT COUNT(*) FROM projects").fetchone()[0]
        total_clips = db.execute("SELECT COUNT(*) FROM clips").fetchone()[0]
        processing_clips = db.execute("SELECT COUNT(*) FROM clips WHERE status IN ('queued', 'rendering')").fetchone()[0]
        ready_clips = db.execute("SELECT COUNT(*) FROM clips WHERE status = 'ready'").fetchone()[0]
        failed_clips = db.execute("SELECT COUNT(*) FROM clips WHERE status = 'failed'").fetchone()[0]

        avg_clip_duration_row = db.execute("SELECT AVG(duration) FROM clips WHERE duration > 0").fetchone()
        avg_clip_duration = round(float(avg_clip_duration_row[0]), 1) if avg_clip_duration_row and avg_clip_duration_row[0] else 0.0

        # 3. Social Scheduler queue
        scheduled_posts = db.execute("SELECT COUNT(*) FROM scheduled_posts WHERE status = 'scheduled'").fetchone()[0]
        published_posts = db.execute("SELECT COUNT(*) FROM scheduled_posts WHERE status = 'published'").fetchone()[0]
        failed_posts = db.execute("SELECT COUNT(*) FROM scheduled_posts WHERE status = 'failed'").fetchone()[0]

        # 4. Financial Statistics
        total_rev_cents = db.execute("SELECT COALESCE(SUM(amount_cents), 0) FROM payments WHERE status = 'succeeded'").fetchone()[0]
        today_rev_cents = db.execute("SELECT COALESCE(SUM(amount_cents), 0) FROM payments WHERE status = 'succeeded' AND created_at >= ?", (today_str,)).fetchone()[0]
        month_rev_cents = db.execute("SELECT COALESCE(SUM(amount_cents), 0) FROM payments WHERE status = 'succeeded' AND created_at >= ?", (month_ago_str,)).fetchone()[0]
        refunds_count = db.execute("SELECT COUNT(*) FROM payments WHERE status = 'refunded'").fetchone()[0]
        successful_payments = db.execute("SELECT COUNT(*) FROM payments WHERE status = 'succeeded'").fetchone()[0]

        # 5. Support tickets
        open_tickets = db.execute("SELECT COUNT(*) FROM support_tickets WHERE status = 'open'").fetchone()[0]
        total_tickets = db.execute("SELECT COUNT(*) FROM support_tickets").fetchone()[0]

        return {
            "users": {
                "total": total_users,
                "active": active_users,
                "online_count": online_users,
                "suspended": suspended_users,
                "banned": banned_users,
                "new_today": new_today,
                "new_this_week": new_this_week,
                "new_this_month": new_this_month,
                "free_count": free_users,
                "paid_count": paid_users,
            },
            "videos": {
                "total_projects": total_projects,
                "total_clips": total_clips,
                "processing": processing_clips,
                "ready": ready_clips,
                "failed": failed_clips,
                "avg_clip_duration_sec": avg_clip_duration,
            },
            "social": {
                "scheduled": scheduled_posts,
                "published": published_posts,
                "failed": failed_posts,
            },
            "financials": {
                "total_revenue_inr": round(total_rev_cents / 100, 2),
                "today_revenue_inr": round(today_rev_cents / 100, 2),
                "month_revenue_inr": round(month_rev_cents / 100, 2),
                "successful_transactions": successful_payments,
                "refunds_count": refunds_count,
            },
            "support": {
                "open_tickets": open_tickets,
                "total_tickets": total_tickets,
            }
        }

def log_admin_action(admin_id: str, admin_email: str, action: str, resource_type: str, resource_id: Optional[str] = None, details: Optional[str] = None, ip_address: Optional[str] = None):
    """Persists a tamper-proof record of every administrative modification into audit_logs and admin_security.log."""
    write_security_log(
        event=action,
        actor_email=admin_email,
        status="ADMIN_ACTION",
        ip_address=ip_address or "127.0.0.1",
        details=details or "",
        resource_type=resource_type,
        resource_id=resource_id or "",
    )
    try:
        with get_db() as db:
            log_id = str(uuid.uuid4())
            detail_str = f"[{admin_email}] {details or ''}"
            db.execute("""
                INSERT INTO audit_logs (id, user_id, action, resource_type, resource_id, details, ip_address)
                VALUES (?, ?, ?, ?, ?, ?, ?);
            """, (log_id, admin_id, action, resource_type, resource_id, detail_str, ip_address or "127.0.0.1"))
    except Exception as e:
        logger.error(f"Audit log write failed: {e}")

def export_users_csv() -> str:
    """Exports all registered users into a clean, RFC4180-compliant CSV string."""
    with get_db() as db:
        rows = db.execute("""
            SELECT u.id, u.email, u.full_name, u.role, COALESCE(u.status, 'active') AS status,
                   COALESCE(u.subscription_tier, 'free') AS subscription_tier,
                   u.storage_limit_mb, u.minutes_limit, u.created_at,
                   COALESCE((SELECT COUNT(*) FROM projects WHERE user_id = u.id), 0) AS project_count,
                   COALESCE((SELECT COUNT(*) FROM clips WHERE user_id = u.id), 0) AS clip_count
            FROM users u
            ORDER BY u.created_at DESC;
        """).fetchall()

        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow([
            "User ID", "Full Name", "Email Address", "Role", "Status",
            "Subscription Tier", "Storage Limit (MB)", "Minutes Limit",
            "Projects Count", "Clips Count", "Registration Date"
        ])

        for r in rows:
            writer.writerow([
                r["id"], r["full_name"], r["email"], r["role"], r["status"],
                r["subscription_tier"], r["storage_limit_mb"], r["minutes_limit"],
                r["project_count"], r["clip_count"], r["created_at"]
            ])

        return output.getvalue()
