"""
ClipForge AI - Comprehensive Tests for 5-Tier Pricing, Daily/Monthly Quotas,
Credit Ledger, Concurrency, Razorpay Webhooks, Mocked Cloudflare R2, and Admin Billing.
"""

import hashlib
import hmac
import json
import os
import sys
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient

os.environ["TESTING"] = "true"
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.main import app  # noqa: E402
from app.database import get_db, init_db  # noqa: E402
from app.services.quota_service import (  # noqa: E402
    compute_credits_for_duration,
    consume_reserved_credits,
    refund_reserved_credits,
    reserve_processing_credits,
)
from app.services.r2_storage import (  # noqa: E402
    build_user_object_key,
    run_retention_cleanup,
    validate_upload_request,
)

init_db()
client = TestClient(app)


def _register_user(email_prefix: str, role: str = "creator", admin_key: str | None = None) -> tuple[str, dict]:
    email = f"{email_prefix}_{uuid.uuid4().hex[:8]}@example.com"
    payload = {"email": email, "password": "StrongPass@123", "full_name": email_prefix, "role": role}
    if admin_key:
        payload["admin_key"] = admin_key
    res = client.post("/api/auth/register", json=payload)
    assert res.status_code == 201, res.text
    data = res.json()
    return data["access_token"], data["user"]


def test_five_pricing_plans_configured():
    res = client.get("/api/payments/plans")
    assert res.status_code == 200
    plans = res.json()["plans"]
    assert set(["free", "starter", "creator", "pro", "business"]).issubset(plans.keys())
    assert plans["free"]["amount_inr"] == 0 and plans["free"]["daily_minutes_limit"] == 5 and plans["free"]["minutes"] == 150
    assert plans["starter"]["amount_inr"] == 24900 and plans["starter"]["daily_minutes_limit"] == 60 and plans["starter"]["minutes"] == 1800
    assert plans["creator"]["amount_inr"] == 49900 and plans["creator"]["daily_minutes_limit"] == 120 and plans["creator"]["minutes"] == 3600
    assert plans["pro"]["amount_inr"] == 99900 and plans["pro"]["daily_minutes_limit"] == 240 and plans["pro"]["minutes"] == 7200
    assert plans["business"]["amount_inr"] == 199900 and plans["business"]["daily_minutes_limit"] == 480 and plans["business"]["minutes"] == 14400


def test_credit_rounding_up_rule():
    assert compute_credits_for_duration(610) == 11   # 10m 10s -> 11 credits
    assert compute_credits_for_duration(3600) == 60  # 60m -> 60 credits
    assert compute_credits_for_duration(1) == 1


def test_daily_quota_and_refund_idempotency():
    _, user = _register_user("quota_free")
    with get_db() as db:
        # Free plan has 5 min/day limit: 3m consumed + 2m refunded = 3m used
        j1 = f"job_{uuid.uuid4().hex[:8]}"
        r1 = reserve_processing_credits(db, user, j1, 180)
        assert r1["credits_reserved"] == 3
        assert consume_reserved_credits(db, j1, reason="done") is True

        # Refund once -> succeeds; duplicate refund -> False (no double refund)
        job_id = f"job_{uuid.uuid4().hex[:8]}"
        reserve_processing_credits(db, user, job_id, 120)
        assert refund_reserved_credits(db, job_id, reason="failed") is True
        assert refund_reserved_credits(db, job_id, reason="duplicate_refund") is False

        # Now 3m consumed; requesting 3m more (total 6 > 5 daily limit) must fail with 429
        from fastapi import HTTPException
        with pytest.raises(HTTPException) as exc:
            reserve_processing_credits(db, user, f"job_{uuid.uuid4().hex[:8]}", 180)
        assert exc.value.status_code == 429

        # Consume already-refunded reservation must return False
        assert consume_reserved_credits(db, job_id, reason="done") is False


def test_concurrency_limit_and_atomic_race_protection():
    _, user = _register_user("concurrent_free")
    # Free plan concurrency = 1: two simultaneous 1-min jobs must allow exactly 1
    results = []

    def _try_reserve(idx: int):
        with get_db() as db:
            try:
                reserve_processing_credits(db, user, f"race_{user['id']}_{idx}", 60)
                return "ok"
            except Exception as e:
                return getattr(e, "status_code", 500)

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(_try_reserve, [1, 2]))
    assert results.count("ok") == 1
    assert 429 in results


def test_razorpay_signature_and_webhook_idempotency(monkeypatch):
    monkeypatch.setattr("app.config.settings.RAZORPAY_WEBHOOK_SECRET", "whsec_test_123456")
    monkeypatch.setattr("app.config.settings.RAZORPAY_KEY_SECRET", "rzp_sec_test_123456")
    token, user = _register_user("rzp_user")

    # Invalid signature must be rejected
    bad_verify = client.post(
        "/api/payments/razorpay/verify",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "razorpay_order_id": "order_real_123",
            "razorpay_payment_id": "pay_real_123",
            "razorpay_signature": "invalid_sig",
            "plan_id": "starter",
        },
    )
    assert bad_verify.status_code == 400

    # Valid signature upgrades user to Starter
    unique_pay = f"pay_real_{uuid.uuid4().hex[:8]}"
    good_sig = hmac.new(b"rzp_sec_test_123456", f"order_real_123|{unique_pay}".encode(), hashlib.sha256).hexdigest()
    ok_verify = client.post(
        "/api/payments/razorpay/verify",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "razorpay_order_id": "order_real_123",
            "razorpay_payment_id": unique_pay,
            "razorpay_signature": good_sig,
            "plan_id": "starter",
        },
    )
    assert ok_verify.status_code == 200
    assert ok_verify.json()["plan_id"] == "starter"

    # Webhook signature & duplicate event idempotency
    wh_payload = json.dumps({
        "event": "subscription.charged",
        "payload": {"payment": {"entity": {"id": f"pay_wh_{uuid.uuid4().hex[:6]}", "amount": 49900, "notes": {"user_id": user["id"], "plan_id": "creator"}}}},
    }).encode()
    wh_sig = hmac.new(b"whsec_test_123456", wh_payload, hashlib.sha256).hexdigest()
    evt_id = f"evt_{uuid.uuid4().hex[:10]}"

    w1 = client.post("/api/payments/razorpay/webhook", data=wh_payload, headers={"X-Razorpay-Signature": wh_sig, "X-Razorpay-Event-Id": evt_id})
    assert w1.status_code == 200 and w1.json()["status"] == "processed"

    w2 = client.post("/api/payments/razorpay/webhook", data=wh_payload, headers={"X-Razorpay-Signature": wh_sig, "X-Razorpay-Event-Id": evt_id})
    assert w2.status_code == 200 and w2.json()["status"] == "duplicate_ignored"

    # Cancel subscription
    cancel_res = client.post("/api/payments/subscription/cancel", headers={"Authorization": f"Bearer {token}"})
    assert cancel_res.status_code == 200 and cancel_res.json()["status"] == "cancelled"


def test_r2_presign_ownership_and_retention_cleanup(monkeypatch):
    monkeypatch.setattr("app.config.settings.R2_ACCOUNT_ID", "acc_test")
    monkeypatch.setattr("app.config.settings.R2_ACCESS_KEY_ID", "ak_test")
    monkeypatch.setattr("app.config.settings.R2_SECRET_ACCESS_KEY", "sk_test")
    monkeypatch.setattr("app.config.settings.R2_BUCKET_NAME", "clipforge-test-bucket")

    tok1, u1 = _register_user("r2_owner")
    tok2, _ = _register_user("r2_other")

    fake_s3 = MagicMock()
    fake_s3.generate_presigned_url.return_value = "https://acc_test.r2.cloudflarestorage.com/signed-url"
    fake_s3.head_object.return_value = {"ContentLength": 1024000, "ContentType": "video/mp4", "ETag": '"abc"'}

    with patch("app.services.r2_storage.get_r2_client", return_value=fake_s3):
        # Invalid MIME rejected
        from fastapi import HTTPException
        with pytest.raises(HTTPException):
            validate_upload_request("evil.exe", "application/x-msdownload", 500)

        presign = client.post(
            "/api/storage/presign-upload",
            headers={"Authorization": f"Bearer {tok1}"},
            json={"filename": "clip.mp4", "content_type": "video/mp4", "size_bytes": 1024000},
        )
        assert presign.status_code == 200
        sess_id = presign.json()["session_id"]

        complete = client.post(
            "/api/storage/complete-upload",
            headers={"Authorization": f"Bearer {tok1}"},
            json={"session_id": sess_id, "title": "My R2 Video", "duration_seconds": 90},
        )
        assert complete.status_code == 201
        obj_id = complete.json()["storage_object_id"]

        # Another user cannot download u1's R2 object (403)
        forbidden_dl = client.get(f"/api/storage/download/{obj_id}", headers={"Authorization": f"Bearer {tok2}"})
        assert forbidden_dl.status_code == 403

        # Owner gets signed GET URL
        ok_dl = client.get(f"/api/storage/download/{obj_id}", headers={"Authorization": f"Bearer {tok1}"})
        assert ok_dl.status_code == 200 and "signed-url" in ok_dl.json()["download_url"]

        # Retention cleanup: expire object, test failed R2 delete preserves DB active, then successful delete marks deleted
        with get_db() as db:
            db.execute("UPDATE storage_objects SET expires_at = datetime('now', '-1 day') WHERE id = ?", (obj_id,))
            def _fail_del(_key): raise RuntimeError("transient R2 error")
            res_err = run_retention_cleanup(db, r2_delete_fn=_fail_del)
            assert res_err["errors_count"] >= 1
            assert db.execute("SELECT status FROM storage_objects WHERE id = ?", (obj_id,)).fetchone()[0] == "active"

            res_ok = run_retention_cleanup(db, r2_delete_fn=lambda _k: True)
            assert res_ok["objects_deleted"] >= 1
            assert db.execute("SELECT status FROM storage_objects WHERE id = ?", (obj_id,)).fetchone()[0] == "deleted"


def test_admin_billing_and_authorization(monkeypatch):
    monkeypatch.setenv("ADMIN_REGISTRATION_SECRET", "adm_secret_test_key")
    tok_user, u1 = _register_user("normal_creator")
    tok_admin, _ = _register_user("super_admin", role="admin", admin_key="adm_secret_test_key")

    # Normal user blocked from admin billing/costs & credit adjustment
    assert client.get("/api/admin/billing-and-costs", headers={"Authorization": f"Bearer {tok_user}"}).status_code == 403
    assert client.post(
        f"/api/admin/users/{u1['id']}/adjust-credits",
        headers={"Authorization": f"Bearer {tok_user}"},
        json={"delta_credits": 50, "reason": "unauthorized"},
    ).status_code == 403

    # Admin succeeds
    ov = client.get("/api/admin/billing-and-costs", headers={"Authorization": f"Bearer {tok_admin}"})
    assert ov.status_code == 200
    assert "storage_and_costs" in ov.json() and "subscriptions" in ov.json()

    adj = client.post(
        f"/api/admin/users/{u1['id']}/adjust-credits",
        headers={"Authorization": f"Bearer {tok_admin}"},
        json={"delta_credits": 25, "reason": "goodwill credit"},
    )
    assert adj.status_code == 200 and adj.json()["delta_credits"] == 25

    # Admin sets user to Pro for 4 days -> days_remaining=4, is_expiring_soon=True
    set_p = client.post(
        f"/api/admin/users/{u1['id']}/set-plan",
        headers={"Authorization": f"Bearer {tok_admin}"},
        json={"plan_id": "pro", "duration_days": 4},
    )
    assert set_p.status_code == 200 and set_p.json()["subscription_tier"] == "pro"

    ulist = client.get(f"/api/admin/users?q={u1['email']}", headers={"Authorization": f"Bearer {tok_admin}"})
    assert ulist.status_code == 200
    u_row = ulist.json()["users"][0]
    assert u_row["days_remaining"] == 4 and u_row["is_expiring_soon"] is True

    # 5-day expiry reminder email sent once and deduplicated on second run
    with patch("app.services.email_service.send_plan_expiry_reminder_email", return_value={"sent": True, "method": "mock"}) as mock_mail:
        r1 = client.post("/api/admin/subscriptions/send-expiry-reminders", headers={"Authorization": f"Bearer {tok_admin}"})
        assert r1.status_code == 200 and r1.json()["sent"] >= 1
        first_calls = mock_mail.call_count
        r2 = client.post("/api/admin/subscriptions/send-expiry-reminders", headers={"Authorization": f"Bearer {tok_admin}"})
        assert r2.status_code == 200 and r2.json()["sent"] == 0 and mock_mail.call_count == first_calls
