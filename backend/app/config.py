"""
ClipForge AI - Configuration Settings
Handles environment variables, storage paths, AI model sizes, and security credentials.
"""

import os
from pathlib import Path
from pydantic import BaseModel
from dotenv import load_dotenv

# Explicitly load .env file from backend directory and workspace root
_ENV_PATH = Path(__file__).resolve().parent.parent / ".env"
if _ENV_PATH.exists():
    load_dotenv(dotenv_path=_ENV_PATH, override=True)
load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent
WORKSPACE_ROOT = BASE_DIR.parent
_VOLUME_MOUNT = os.getenv("RAILWAY_VOLUME_MOUNT_PATH", "").strip()
DATA_DIR = Path(_VOLUME_MOUNT) if _VOLUME_MOUNT else (BASE_DIR / "data")
STORAGE_DIR = Path(os.getenv("STORAGE_DIR", str(DATA_DIR / "storage" if _VOLUME_MOUNT else BASE_DIR / "storage")))
UPLOAD_DIR = STORAGE_DIR / "uploads"
CLIPS_DIR = STORAGE_DIR / "clips"
THUMBNAILS_DIR = STORAGE_DIR / "thumbnails"
FONTS_DIR = STORAGE_DIR / "fonts"

for directory in [STORAGE_DIR, UPLOAD_DIR, CLIPS_DIR, THUMBNAILS_DIR, FONTS_DIR, DATA_DIR]:
    directory.mkdir(parents=True, exist_ok=True)

def get_default_whisper_device() -> str:
    """Auto-detects CUDA GPU availability; falls back to multi-core CPU."""
    env_val = os.getenv("WHISPER_DEVICE")
    if env_val:
        return env_val.lower()
    try:
        import ctranslate2
        if ctranslate2.get_cuda_device_count() > 0:
            return "cuda"
    except Exception:
        pass
    return "cpu"

def get_default_whisper_compute_type(device: str) -> str:
    """Selects highest efficiency compute type for target hardware."""
    env_val = os.getenv("WHISPER_COMPUTE_TYPE")
    if env_val:
        return env_val.lower()
    if device == "cuda":
        try:
            import ctranslate2
            cuda_types = ctranslate2.get_supported_compute_types("cuda")
            if "float16" in cuda_types:
                return "float16"
            elif "int8_float16" in cuda_types:
                return "int8_float16"
            elif "int8" in cuda_types:
                return "int8"
        except Exception:
            return "float16"
    return "int8"

class Settings(BaseModel):
    PROJECT_NAME: str = "ClipForge AI"
    VERSION: str = "1.0.0"
    API_PREFIX: str = "/api"
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    
    # Security
    JWT_SECRET: str = os.getenv("JWT_SECRET", "clipforge-secure-dev-secret-key-32-chars-min-98124")
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    FRONTEND_URL: str = os.getenv("FRONTEND_URL", "http://localhost:3000")
    
    # Database
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL", 
        f"sqlite:///{DATA_DIR / 'clipforge.db'}"
    )
    
    # Upload limits
    MAX_UPLOAD_SIZE_MB: int = int(os.getenv("MAX_UPLOAD_SIZE_MB", "500"))
    ALLOWED_EXTENSIONS: list[str] = [".mp4", ".mov", ".mkv", ".webm", ".avi", ".m4v"]
    
    # Whisper Speech-to-Text configuration (Auto-detected hardware acceleration)
    WHISPER_MODEL_SIZE: str = os.getenv("WHISPER_MODEL_SIZE", "base")  # tiny, base, small
    WHISPER_DEVICE: str = get_default_whisper_device()
    WHISPER_COMPUTE_TYPE: str = get_default_whisper_compute_type(get_default_whisper_device())
    WHISPER_CPU_THREADS: int = int(os.getenv("WHISPER_CPU_THREADS", str(max(4, min(16, (os.cpu_count() or 4) - 2)))))
    WHISPER_NUM_WORKERS: int = int(os.getenv("WHISPER_NUM_WORKERS", "2" if (os.cpu_count() or 1) >= 8 else "1"))
    
    # Video Processing Limits
    MAX_CONCURRENT_RENDERS: int = int(os.getenv("MAX_CONCURRENT_RENDERS", "2"))
    DEFAULT_CLIP_MIN_SECONDS: int = 60
    DEFAULT_CLIP_MAX_SECONDS: int = 150
    
    # YouTube OAuth
    YOUTUBE_CLIENT_ID: str = os.getenv("YOUTUBE_CLIENT_ID", "")
    YOUTUBE_CLIENT_SECRET: str = os.getenv("YOUTUBE_CLIENT_SECRET", "")
    YOUTUBE_REDIRECT_URI: str = os.getenv("YOUTUBE_REDIRECT_URI", "http://localhost:5000/api/social/youtube/callback")
    
    # Razorpay Payment Gateway
    RAZORPAY_KEY_ID: str = os.getenv("RAZORPAY_KEY_ID", "")
    RAZORPAY_KEY_SECRET: str = os.getenv("RAZORPAY_KEY_SECRET", "")
    RAZORPAY_WEBHOOK_SECRET: str = os.getenv("RAZORPAY_WEBHOOK_SECRET", "")

    # Cloudflare R2 Object Storage (S3-compatible)
    R2_ACCOUNT_ID: str = os.getenv("R2_ACCOUNT_ID", "")
    R2_ACCESS_KEY_ID: str = os.getenv("R2_ACCESS_KEY_ID", "")
    R2_SECRET_ACCESS_KEY: str = os.getenv("R2_SECRET_ACCESS_KEY", "")
    R2_BUCKET_NAME: str = os.getenv("R2_BUCKET_NAME", "")
    R2_ENDPOINT: str = os.getenv("R2_ENDPOINT", "")
    R2_PUBLIC_DOMAIN: str = os.getenv("R2_PUBLIC_DOMAIN", "")
    R2_PRESIGN_UPLOAD_TTL_SECONDS: int = int(os.getenv("R2_PRESIGN_UPLOAD_TTL_SECONDS", "900"))
    R2_PRESIGN_DOWNLOAD_TTL_SECONDS: int = int(os.getenv("R2_PRESIGN_DOWNLOAD_TTL_SECONDS", "300"))

    # Safety & Cost Limits
    MAX_GLOBAL_ACTIVE_JOBS: int = int(os.getenv("MAX_GLOBAL_ACTIVE_JOBS", "8"))
    MAX_QUEUE_LENGTH: int = int(os.getenv("MAX_QUEUE_LENGTH", "50"))
    MAX_DAILY_STORAGE_GROWTH_GB: float = float(os.getenv("MAX_DAILY_STORAGE_GROWTH_GB", "20.0"))
    MONTHLY_BUDGET_ALERT_INR: float = float(os.getenv("MONTHLY_BUDGET_ALERT_INR", "5000.0"))
    
    # Stripe Payment Gateway
    STRIPE_SECRET_KEY: str = os.getenv("STRIPE_SECRET_KEY", "")
    STRIPE_PUBLISHABLE_KEY: str = os.getenv("STRIPE_PUBLISHABLE_KEY", "")
    STRIPE_WEBHOOK_SECRET: str = os.getenv("STRIPE_WEBHOOK_SECRET", "")

    # YouPI-PG Sovereign UPI Gateway (server-side only)
    YOUPI_API_URL: str = os.getenv("YOUPI_API_URL", "")
    YOUPI_MERCHANT_ID: str = os.getenv("YOUPI_MERCHANT_ID", "")
    YOUPI_MERCHANT_API_KEY: str = os.getenv("YOUPI_MERCHANT_API_KEY", "")
    YOUPI_WEBHOOK_SECRET: str = os.getenv("YOUPI_WEBHOOK_SECRET", "")

    # Stock Media & Meta Unified Login / Instagram Publishing
    PEXELS_API_KEY: str = os.getenv("PEXELS_API_KEY", "")
    META_APP_ID: str = os.getenv("META_APP_ID") or os.getenv("INSTAGRAM_APP_ID", "")
    META_APP_SECRET: str = os.getenv("META_APP_SECRET") or os.getenv("INSTAGRAM_APP_SECRET", "")
    META_CONFIG_ID: str = os.getenv("META_CONFIG_ID", "")
    META_REDIRECT_URI: str = os.getenv("META_REDIRECT_URI") or os.getenv("INSTAGRAM_REDIRECT_URI", "https://tables-oops-overgrown.ngrok-free.dev/api/instagram/callback")
    INSTAGRAM_APP_ID: str = os.getenv("META_APP_ID") or os.getenv("INSTAGRAM_APP_ID", "")
    INSTAGRAM_APP_SECRET: str = os.getenv("META_APP_SECRET") or os.getenv("INSTAGRAM_APP_SECRET", "")
    INSTAGRAM_ACCESS_TOKEN: str = os.getenv("INSTAGRAM_ACCESS_TOKEN", "")
    INSTAGRAM_USER_ID: str = os.getenv("INSTAGRAM_USER_ID", "")
    INSTAGRAM_REDIRECT_URI: str = os.getenv("META_REDIRECT_URI") or os.getenv("INSTAGRAM_REDIRECT_URI", "https://tables-oops-overgrown.ngrok-free.dev/api/instagram/callback")
    
    # Gemini & Optional LLM Integration
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
    OLLAMA_BASE_URL: str = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
    OLLAMA_MODEL: str = os.getenv("OLLAMA_MODEL", "llama3.2:1b")
    ENABLE_LOCAL_LLM: bool = os.getenv("ENABLE_LOCAL_LLM", "false").lower() == "true"
    
    # Storage paths
    STORAGE_PATH: Path = STORAGE_DIR
    UPLOAD_PATH: Path = UPLOAD_DIR
    CLIPS_PATH: Path = CLIPS_DIR
    THUMBNAILS_PATH: Path = THUMBNAILS_DIR
    FONTS_PATH: Path = FONTS_DIR

settings = Settings()

if (
    settings.ENVIRONMENT.lower() == "production"
    and (
        not os.getenv("JWT_SECRET")
        or settings.JWT_SECRET == "clipforge-secure-dev-secret-key-32-chars-min-98124"
        or len(settings.JWT_SECRET) < 32
    )
):
    raise RuntimeError("JWT_SECRET environment variable (>= 32 chars) must be set in production.")
