"""
ClipForge AI - One-Click Instagram OAuth Router (Meta Unified Login / Facebook Login for Business)
Implements:
- GET  /api/instagram/connect
- GET  /api/instagram/callback
- GET  /api/instagram/status
- POST /api/instagram/disconnect
"""

import logging
import secrets
import urllib.parse
import uuid
from datetime import datetime, timedelta
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import RedirectResponse

from app.auth import get_current_user
from app.config import settings
from app.database import get_db
from app.services.instagram_publisher import (
    build_unified_login_url,
    discover_instagram_professional_account,
    exchange_code_for_meta_token,
    verify_instagram_credentials,
)
from app.services.token_crypto import decrypt_token, encrypt_token

logger = logging.getLogger("clipforge.instagram_oauth")

router = APIRouter(prefix="/instagram", tags=["Instagram OAuth"])

FRONTEND_SOCIAL_URL = f"{settings.FRONTEND_URL.rstrip('/')}/dashboard/social"


def _is_meta_configured() -> tuple[bool, Optional[str]]:
    if not settings.META_APP_ID or not settings.META_APP_SECRET:
        return False, "Meta App ID and App Secret (META_APP_ID / META_APP_SECRET) are not configured in backend/.env."
    if not settings.META_CONFIG_ID:
        return False, (
            "Meta Unified Login Configuration ID (META_CONFIG_ID) is missing in backend/.env. "
            "Create a Facebook Login for Business configuration in Meta App Dashboard and set META_CONFIG_ID."
        )
    if not settings.META_REDIRECT_URI or not settings.META_REDIRECT_URI.startswith("https://"):
        return False, "META_REDIRECT_URI must be a valid HTTPS URL registered in your Meta App Dashboard."
    return True, None


@router.get("/connect")
def initiate_instagram_oauth(current_user: dict[str, Any] = Depends(get_current_user)):
    """
    Initiates Meta Unified Login OAuth flow for the logged-in ClipForge user.
    Generates and stores a cryptographically random CSRF state token bound to the user.
    """
    configured, err_msg = _is_meta_configured()
    if not configured:
        return {
            "configured": False,
            "auth_url": None,
            "message": err_msg,
        }

    state = secrets.token_urlsafe(32)
    expires_at = (datetime.utcnow() + timedelta(minutes=10)).strftime("%Y-%m-%d %H:%M:%S")

    with get_db() as db:
        # Clean up expired states for this user
        db.execute(
            "DELETE FROM oauth_states WHERE user_id = ? AND platform = 'instagram' AND expires_at < ?",
            (current_user["id"], datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")),
        )
        db.execute(
            """
            INSERT INTO oauth_states (state, user_id, platform, expires_at, used)
            VALUES (?, ?, 'instagram', ?, 0);
            """,
            (state, current_user["id"], expires_at),
        )

    auth_url = build_unified_login_url(state)
    return {
        "configured": True,
        "auth_url": auth_url,
    }


@router.get("/callback")
def handle_instagram_callback(
    code: Optional[str] = Query(None),
    state: Optional[str] = Query(None),
    error: Optional[str] = Query(None),
    error_reason: Optional[str] = Query(None),
    error_description: Optional[str] = Query(None),
):
    """
    Handles Meta Unified Login OAuth callback:
    1. Validates CSRF state and user binding
    2. Exchanges code for token server-side
    3. Discovers authorized Instagram Professional account
    4. Stores encrypted token linked to the ClipForge user
    5. Redirects back to ClipForge dashboard
    """
    if error:
        reason = error_description or error_reason or error
        logger.warning(f"Meta OAuth returned error: {error}")
        return RedirectResponse(
            url=f"{FRONTEND_SOCIAL_URL}?instagram_error={urllib.parse.quote(str(reason))}",
            status_code=303,
        )

    if not code or not state:
        return RedirectResponse(
            url=f"{FRONTEND_SOCIAL_URL}?instagram_error={urllib.parse.quote('Missing authorization code or state parameter.')}",
            status_code=303,
        )

    now_str = datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")
    user_id: Optional[str] = None

    with get_db() as db:
        state_row = db.execute(
            """
            SELECT state, user_id, platform, expires_at, used
            FROM oauth_states
            WHERE state = ? AND platform = 'instagram';
            """,
            (state,),
        ).fetchone()

        if not state_row:
            return RedirectResponse(
                url=f"{FRONTEND_SOCIAL_URL}?instagram_error={urllib.parse.quote('Invalid OAuth state. Please try connecting again.')}",
                status_code=303,
            )

        if state_row["used"] or state_row["expires_at"] < now_str:
            return RedirectResponse(
                url=f"{FRONTEND_SOCIAL_URL}?instagram_error={urllib.parse.quote('OAuth session expired. Please try connecting again.')}",
                status_code=303,
            )

        # Mark state used immediately to prevent replay
        db.execute("UPDATE oauth_states SET used = 1 WHERE state = ?", (state,))
        user_id = state_row["user_id"]

        user_row = db.execute("SELECT id, status FROM users WHERE id = ?", (user_id,)).fetchone()
        if not user_row or user_row["status"] == "suspended":
            return RedirectResponse(
                url=f"{FRONTEND_SOCIAL_URL}?instagram_error={urllib.parse.quote('ClipForge user account is invalid or inactive.')}",
                status_code=303,
            )

    try:
        token_data = exchange_code_for_meta_token(code)
        raw_token = token_data["access_token"]
        expires_in = token_data.get("expires_in")
        token_expires_at = (
            (datetime.utcnow() + timedelta(seconds=int(expires_in))).strftime("%Y-%m-%d %H:%M:%S")
            if expires_in
            else None
        )

        ig_info = discover_instagram_professional_account(raw_token)
        ig_user_id = ig_info["instagram_user_id"]
        username = ig_info["username"]
        profile_pic = ig_info.get("profile_picture_url")
        account_type = ig_info.get("account_type", "PROFESSIONAL")

        encrypted_token = encrypt_token(raw_token)
        display_handle = f"@{username}"

        with get_db() as db:
            existing = db.execute(
                """
                SELECT id FROM social_accounts
                WHERE user_id = ? AND platform = 'instagram'
                ORDER BY created_at DESC LIMIT 1;
                """,
                (user_id,),
            ).fetchone()

            if existing:
                db.execute(
                    """
                    UPDATE social_accounts
                    SET account_name = ?,
                        channel_id = ?,
                        access_token = ?,
                        token_expires_at = ?,
                        profile_picture_url = ?,
                        account_type = ?,
                        is_connected = 1
                    WHERE id = ? AND user_id = ?;
                    """,
                    (
                        display_handle,
                        ig_user_id,
                        encrypted_token,
                        token_expires_at,
                        profile_pic,
                        account_type,
                        existing["id"],
                        user_id,
                    ),
                )
            else:
                account_id = str(uuid.uuid4())
                db.execute(
                    """
                    INSERT INTO social_accounts (
                        id, user_id, platform, account_name, channel_id,
                        access_token, token_expires_at, profile_picture_url,
                        account_type, is_connected
                    ) VALUES (?, ?, 'instagram', ?, ?, ?, ?, ?, ?, 1);
                    """,
                    (
                        account_id,
                        user_id,
                        display_handle,
                        ig_user_id,
                        encrypted_token,
                        token_expires_at,
                        profile_pic,
                        account_type,
                    ),
                )

        logger.info(f"Connected Instagram Professional account {display_handle} for user {user_id}")
        return RedirectResponse(url=f"{FRONTEND_SOCIAL_URL}?connected=instagram", status_code=303)

    except Exception as e:
        logger.error(f"Instagram OAuth callback failed for user {user_id}: {e}")
        return RedirectResponse(
            url=f"{FRONTEND_SOCIAL_URL}?instagram_error={urllib.parse.quote(str(e))}",
            status_code=303,
        )


@router.get("/status")
def get_instagram_connection_status(
    verify: bool = Query(False),
    current_user: dict[str, Any] = Depends(get_current_user),
):
    """
    Returns the Instagram connection status for the authenticated ClipForge user.
    Never exposes access tokens or Meta App Secret.
    """
    configured, config_msg = _is_meta_configured()

    with get_db() as db:
        row = db.execute(
            """
            SELECT id, account_name, channel_id, access_token, token_expires_at,
                   profile_picture_url, account_type, is_connected, created_at
            FROM social_accounts
            WHERE user_id = ? AND platform = 'instagram' AND is_connected = 1
            ORDER BY created_at DESC LIMIT 1;
            """,
            (current_user["id"],),
        ).fetchone()

        if not row:
            return {
                "configured": configured,
                "configuration_message": config_msg,
                "connected": False,
                "account": None,
            }

        # Check local expiration timestamp
        if row["token_expires_at"]:
            now_str = datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")
            if row["token_expires_at"] < now_str:
                db.execute(
                    "UPDATE social_accounts SET is_connected = 0 WHERE id = ? AND user_id = ?",
                    (row["id"], current_user["id"]),
                )
                return {
                    "configured": configured,
                    "configuration_message": config_msg,
                    "connected": False,
                    "token_expired": True,
                    "error": "Your Instagram authorization has expired. Please reconnect your Instagram account.",
                    "account": None,
                }

        # Optional live token check against Meta Graph API
        if verify and row["access_token"]:
            try:
                plain_token = decrypt_token(row["access_token"])
                live = verify_instagram_credentials(plain_token, row["channel_id"])
                if live.get("profile_picture_url") and live["profile_picture_url"] != row["profile_picture_url"]:
                    db.execute(
                        "UPDATE social_accounts SET profile_picture_url = ? WHERE id = ?",
                        (live["profile_picture_url"], row["id"]),
                    )
            except Exception as e:
                logger.warning(f"Instagram token verification failed for user {current_user['id']}: {e}")
                db.execute(
                    "UPDATE social_accounts SET is_connected = 0 WHERE id = ? AND user_id = ?",
                    (row["id"], current_user["id"]),
                )
                return {
                    "configured": configured,
                    "configuration_message": config_msg,
                    "connected": False,
                    "token_expired": True,
                    "error": "Instagram access token is invalid or revoked. Please reconnect.",
                    "account": None,
                }

        return {
            "configured": configured,
            "configuration_message": config_msg,
            "connected": True,
            "account": {
                "id": row["id"],
                "username": row["account_name"],
                "instagram_user_id": row["channel_id"],
                "profile_picture_url": row["profile_picture_url"],
                "account_type": row["account_type"] or "PROFESSIONAL",
                "connected_at": row["created_at"],
            },
        }


@router.post("/disconnect")
def disconnect_instagram_account(current_user: dict[str, Any] = Depends(get_current_user)):
    """Disconnects and removes the authenticated user's Instagram account and stored token."""
    with get_db() as db:
        db.execute(
            "DELETE FROM social_accounts WHERE user_id = ? AND platform = 'instagram'",
            (current_user["id"],),
        )
    return {
        "success": True,
        "message": "Instagram account disconnected successfully.",
    }
