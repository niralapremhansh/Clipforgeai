"""
ClipForge AI - Main FastAPI Application
Assembles routers, database lifecycle, CORS policies, static file mounts,
and persistent background scheduler.
"""

import sys
from pathlib import Path

# Ensure 'backend' directory is in sys.path so 'app.*' imports resolve regardless of launch working directory
_BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

import logging
from contextlib import asynccontextmanager
from fastapi import Depends, FastAPI, HTTPException, Query, Request, Security, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse
from fastapi.security import HTTPAuthorizationCredentials
from app.auth import decode_access_token, get_db, security
from app.config import settings
from app.database import init_db
from app.routers import (
    admin,
    analytics,
    assistant,
    auth,
    brand_kit,
    chat,
    clips,
    instagram,
    mcp,
    niches,
    payments,
    projects,
    render,
    social,
    storage,
    streams,
    system,
    thumbnails,
    transcription,
    workspaces,
)
from app.services.scheduler import start_scheduler, stop_scheduler

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("clipforge.app")

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan: database initialization and scheduler management."""
    import os
    logger.info("Initializing ClipForge AI database...")
    init_db()
    if os.getenv("TESTING", "false").lower() != "true":
        try:
            with get_db() as _db:
                _db.execute(
                    "UPDATE projects SET status = 'ready', error_message = 'Transcription interrupted by server restart. Click Start Transcription to retry.' WHERE status = 'transcribing'"
                )
        except Exception:
            pass
        logger.info("Starting background scheduler...")
        start_scheduler()
        # Pre-warm Whisper ASR model in background thread to eliminate first-request latency
        import threading
        def _prewarm_whisper():
            try:
                from app.services.transcription import get_whisper_model
                logger.info("Pre-warming Whisper ASR model on GPU/CPU...")
                get_whisper_model()
                logger.info("Whisper ASR model pre-warmed successfully and cached in memory.")
            except Exception as e:
                logger.warning(f"Whisper model pre-warm skipped or deferred: {e}")
        threading.Thread(target=_prewarm_whisper, daemon=True, name="whisper-prewarm").start()
    yield
    if os.getenv("TESTING", "false").lower() != "true":
        logger.info("Stopping background scheduler...")
        stop_scheduler()

_is_prod = settings.ENVIRONMENT.lower() == "production"
app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Scalable, Cost-Effective AI Video Clipping & Content Repurposing SaaS inspired by ScaleReach.ai",
    docs_url=None if _is_prod else "/docs",
    redoc_url=None if _is_prod else "/redoc",
    openapi_url=None if _is_prod else "/openapi.json",
    lifespan=lifespan
)

# CORS Policy (explicit allowed origins only — never '*' with allow_credentials=True)
import os as _os
_extra_origins = [o.strip() for o in _os.getenv("ALLOWED_ORIGINS", "").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5000",
        "http://127.0.0.1:5000",
        *_extra_origins,
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Range"],
)

# Security Headers Middleware
@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; img-src 'self' data: https:; "
        "style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; frame-ancestors 'none'"
    )
    if _is_prod or request.url.scheme == "https":
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    if request.url.path.startswith("/api/auth/") or request.url.path.startswith("/api/admin/"):
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate"

    # Security Audit File Logging for Admin endpoints and Auth/RBAC rejections
    path = request.url.path
    if path.startswith("/api/admin/") or (path.startswith("/api/auth/") and response.status_code in (401, 403, 429)):
        try:
            from app.services.admin_service import write_security_log
            client_ip = request.client.host if request.client else "127.0.0.1"
            actor = "anonymous"
            auth_hdr = request.headers.get("authorization") or ""
            if auth_hdr.lower().startswith("bearer "):
                try:
                    actor = decode_access_token(auth_hdr.split(" ", 1)[1]).get("email") or "token_user"
                except Exception:
                    actor = "invalid_token"
            sec_status = "BLOCKED" if response.status_code in (401, 403, 429) else "OK"
            write_security_log(
                event=f"{request.method} {path}",
                actor_email=actor,
                status=f"{sec_status}_{response.status_code}",
                ip_address=client_ip,
                details=f"HTTP {response.status_code} on {request.method} {path}",
                resource_type="http_security",
            )
        except Exception:
            pass
    return response

# Global Exception Handler
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled server error on {request.method} {request.url.path}: {exc}", exc_info=True)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "Internal server error. Diagnostic details logged safely."}
    )

# Protected Media Storage (enforces JWT auth + owner/admin check to prevent IDOR)
@app.get("/storage/{bucket}/{owner_id}/{filename}")
def serve_protected_media(
    bucket: str,
    owner_id: str,
    filename: str,
    request: Request,
    token: str | None = Query(None),
    credentials: HTTPAuthorizationCredentials | None = Security(security),
):
    if bucket not in ("uploads", "clips"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")

    raw_token = (
        (credentials.credentials if credentials else None)
        or token
        or request.cookies.get("clipforge_token")
    )
    if not raw_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")

    payload = decode_access_token(raw_token)
    caller_id = payload.get("sub")
    caller_role = payload.get("role")
    if caller_id != owner_id and caller_role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    base_dir = settings.UPLOAD_PATH if bucket == "uploads" else settings.CLIPS_PATH
    owner_dir = (base_dir / owner_id).resolve()
    target_path = (owner_dir / Path(filename).name).resolve()
    if not str(target_path).startswith(str(owner_dir)) or not target_path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Media file not found")

    return FileResponse(str(target_path))

# Register API Routers
app.include_router(auth.router, prefix=settings.API_PREFIX)
app.include_router(projects.router, prefix=settings.API_PREFIX)
app.include_router(transcription.router, prefix=settings.API_PREFIX)
app.include_router(clips.router, prefix=settings.API_PREFIX)
app.include_router(render.router, prefix=settings.API_PREFIX)
app.include_router(assistant.router, prefix=settings.API_PREFIX)
app.include_router(thumbnails.router, prefix=settings.API_PREFIX)
app.include_router(social.router, prefix=settings.API_PREFIX)
app.include_router(instagram.router, prefix=settings.API_PREFIX)
app.include_router(niches.router, prefix=settings.API_PREFIX)
app.include_router(streams.router, prefix=settings.API_PREFIX)
app.include_router(system.router, prefix=settings.API_PREFIX)
app.include_router(brand_kit.router, prefix=settings.API_PREFIX)
app.include_router(payments.router, prefix=settings.API_PREFIX)
app.include_router(storage.router, prefix=settings.API_PREFIX)
app.include_router(analytics.router, prefix=settings.API_PREFIX)
app.include_router(admin.router, prefix=settings.API_PREFIX)
app.include_router(workspaces.router, prefix=settings.API_PREFIX)
app.include_router(mcp.router, prefix=settings.API_PREFIX)
app.include_router(chat.router, prefix=settings.API_PREFIX)

@app.get("/auth/youtube/callback")
def legacy_youtube_callback(code: str, state: str):
    """Direct alias for Google OAuth redirect URI (http://localhost:5000/auth/youtube/callback)."""
    from app.routers.social import handle_youtube_oauth_callback
    return handle_youtube_oauth_callback(code=code, state=state)

@app.get("/")
def root_index():
    return {
        "app": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "status": "online",
        "documentation": "/docs",
        "message": "ClipForge AI video processing backend is active."
    }

@app.get("/privacy", response_class=HTMLResponse)
@app.get("/privacy-policy", response_class=HTMLResponse)
def privacy_policy_page():
    """Publicly accessible Privacy Policy page for Meta App Dashboard and Google OAuth verification."""
    return HTMLResponse(content="""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Privacy Policy - ClipForge AI</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #020617; color: #cbd5e1; margin: 0; padding: 40px 20px; line-height: 1.7; }
    .container { max-width: 820px; margin: 0 auto; background: #0f172a; border: 1px solid #1e293b; border-radius: 16px; padding: 36px; }
    h1 { color: #ffffff; margin-top: 0; font-size: 28px; }
    h2 { color: #ffffff; font-size: 18px; margin-top: 26px; }
    a { color: #818cf8; }
    code { color: #f9a8d4; background: #1e293b; padding: 2px 6px; border-radius: 4px; }
    .meta { color: #94a3b8; font-size: 13px; margin-bottom: 20px; }
  </style>
</head>
<body>
  <div class="container">
    <h1>Privacy Policy &mdash; ClipForge AI</h1>
    <p class="meta">Effective Date: November 29, 2026</p>
    <p>ClipForge AI ("we", "our", or "us") respects your privacy. This Privacy Policy describes how we collect, use, store, and protect your data when you use ClipForge AI, including our integrations with Meta (Instagram) and Google (YouTube).</p>

    <h2>1. Information We Collect</h2>
    <ul>
      <li><strong>Account Details:</strong> Full name, email address, hashed password, and preferences provided during registration or Google Sign-In.</li>
      <li><strong>Uploaded Media:</strong> Videos, audio tracks, transcripts, and rendered clips created in your ClipForge AI workspace.</li>
      <li><strong>Connected Social Accounts (Instagram &amp; YouTube):</strong> When you authorize Instagram via Meta Unified Login or YouTube via Google OAuth 2.0, we store your account ID, username/channel name, profile picture URL, and encrypted OAuth tokens.</li>
    </ul>

    <h2>2. How We Use Your Data</h2>
    <ul>
      <li>To process your videos, generate captions/clips, and publish or schedule Reels and Shorts exclusively at your request.</li>
      <li>To authenticate your account and prevent unauthorized access.</li>
    </ul>

    <h2>3. Meta / Instagram API &amp; Unified Login</h2>
    <p>ClipForge AI uses Meta's official Unified Login with permissions limited to <code>instagram_basic</code> and <code>instagram_content_publish</code>. We only access your Instagram Professional account profile to display connection status and publish Reels you explicitly trigger or schedule. We never sell or share your Instagram data with third parties.</p>

    <h2>4. Google &amp; YouTube API Services</h2>
    <p>ClipForge AI's use of information received from Google APIs adheres to the <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">Google API Services User Data Policy</a>, including the Limited Use requirements.</p>

    <h2>5. No AI Training on User Media</h2>
    <p>Your uploaded videos, audio, and generated clips are never sold or used to train public or third-party AI models.</p>

    <h2>6. Security &amp; Encryption</h2>
    <p>Passwords are hashed with bcrypt. All OAuth access and refresh tokens are encrypted at rest using authenticated encryption and are never exposed in logs or frontend responses.</p>

    <h2>7. Data Retention &amp; Deletion</h2>
    <ul>
      <li><strong>Disconnect Account:</strong> Click "Disconnect Instagram" or disconnect YouTube in <em>Dashboard &rarr; Social Channels</em> to immediately revoke and delete stored tokens.</li>
      <li><strong>Delete Media:</strong> Deleting a project or clip permanently removes its database records and video files from storage.</li>
      <li><strong>Account Deletion Request:</strong> Email <a href="mailto:support@clipforge.ai">support@clipforge.ai</a> to request full deletion of your account and data.</li>
    </ul>

    <h2>8. Contact</h2>
    <p>Questions or privacy requests: <a href="mailto:support@clipforge.ai">support@clipforge.ai</a></p>
  </div>
</body>
</html>""")


@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "environment": settings.ENVIRONMENT,
        "model_size": settings.WHISPER_MODEL_SIZE,
        "device": settings.WHISPER_DEVICE
    }
