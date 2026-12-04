"""
ClipForge AI - External URL Importer with SSRF Protection & Multi-Platform Video Extraction
Supports direct video stream downloads and YouTube, Twitch, Instagram, TikTok, Twitter/X,
Facebook, Reddit, Vimeo, and 1000+ streaming sites with strict SSRF validation and resilient
anti-bot fallback strategies.
"""

import asyncio
import ipaddress
import logging
import re
import shutil
import socket
import subprocess
from pathlib import Path
from urllib.parse import urlparse
import httpx
from app.config import DATA_DIR, settings

logger = logging.getLogger("clipforge.importer")

DENIED_NETWORKS = [
    ipaddress.ip_network("127.0.0.0/8"),
    ipaddress.ip_network("10.0.0.0/8"),
    ipaddress.ip_network("172.16.0.0/12"),
    ipaddress.ip_network("192.168.0.0/16"),
    ipaddress.ip_network("169.254.0.0/16"),   # Link-local & AWS metadata (169.254.169.254)
    ipaddress.ip_network("100.64.0.0/10"),    # CGNAT
    ipaddress.ip_network("::1/128"),
    ipaddress.ip_network("fc00::/7"),
    ipaddress.ip_network("fe80::/10"),
]

DIRECT_VIDEO_EXTENSIONS = {".mp4", ".mov", ".mkv", ".webm", ".avi", ".m4v", ".ts"}

SOCIAL_VIDEO_DOMAINS = {
    "youtube.com", "youtu.be", "twitch.tv", "vimeo.com", "tiktok.com",
    "instagram.com", "facebook.com", "fb.watch", "twitter.com", "x.com",
    "reddit.com", "dailymotion.com", "loom.com"
}

def is_social_video_url(url: str) -> bool:
    """Checks whether the URL belongs to a supported social or video streaming platform."""
    try:
        clean = clean_input_url(url)
        parsed = urlparse(clean)
        hostname = (parsed.hostname or "").lower()
        if not hostname:
            return False
        return any(hostname == domain or hostname.endswith("." + domain) for domain in SOCIAL_VIDEO_DOMAINS)
    except Exception:
        return False

def clean_input_url(raw_url: str) -> str:
    """
    Cleans raw user input URL: strips surrounding quotes/spaces,
    extracts embedded URLs from share text, and ensures http/https scheme.
    """
    if not raw_url:
        raise ValueError("URL cannot be empty.")
    
    url = raw_url.strip().strip("'\"<>[]()")
    
    # Extract embedded http/https link if user pasted text like "Check this out https://youtu.be/..."
    match = re.search(r"https?://[^\s\"'<>]+", url)
    if match:
        return match.group(0)

    # If it has another explicit scheme (e.g. file://, ftp://, gopher://), leave it so validate_url_safe can reject it
    if "://" in url:
        return url

    # If user pasted domain-first like "youtube.com/watch?v=..."
    if not url.startswith("http://") and not url.startswith("https://"):
        url = f"https://{url}"
        
    return url

def validate_url_safe(url: str) -> str:
    """
    Validates that a URL does not point to localhost, private LAN,
    or cloud metadata endpoints (SSRF guard).
    Returns normalized clean URL.
    """
    clean_url = clean_input_url(url)
    parsed = urlparse(clean_url)
    if parsed.scheme not in ("http", "https"):
        raise ValueError("Invalid URL scheme. Only http:// and https:// are permitted.")

    hostname = parsed.hostname
    if not hostname:
        raise ValueError("Invalid URL: missing hostname.")

    if hostname.lower() in ("localhost", "127.0.0.1", "::1", "metadata.google.internal"):
        raise ValueError("SSRF Protection: Access to localhost or internal metadata is strictly forbidden.")

    # Resolve IP address to verify not in private subnets
    try:
        addr_info = socket.getaddrinfo(hostname, None)
        ips = [info[4][0] for info in addr_info]
        for ip_str in ips:
            ip_obj = ipaddress.ip_address(ip_str)
            for net in DENIED_NETWORKS:
                if ip_obj in net:
                    raise ValueError(f"SSRF Protection: Access to private/internal network ({ip_str}) is blocked.")
    except socket.gaierror as e:
        # If DNS resolution failed, check if it's an obviously forbidden domain before raising
        if hostname.lower().endswith((".local", ".internal", ".localhost")):
            raise ValueError(f"SSRF Protection: Access to private domain '{hostname}' is blocked.")
        raise ValueError(f"DNS resolution failure for host '{hostname}': {e}")

    return clean_url

def is_direct_media_url(url: str) -> bool:
    """Checks whether the URL path points directly to a raw video file extension."""
    try:
        parsed = urlparse(url)
        path_lower = parsed.path.lower()
        return any(path_lower.endswith(ext) for ext in DIRECT_VIDEO_EXTENSIONS)
    except Exception:
        return False

def _download_ytdlp_sync(url: str, output_path: Path, max_size_bytes: int) -> int:
    """
    Executes yt-dlp to extract video streams from YouTube, Twitch, Instagram, TikTok,
    Twitter/X, Facebook, and hundreds of streaming sites with multi-tier fallback.
    """
    import tempfile
    import yt_dlp

    output_path.parent.mkdir(parents=True, exist_ok=True)
    temp_dir = Path(tempfile.gettempdir()) / "clipforge_ytdlp"
    temp_dir.mkdir(parents=True, exist_ok=True)
    temp_base = temp_dir / output_path.stem
    temp_stem = str(temp_base)

    # 1. Locate explicit cookies file if uploaded
    cookie_candidates = [
        settings.STORAGE_PATH / "cookies.txt",
        DATA_DIR / "cookies.txt",
        Path("backend/storage/cookies.txt"),
        Path("cookies.txt")
    ]
    cookie_file = next((p for p in cookie_candidates if p.exists() and p.stat().st_size > 0), None)
    if cookie_file is None:
        try:
            from app.database import get_db
            from app.services.token_crypto import decrypt_token
            with get_db() as db:
                row = db.execute("SELECT value FROM platform_settings WHERE key = 'youtube_cookies_txt'").fetchone()
            if row and row["value"]:
                raw = decrypt_token(row["value"])
                if raw:
                    settings.STORAGE_PATH.mkdir(parents=True, exist_ok=True)
                    dest = settings.STORAGE_PATH / "cookies.txt"
                    dest.write_text(raw, encoding="utf-8")
                    cookie_file = dest
        except Exception:
            pass

    # 2. Build multi-strategy fallbacks with isolated player clients
    strategies = [
        {
            "name": "default_ejs_client",
            "remote_components": {"ejs:github"},
        },
        {
            "name": "web_ejs_client",
            "extractor_args": {"youtube": {"player_client": ["web"]}},
            "remote_components": {"ejs:github"},
        },
        {
            "name": "web_safari_client",
            "extractor_args": {"youtube": {"player_client": ["web_safari"]}},
            "remote_components": {"ejs:github"},
        },
        {
            "name": "tv_client",
            "extractor_args": {"youtube": {"player_client": ["tv"]}},
            "remote_components": {"ejs:github"},
        },
        {
            "name": "android_vr_isolated",
            "extractor_args": {"youtube": {"player_client": ["android_vr"]}},
        },
    ]

    free_bytes = shutil.disk_usage(output_path.parent).free
    effective_max_bytes = min(max_size_bytes, max(10 * 1024 * 1024, int(free_bytes * 0.92)))
    if free_bytes < 400 * 1024 * 1024:
        # Constrained disk volume: prefer <=150MB 360p/240p streams (merged in /tmp) so final MP4 fits free volume space
        fmt_selector = (
            "b[height<=360][filesize<150M][ext=mp4]/"
            "bv*[height<=360][filesize<140M]+ba/"
            "bv*[height<=240]+ba/"
            "b[height<=240]/b[height<=360]/b"
        )
    else:
        fmt_selector = "bv*[height<=720]+ba/b[height<=720]/bv*+ba/b"

    last_error: Exception | None = None

    for strat in strategies:
        strat_name = strat["name"]
        logger.info(f"yt-dlp: attempting download using strategy '{strat_name}' for {url} (free={free_bytes // (1024*1024)}MB)...")

        ydl_opts = {
            # Resilient format selector bounded to available disk space
            "format": fmt_selector,
            "outtmpl": f"{temp_stem}.%(ext)s",
            "max_filesize": effective_max_bytes,
            "quiet": True,
            "no_warnings": True,
            "merge_output_format": "mp4",
            "noplaylist": True,
            "retries": 3,
            "fragment_retries": 3,
            "nocheckcertificate": True,
            "js_runtimes": {"deno": {}, "node": {}},
        }
        if strat.get("remote_components"):
            ydl_opts["remote_components"] = strat["remote_components"]
        if "web" in strat_name:
            ydl_opts["http_headers"] = {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
                "Accept-Language": "en-US,en;q=0.9",
            }

        if strat.get("extractor_args"):
            ydl_opts["extractor_args"] = strat["extractor_args"]
        if cookie_file:
            ydl_opts["cookiefile"] = str(cookie_file)

        try:
            with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                ydl.download([url])

            # Check for candidate files created in temp_dir with .mp4 or other extensions
            for ext in [".mp4", ".mkv", ".webm", ".m4v"]:
                cand = temp_base.with_suffix(ext)
                if cand.exists() and cand.stat().st_size > 0:
                    if ext == ".mp4":
                        shutil.move(str(cand), str(output_path))
                    else:
                        # Remux to mp4 container using FFmpeg
                        ffmpeg_bin = shutil.which("ffmpeg") or "ffmpeg"
                        remux_cmd = [
                            ffmpeg_bin, "-y", "-i", str(cand),
                            "-c:v", "copy", "-c:a", "aac",
                            "-movflags", "+faststart",
                            str(output_path)
                        ]
                        subprocess.run(remux_cmd, capture_output=True, check=True)
                        cand.unlink(missing_ok=True)

                    if output_path.exists() and output_path.stat().st_size > 0:
                        for leftover in temp_dir.glob(f"{output_path.stem}*"):
                            leftover.unlink(missing_ok=True)
                        logger.info(f"yt-dlp: successfully downloaded {output_path.stat().st_size} bytes via '{strat_name}'.")
                        return output_path.stat().st_size

        except Exception as e:
            err_str = str(e)
            logger.warning(f"yt-dlp strategy '{strat_name}' failed: {err_str}")
            last_error = e

            # Clean up partial temporary files before trying next strategy
            for cand in temp_dir.glob(f"{output_path.stem}*"):
                cand.unlink(missing_ok=True)
            for cand in output_path.parent.glob(f"{output_path.stem}*"):
                cand.unlink(missing_ok=True)
            continue

    # All strategies failed - translate to helpful user error message
    err_msg = str(last_error or "Unknown download error")
    if "No space left on device" in err_msg or "Errno 28" in err_msg:
        raise RuntimeError("Server storage is full. Please delete old projects or try a shorter video.")
    elif "Private video" in err_msg or "Sign in if you've been granted access" in err_msg:
        raise ValueError("This video is private. Please ensure the video visibility is set to Public or Unlisted.")
    elif "Video unavailable" in err_msg:
        raise ValueError("Video is unavailable or has been removed by the creator.")
    elif (
        "Sign in to confirm" in err_msg
        or "please sign in" in err_msg.lower()
        or "--cookies" in err_msg.lower()
        or "page needs to be reloaded" in err_msg.lower()
        or "403" in err_msg
        or "bot" in err_msg.lower()
    ):
        hint = " (YouTube bot verification triggered on cloud server. Please upload a cookies.txt file using the button below to bypass bot detection)."
        raise ValueError(f"YouTube requires verification.{hint}")
    elif "Unsupported URL" in err_msg:
        raise ValueError("This URL is not supported or not public. Please provide a valid video link.")
    else:
        raise RuntimeError(f"Video extraction failed: {err_msg}")

async def _download_direct_stream(url: str, output_path: Path, max_size_bytes: int) -> int:
    """Downloads a raw video file stream over HTTP/HTTPS with size checking."""
    bytes_downloaded = 0
    timeout = httpx.Timeout(connect=15.0, read=300.0, write=15.0, pool=15.0)

    async with httpx.AsyncClient(timeout=timeout, follow_redirects=True) as client:
        try:
            head_resp = await client.head(url)
            content_length = head_resp.headers.get("content-length")
            if content_length and int(content_length) > max_size_bytes:
                raise ValueError(f"File size exceeds maximum permitted limit ({max_size_bytes // (1024*1024)} MB).")
        except Exception:
            pass

        async with client.stream("GET", url) as response:
            if response.status_code != 200:
                raise ValueError(f"Failed to fetch media from URL. HTTP status {response.status_code}")

            with open(output_path, "wb") as f:
                async for chunk in response.aiter_bytes(chunk_size=65536):
                    bytes_downloaded += len(chunk)
                    if bytes_downloaded > max_size_bytes:
                        output_path.unlink(missing_ok=True)
                        raise ValueError(f"Download aborted: Exceeded maximum allowed size ({max_size_bytes // (1024*1024)} MB).")
                    f.write(chunk)

    return bytes_downloaded

async def download_video_from_url(
    url: str,
    output_path: Path,
    max_size_bytes: int = 500 * 1024 * 1024  # 500 MB limit
) -> int:
    """
    Downloads video from an external URL with SSRF protection.
    Automatically chooses the best extraction method (yt-dlp for streaming sites,
    direct HTTP stream for raw files) with automatic fallback.
    """
    clean_url = validate_url_safe(url)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    # If it's a direct video file link (.mp4, .mov, etc.), try direct stream first
    if is_direct_media_url(clean_url):
        try:
            logger.info(f"Downloading direct media file from: {clean_url}")
            return await _download_direct_stream(clean_url, output_path, max_size_bytes)
        except Exception as e:
            logger.warning(f"Direct stream download failed for {clean_url}: {e}. Falling back to yt-dlp...")

    # For streaming platforms (YouTube, Twitch, Instagram, TikTok, etc.) or fallback
    logger.info(f"Extracting video via yt-dlp from: {clean_url}")
    loop = asyncio.get_event_loop()
    return await loop.run_in_executor(
        None, _download_ytdlp_sync, clean_url, output_path, max_size_bytes
    )
