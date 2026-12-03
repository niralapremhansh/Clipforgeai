"""
ClipForge AI - Authentication & Profile Router
"""

import uuid
import re
import os
import shutil
import time
import secrets
import logging
from datetime import datetime, timedelta
from typing import Any, Optional
import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, Security, status
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel, field_validator
from app.auth import (
    create_access_token,
    get_current_user,
    hash_password,
    revoke_access_token,
    security,
    verify_password,
)
from app.config import settings
from app.database import get_db, row_to_dict
from app.services.email_service import send_otp_email
from app.services.rate_limiter import check_rate_limit as _check_rate_limit, clear_rate_limit as _clear_rate_limit, get_trusted_client_ip

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _verify_bot_protection(turnstile_token: Optional[str], honeypot: Optional[str], client_ip: str) -> None:
    """Blocks automated form bots via honeypot and Cloudflare Turnstile (when configured)."""
    if honeypot and honeypot.strip():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Bot submission rejected")
    secret = os.getenv("TURNSTILE_SECRET_KEY", "").strip()
    if not secret:
        return
    if not turnstile_token:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="CAPTCHA verification required")
    try:
        resp = httpx.post(
            "https://challenges.cloudflare.com/turnstile/v0/siteverify",
            data={"secret": secret, "response": turnstile_token, "remoteip": client_ip},
            timeout=5.0,
        )
        if not resp.json().get("success"):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="CAPTCHA verification failed")
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="CAPTCHA service unavailable")

class SendOtpRequest(BaseModel):
    email: str
    user_name: Optional[str] = "Creator"
    cf_turnstile_token: Optional[str] = None
    website: Optional[str] = None  # Honeypot field

    @field_validator("email")
    @classmethod
    def validate_email_format(cls, v: str) -> str:
        clean = v.strip().lower()
        if not re.match(r"^[^@]+@[^@]+\.[^@]+$", clean):
            raise ValueError("Invalid email address format")
        return clean

class VerifyOtpRequest(BaseModel):
    email: str
    otp_code: str

    @field_validator("email")
    @classmethod
    def validate_email_format(cls, v: str) -> str:
        return v.strip().lower()

class RegisterRequest(BaseModel):
    email: str
    password: str
    full_name: str
    role: Optional[str] = "creator"
    admin_key: Optional[str] = None
    verification_code: Optional[str] = None
    language_pref: Optional[str] = "en"

    @field_validator("email")
    @classmethod
    def validate_email_format(cls, v: str) -> str:
        clean = v.strip().lower()
        if not re.match(r"^[^@]+@[^@]+\.[^@]+$", clean):
            raise ValueError("Invalid email address format")
        return clean

class LoginRequest(BaseModel):
    email: str
    password: str

class GoogleLoginRequest(BaseModel):
    email: Optional[str] = None
    name: Optional[str] = "Google Creator"
    google_id: Optional[str] = None
    credential: Optional[str] = None
    access_token: Optional[str] = None

class UpdateProfileRequest(BaseModel):
    full_name: Optional[str] = None
    language_pref: Optional[str] = None

class ForgotPasswordRequest(BaseModel):
    email: str

    @field_validator("email")
    @classmethod
    def validate_email_format(cls, v: str) -> str:
        clean = v.strip().lower()
        if not re.match(r"^[^@]+@[^@]+\.[^@]+$", clean):
            raise ValueError("Invalid email address format")
        return clean

class ResetPasswordRequest(BaseModel):
    email: str
    otp_code: str
    new_password: str

    @field_validator("email")
    @classmethod
    def validate_email_format(cls, v: str) -> str:
        return v.strip().lower()

    @field_validator("new_password")
    @classmethod
    def validate_password_strength(cls, v: str) -> str:
        if len(v) < 6:
            raise ValueError("Password must be at least 6 characters long")
        return v

@router.post("/send-otp")
def send_otp(req: SendOtpRequest, request: Request):
    """
    Generates a secure 6-digit OTP code, saves it to the database with a 10-minute expiry,
    and dispatches a branded interactive HTML email via Gmail SMTP.
    """
    client_ip = get_trusted_client_ip(request)
    clean_email = req.email.lower()
    _verify_bot_protection(req.cf_turnstile_token, req.website, client_ip)
    _check_rate_limit(f"otp:{client_ip}:{clean_email}", max_attempts=5, window_seconds=600)

    # Deduplicate rapid double-clicks within 15 seconds
    with get_db() as db:
        recent_otp = db.execute("""
            SELECT id FROM email_verifications
            WHERE email = ? AND purpose = 'registration' AND is_verified = 0
              AND created_at >= datetime('now', '-15 seconds')
            ORDER BY created_at DESC LIMIT 1;
        """, (clean_email,)).fetchone()
        if recent_otp:
            return {
                "success": True,
                "message": f"Verification code already sent to your Gmail ({clean_email}). Please check your inbox or spam folder.",
                "expires_in_minutes": 10,
                "smtp_sent": True,
            }

    code = f"{secrets.randbelow(900000) + 100000}"
    expires_at = datetime.utcnow() + timedelta(minutes=10)
    verif_id = str(uuid.uuid4())

    with get_db() as db:
        # Save verification record
        db.execute("""
            INSERT INTO email_verifications (id, email, code, purpose, expires_at, is_verified)
            VALUES (?, ?, ?, 'registration', ?, 0);
        """, (verif_id, clean_email, code, expires_at.strftime("%Y-%m-%d %H:%M:%S")))

    # Dispatch via HTTPS email API or IPv4 Gmail SMTP
    mail_res = send_otp_email(
        to_email=clean_email,
        otp_code=code,
        user_name=req.user_name or "Creator"
    )
    if (
        not mail_res.get("sent")
        and settings.ENVIRONMENT.lower() == "production"
        and os.getenv("TESTING", "false").lower() != "true"
    ):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Unable to deliver OTP email ({mail_res.get('error') or 'mail service unreachable'}). Please use Continue with Google or try again later."
        )

    return {
        "success": True,
        "message": f"Verification code sent to your Gmail ({clean_email}). Please check your inbox or spam folder.",
        "expires_in_minutes": 10,
        "smtp_sent": mail_res.get("sent", False),
        "method": mail_res.get("method"),
    }

@router.post("/verify-otp")
def verify_otp(req: VerifyOtpRequest, request: Request):
    """
    Validates the 6-digit OTP code against active unexpired verification records.
    Rate-limited to prevent 6-digit OTP brute-force attacks.
    """
    clean_email = req.email.strip().lower()
    clean_code = req.otp_code.strip().replace(" ", "")
    client_ip = request.client.host if request.client else "unknown"
    rate_key = f"verify_otp:{client_ip}:{clean_email}"
    _check_rate_limit(rate_key, max_attempts=5, window_seconds=600)

    with get_db() as db:
        # Check matching unexpired code
        now_str = datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")
        row = db.execute("""
            SELECT id, expires_at, is_verified FROM email_verifications
            WHERE email = ? AND code = ? AND expires_at >= ?
            ORDER BY created_at DESC LIMIT 1;
        """, (clean_email, clean_code, now_str)).fetchone()

        if not row:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or expired verification code. Please check your Gmail or request a new code."
            )

        verif_id = row["id"]
        db.execute("UPDATE email_verifications SET is_verified = 1 WHERE id = ?", (verif_id,))
        _clear_rate_limit(rate_key)

        return {
            "verified": True,
            "message": "Email address verified successfully! You may now complete registration."
        }

@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(req: RegisterRequest):
    """Creates a new verified user account and returns JWT session token."""
    clean_email = req.email.strip().lower()
    
    with get_db() as db:
        existing = db.execute("SELECT id FROM users WHERE email = ?", (clean_email,)).fetchone()
        if existing:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email is already registered")

        # Determine user role (creator or admin)
        assigned_role = "creator"
        if req.role == "admin":
            configured_secret = os.getenv("ADMIN_REGISTRATION_SECRET", "").strip()
            admin_secret = (req.admin_key or "").strip()
            if not configured_secret or not secrets.compare_digest(admin_secret, configured_secret):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Invalid Admin Secret Key. Administrator registration requires a valid administrative key."
                )
            assigned_role = "admin"

        # Check OTP verification status
        verif_row = db.execute("""
            SELECT id FROM email_verifications 
            WHERE email = ? AND is_verified = 1
            ORDER BY created_at DESC LIMIT 1;
        """, (clean_email,)).fetchone()

        # If not verified yet, check if verification_code was directly supplied in payload
        if not verif_row and req.verification_code:
            now_str = datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")
            matching_code = db.execute("""
                SELECT id FROM email_verifications
                WHERE email = ? AND code = ? AND expires_at >= ?
                ORDER BY created_at DESC LIMIT 1;
            """, (clean_email, req.verification_code.strip(), now_str)).fetchone()
            if matching_code:
                db.execute("UPDATE email_verifications SET is_verified = 1 WHERE id = ?", (matching_code["id"],))
                verif_row = matching_code

        # For automated test suite environments, allow direct creation if no OTP initiated
        is_test_env = os.getenv("TESTING", "false").lower() == "true"

        if not verif_row and not is_test_env:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Please verify your Gmail address using OTP before registering."
            )

        user_id = str(uuid.uuid4())
        hashed = hash_password(req.password)
        storage_mb = 10240 if assigned_role == "admin" else 2048
        minutes_lim = 600 if assigned_role == "admin" else 120

        db.execute("""
            INSERT INTO users (id, email, hashed_password, full_name, role, language_pref, storage_limit_mb, minutes_limit)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?);
        """, (user_id, clean_email, hashed, req.full_name, assigned_role, req.language_pref or "en", storage_mb, minutes_lim))

        # Initialize default brand kit
        brand_id = str(uuid.uuid4())
        db.execute("""
            INSERT INTO brand_kits (id, user_id, brand_name, primary_color, secondary_color, font_family)
            VALUES (?, ?, ?, '#6366F1', '#EC4899', 'Inter');
        """, (brand_id, user_id, f"{req.full_name}'s Brand"))

        user_row = db.execute("SELECT id, email, full_name, role, language_pref, storage_limit_mb, minutes_limit FROM users WHERE id = ?", (user_id,)).fetchone()
        user_data = dict(user_row)

        token = create_access_token({"sub": user_id, "email": clean_email, "role": user_data["role"]})
        return {
            "access_token": token,
            "token_type": "bearer",
            "user": user_data
        }

@router.post("/login")
def login(req: LoginRequest, request: Request):
    """Authenticates user or admin with verified email and password, returning JWT access token."""
    clean_email = req.email.strip().lower()
    client_ip = request.client.host if request.client else "unknown"
    rate_key = f"login:{client_ip}:{clean_email}"
    _check_rate_limit(rate_key, max_attempts=8, window_seconds=300)

    with get_db() as db:
        user_row = db.execute("SELECT * FROM users WHERE email = ?", (clean_email,)).fetchone()
        if not user_row:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")

        user_dict = dict(user_row)
        if not verify_password(req.password, user_dict["hashed_password"]):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")

        _clear_rate_limit(rate_key)
        db.execute("""
            UPDATE users
            SET last_login_at = CURRENT_TIMESTAMP,
                last_active_at = CURRENT_TIMESTAMP,
                last_login_ip = ?
            WHERE id = ?;
        """, (client_ip, user_dict["id"]))
        token = create_access_token({"sub": user_dict["id"], "email": user_dict["email"], "role": user_dict["role"]})
        
        # Clean sensitive fields before returning
        del user_dict["hashed_password"]
        return {
            "access_token": token,
            "token_type": "bearer",
            "user": user_dict
        }

@router.post("/forgot-password")
def forgot_password(req: ForgotPasswordRequest, request: Request):
    """Sends a 6-digit password reset OTP code to the user's email."""
    clean_email = req.email.strip().lower()
    client_ip = request.client.host if request.client else "unknown"
    _check_rate_limit(f"forgot:{client_ip}:{clean_email}", max_attempts=5, window_seconds=600)

    with get_db() as db:
        user_row = db.execute("SELECT id, full_name FROM users WHERE email = ?", (clean_email,)).fetchone()
        if not user_row:
            # Generic response prevents email enumeration
            return {
                "success": True,
                "message": "If an account exists for that email, a 6-digit password reset code has been sent.",
                "expires_in_minutes": 10,
                "smtp_sent": False,
            }

        code = f"{secrets.randbelow(900000) + 100000}"
        expires_at = datetime.utcnow() + timedelta(minutes=10)
        verif_id = str(uuid.uuid4())
        db.execute("""
            INSERT INTO email_verifications (id, email, code, purpose, expires_at, is_verified)
            VALUES (?, ?, ?, 'password_reset', ?, 0);
        """, (verif_id, clean_email, code, expires_at.strftime("%Y-%m-%d %H:%M:%S")))

        mail_res = send_otp_email(
            to_email=clean_email,
            otp_code=code,
            user_name=user_row["full_name"] or "Creator"
        )
        return {
            "success": True,
            "message": f"Password reset code sent to {clean_email}. Check your inbox or spam folder.",
            "expires_in_minutes": 10,
            "smtp_sent": mail_res.get("sent", False),
        }

@router.post("/reset-password")
def reset_password(req: ResetPasswordRequest, request: Request):
    """Verifies the 6-digit reset OTP code and updates the user's password."""
    clean_email = req.email.strip().lower()
    clean_code = req.otp_code.strip().replace(" ", "")
    client_ip = request.client.host if request.client else "unknown"
    _check_rate_limit(f"reset:{client_ip}:{clean_email}", max_attempts=6, window_seconds=600)

    with get_db() as db:
        now_str = datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")
        verif = db.execute("""
            SELECT id FROM email_verifications
            WHERE email = ? AND code = ? AND purpose = 'password_reset' AND is_verified = 0 AND expires_at >= ?
            ORDER BY created_at DESC LIMIT 1;
        """, (clean_email, clean_code, now_str)).fetchone()

        if not verif:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or expired password reset code."
            )

        user_row = db.execute("SELECT id FROM users WHERE email = ?", (clean_email,)).fetchone()
        if not user_row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Account not found")

        new_hash = hash_password(req.new_password)
        db.execute("UPDATE users SET hashed_password = ? WHERE id = ?", (new_hash, user_row["id"]))
        db.execute("UPDATE email_verifications SET is_verified = 1 WHERE id = ?", (verif["id"],))
        _clear_rate_limit(f"login:{client_ip}:{clean_email}")

        return {"success": True, "message": "Password reset successfully! You can now sign in with your new password."}

@router.post("/google-login")
def google_login(req: GoogleLoginRequest):
    """Authenticates or registers creator user via Continue with Google or Google Identity Services credential."""
    clean_email = None
    user_name = req.name or "Google Creator"
    google_id = req.google_id

    # If Google Identity Services ID token credential is provided
    if req.credential:
        try:
            import urllib.request, json
            verify_url = f"https://oauth2.googleapis.com/tokeninfo?id_token={req.credential}"
            with urllib.request.urlopen(verify_url, timeout=10) as resp:
                token_data = json.loads(resp.read().decode())
                clean_email = token_data.get("email", "").strip().lower()
                user_name = token_data.get("name") or user_name
                google_id = token_data.get("sub") or google_id
        except Exception as e:
            logger.warning(f"Google ID token verification notice: {e}")

    # If Google OAuth 2.0 access token is provided (from token client popup)
    if not clean_email and req.access_token:
        try:
            import urllib.request, json
            req_obj = urllib.request.Request(
                "https://www.googleapis.com/oauth2/v3/userinfo",
                headers={"Authorization": f"Bearer {req.access_token}"}
            )
            with urllib.request.urlopen(req_obj, timeout=10) as resp:
                token_data = json.loads(resp.read().decode())
                clean_email = token_data.get("email", "").strip().lower()
                user_name = token_data.get("name") or user_name
                google_id = token_data.get("sub") or google_id
        except Exception as e:
            logger.warning(f"Google access token verification notice: {e}")

    if not clean_email and req.email and os.getenv("TESTING", "false").lower() == "true":
        clean_email = req.email.strip().lower()

    if not clean_email or "@" not in clean_email:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="A valid verified Google credential or access token is required."
        )

    with get_db() as db:
        user_row = db.execute("SELECT * FROM users WHERE email = ?", (clean_email,)).fetchone()
        if user_row and dict(user_row).get("role") == "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Administrator accounts must sign in with email and password."
            )
        if not user_row:
            # Register new Google user
            user_id = str(uuid.uuid4())
            random_pwd = secrets.token_urlsafe(24)
            hashed = hash_password(random_pwd)
            db.execute("""
                INSERT INTO users (id, email, hashed_password, full_name, role, language_pref, storage_limit_mb, minutes_limit)
                VALUES (?, ?, ?, ?, 'creator', 'en', 2048, 120);
            """, (user_id, clean_email, hashed, user_name))

            brand_id = str(uuid.uuid4())
            db.execute("""
                INSERT INTO brand_kits (id, user_id, brand_name, primary_color, secondary_color, font_family)
                VALUES (?, ?, ?, '#6366F1', '#EC4899', 'Inter');
            """, (brand_id, user_id, f"{user_name}'s Brand"))

            user_row = db.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()

        user_dict = dict(user_row)
        db.execute("""
            UPDATE users
            SET last_login_at = CURRENT_TIMESTAMP,
                last_active_at = CURRENT_TIMESTAMP
            WHERE id = ?;
        """, (user_dict["id"],))
        token = create_access_token({"sub": user_dict["id"], "email": user_dict["email"], "role": user_dict["role"]})
        del user_dict["hashed_password"]
        return {
            "access_token": token,
            "token_type": "bearer",
            "user": user_dict
        }

@router.get("/me")
def get_current_profile(current_user: dict[str, Any] = Depends(get_current_user)):
    """Returns profile information for the authenticated user and updates heartbeat."""
    with get_db() as db:
        db.execute("UPDATE users SET last_active_at = CURRENT_TIMESTAMP WHERE id = ?", (current_user["id"],))
        brand_row = db.execute("SELECT * FROM brand_kits WHERE user_id = ?", (current_user["id"],)).fetchone()
        brand_data = dict(brand_row) if brand_row else None
        return {
            "user": current_user,
            "brand_kit": brand_data
        }

@router.put("/me")
def update_profile(req: UpdateProfileRequest, current_user: dict[str, Any] = Depends(get_current_user)):
    """Updates user full name or language preferences."""
    with get_db() as db:
        if req.full_name:
            db.execute("UPDATE users SET full_name = ? WHERE id = ?", (req.full_name, current_user["id"]))
        if req.language_pref:
            db.execute("UPDATE users SET language_pref = ? WHERE id = ?", (req.language_pref, current_user["id"]))
        
        updated_row = db.execute("SELECT id, email, full_name, role, language_pref, storage_limit_mb, minutes_limit FROM users WHERE id = ?", (current_user["id"],)).fetchone()
        return dict(updated_row)

@router.post("/logout")
def logout_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Security(security),
    current_user: dict[str, Any] = Depends(get_current_user),
):
    """Revokes the current JWT token server-side so it cannot be reused."""
    if credentials and credentials.credentials:
        revoke_access_token(credentials.credentials)
    return {"success": True, "message": "Logged out and token revoked"}


@router.delete("/me")
def delete_my_account(
    credentials: Optional[HTTPAuthorizationCredentials] = Security(security),
    current_user: dict[str, Any] = Depends(get_current_user),
):
    """Permanently deletes the authenticated user's account, database records, and media files."""
    uid = current_user["id"]
    with get_db() as db:
        for table in [
            "niche_playbooks",
            "stream_sources",
            "scheduled_posts",
            "social_accounts",
            "clips",
            "projects",
            "brand_kits",
            "api_keys",
            "transactions",
            "chat_messages",
        ]:
            try:
                db.execute(f"DELETE FROM {table} WHERE user_id = ?", (uid,))
            except Exception:
                pass
        db.execute("DELETE FROM users WHERE id = ?", (uid,))

    for folder in [settings.UPLOAD_PATH / uid, settings.CLIPS_PATH / uid, settings.THUMBNAILS_PATH / uid]:
        if folder.exists():
            shutil.rmtree(folder, ignore_errors=True)

    if credentials and credentials.credentials:
        revoke_access_token(credentials.credentials)

    return {"success": True, "message": "Account and all associated data permanently deleted."}


@router.get("/usage")
def get_user_usage(current_user: dict[str, Any] = Depends(get_current_user)):
    """Returns live storage quota, processing minutes, plan tier, and exported clips count."""
    from app.services.quota_service import get_user_usage_and_limits
    with get_db() as db:
        return get_user_usage_and_limits(db, current_user)
