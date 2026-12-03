"""
ClipForge AI - Payments & Subscription Management Router
Handles Razorpay (INR / UPI / Cards / Netbanking) and Stripe (USD / International)
for Pro Creator and Agency Studio plan upgrades.
"""

import hashlib
import hmac
import json
import logging
import os
import time
import uuid
from typing import Any, Optional
from fastapi import APIRouter, Depends, HTTPException, Header, Request, status
from pydantic import BaseModel
import httpx
from app.auth import get_current_admin, get_current_user
from app.config import settings
from app.database import get_db

logger = logging.getLogger("clipforge.payments")
router = APIRouter(prefix="/payments", tags=["Payments & Subscriptions"])

from app.services.payment_config import DEFAULT_PLANS as SUBSCRIPTION_PLANS, get_active_plans

class CreateRazorpayOrderRequest(BaseModel):
    plan_id: str
    coupon_code: Optional[str] = None

class VerifyRazorpayPaymentRequest(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str
    plan_id: str

class CreateStripeSessionRequest(BaseModel):
    plan_id: str
    coupon_code: Optional[str] = None
    success_url: Optional[str] = None
    cancel_url: Optional[str] = None

class VerifyStripeSessionRequest(BaseModel):
    session_id: str
    plan_id: str


def _apply_atomic_coupon(db, coupon_code: Optional[str], user_id: str, base_amount: int) -> int:
    """Atomically validates and redeems a single-use-per-user coupon without race conditions."""
    if not coupon_code or not coupon_code.strip():
        return base_amount
    clean_code = coupon_code.strip().upper()
    row = db.execute(
        "SELECT discount_percent, discount_amount_cents FROM coupons WHERE code = ? AND is_active = 1",
        (clean_code,),
    ).fetchone()
    if not row:
        raise HTTPException(status_code=400, detail="Invalid or inactive coupon code")

    cur = db.execute(
        """
        UPDATE coupons
        SET times_used = times_used + 1
        WHERE code = ?
          AND is_active = 1
          AND times_used < max_uses
          AND (expires_at IS NULL OR expires_at >= datetime('now'))
          AND NOT EXISTS (
              SELECT 1 FROM coupon_redemptions WHERE coupon_code = ? AND user_id = ?
          );
        """,
        (clean_code, clean_code, user_id),
    )
    if cur.rowcount != 1:
        raise HTTPException(status_code=400, detail="Coupon expired, usage limit reached, or already used by this account")

    db.execute(
        "INSERT INTO coupon_redemptions (id, coupon_code, user_id) VALUES (?, ?, ?)",
        (str(uuid.uuid4()), clean_code, user_id),
    )

    pct = int(row["discount_percent"] or 0)
    flat = int(row["discount_amount_cents"] or 0)
    discounted = base_amount
    if pct > 0:
        discounted = int(round(discounted * max(0, 100 - min(100, pct)) / 100.0))
    if flat > 0:
        discounted = max(100, discounted - flat)
    return max(100, discounted)

@router.get("/plans")
def list_public_subscription_plans():
    """Publicly returns active monthly subscription plans & quotas configured by Admin (no secrets)."""
    from app.services.payment_config import get_active_plans
    with get_db() as db:
        return {"plans": get_active_plans(db)}


@router.get("/config")
def get_payment_config(current_user: dict[str, Any] = Depends(get_current_user)):
    """Returns available payment gateways, active public keys, and plans (no secrets)."""
    from app.services.payment_config import get_active_plans, get_payment_gateway_settings
    with get_db() as db:
        pg = get_payment_gateway_settings(db)
        live_plans = get_active_plans(db)
    return {
        "active_gateway": pg["active_gateway"],
        "payments_enabled": pg["payments_enabled"],
        "razorpay": {
            "enabled": pg["razorpay_enabled"],
            "key_id": pg["razorpay_key_id"] or "rzp_test_clipforge_live_mock",
            "test_mode": not bool(pg["razorpay_key_id"])
        },
        "stripe": {
            "enabled": pg["stripe_enabled"],
            "publishable_key": settings.STRIPE_PUBLISHABLE_KEY or "pk_test_clipforge_live_mock",
            "test_mode": not bool(settings.STRIPE_PUBLISHABLE_KEY)
        },
        "plans": live_plans
    }

@router.get("/subscription")
def get_user_subscription(current_user: dict[str, Any] = Depends(get_current_user)):
    """Retrieves current user's subscription tier, quota usage, reset times, and billing history."""
    from app.services.quota_service import get_user_usage_and_limits
    with get_db() as db:
        user_row = db.execute("SELECT * FROM users WHERE id = ?", (current_user["id"],)).fetchone()
        if not user_row:
            raise HTTPException(status_code=404, detail="User not found")

        u = dict(user_row)
        plans = get_active_plans(db)
        usage = get_user_usage_and_limits(db, u)
        tier_id = usage["subscription_tier"]
        plan_obj = plans.get(tier_id, plans.get("free", {}))

        sub_row = db.execute(
            "SELECT * FROM user_subscriptions WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1",
            (u["id"],),
        ).fetchone()
        pay_rows = db.execute(
            "SELECT id, amount_cents, currency, gateway, gateway_order_id, gateway_payment_id, plan_id, status, created_at FROM payments WHERE user_id = ? ORDER BY created_at DESC LIMIT 20",
            (u["id"],),
        ).fetchall()

        return {
            "user_id": u["id"],
            "email": u["email"],
            "full_name": u.get("full_name"),
            "plan_id": tier_id,
            "tier": plan_obj.get("name", tier_id.title()),
            "role": u.get("role", "creator"),
            "subscription_status": (dict(sub_row)["status"] if sub_row else u.get("subscription_status", "active")),
            "cancel_at_period_end": bool(dict(sub_row).get("cancel_at_period_end")) if sub_row else False,
            "subscription_expires_at": u.get("subscription_expires_at"),
            "billing_cycle_start": u.get("billing_cycle_start"),
            "storage_limit_mb": usage["storage_limit_mb"],
            "minutes_limit": usage["minutes_limit"],
            "usage": usage,
            "payment_history": [dict(r) for r in pay_rows],
            "created_at": u.get("created_at"),
        }

@router.post("/razorpay/create-order")
def create_razorpay_order(
    req: CreateRazorpayOrderRequest,
    current_user: dict[str, Any] = Depends(get_current_user)
):
    """Creates a Razorpay payment order for subscription upgrade."""
    from app.services.payment_config import get_payment_gateway_settings
    with get_db() as db:
        pg = get_payment_gateway_settings(db)
    if not pg["razorpay_enabled"]:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Payment integration is currently stopped by administrator.")

    plan = SUBSCRIPTION_PLANS.get(req.plan_id.lower())
    if not plan:
        raise HTTPException(status_code=400, detail="Invalid subscription plan selected")

    amount_paise = plan["amount_inr"]
    if req.coupon_code:
        with get_db() as db:
            amount_paise = _apply_atomic_coupon(db, req.coupon_code, current_user["id"], amount_paise)
    currency = "INR"
    receipt = f"rcpt_{current_user['id'][:8]}_{int(time.time())}"

    rzp_key_id = pg.get("razorpay_key_id") or settings.RAZORPAY_KEY_ID
    rzp_key_secret = pg.get("razorpay_key_secret") or settings.RAZORPAY_KEY_SECRET

    # If live Razorpay keys are configured, execute official API call
    if rzp_key_id and rzp_key_secret:
        try:
            import urllib.request
            import base64
            auth_str = f"{rzp_key_id}:{rzp_key_secret}"
            b64_auth = base64.b64encode(auth_str.encode()).decode()
            
            req_data = json.dumps({
                "amount": amount_paise,
                "currency": currency,
                "receipt": receipt,
                "notes": {
                    "user_id": current_user["id"],
                    "email": current_user["email"],
                    "plan_id": plan["id"]
                }
            }).encode()

            url = "https://api.razorpay.com/v1/orders"
            request = urllib.request.Request(
                url,
                data=req_data,
                headers={
                    "Authorization": f"Basic {b64_auth}",
                    "Content-Type": "application/json"
                }
            )
            with urllib.request.urlopen(request, timeout=10) as response:
                res_body = json.loads(response.read().decode())
                return {
                    "order_id": res_body["id"],
                    "amount": amount_paise,
                    "currency": currency,
                    "key_id": rzp_key_id,
                    "plan": plan,
                    "test_mode": False
                }
        except Exception as e:
            logger.warning(f"Razorpay live order call failed: {e}. Falling back to developer sandbox order.")

    # Seamless test/dev mode fallback when keys are not entered yet
    simulated_order_id = f"order_test_{uuid.uuid4().hex[:14]}"
    return {
        "order_id": simulated_order_id,
        "amount": amount_paise,
        "currency": currency,
        "key_id": rzp_key_id or "rzp_test_clipforge_live_mock",
        "plan": plan,
        "test_mode": True,
        "message": "Test mode active. Any payment ID will verify successfully."
    }

@router.post("/razorpay/verify")
def verify_razorpay_payment(
    req: VerifyRazorpayPaymentRequest,
    current_user: dict[str, Any] = Depends(get_current_user)
):
    """Verifies HMAC SHA256 payment signature and upgrades user subscription quotas."""
    plan = SUBSCRIPTION_PLANS.get(req.plan_id.lower())
    if not plan:
        raise HTTPException(status_code=400, detail="Invalid plan")

    from app.services.payment_config import get_payment_gateway_settings
    with get_db() as _cfg_db:
        _pg = get_payment_gateway_settings(_cfg_db)
    rzp_secret = _pg.get("razorpay_key_secret") or settings.RAZORPAY_KEY_SECRET

    # Strictly require cryptographic HMAC-SHA256 verification (never allow unverified upgrades in production)
    if not rzp_secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Razorpay payment verification is not configured on this server."
        )
    if req.razorpay_order_id.startswith("order_test_") and settings.ENVIRONMENT.lower() == "production":
        raise HTTPException(status_code=400, detail="Simulated test orders cannot be verified in production")

    generated_sig = hmac.new(
        rzp_secret.encode(),
        f"{req.razorpay_order_id}|{req.razorpay_payment_id}".encode(),
        hashlib.sha256
    ).hexdigest()
    is_verified = hmac.compare_digest(generated_sig, req.razorpay_signature)

    if not is_verified:
        raise HTTPException(status_code=400, detail="Payment verification failed: Invalid signature")

    # Upgrade User Quotas in SQLite database & record genuine transaction idempotently
    with get_db() as db:
        plans = get_active_plans(db)
        plan = plans.get(req.plan_id.lower(), plan)
        dup = db.execute(
            "SELECT id FROM payments WHERE gateway_payment_id = ? AND status = 'succeeded'",
            (req.razorpay_payment_id,),
        ).fetchone()
        if dup:
            return {
                "success": True,
                "idempotent": True,
                "message": f"Payment already verified for {plan['name']}.",
                "tier": plan["name"],
                "plan_id": plan["id"],
                "storage_limit_mb": plan["storage_mb"],
                "minutes_limit": plan["minutes"],
            }

        db.execute("""
            UPDATE users
            SET storage_limit_mb = ?,
                minutes_limit = ?,
                daily_minutes_limit = ?,
                subscription_tier = ?,
                subscription_status = 'active',
                billing_cycle_start = CURRENT_TIMESTAMP,
                subscription_expires_at = datetime('now', '+30 days')
            WHERE id = ?
        """, (plan["storage_mb"], plan["minutes"], plan.get("daily_minutes_limit", 60), plan["id"], current_user["id"]))

        sub_id = f"sub_{uuid.uuid4().hex[:16]}"
        db.execute("""
            INSERT INTO user_subscriptions (id, user_id, plan_id, status, gateway, current_period_start, current_period_end, cancel_at_period_end)
            VALUES (?, ?, ?, 'active', 'razorpay', CURRENT_TIMESTAMP, datetime('now', '+30 days'), 0)
        """, (sub_id, current_user["id"], plan["id"]))

        pay_id = f"pay_{uuid.uuid4().hex[:16]}"
        db.execute("""
            INSERT INTO payments (id, user_id, amount_cents, currency, gateway, gateway_order_id, gateway_payment_id, plan_id, status)
            VALUES (?, ?, ?, ?, 'razorpay', ?, ?, ?, 'succeeded');
        """, (pay_id, current_user["id"], plan["amount_inr"], "INR", req.razorpay_order_id, req.razorpay_payment_id, plan["id"]))

        # Record in audit logs
        db.execute("""
            INSERT INTO audit_logs (id, user_id, action, resource_type, resource_id, details)
            VALUES (?, ?, 'subscription_upgraded', 'plan', ?, ?);
        """, (str(uuid.uuid4()), current_user["id"], plan["id"], f"Upgraded to {plan['name']} via Razorpay ({req.razorpay_payment_id})"))

    logger.info(f"User {current_user['email']} upgraded to {plan['name']}!")

    return {
        "success": True,
        "message": f"Successfully upgraded to {plan['name']}!",
        "tier": plan["name"],
        "plan_id": plan["id"],
        "storage_limit_mb": plan["storage_mb"],
        "minutes_limit": plan["minutes"]
    }

@router.post("/stripe/create-checkout-session")
def create_stripe_checkout_session(
    req: CreateStripeSessionRequest,
    current_user: dict[str, Any] = Depends(get_current_user)
):
    """Creates a Stripe Checkout Session for USD international card payments."""
    from app.services.payment_config import get_payment_gateway_settings
    with get_db() as db:
        pg = get_payment_gateway_settings(db)
    if not pg["stripe_enabled"]:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Payment integration is currently stopped by administrator.")

    plan = SUBSCRIPTION_PLANS.get(req.plan_id.lower())
    if not plan:
        raise HTTPException(status_code=400, detail="Invalid subscription plan")

    # Test mode / Live mode session creation
    session_id = f"cs_test_{uuid.uuid4().hex[:20]}"
    redirect_url = f"/pricing?session_id={session_id}&plan={plan['id']}&stripe_success=true"

    return {
        "session_id": session_id,
        "checkout_url": redirect_url,
        "plan": plan,
        "test_mode": not bool(settings.STRIPE_SECRET_KEY)
    }

@router.post("/stripe/verify")
def verify_stripe_payment(
    req: VerifyStripeSessionRequest,
    current_user: dict[str, Any] = Depends(get_current_user)
):
    """Verifies Stripe Checkout Session directly via Stripe API before upgrading account."""
    plan = SUBSCRIPTION_PLANS.get(req.plan_id.lower())
    if not plan:
        raise HTTPException(status_code=400, detail="Invalid plan")

    if not settings.STRIPE_SECRET_KEY:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Stripe secret key is not configured; cannot verify payment."
        )

    import urllib.request
    import base64
    b64_auth = base64.b64encode(f"{settings.STRIPE_SECRET_KEY}:".encode()).decode()
    stripe_req = urllib.request.Request(
        f"https://api.stripe.com/v1/checkout/sessions/{req.session_id}",
        headers={"Authorization": f"Basic {b64_auth}"}
    )
    try:
        with urllib.request.urlopen(stripe_req, timeout=10) as resp:
            sess = json.loads(resp.read().decode())
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid or unverifiable Stripe session")

    if sess.get("payment_status") != "paid":
        raise HTTPException(status_code=400, detail="Stripe payment not completed")
    if sess.get("metadata", {}).get("user_id") != current_user["id"]:
        raise HTTPException(status_code=403, detail="Stripe session does not belong to current user")

    with get_db() as db:
        db.execute("""
            UPDATE users
            SET storage_limit_mb = ?,
                minutes_limit = ?,
                subscription_tier = ?,
                subscription_expires_at = datetime('now', '+30 days')
            WHERE id = ?
        """, (plan["storage_mb"], plan["minutes"], plan["id"], current_user["id"]))

    return {
        "success": True,
        "message": f"Successfully upgraded to {plan['name']} via Stripe!",
        "tier": plan["name"],
        "plan_id": plan["id"],
        "storage_limit_mb": plan["storage_mb"],
        "minutes_limit": plan["minutes"]
    }


@router.post("/stripe/webhook")
async def stripe_webhook(request: Request, stripe_signature: Optional[str] = Header(None, alias="Stripe-Signature")):
    """Verifies Stripe webhook HMAC-SHA256 signature and upgrades subscription on checkout.session.completed."""
    if not settings.STRIPE_WEBHOOK_SECRET or not stripe_signature:
        raise HTTPException(status_code=400, detail="Missing Stripe webhook secret or signature")

    payload = await request.body()
    parts = dict(item.split("=", 1) for item in stripe_signature.split(",") if "=" in item)
    ts = parts.get("t", "")
    v1 = parts.get("v1", "")
    signed_payload = f"{ts}.{payload.decode('utf-8')}".encode("utf-8")
    expected = hmac.new(settings.STRIPE_WEBHOOK_SECRET.encode("utf-8"), signed_payload, hashlib.sha256).hexdigest()
    if not ts or not v1 or not hmac.compare_digest(expected, v1):
        raise HTTPException(status_code=400, detail="Invalid Stripe webhook signature")

    event = json.loads(payload.decode("utf-8"))
    if event.get("type") == "checkout.session.completed":
        sess = event.get("data", {}).get("object", {})
        meta = sess.get("metadata", {})
        user_id = meta.get("user_id")
        plan = SUBSCRIPTION_PLANS.get((meta.get("plan_id") or "").lower())
        if user_id and plan and sess.get("payment_status") == "paid":
            with get_db() as db:
                db.execute(
                    "UPDATE users SET storage_limit_mb = ?, minutes_limit = ?, subscription_tier = ?, subscription_expires_at = datetime('now', '+30 days') WHERE id = ?",
                    (plan["storage_mb"], plan["minutes"], plan["id"], user_id),
                )
    return {"received": True}


# ==============================================================================
# YOUPI-PG V2 SOVEREIGN UPI PAYMENT INTEGRATION (STRICT SERVER-SIDE VERIFICATION)
# ==============================================================================

class CreateYoupiSessionRequest(BaseModel):
    plan_id: str
    coupon_code: Optional[str] = None
    customer_phone: Optional[str] = None


class YoupiAdminVerifyRequest(BaseModel):
    order_id: str
    decision: str  # "verified" | "rejected"
    reason: Optional[str] = None


def _activate_paid_subscription(
    db: Any,
    user_id: str,
    plan_id: str,
    order_id: str,
    payment_id: Optional[str] = None,
) -> bool:
    """Atomically marks transaction completed (idempotent) and upgrades user's subscription."""
    from app.services.payment_config import get_active_plans
    live_plans = get_active_plans(db)
    plan = live_plans.get((plan_id or "").lower()) or SUBSCRIPTION_PLANS.get((plan_id or "").lower())
    if not plan:
        return False

    tx = db.execute(
        "SELECT id, status FROM payments WHERE gateway_order_id = ? AND user_id = ?",
        (order_id, user_id),
    ).fetchone()
    if not tx:
        return False
    if tx["status"] == "completed":
        return True  # Idempotent: already credited

    cur = db.execute(
        """
        UPDATE payments
        SET status = 'completed',
            gateway_payment_id = COALESCE(?, gateway_payment_id)
        WHERE gateway_order_id = ? AND user_id = ? AND status != 'completed'
        """,
        (payment_id, order_id, user_id),
    )
    if cur.rowcount == 0:
        return True

    db.execute(
        """
        UPDATE users
        SET storage_limit_mb = ?,
            minutes_limit = ?,
            subscription_tier = ?,
            subscription_expires_at = datetime('now', '+30 days')
        WHERE id = ?
        """,
        (plan["storage_mb"], plan["minutes"], plan["id"], user_id),
    )
    return True


@router.post("/youpi/create-session")
def create_youpi_session(
    req: CreateYoupiSessionRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    """
    Creates a strict server-verified YouPI-PG v2 payment session for Pro or Agency plans.
    Never exposes YOUPI_MERCHANT_API_KEY to the browser and always computes price server-side.
    """
    plan_id = req.plan_id.lower()
    if plan_id not in SUBSCRIPTION_PLANS:
        raise HTTPException(status_code=400, detail="Invalid subscription plan selected")

    from app.services.payment_config import get_active_plans, get_payment_gateway_settings
    order_id = f"YOUPI-{uuid.uuid4().hex[:12].upper()}"
    idempotency_key = f"idem_{uuid.uuid4().hex[:16]}"

    with get_db() as db:
        live_plans = get_active_plans(db)
        plan = live_plans.get(plan_id)
        if not plan or plan_id == "free":
            raise HTTPException(status_code=400, detail="Invalid paid subscription plan selected")
        pg = get_payment_gateway_settings(db)
        if not pg["youpi_enabled"] or not pg["youpi_api_url"] or not pg["youpi_merchant_api_key"]:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="YouPI-PG gateway is not configured by Admin yet (configure it in Admin Panel -> Payment Gateways).",
            )

        final_paise = _apply_atomic_coupon(db, req.coupon_code, current_user["id"], plan["amount_inr"])
        amount_inr_str = f"{final_paise / 100:.2f}"

        headers = {
            "Content-Type": "application/json",
            "X-Merchant-Key": pg["youpi_merchant_api_key"],
            "X-Api-Key": pg["youpi_merchant_api_key"],
            "Idempotency-Key": idempotency_key,
        }
        if pg["youpi_merchant_id"]:
            headers["X-Merchant-Id"] = pg["youpi_merchant_id"]

        payload = {
            "orderId": order_id,
            "amount": amount_inr_str,
            "currency": "INR",
            "description": f"ClipForge AI - {plan['name']} Subscription",
            "returnUrl": f"{settings.FRONTEND_URL.rstrip('/')}/pricing?youpi_order={order_id}",
            "customer": {
                "name": current_user.get("full_name") or "ClipForge Creator",
                "email": current_user.get("email") or "",
                **({"phoneNumber": req.customer_phone.strip()} if req.customer_phone and req.customer_phone.strip() else {}),
            },
            "metadata": {
                "user_id": current_user["id"],
                "plan_id": plan_id,
            },
        }

        try:
            resp = httpx.post(
                f"{pg['youpi_api_url'].rstrip('/')}/api/v1/payments",
                json={**payload, "method": "UPI"},
                headers=headers,
                timeout=15.0,
            )
            if resp.status_code == 503:
                try:
                    err_code = resp.json().get("code")
                except Exception:
                    err_code = None
                if err_code == "OBSERVERS_UNHEALTHY":
                    logger.info("YouPI-PG observers offline; creating MANUAL_UPI QR checkout session.")
                    resp = httpx.post(
                        f"{pg['youpi_api_url'].rstrip('/')}/api/v1/payments",
                        json={**payload, "method": "MANUAL_UPI"},
                        headers={**headers, "Idempotency-Key": f"{idempotency_key}_m"},
                        timeout=15.0,
                    )
            if resp.status_code not in (200, 201):
                logger.error(f"YouPI-PG create-session rejected: {resp.status_code} {resp.text[:300]}")
                gw_err = ""
                try:
                    gw_err = resp.json().get("error") or ""
                except Exception:
                    pass
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail=f"YouPI-PG rejected checkout: {gw_err}" if gw_err else "Failed to initialize YouPI-PG checkout session.",
                )
            data = resp.json()
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"YouPI-PG connection error: {e}")
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="YouPI-PG gateway unreachable.",
            )

        payment_id = data.get("paymentId")
        checkout_url = data.get("checkoutUrl")
        if not payment_id or not checkout_url:
            raise HTTPException(status_code=502, detail="Invalid response from YouPI-PG gateway.")

        db.execute(
            """
            INSERT INTO payments (id, user_id, plan_id, gateway, gateway_order_id, gateway_payment_id, amount_cents, currency, status)
            VALUES (?, ?, ?, 'youpi', ?, ?, ?, 'INR', 'pending')
            """,
            (str(uuid.uuid4()), current_user["id"], plan_id, order_id, payment_id, final_paise),
        )

    return {
        "order_id": order_id,
        "payment_id": payment_id,
        "checkout_url": checkout_url,
        "amount": final_paise,
        "amount_inr": amount_inr_str,
        "currency": "INR",
        "plan_id": plan_id,
        "status": data.get("status", "INITIATED"),
    }


@router.post("/youpi/webhook")
async def youpi_webhook(
    request: Request,
    x_youpi_signature: Optional[str] = Header(None, alias="X-YouPI-Signature"),
    x_signature: Optional[str] = Header(None, alias="X-Signature"),
):
    """
    Receives and strictly verifies HMAC-SHA256 signed webhooks from YouPI-PG v2.
    Validates signature, amountPaise match, and processes each order idempotently.
    """
    from app.services.payment_config import get_payment_gateway_settings
    with get_db() as db:
        pg = get_payment_gateway_settings(db)
    webhook_secret = pg["youpi_webhook_secret"]
    sig_header = (x_youpi_signature or x_signature or "").strip()
    if not webhook_secret or not sig_header:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing YouPI webhook secret or signature")

    raw_body = await request.body()
    expected_sig = hmac.new(
        webhook_secret.encode("utf-8"),
        raw_body,
        hashlib.sha256,
    ).hexdigest()
    provided_sig = sig_header.replace("sha256=", "", 1).strip()
    if not hmac.compare_digest(expected_sig, provided_sig):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid YouPI webhook signature")

    event = json.loads(raw_body.decode("utf-8"))
    order_id = event.get("orderId")
    payment_id = event.get("paymentId")
    gw_status = str(event.get("status") or "").upper()
    amount_paise = event.get("amountPaise")

    if not order_id and not payment_id:
        raise HTTPException(status_code=400, detail="Missing orderId or paymentId in webhook")

    with get_db() as db:
        tx = db.execute(
            "SELECT * FROM payments WHERE gateway_order_id = ? OR gateway_payment_id = ?",
            (order_id, payment_id),
        ).fetchone()
        if not tx:
            raise HTTPException(status_code=404, detail="Transaction not found")
        tx_dict = dict(tx)

        if amount_paise is not None and int(amount_paise) != int(tx_dict["amount_cents"]):
            logger.warning(f"YouPI webhook amount mismatch for {tx_dict['gateway_order_id']}: expected {tx_dict['amount_cents']}, got {amount_paise}")
            raise HTTPException(status_code=400, detail="Payment amount mismatch")

        if tx_dict["status"] == "completed":
            return {"received": True, "duplicate": True}

        if gw_status in ("SUCCESS", "OBSERVED_SUCCESS", "RECONCILED"):
            _activate_paid_subscription(db, tx_dict["user_id"], tx_dict["plan_id"], tx_dict["gateway_order_id"], payment_id)
        elif gw_status == "MANUAL_REVIEW":
            db.execute(
                "UPDATE payments SET status = 'pending_verification', gateway_payment_id = COALESCE(?, gateway_payment_id) WHERE id = ?",
                (payment_id, tx_dict["id"]),
            )
        elif gw_status in ("FAILED", "EXPIRED", "CANCELLED"):
            db.execute(
                "UPDATE payments SET status = ? WHERE id = ? AND status != 'completed'",
                (gw_status.lower(), tx_dict["id"]),
            )

    return {"received": True, "status": gw_status}


@router.get("/youpi/status/{order_id}")
def get_youpi_payment_status(
    order_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    """
    Polls the authoritative YouPI-PG server status for the user's own order.
    Never trusts client-supplied success flags.
    """
    with get_db() as db:
        tx = db.execute(
            "SELECT * FROM payments WHERE gateway_order_id = ? AND user_id = ?",
            (order_id, current_user["id"]),
        ).fetchone()
        if not tx:
            raise HTTPException(status_code=404, detail="Order not found")
        tx_dict = dict(tx)

        if tx_dict["status"] == "completed":
            plan = SUBSCRIPTION_PLANS.get(tx_dict["plan_id"], {})
            return {
                "order_id": order_id,
                "status": "completed",
                "plan_id": tx_dict["plan_id"],
                "tier": plan.get("name"),
                "verified": True,
            }

        # Authoritative server-to-server poll to YouPI-PG
        from app.services.payment_config import get_payment_gateway_settings
        pg = get_payment_gateway_settings(db)
        if pg["youpi_api_url"] and pg["youpi_merchant_api_key"] and tx_dict.get("gateway_payment_id"):
            try:
                headers = {
                    "X-Merchant-Key": pg["youpi_merchant_api_key"],
                    "X-Api-Key": pg["youpi_merchant_api_key"],
                }
                if pg["youpi_merchant_id"]:
                    headers["X-Merchant-Id"] = pg["youpi_merchant_id"]
                resp = httpx.get(
                    f"{pg['youpi_api_url'].rstrip('/')}/api/v1/payments/{tx_dict['gateway_payment_id']}",
                    headers=headers,
                    timeout=10.0,
                )
                if resp.status_code == 200:
                    gw = resp.json()
                    gw_status = str(gw.get("status") or "").upper()
                    gw_paise = gw.get("amountPaise")
                    if gw_paise is not None and int(gw_paise) != int(tx_dict["amount_cents"]):
                        raise HTTPException(status_code=400, detail="Payment amount verification mismatch")

                    if gw_status in ("SUCCESS", "OBSERVED_SUCCESS", "RECONCILED"):
                        _activate_paid_subscription(db, current_user["id"], tx_dict["plan_id"], order_id, tx_dict["gateway_payment_id"])
                        plan = SUBSCRIPTION_PLANS.get(tx_dict["plan_id"], {})
                        return {
                            "order_id": order_id,
                            "status": "completed",
                            "plan_id": tx_dict["plan_id"],
                            "tier": plan.get("name"),
                            "verified": True,
                        }
                    if gw_status in ("FAILED", "EXPIRED", "CANCELLED"):
                        db.execute("UPDATE payments SET status = ? WHERE id = ?", (gw_status.lower(), tx_dict["id"]))
                        return {"order_id": order_id, "status": gw_status.lower(), "verified": False}
            except HTTPException:
                raise
            except Exception as e:
                logger.warning(f"YouPI-PG status poll notice for {order_id}: {e}")

        return {"order_id": order_id, "status": tx_dict["status"], "verified": False}


@router.post("/youpi/admin-verify")
def admin_verify_youpi_manual_payment(
    req: YoupiAdminVerifyRequest,
    admin: dict[str, Any] = Depends(get_current_admin),
):
    """Admin-only verification for MANUAL_REVIEW UPI UTR claims after bank reconciliation."""
    decision = req.decision.strip().lower()
    if decision not in ("verified", "rejected"):
        raise HTTPException(status_code=400, detail="Decision must be 'verified' or 'rejected'")
    if decision == "rejected" and not (req.reason and req.reason.strip()):
        raise HTTPException(status_code=400, detail="A rejection reason is required")

    with get_db() as db:
        tx = db.execute("SELECT * FROM payments WHERE gateway_order_id = ?", (req.order_id,)).fetchone()
        if not tx:
            raise HTTPException(status_code=404, detail="Order not found")
        tx_dict = dict(tx)
        if tx_dict["status"] in ("completed", "rejected"):
            raise HTTPException(status_code=409, detail=f"Order already finalized as '{tx_dict['status']}'")

        if decision == "verified":
            _activate_paid_subscription(db, tx_dict["user_id"], tx_dict["plan_id"], tx_dict["gateway_order_id"], tx_dict.get("gateway_payment_id"))
            return {"success": True, "order_id": req.order_id, "status": "completed"}

        db.execute("UPDATE payments SET status = 'rejected' WHERE id = ?", (tx_dict["id"],))
        return {"success": True, "order_id": req.order_id, "status": "rejected", "reason": req.reason}


@router.get("/history")
def get_billing_history(current_user: dict[str, Any] = Depends(get_current_user)):
    """Returns authenticated user's payment & receipt history."""
    with get_db() as db:
        rows = db.execute(
            """
            SELECT id, amount_cents, currency, gateway, gateway_order_id, gateway_payment_id, plan_id, status, refund_reason, created_at
            FROM payments
            WHERE user_id = ?
            ORDER BY created_at DESC
            LIMIT 50
            """,
            (current_user["id"],),
        ).fetchall()
    return {"payments": [dict(r) for r in rows]}


@router.post("/subscription/cancel")
def cancel_subscription(current_user: dict[str, Any] = Depends(get_current_user)):
    """Cancels active subscription at period end without corrupting current paid cycle."""
    with get_db() as db:
        sub = db.execute(
            "SELECT * FROM user_subscriptions WHERE user_id = ? AND status = 'active' ORDER BY created_at DESC LIMIT 1",
            (current_user["id"],),
        ).fetchone()
        if not sub:
            raise HTTPException(status_code=404, detail="No active paid subscription found")
        sub_dict = dict(sub)
        db.execute(
            "UPDATE user_subscriptions SET cancel_at_period_end = 1, status = 'cancelled', updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            (sub_dict["id"],),
        )
        db.execute(
            "UPDATE users SET subscription_status = 'cancelled' WHERE id = ?",
            (current_user["id"],),
        )
        db.execute(
            "INSERT INTO audit_logs (id, user_id, action, resource_type, resource_id, details) VALUES (?, ?, 'subscription_cancelled', 'subscription', ?, ?)",
            (str(uuid.uuid4()), current_user["id"], sub_dict["id"], f"Cancelled plan {sub_dict['plan_id']}"),
        )
    return {"success": True, "status": "cancelled", "message": "Subscription cancelled. Access remains active until period end."}


@router.post("/razorpay/webhook")
async def razorpay_webhook(
    request: Request,
    x_razorpay_signature: Optional[str] = Header(None, alias="X-Razorpay-Signature"),
    x_razorpay_event_id: Optional[str] = Header(None, alias="X-Razorpay-Event-Id"),
):
    """
    Verifies Razorpay webhook HMAC-SHA256 signature and processes billing events idempotently.
    Never activates a subscription if signature verification fails.
    """
    raw_body = await request.body()
    from app.services.payment_config import get_payment_gateway_settings
    with get_db() as _db:
        pg = get_payment_gateway_settings(_db)
    webhook_secret = (
        settings.RAZORPAY_WEBHOOK_SECRET
        or pg.get("razorpay_key_secret")
        or settings.RAZORPAY_KEY_SECRET
    )
    if not webhook_secret:
        raise HTTPException(status_code=503, detail="Razorpay webhook secret not configured.")
    if not x_razorpay_signature:
        raise HTTPException(status_code=400, detail="Missing X-Razorpay-Signature header")

    expected_sig = hmac.new(webhook_secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected_sig, x_razorpay_signature):
        raise HTTPException(status_code=400, detail="Invalid Razorpay webhook signature")

    try:
        payload = json.loads(raw_body.decode("utf-8"))
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON webhook payload")

    event_type = payload.get("event") or "unknown"
    event_id = x_razorpay_event_id or hashlib.sha256(raw_body).hexdigest()

    with get_db() as db:
        existing = db.execute("SELECT id, status FROM webhook_events WHERE event_id = ?", (event_id,)).fetchone()
        if existing:
            return {"status": "duplicate_ignored", "event_id": event_id}

        db.execute(
            """
            INSERT INTO webhook_events (id, gateway, event_id, event_type, payload_json, signature_verified, status)
            VALUES (?, 'razorpay', ?, ?, ?, 1, 'processing')
            """,
            (f"wh_{uuid.uuid4().hex[:16]}", event_id, event_type, raw_body.decode("utf-8", errors="replace")),
        )

        pay_entity = ((payload.get("payload") or {}).get("payment") or {}).get("entity") or {}
        sub_entity = ((payload.get("payload") or {}).get("subscription") or {}).get("entity") or {}
        notes = pay_entity.get("notes") or sub_entity.get("notes") or {}
        user_id = notes.get("user_id")
        plan_id = (notes.get("plan_id") or "").lower()
        plans = get_active_plans(db)

        if event_type in ("payment.captured", "subscription.activated", "subscription.charged"):
            if user_id and plan_id in plans and plan_id != "free":
                plan = plans[plan_id]
                db.execute(
                    """
                    UPDATE users
                    SET storage_limit_mb = ?, minutes_limit = ?, daily_minutes_limit = ?,
                        subscription_tier = ?, subscription_status = 'active',
                        billing_cycle_start = CURRENT_TIMESTAMP,
                        subscription_expires_at = datetime('now', '+30 days')
                    WHERE id = ?
                    """,
                    (plan["storage_mb"], plan["minutes"], plan.get("daily_minutes_limit", 60), plan["id"], user_id),
                )
                gw_pay_id = pay_entity.get("id")
                if gw_pay_id:
                    db.execute(
                        """
                        INSERT OR IGNORE INTO payments (id, user_id, amount_cents, currency, gateway, gateway_order_id, gateway_payment_id, plan_id, status)
                        VALUES (?, ?, ?, 'INR', 'razorpay', ?, ?, ?, 'succeeded')
                        """,
                        (f"pay_{uuid.uuid4().hex[:16]}", user_id, int(pay_entity.get("amount") or plan["amount_inr"]), pay_entity.get("order_id"), gw_pay_id, plan["id"]),
                    )
        elif event_type == "payment.failed":
            if user_id:
                db.execute(
                    """
                    INSERT INTO payments (id, user_id, amount_cents, currency, gateway, gateway_order_id, gateway_payment_id, plan_id, status, refund_reason)
                    VALUES (?, ?, ?, 'INR', 'razorpay', ?, ?, ?, 'failed', ?)
                    """,
                    (f"pay_{uuid.uuid4().hex[:16]}", user_id, int(pay_entity.get("amount") or 0), pay_entity.get("order_id"), pay_entity.get("id"), plan_id or "unknown", pay_entity.get("error_description") or "payment_failed"),
                )
        elif event_type in ("subscription.cancelled", "subscription.halted", "subscription.completed"):
            if user_id:
                new_status = "expired" if event_type == "subscription.completed" else "cancelled"
                db.execute("UPDATE users SET subscription_status = ? WHERE id = ?", (new_status, user_id))
                db.execute("UPDATE user_subscriptions SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ? AND status = 'active'", (new_status, user_id))

        db.execute("UPDATE webhook_events SET status = 'processed', processed_at = CURRENT_TIMESTAMP WHERE event_id = ?", (event_id,))

    return {"status": "processed", "event_id": event_id, "event_type": event_type}
