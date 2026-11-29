"""
ClipForge AI - YouTube Publishing Service
Official Google OAuth 2.0 flow and YouTube Data API v3 video uploader.
Supports direct upload to YouTube Shorts with privacy controls, tags, and category.
"""

import json
import logging
import urllib.parse
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any, Optional
import requests
from app.config import settings

logger = logging.getLogger("clipforge.youtube")

GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3"
YOUTUBE_UPLOAD_URL = "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status"

SCOPES = [
    "https://www.googleapis.com/auth/youtube.upload",
    "https://www.googleapis.com/auth/youtube.readonly",
    "https://www.googleapis.com/auth/userinfo.profile"
]

def get_authorization_url(state: str) -> str:
    """Generates the Google OAuth 2.0 consent URL for YouTube publishing."""
    if not settings.YOUTUBE_CLIENT_ID:
        raise ValueError("YouTube OAuth Client ID is not configured in settings.")

    params = {
        "client_id": settings.YOUTUBE_CLIENT_ID,
        "redirect_uri": settings.YOUTUBE_REDIRECT_URI,
        "response_type": "code",
        "scope": " ".join(SCOPES),
        "access_type": "offline",
        "prompt": "consent",
        "state": state
    }
    return f"{GOOGLE_AUTH_URL}?{urllib.parse.urlencode(params)}"

def _safe_request(method: str, url: str, **kwargs) -> requests.Response:
    """Performs HTTP request with SSL fallback for Windows environments with proxy/antivirus SSL inspection."""
    try:
        return requests.request(method, url, **kwargs)
    except requests.exceptions.SSLError:
        kwargs["verify"] = False
        import urllib3
        urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)
        return requests.request(method, url, **kwargs)

def exchange_code_for_tokens(code: str) -> dict[str, Any]:
    """Exchanges authorization code for access and refresh tokens."""
    data = {
        "code": code,
        "client_id": settings.YOUTUBE_CLIENT_ID,
        "client_secret": settings.YOUTUBE_CLIENT_SECRET,
        "redirect_uri": settings.YOUTUBE_REDIRECT_URI,
        "grant_type": "authorization_code"
    }
    response = _safe_request("post", GOOGLE_TOKEN_URL, data=data, timeout=15)
    if response.status_code != 200:
        logger.error(f"Failed to exchange code: {response.text}")
        raise RuntimeError(f"Google token exchange failed: {response.text}")
    return response.json()

def refresh_access_token(refresh_token: str) -> dict[str, Any]:
    """Refreshes expired access token using refresh token."""
    data = {
        "client_id": settings.YOUTUBE_CLIENT_ID,
        "client_secret": settings.YOUTUBE_CLIENT_SECRET,
        "refresh_token": refresh_token,
        "grant_type": "refresh_token"
    }
    response = _safe_request("post", GOOGLE_TOKEN_URL, data=data, timeout=15)
    if response.status_code != 200:
        logger.error(f"Failed to refresh access token: {response.text}")
        raise RuntimeError(f"Token refresh failed: {response.text}")
    return response.json()

def get_channel_info(access_token: str) -> dict[str, Any]:
    """Fetches YouTube channel profile details."""
    headers = {"Authorization": f"Bearer {access_token}"}
    url = f"{YOUTUBE_API_BASE}/channels?part=snippet,statistics&mine=true"
    response = _safe_request("get", url, headers=headers, timeout=10)
    if response.status_code != 200:
        raise RuntimeError(f"Failed to fetch channel info: {response.text}")
    
    data = response.json()
    items = data.get("items", [])
    if not items:
        raise RuntimeError("No YouTube channel found for this Google account.")
    
    ch = items[0]
    return {
        "channel_id": ch.get("id"),
        "channel_title": ch.get("snippet", {}).get("title"),
        "description": ch.get("snippet", {}).get("description"),
        "custom_url": ch.get("snippet", {}).get("customUrl"),
        "thumbnail_url": ch.get("snippet", {}).get("thumbnails", {}).get("default", {}).get("url"),
        "subscriber_count": ch.get("statistics", {}).get("subscriberCount", "0")
    }

def upload_video_to_youtube(
    video_path: Path,
    access_token: str,
    title: str,
    description: str,
    tags: Optional[list[str]] = None,
    category_id: str = "27",  # 27 = Education, 22 = People & Blogs
    privacy_status: str = "public"  # public, private, unlisted
) -> dict[str, Any]:
    """
    Performs resumable video upload to YouTube Data API v3.
    Returns:
    {
        "video_id": str,
        "url": str,
        "published_at": str
    }
    """
    if not video_path.exists():
        raise FileNotFoundError(f"Video file to upload does not exist: {video_path}")

    # Ensure title contains #Shorts for YouTube Shorts algorithmic routing
    final_title = title
    if "#shorts" not in final_title.lower() and len(final_title) <= 90:
        final_title = f"{final_title} #Shorts"

    metadata = {
        "snippet": {
            "title": final_title[:100],
            "description": description,
            "tags": tags or ["#shorts", "ClipForge"],
            "categoryId": category_id
        },
        "status": {
            "privacyStatus": privacy_status,
            "selfDeclaredMadeForKids": False
        }
    }

    # Step 1: Initiate resumable upload session
    headers = {
        "Authorization": f"Bearer {access_token}",
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Length": str(video_path.stat().st_size),
        "X-Upload-Content-Type": "video/mp4"
    }

    init_res = _safe_request("post", YOUTUBE_UPLOAD_URL, headers=headers, json=metadata, timeout=20)
    if init_res.status_code != 200:
        raise RuntimeError(f"YouTube upload initialization failed ({init_res.status_code}): {init_res.text}")

    upload_url = init_res.headers.get("Location")
    if not upload_url:
        raise RuntimeError("No resumable upload URL returned from YouTube API.")

    # Step 2: Upload media stream
    with open(video_path, "rb") as vf:
        media_headers = {
            "Content-Length": str(video_path.stat().st_size),
            "Content-Type": "video/mp4"
        }
        upload_res = _safe_request("put", upload_url, headers=media_headers, data=vf, timeout=120)

    if upload_res.status_code not in (200, 201):
        raise RuntimeError(f"Failed to upload video bytes to YouTube ({upload_res.status_code}): {upload_res.text}")

    upload_data = upload_res.json()
    video_id = upload_data.get("id")
    shorts_url = f"https://youtube.com/shorts/{video_id}"

    return {
        "video_id": video_id,
        "url": shorts_url,
        "published_at": upload_data.get("snippet", {}).get("publishedAt", datetime.utcnow().isoformat())
    }
