"""
ClipForge AI - Token Encryption Helper
Encrypts and decrypts OAuth access/refresh tokens at rest using authenticated
symmetric encryption (SHA-256 CTR + HMAC-SHA256) with zero external dependencies.
"""

import base64
import hashlib
import hmac
import os
import secrets
from app.config import settings

_PREFIX = "enc:v1:"


def _derive_keys() -> tuple[bytes, bytes]:
    master = (os.getenv("TOKEN_ENCRYPTION_KEY") or settings.JWT_SECRET).encode("utf-8")
    enc_key = hashlib.sha256(master + b"|clipforge-enc-key").digest()
    mac_key = hashlib.sha256(master + b"|clipforge-mac-key").digest()
    return enc_key, mac_key


def _keystream(enc_key: bytes, nonce: bytes, length: int) -> bytes:
    out = bytearray()
    counter = 0
    while len(out) < length:
        block = hashlib.sha256(enc_key + nonce + counter.to_bytes(4, "big")).digest()
        out.extend(block)
        counter += 1
    return bytes(out[:length])


def encrypt_token(plaintext: str) -> str:
    """Encrypts a token string for secure storage at rest."""
    if not plaintext:
        return ""
    if plaintext.startswith(_PREFIX):
        return plaintext
    enc_key, mac_key = _derive_keys()
    nonce = secrets.token_bytes(16)
    pt_bytes = plaintext.encode("utf-8")
    ks = _keystream(enc_key, nonce, len(pt_bytes))
    ct_bytes = bytes(a ^ b for a, b in zip(pt_bytes, ks))
    tag = hmac.new(mac_key, nonce + ct_bytes, hashlib.sha256).digest()
    payload = base64.urlsafe_b64encode(nonce + ct_bytes + tag).decode("ascii")
    return f"{_PREFIX}{payload}"


def decrypt_token(stored: str) -> str:
    """Decrypts a stored token; passes through legacy plaintext tokens safely."""
    if not stored:
        return ""
    if not stored.startswith(_PREFIX):
        return stored
    raw = base64.urlsafe_b64decode(stored[len(_PREFIX):].encode("ascii"))
    if len(raw) < 48:
        raise ValueError("Corrupted encrypted token payload.")
    nonce = raw[:16]
    tag = raw[-32:]
    ct_bytes = raw[16:-32]
    enc_key, mac_key = _derive_keys()
    expected_tag = hmac.new(mac_key, nonce + ct_bytes, hashlib.sha256).digest()
    if not hmac.compare_digest(tag, expected_tag):
        raise ValueError("Token integrity check failed.")
    ks = _keystream(enc_key, nonce, len(ct_bytes))
    pt_bytes = bytes(a ^ b for a, b in zip(ct_bytes, ks))
    return pt_bytes.decode("utf-8")
