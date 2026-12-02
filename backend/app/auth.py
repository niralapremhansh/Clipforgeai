"""
ClipForge AI - Authentication & Authorization
Cryptographic password hashing (PBKDF2-HMAC-SHA256 with random salt),
JWT session management, and role-based security dependencies.
"""

import hashlib
import hmac
import os
import json
import base64
import secrets
import time
from typing import Any, Optional
from fastapi import Depends, HTTPException, Security, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from app.config import settings
from app.database import get_db, row_to_dict

security = HTTPBearer(auto_error=False)

def hash_password(password: str) -> str:
    """Hashes a password with PBKDF2-HMAC-SHA256 using a cryptographically secure 16-byte salt."""
    salt = os.urandom(16)
    iterations = 20_000
    derived = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations)
    return f"{salt.hex()}:{derived.hex()}"

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verifies a plain password against the stored salt:hash string."""
    try:
        salt_hex, hash_hex = hashed_password.split(":")
        salt = bytes.fromhex(salt_hex)
        iterations = 20_000
        derived = hashlib.pbkdf2_hmac("sha256", plain_password.encode("utf-8"), salt, iterations)
        return hmac.compare_digest(derived.hex(), hash_hex)
    except Exception:
        return False

def create_access_token(data: dict[str, Any], expires_delta_minutes: Optional[int] = None) -> str:
    """Creates a signed HMAC-SHA256 JWT access token."""
    to_encode = data.copy()
    expire_minutes = expires_delta_minutes or settings.ACCESS_TOKEN_EXPIRE_MINUTES
    exp = int(time.time()) + (expire_minutes * 60)
    to_encode["exp"] = exp
    to_encode["iat"] = int(time.time())
    to_encode["jti"] = secrets.token_hex(8)

    header = {"alg": "HS256", "typ": "JWT"}
    header_b64 = base64.urlsafe_b64encode(json.dumps(header).encode()).rstrip(b"=").decode()
    payload_b64 = base64.urlsafe_b64encode(json.dumps(to_encode).encode()).rstrip(b"=").decode()
    signature_base = f"{header_b64}.{payload_b64}".encode()
    signature = hmac.new(settings.JWT_SECRET.encode(), signature_base, hashlib.sha256).digest()
    sig_b64 = base64.urlsafe_b64encode(signature).rstrip(b"=").decode()
    return f"{header_b64}.{payload_b64}.{sig_b64}"

def _token_sha256(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def revoke_access_token(token: str, expires_at: int | None = None) -> None:
    """Persists a revoked token hash so logged-out JWTs cannot be reused."""
    exp_val = int(expires_at or (time.time() + settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60))
    with get_db() as db:
        db.execute(
            "INSERT OR REPLACE INTO revoked_tokens (token_hash, expires_at) VALUES (?, ?)",
            (_token_sha256(token), exp_val),
        )


def decode_access_token(token: str) -> dict[str, Any]:
    """Decodes and validates the signature, algorithm, revocation, and expiration of an access token."""
    try:
        parts = token.split(".")
        if len(parts) == 3:
            header_b64, payload_b64, sig_b64 = parts
            header_padding = b"=" * (-len(header_b64) % 4)
            header = json.loads(base64.urlsafe_b64decode(header_b64.encode() + header_padding).decode())
            if not isinstance(header, dict) or header.get("alg") != "HS256":
                raise ValueError("Unsupported or 'none' JWT algorithm")
            signature_base = f"{header_b64}.{payload_b64}".encode()
            expected_sig = hmac.new(settings.JWT_SECRET.encode(), signature_base, hashlib.sha256).digest()
            sig_padding = b"=" * (-len(sig_b64) % 4)
            received_sig = base64.urlsafe_b64decode((sig_b64.encode() + sig_padding))
            if not hmac.compare_digest(expected_sig, received_sig):
                raise ValueError("Invalid signature")
        elif len(parts) == 2:
            payload_b64, sig_b64 = parts
            signature_base = payload_b64.encode()
            expected_sig = hmac.new(settings.JWT_SECRET.encode(), signature_base, hashlib.sha256).digest()
            sig_padding = b"=" * (-len(sig_b64) % 4)
            received_sig = base64.urlsafe_b64decode((sig_b64.encode() + sig_padding))
            if not hmac.compare_digest(expected_sig, received_sig):
                raise ValueError("Invalid signature")
        else:
            raise ValueError("Malformed token")
        
        payload_padding = b"=" * (-len(payload_b64) % 4)
        payload_bytes = base64.urlsafe_b64decode(payload_b64.encode() + payload_padding)
        payload = json.loads(payload_bytes.decode())
        
        exp = payload.get("exp", 0)
        # Handle exp in milliseconds or seconds
        exp_sec = exp / 1000.0 if exp > 10000000000 else exp
        if exp_sec and exp_sec < time.time():
            raise ValueError("Token expired")

        with get_db() as db:
            revoked = db.execute(
                "SELECT 1 FROM revoked_tokens WHERE token_hash = ?",
                (_token_sha256(token),),
            ).fetchone()
            if revoked:
                raise ValueError("Token has been revoked")
            
        return payload
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid or expired credentials: {str(e)}",
            headers={"WWW-Authenticate": "Bearer"},
        )

def get_current_user(credentials: Optional[HTTPAuthorizationCredentials] = Security(security)) -> dict[str, Any]:
    """FastAPI dependency to extract and verify the current authenticated user."""
    if not credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token required",
            headers={"WWW-Authenticate": "Bearer"},
        )
    token = credentials.credentials
    payload = decode_access_token(token)
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token subject")
    
    with get_db() as db:
        user_row = db.execute("SELECT id, email, full_name, role, subscription_tier, language_pref, storage_limit_mb, minutes_limit FROM users WHERE id = ?", (user_id,)).fetchone()
        if not user_row:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User account not found")
        return dict(user_row)

def get_optional_current_user(credentials: Optional[HTTPAuthorizationCredentials] = Security(security)) -> Optional[dict[str, Any]]:
    """Extracts current user if valid Bearer token is provided, otherwise returns None without raising 401."""
    if not credentials:
        return None
    try:
        token = credentials.credentials
        payload = decode_access_token(token)
        user_id = payload.get("sub")
        if not user_id:
            return None
        with get_db() as db:
            user_row = db.execute(
                "SELECT id, email, full_name, role, language_pref, storage_limit_mb, minutes_limit FROM users WHERE id = ?",
                (user_id,)
            ).fetchone()
            return dict(user_row) if user_row else None
    except Exception:
        return None

def get_current_admin(current_user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    """Dependency verifying that the caller has admin permissions."""
    if current_user.get("role") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator access required for this action",
        )
    return current_user
