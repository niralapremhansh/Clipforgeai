"""
ClipForge AI - Encrypted Admin Payment Gateway Configuration
Stores & retrieves payment gateway credentials encrypted at rest in platform_settings,
with env-var fallback and masked readouts for the Admin Panel.
"""

from typing import Any
import json
import uuid
from app.config import settings
from app.services.token_crypto import decrypt_token, encrypt_token


DEFAULT_PLANS: dict[str, dict[str, Any]] = {
    "free": {
        "id": "free",
        "name": "Free",
        "amount_inr": 0,
        "amount_usd": 0,
        "currency_inr": "INR",
        "currency_usd": "USD",
        "storage_mb": 2048,
        "daily_minutes_limit": 5,
        "minutes": 150,
        "max_duration_minutes": 30,
        "max_export_quality": "720p",
        "watermark_enabled": True,
        "concurrency_limit": 1,
        "retention_days": 1,
        "razorpay_plan_id": "",
    },
    "starter": {
        "id": "starter",
        "name": "Starter",
        "amount_inr": 24900,
        "amount_usd": 300,
        "currency_inr": "INR",
        "currency_usd": "USD",
        "storage_mb": 10240,
        "daily_minutes_limit": 60,
        "minutes": 1800,
        "max_duration_minutes": 120,
        "max_export_quality": "1080p",
        "watermark_enabled": False,
        "concurrency_limit": 1,
        "retention_days": 3,
        "razorpay_plan_id": "",
    },
    "creator": {
        "id": "creator",
        "name": "Creator",
        "amount_inr": 49900,
        "amount_usd": 600,
        "currency_inr": "INR",
        "currency_usd": "USD",
        "storage_mb": 25600,
        "daily_minutes_limit": 120,
        "minutes": 3600,
        "max_duration_minutes": 240,
        "max_export_quality": "1080p",
        "watermark_enabled": False,
        "concurrency_limit": 2,
        "retention_days": 7,
        "razorpay_plan_id": "",
    },
    "pro": {
        "id": "pro",
        "name": "Pro",
        "amount_inr": 99900,
        "amount_usd": 1200,
        "currency_inr": "INR",
        "currency_usd": "USD",
        "storage_mb": 51200,
        "daily_minutes_limit": 240,
        "minutes": 7200,
        "max_duration_minutes": 240,
        "max_export_quality": "1080p",
        "watermark_enabled": False,
        "concurrency_limit": 3,
        "retention_days": 15,
        "razorpay_plan_id": "",
    },
    "business": {
        "id": "business",
        "name": "Business",
        "amount_inr": 199900,
        "amount_usd": 2400,
        "currency_inr": "INR",
        "currency_usd": "USD",
        "storage_mb": 102400,
        "daily_minutes_limit": 480,
        "minutes": 14400,
        "max_duration_minutes": 240,
        "max_export_quality": "1080p",
        "watermark_enabled": False,
        "concurrency_limit": 5,
        "retention_days": 30,
        "razorpay_plan_id": "",
    },
}


def get_active_plans(db: Any) -> dict[str, dict[str, Any]]:
    """Returns live monthly subscription plans from DB merged with safe defaults."""
    plans = {k: dict(v) for k, v in DEFAULT_PLANS.items()}
    try:
        rows = db.execute(
            """
            SELECT id, name, amount_inr, amount_usd, storage_mb, minutes_limit,
                   daily_minutes_limit, max_duration_minutes, max_export_quality,
                   watermark_enabled, concurrency_limit, retention_days, razorpay_plan_id,
                   features_json, is_active
            FROM subscription_plans
            WHERE is_active = 1
            """
        ).fetchall()
        for r in rows:
            pid = (r["id"] or "").lower()
            if pid in plans:
                plans[pid]["name"] = r["name"] or plans[pid]["name"]
                plans[pid]["amount_inr"] = int(r["amount_inr"] if r["amount_inr"] is not None else plans[pid]["amount_inr"])
                plans[pid]["amount_usd"] = int(r["amount_usd"] if r["amount_usd"] is not None else plans[pid]["amount_usd"])
                plans[pid]["storage_mb"] = int(r["storage_mb"] if r["storage_mb"] is not None else plans[pid]["storage_mb"])
                plans[pid]["minutes"] = int(r["minutes_limit"] if r["minutes_limit"] is not None else plans[pid]["minutes"])
                plans[pid]["daily_minutes_limit"] = int(r["daily_minutes_limit"] if r["daily_minutes_limit"] is not None else plans[pid]["daily_minutes_limit"])
                plans[pid]["max_duration_minutes"] = int(r["max_duration_minutes"] if r["max_duration_minutes"] is not None else plans[pid]["max_duration_minutes"])
                plans[pid]["watermark_enabled"] = bool(r["watermark_enabled"]) if r["watermark_enabled"] is not None else plans[pid]["watermark_enabled"]
                plans[pid]["concurrency_limit"] = int(r["concurrency_limit"] if r["concurrency_limit"] is not None else plans[pid]["concurrency_limit"])
                plans[pid]["retention_days"] = int(r["retention_days"] if r["retention_days"] is not None else plans[pid]["retention_days"])
                plans[pid]["razorpay_plan_id"] = r["razorpay_plan_id"] or ""
                if r["max_export_quality"]:
                    plans[pid]["max_export_quality"] = r["max_export_quality"]
                if r["features_json"]:
                    try:
                        plans[pid]["features"] = json.loads(r["features_json"])
                    except Exception:
                        pass
    except Exception:
        pass
    return plans


def update_plan_pricing(
    db: Any,
    plan_id: str,
    amount_inr: int,
    amount_usd: int,
    storage_mb: int,
    minutes_limit: int,
    daily_minutes_limit: int | None = None,
    max_duration_minutes: int | None = None,
    concurrency_limit: int | None = None,
    retention_days: int | None = None,
    watermark_enabled: bool | None = None,
    razorpay_plan_id: str | None = None,
) -> dict[str, dict[str, Any]]:
    pid = plan_id.strip().lower()
    if pid not in DEFAULT_PLANS:
        raise ValueError("Invalid plan ID")
    base = DEFAULT_PLANS[pid]
    db.execute(
        """
        INSERT INTO subscription_plans
            (id, name, amount_inr, amount_usd, storage_mb, minutes_limit,
             daily_minutes_limit, max_duration_minutes, max_export_quality,
             watermark_enabled, concurrency_limit, retention_days, razorpay_plan_id, is_active)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
        ON CONFLICT(id) DO UPDATE SET
            amount_inr = excluded.amount_inr,
            amount_usd = excluded.amount_usd,
            storage_mb = excluded.storage_mb,
            minutes_limit = excluded.minutes_limit,
            daily_minutes_limit = excluded.daily_minutes_limit,
            max_duration_minutes = excluded.max_duration_minutes,
            watermark_enabled = excluded.watermark_enabled,
            concurrency_limit = excluded.concurrency_limit,
            retention_days = excluded.retention_days,
            razorpay_plan_id = COALESCE(NULLIF(excluded.razorpay_plan_id, ''), subscription_plans.razorpay_plan_id)
        """,
        (
            pid,
            base["name"],
            amount_inr,
            amount_usd,
            storage_mb,
            minutes_limit,
            daily_minutes_limit if daily_minutes_limit is not None else base["daily_minutes_limit"],
            max_duration_minutes if max_duration_minutes is not None else base["max_duration_minutes"],
            base["max_export_quality"],
            int(watermark_enabled) if watermark_enabled is not None else int(base["watermark_enabled"]),
            concurrency_limit if concurrency_limit is not None else base["concurrency_limit"],
            retention_days if retention_days is not None else base["retention_days"],
            razorpay_plan_id if razorpay_plan_id is not None else base["razorpay_plan_id"],
        ),
    )
    return get_active_plans(db)


def _mask_secret(secret: str) -> str:
    if not secret:
        return ""
    if len(secret) <= 4:
        return "••••"
    return f"••••{secret[-4:]}"


def _read_settings_map(db: Any) -> dict[str, str]:
    rows = db.execute("SELECT key, value FROM platform_settings WHERE key LIKE 'pg_%'").fetchall()
    return {r["key"]: r["value"] for r in rows}


def _upsert_setting(db: Any, key: str, value: str, description: str) -> None:
    db.execute(
        """
        INSERT INTO platform_settings (key, value, description, updated_at)
        VALUES (?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP
        """,
        (key, value, description),
    )


def get_payment_gateway_settings(db: Any) -> dict[str, Any]:
    """Returns decrypted server-side gateway configuration (NEVER send directly to browser)."""
    m = _read_settings_map(db)

    api_key = ""
    if m.get("pg_youpi_api_key_enc"):
        try:
            api_key = decrypt_token(m["pg_youpi_api_key_enc"])
        except Exception:
            api_key = ""
    if not api_key:
        api_key = settings.YOUPI_MERCHANT_API_KEY

    webhook_secret = ""
    if m.get("pg_youpi_webhook_secret_enc"):
        try:
            webhook_secret = decrypt_token(m["pg_youpi_webhook_secret_enc"])
        except Exception:
            webhook_secret = ""
    if not webhook_secret:
        webhook_secret = settings.YOUPI_WEBHOOK_SECRET

    youpi_url = ""
    merchant_id = ""
    youpi_enabled = False
    razorpay_enabled_raw = m.get("pg_razorpay_enabled")
    razorpay_enabled = razorpay_enabled_raw.lower() == "true" if razorpay_enabled_raw is not None else True
    stripe_enabled = (m.get("pg_stripe_enabled") or "false").lower() == "true"

    razorpay_key_id = (m.get("pg_razorpay_key_id") or settings.RAZORPAY_KEY_ID or "").strip()
    razorpay_key_secret = ""
    if m.get("pg_razorpay_key_secret_enc"):
        try:
            razorpay_key_secret = decrypt_token(m["pg_razorpay_key_secret_enc"])
        except Exception:
            razorpay_key_secret = ""
    if not razorpay_key_secret:
        razorpay_key_secret = (settings.RAZORPAY_KEY_SECRET or "").strip()

    active_gateway = (m.get("pg_active_gateway") or "razorpay").strip().lower()
    if active_gateway not in ("razorpay", "stripe"):
        active_gateway = "razorpay"

    youpi_active = False
    return {
        "active_gateway": active_gateway,
        "payments_enabled": bool(youpi_enabled or razorpay_enabled or stripe_enabled),
        "youpi_enabled": youpi_active,
        "youpi_toggle": youpi_enabled,
        "youpi_api_url": youpi_url,
        "youpi_merchant_id": merchant_id,
        "youpi_receiving_upi": (m.get("pg_youpi_receiving_upi") or "").strip(),
        "youpi_account_label": (m.get("pg_youpi_account_label") or "Primary Merchant Account").strip(),
        "youpi_merchant_api_key": api_key,
        "youpi_webhook_secret": webhook_secret,
        "razorpay_enabled": razorpay_enabled,
        "razorpay_key_id": razorpay_key_id,
        "razorpay_key_secret": razorpay_key_secret,
        "razorpay_account_label": (m.get("pg_razorpay_account_label") or "Primary Razorpay Settlement").strip(),
        "razorpay_settlement_bank": (m.get("pg_razorpay_settlement_bank") or "").strip(),
        "stripe_enabled": stripe_enabled,
    }


def _read_payout_accounts(db: Any) -> list[dict[str, Any]]:
    m = _read_settings_map(db)
    raw = m.get("pg_payout_accounts_json")
    if not raw:
        return []
    try:
        items = json.loads(raw)
        return items if isinstance(items, list) else []
    except Exception:
        return []


def _write_payout_accounts(db: Any, accounts: list[dict[str, Any]]) -> None:
    _upsert_setting(
        db,
        "pg_payout_accounts_json",
        json.dumps(accounts),
        "Configured payout/settlement accounts across gateways",
    )


def _mask_payout_account(acc: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": acc.get("id"),
        "gateway": acc.get("gateway", "razorpay"),
        "label": acc.get("label", ""),
        "account_holder": acc.get("account_holder", ""),
        "bank_name": acc.get("bank_name", ""),
        "destination": acc.get("destination", ""),
        "ifsc": acc.get("ifsc", ""),
        "key_id": acc.get("key_id", ""),
        "has_secret": bool(acc.get("key_secret_enc")),
        "secret_masked": "••••••••" if acc.get("key_secret_enc") else "",
        "enabled": bool(acc.get("enabled", True)),
        "is_default": bool(acc.get("is_default", False)),
        "created_at": acc.get("created_at"),
    }


def add_payout_account(db: Any, data: dict[str, Any]) -> dict[str, Any]:
    accounts = _read_payout_accounts(db)
    gw = (data.get("gateway") or "razorpay").strip().lower()
    if gw not in ("razorpay", "youpi", "stripe"):
        gw = "razorpay"

    is_default = bool(data.get("is_default", False))
    if not any(a.get("gateway") == gw and a.get("is_default") for a in accounts):
        is_default = True

    if is_default:
        for a in accounts:
            if a.get("gateway") == gw:
                a["is_default"] = False

    secret_raw = (data.get("key_secret") or "").strip()
    new_acc = {
        "id": str(uuid.uuid4()),
        "gateway": gw,
        "label": (data.get("label") or "").strip(),
        "account_holder": (data.get("account_holder") or "").strip(),
        "bank_name": (data.get("bank_name") or "").strip(),
        "destination": (data.get("destination") or "").strip(),
        "ifsc": (data.get("ifsc") or "").strip().upper(),
        "key_id": (data.get("key_id") or "").strip(),
        "key_secret_enc": encrypt_token(secret_raw) if secret_raw else "",
        "enabled": bool(data.get("enabled", True)),
        "is_default": is_default,
        "created_at": db.execute("SELECT datetime('now')").fetchone()[0],
    }
    accounts.append(new_acc)
    _write_payout_accounts(db, accounts)

    if is_default and new_acc["enabled"]:
        _sync_default_account_to_gateway(db, new_acc)

    return _mask_payout_account(new_acc)


def update_payout_account(db: Any, account_id: str, data: dict[str, Any]) -> dict[str, Any] | None:
    accounts = _read_payout_accounts(db)
    target = next((a for a in accounts if a.get("id") == account_id), None)
    if not target:
        return None

    for field in ("label", "account_holder", "bank_name", "destination", "key_id"):
        if field in data and data[field] is not None:
            target[field] = str(data[field]).strip()
    if "ifsc" in data and data["ifsc"] is not None:
        target["ifsc"] = str(data["ifsc"]).strip().upper()
    if data.get("key_secret"):
        target["key_secret_enc"] = encrypt_token(str(data["key_secret"]).strip())
    if "enabled" in data and data["enabled"] is not None:
        target["enabled"] = bool(data["enabled"])
    if data.get("is_default"):
        for a in accounts:
            if a.get("gateway") == target.get("gateway"):
                a["is_default"] = (a.get("id") == account_id)

    _write_payout_accounts(db, accounts)
    if target.get("is_default") and target.get("enabled"):
        _sync_default_account_to_gateway(db, target)

    return _mask_payout_account(target)


def delete_payout_account(db: Any, account_id: str) -> bool:
    accounts = _read_payout_accounts(db)
    filtered = [a for a in accounts if a.get("id") != account_id]
    if len(filtered) == len(accounts):
        return False
    _write_payout_accounts(db, filtered)
    return True


def _sync_default_account_to_gateway(db: Any, acc: dict[str, Any]) -> None:
    gw = acc.get("gateway")
    summary = " • ".join([p for p in [acc.get("bank_name"), acc.get("destination"), acc.get("ifsc")] if p])
    if gw == "razorpay":
        if acc.get("label"):
            _upsert_setting(db, "pg_razorpay_account_label", acc["label"], "Razorpay settlement account label")
        if summary:
            _upsert_setting(db, "pg_razorpay_settlement_bank", summary, "Razorpay settlement bank info")
        if acc.get("key_id"):
            _upsert_setting(db, "pg_razorpay_key_id", acc["key_id"], "Razorpay Key ID")
        if acc.get("key_secret_enc"):
            _upsert_setting(db, "pg_razorpay_key_secret_enc", acc["key_secret_enc"], "Encrypted Razorpay Key Secret")
    elif gw == "youpi":
        if acc.get("label"):
            _upsert_setting(db, "pg_youpi_account_label", acc["label"], "Receiving bank account label")
        if acc.get("destination"):
            _upsert_setting(db, "pg_youpi_receiving_upi", acc["destination"], "Receiving UPI VPA / Bank reference")
        if acc.get("key_id"):
            _upsert_setting(db, "pg_youpi_merchant_id", acc["key_id"], "YouPI-PG merchant UUID")
        if acc.get("key_secret_enc"):
            _upsert_setting(db, "pg_youpi_api_key_enc", acc["key_secret_enc"], "Encrypted YouPI-PG merchant API key")


def get_masked_admin_payment_settings(db: Any) -> dict[str, Any]:
    """Returns safe masked configuration for the Admin UI (zero raw secrets)."""
    cfg = get_payment_gateway_settings(db)
    tx_rows = db.execute(
        """
        SELECT p.id, p.user_id, u.email AS user_email, p.plan_id, p.gateway,
               p.gateway_order_id, p.gateway_payment_id, p.amount_cents, p.currency, p.status, p.created_at
        FROM payments p
        LEFT JOIN users u ON p.user_id = u.id
        ORDER BY p.created_at DESC
        LIMIT 25
        """
    ).fetchall()

    return {
        "active_gateway": cfg["active_gateway"],
        "youpi_toggle": cfg["youpi_toggle"],
        "youpi_ready": cfg["youpi_enabled"] and bool(cfg["youpi_webhook_secret"]),
        "youpi_api_url": cfg["youpi_api_url"],
        "youpi_merchant_id": cfg["youpi_merchant_id"],
        "youpi_receiving_upi": cfg["youpi_receiving_upi"],
        "youpi_account_label": cfg["youpi_account_label"],
        "has_api_key": bool(cfg["youpi_merchant_api_key"]),
        "api_key_masked": _mask_secret(cfg["youpi_merchant_api_key"]),
        "has_webhook_secret": bool(cfg["youpi_webhook_secret"]),
        "webhook_secret_masked": _mask_secret(cfg["youpi_webhook_secret"]),
        "razorpay_enabled": cfg["razorpay_enabled"],
        "razorpay_configured": bool(cfg["razorpay_key_id"] and cfg["razorpay_key_secret"]),
        "razorpay_key_id": cfg["razorpay_key_id"],
        "razorpay_has_secret": bool(cfg["razorpay_key_secret"]),
        "razorpay_secret_masked": _mask_secret(cfg["razorpay_key_secret"]),
        "razorpay_account_label": cfg["razorpay_account_label"],
        "razorpay_settlement_bank": cfg["razorpay_settlement_bank"],
        "stripe_enabled": cfg["stripe_enabled"],
        "stripe_configured": bool(settings.STRIPE_SECRET_KEY),
        "payout_accounts": [_mask_payout_account(a) for a in _read_payout_accounts(db)],
        "webhook_endpoint": "/api/payments/youpi/webhook",
        "frontend_return_url": f"{settings.FRONTEND_URL.rstrip('/')}/pricing",
        "plans": get_active_plans(db),
        "transactions": [dict(r) for r in tx_rows],
    }


def save_admin_payment_settings(db: Any, data: dict[str, Any]) -> None:
    if "active_gateway" in data and data["active_gateway"] in ("youpi", "razorpay", "stripe"):
        _upsert_setting(db, "pg_active_gateway", data["active_gateway"], "Default checkout payment gateway")
    if "youpi_toggle" in data and data["youpi_toggle"] is not None:
        _upsert_setting(db, "pg_youpi_enabled", "true" if data["youpi_toggle"] else "false", "Enable YouPI-PG UPI checkout")
    if "youpi_api_url" in data and data["youpi_api_url"] is not None:
        _upsert_setting(db, "pg_youpi_api_url", data["youpi_api_url"].strip(), "YouPI-PG gateway base URL")
    if "youpi_merchant_id" in data and data["youpi_merchant_id"] is not None:
        _upsert_setting(db, "pg_youpi_merchant_id", data["youpi_merchant_id"].strip(), "YouPI-PG merchant UUID")
    if "youpi_receiving_upi" in data and data["youpi_receiving_upi"] is not None:
        _upsert_setting(db, "pg_youpi_receiving_upi", data["youpi_receiving_upi"].strip(), "Receiving UPI VPA / Bank reference")
    if "youpi_account_label" in data and data["youpi_account_label"] is not None:
        _upsert_setting(db, "pg_youpi_account_label", data["youpi_account_label"].strip(), "Receiving bank account label")
    if data.get("youpi_merchant_api_key"):
        _upsert_setting(
            db,
            "pg_youpi_api_key_enc",
            encrypt_token(data["youpi_merchant_api_key"].strip()),
            "Encrypted YouPI-PG merchant API key",
        )
    if data.get("youpi_webhook_secret"):
        _upsert_setting(
            db,
            "pg_youpi_webhook_secret_enc",
            encrypt_token(data["youpi_webhook_secret"].strip()),
            "Encrypted YouPI-PG HMAC webhook secret",
        )
    if "razorpay_enabled" in data and data["razorpay_enabled"] is not None:
        _upsert_setting(db, "pg_razorpay_enabled", "true" if data["razorpay_enabled"] else "false", "Enable Razorpay checkout")
    if "razorpay_key_id" in data and data["razorpay_key_id"] is not None:
        _upsert_setting(db, "pg_razorpay_key_id", data["razorpay_key_id"].strip(), "Razorpay Key ID")
    if data.get("razorpay_key_secret"):
        _upsert_setting(
            db,
            "pg_razorpay_key_secret_enc",
            encrypt_token(data["razorpay_key_secret"].strip()),
            "Encrypted Razorpay Key Secret",
        )
    if "razorpay_account_label" in data and data["razorpay_account_label"] is not None:
        _upsert_setting(db, "pg_razorpay_account_label", data["razorpay_account_label"].strip(), "Razorpay settlement account label")
    if "razorpay_settlement_bank" in data and data["razorpay_settlement_bank"] is not None:
        _upsert_setting(db, "pg_razorpay_settlement_bank", data["razorpay_settlement_bank"].strip(), "Razorpay settlement bank info")
    if "stripe_enabled" in data and data["stripe_enabled"] is not None:
        _upsert_setting(db, "pg_stripe_enabled", "true" if data["stripe_enabled"] else "false", "Enable Stripe checkout")
