"""
ClipForge AI - Official Meta Graph API Instagram Reels Publisher
Supports direct binary upload & publishing of vertical 9:16 reels to Instagram Business & Creator accounts.
Workflow:
1. Initialize Resumable Media Container on Meta Graph API (v21.0)
2. Stream binary video payload to Meta rupload endpoint
3. Poll container processing status until FINISHED
4. Publish Container via media_publish endpoint
5. Retrieve live permanent Instagram Reel URL
"""

import json
import logging
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Optional
from app.config import settings
from app.services.token_crypto import decrypt_token

logger = logging.getLogger("clipforge.instagram")

META_GRAPH_VERSION = "v21.0"
META_OAUTH_DIALOG_URL = f"https://www.facebook.com/{META_GRAPH_VERSION}/dialog/oauth"
GRAPH_API_BASE = f"https://graph.facebook.com/{META_GRAPH_VERSION}"


def _graph_get(path: str, params: dict[str, Any], timeout: int = 15) -> dict[str, Any]:
    """Performs a GET request against Meta Graph API without logging tokens."""
    query = urllib.parse.urlencode(params)
    url = f"{GRAPH_API_BASE}/{path.lstrip('/')}?{query}"
    req = urllib.request.Request(url, headers={"User-Agent": "ClipForgeAI/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8", errors="replace")
        try:
            err_json = json.loads(err_body)
            err_obj = err_json.get("error", {})
            msg = err_obj.get("message") or err_body
            code = err_obj.get("code")
            subcode = err_obj.get("error_subcode")
            logger.error(f"Meta Graph API GET {path} failed: HTTP {e.code} (code={code}, subcode={subcode})")
            raise RuntimeError(msg)
        except json.JSONDecodeError:
            logger.error(f"Meta Graph API GET {path} failed: HTTP {e.code}")
            raise RuntimeError(f"Meta Graph API error ({e.code})")


def build_unified_login_url(state: str) -> str:
    """
    Constructs the official Meta Unified Login (Facebook Login for Business) OAuth URL
    using META_APP_ID, META_CONFIG_ID, and META_REDIRECT_URI.
    """
    if not settings.META_APP_ID or not settings.META_CONFIG_ID or not settings.META_REDIRECT_URI:
        raise ValueError("META_APP_ID, META_CONFIG_ID, and META_REDIRECT_URI must be configured.")

    params = {
        "client_id": settings.META_APP_ID,
        "config_id": settings.META_CONFIG_ID,
        "redirect_uri": settings.META_REDIRECT_URI,
        "response_type": "code",
        "state": state,
    }
    return f"{META_OAUTH_DIALOG_URL}?{urllib.parse.urlencode(params)}"


def exchange_code_for_meta_token(code: str) -> dict[str, Any]:
    """
    Exchanges Meta Unified Login authorization code for an access token on the backend.
    Never logs secrets or tokens.
    """
    if not settings.META_APP_ID or not settings.META_APP_SECRET or not settings.META_REDIRECT_URI:
        raise ValueError("Meta App credentials are not configured.")

    token_url = f"{GRAPH_API_BASE}/oauth/access_token"
    payload = urllib.parse.urlencode({
        "client_id": settings.META_APP_ID,
        "client_secret": settings.META_APP_SECRET,
        "redirect_uri": settings.META_REDIRECT_URI,
        "code": code,
    }).encode("utf-8")

    req = urllib.request.Request(
        token_url,
        data=payload,
        headers={
            "User-Agent": "ClipForgeAI/1.0",
            "Content-Type": "application/x-www-form-urlencoded",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8", errors="replace")
        try:
            msg = json.loads(err_body).get("error", {}).get("message", err_body)
        except Exception:
            msg = f"HTTP {e.code}"
        logger.error(f"Meta OAuth code exchange failed: HTTP {e.code}")
        raise RuntimeError(f"Meta token exchange failed: {msg}")

    access_token = data.get("access_token")
    if not access_token:
        raise RuntimeError("Meta token exchange did not return an access token.")

    return {
        "access_token": access_token,
        "token_type": data.get("token_type", "bearer"),
        "expires_in": data.get("expires_in"),
    }


def discover_instagram_professional_account(access_token: str) -> dict[str, Any]:
    """
    Discovers the authorized Instagram Professional account (Business or Creator)
    using the Unified Login /me/assigned_instagram_accounts endpoint first,
    with fallback to /me/accounts?fields=instagram_business_account if needed.
    """
    clean_token = access_token.strip()
    ig_account: Optional[dict[str, Any]] = None

    # 1. Primary Unified Login account discovery (does not require Facebook Page)
    try:
        assigned = _graph_get(
            "me/assigned_instagram_accounts",
            {
                "fields": "id,username,name,profile_picture_url,account_type",
                "access_token": clean_token,
            },
        )
        items = assigned.get("data", [])
        if items:
            ig_account = items[0]
    except Exception as e:
        logger.info(f"Unified Login assigned_instagram_accounts lookup note: {e}")

    # 2. Fallback: Page-linked Instagram Business Account discovery if configuration uses Pages
    if not ig_account:
        try:
            pages = _graph_get(
                "me/accounts",
                {
                    "fields": "id,name,instagram_business_account{id,username,name,profile_picture_url}",
                    "access_token": clean_token,
                },
            )
            for page in pages.get("data", []):
                candidate = page.get("instagram_business_account")
                if candidate and candidate.get("id"):
                    ig_account = candidate
                    break
        except Exception as e:
            logger.info(f"Page-linked instagram_business_account lookup note: {e}")

    if not ig_account or not ig_account.get("id"):
        raise RuntimeError(
            "No Instagram Professional (Business or Creator) account was authorized. "
            "Ensure your Instagram account is switched to a Professional account and selected during Meta authorization."
        )

    ig_id = str(ig_account["id"])
    # Fetch full profile details if username or profile picture is missing
    if not ig_account.get("username") or not ig_account.get("profile_picture_url"):
        try:
            details = _graph_get(
                ig_id,
                {
                    "fields": "id,username,name,profile_picture_url",
                    "access_token": clean_token,
                },
            )
            ig_account["username"] = ig_account.get("username") or details.get("username")
            ig_account["name"] = ig_account.get("name") or details.get("name")
            ig_account["profile_picture_url"] = ig_account.get("profile_picture_url") or details.get("profile_picture_url")
        except Exception as e:
            logger.warning(f"Could not enrich Instagram profile fields for {ig_id}: {e}")

    username = (ig_account.get("username") or ig_account.get("name") or "").lstrip("@")
    if not username:
        raise RuntimeError("Authorized Instagram account did not return a valid username.")

    return {
        "instagram_user_id": ig_id,
        "username": username,
        "name": ig_account.get("name") or username,
        "profile_picture_url": ig_account.get("profile_picture_url"),
        "account_type": ig_account.get("account_type") or "PROFESSIONAL",
    }

def verify_instagram_credentials(access_token: str, ig_user_id: Optional[str] = None) -> dict[str, Any]:
    """
    Verifies an Instagram Graph API Access Token and retrieves account username/id.
    """
    clean_token = access_token.strip()
    if not clean_token:
        raise ValueError("Instagram Access Token cannot be empty.")

    target_id = ig_user_id.strip() if ig_user_id else "me"
    url = f"{GRAPH_API_BASE}/{target_id}?fields=id,username,name,profile_picture_url&access_token={urllib.parse.quote(clean_token)}"

    req = urllib.request.Request(url, headers={"User-Agent": "ClipForgeAI/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            return {
                "valid": True,
                "id": data.get("id"),
                "username": data.get("username") or data.get("name") or "instagram_creator",
                "profile_picture_url": data.get("profile_picture_url")
            }
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8")
        logger.error(f"Meta Graph API verification failed: {e.code} - {err_body}")
        try:
            err_json = json.loads(err_body)
            msg = err_json.get("error", {}).get("message", err_body)
        except Exception:
            msg = err_body
        raise RuntimeError(f"Instagram authentication failed: {msg}")
    except Exception as e:
        logger.error(f"Network error during Instagram verification: {e}")
        raise RuntimeError(f"Could not connect to Instagram Graph API: {str(e)}")

def publish_reel_to_instagram(
    video_path: Path,
    access_token: str,
    ig_user_id: str,
    caption: str,
    share_to_feed: bool = True
) -> dict[str, Any]:
    """
    Directly uploads and publishes a local MP4 video file to Instagram Reels via official Meta Graph API.
    """
    if not video_path.exists():
        raise FileNotFoundError(f"Rendered video file not found on disk: {video_path}")

    file_size = video_path.stat().st_size
    if file_size < 1000:
        raise ValueError("Video file is corrupt or too small to publish.")

    clean_token = decrypt_token(access_token).strip()
    clean_ig_id = ig_user_id.strip()

    logger.info(f"Initiating Instagram Reel upload for '{video_path.name}' ({file_size} bytes) to account {clean_ig_id}...")

    # Step 1: Create Resumable Upload Container
    init_url = f"{GRAPH_API_BASE}/{clean_ig_id}/media"
    init_params = {
        "media_type": "REELS",
        "upload_type": "resumable",
        "caption": caption,
        "share_to_feed": "true" if share_to_feed else "false",
        "access_token": clean_token
    }
    encoded_params = urllib.parse.urlencode(init_params).encode("utf-8")
    init_req = urllib.request.Request(
        init_url,
        data=encoded_params,
        headers={"User-Agent": "ClipForgeAI/1.0", "Content-Type": "application/x-www-form-urlencoded"}
    )

    try:
        with urllib.request.urlopen(init_req, timeout=30) as resp:
            init_data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        err_msg = e.read().decode("utf-8")
        logger.error(f"Step 1 Instagram container creation failed: {e.code} - {err_msg}")
        raise RuntimeError(f"Instagram container creation error: {err_msg[:300]}")

    container_id = init_data.get("id")
    upload_uri = init_data.get("uri")

    if not container_id:
        raise RuntimeError(f"Unexpected response from Instagram API: {init_data}")

    # Step 2: Upload Video Bytes
    if upload_uri:
        logger.info(f"Uploading {file_size} video bytes to Instagram upload URI: {upload_uri[:40]}...")
        with open(video_path, "rb") as vf:
            video_bytes = vf.read()

        upload_req = urllib.request.Request(
            upload_uri,
            data=video_bytes,
            headers={
                "Authorization": f"OAuth {clean_token}",
                "offset": "0",
                "file_size": str(file_size),
                "Content-Type": "application/octet-stream"
            }
        )
        try:
            with urllib.request.urlopen(upload_req, timeout=120) as resp:
                upload_resp = json.loads(resp.read().decode("utf-8"))
                logger.info(f"Binary upload successful: {upload_resp}")
        except urllib.error.HTTPError as e:
            err_msg = e.read().decode("utf-8")
            logger.error(f"Step 2 binary upload failed: {e.code} - {err_msg}")
            raise RuntimeError(f"Instagram video binary upload failed: {err_msg[:300]}")

    # Step 3: Poll Container Processing Status until FINISHED
    logger.info(f"Polling Instagram container {container_id} processing status...")
    status_url = f"{GRAPH_API_BASE}/{container_id}?fields=status_code,status&access_token={urllib.parse.quote(clean_token)}"
    max_retries = 35
    is_ready = False

    for attempt in range(max_retries):
        time.sleep(3)
        try:
            poll_req = urllib.request.Request(status_url, headers={"User-Agent": "ClipForgeAI/1.0"})
            with urllib.request.urlopen(poll_req, timeout=15) as resp:
                status_data = json.loads(resp.read().decode("utf-8"))
                status_code = status_data.get("status_code", "").upper()
                logger.info(f"Instagram container {container_id} status (attempt {attempt+1}): {status_code}")

                if status_code == "FINISHED":
                    is_ready = True
                    break
                elif status_code in ("ERROR", "EXPIRED"):
                    raise RuntimeError(f"Instagram media processing failed with status: {status_code} ({status_data})")
        except urllib.error.HTTPError as e:
            logger.warning(f"Container polling warning: {e}")

    if not is_ready:
        logger.warning(f"Container {container_id} processing taking longer than expected. Attempting publication...")

    # Step 4: Publish the Container
    publish_url = f"{GRAPH_API_BASE}/{clean_ig_id}/media_publish"
    publish_params = {
        "creation_id": container_id,
        "access_token": clean_token
    }
    pub_req = urllib.request.Request(
        publish_url,
        data=urllib.parse.urlencode(publish_params).encode("utf-8"),
        headers={"User-Agent": "ClipForgeAI/1.0", "Content-Type": "application/x-www-form-urlencoded"}
    )

    try:
        with urllib.request.urlopen(pub_req, timeout=30) as resp:
            pub_data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        err_msg = e.read().decode("utf-8")
        logger.error(f"Step 4 Instagram media_publish failed: {e.code} - {err_msg}")
        raise RuntimeError(f"Instagram media_publish error: {err_msg[:300]}")

    published_media_id = pub_data.get("id")
    if not published_media_id:
        raise RuntimeError(f"Publish failed: No media ID returned: {pub_data}")

    # Step 5: Retrieve Live Permanent Reel URL / Permalink
    permalink = f"https://www.instagram.com/reel/{published_media_id}/"
    try:
        media_url = f"{GRAPH_API_BASE}/{published_media_id}?fields=permalink,id&access_token={urllib.parse.quote(clean_token)}"
        with urllib.request.urlopen(urllib.request.Request(media_url, headers={"User-Agent": "ClipForgeAI/1.0"}), timeout=10) as resp:
            media_info = json.loads(resp.read().decode("utf-8"))
            if media_info.get("permalink"):
                permalink = media_info["permalink"]
    except Exception as e:
        logger.warning(f"Could not fetch permalink for media {published_media_id}: {e}")

    logger.info(f"Instagram Reel successfully published! Live URL: {permalink}")
    return {
        "success": True,
        "media_id": published_media_id,
        "container_id": container_id,
        "url": permalink
    }
