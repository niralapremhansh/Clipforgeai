"""
ClipForge AI - Niche Packs & YouTube Trend Research Service
Adapted from Operator Clipper's niche packs (gaming, gta6, irl, podcast, events, custom)
and daily YouTube Data API trend research playbook generator.
"""

import json
import logging
import os
import urllib.parse
import urllib.request
from typing import Any, Optional

logger = logging.getLogger("clipforge.niches")

BUILTIN_NICHES: dict[str, dict[str, Any]] = {
    "gaming": {
        "id": "gaming",
        "name": "Gaming Stream",
        "description": "Live streams & VODs: chat spikes, face reactions, screams, clutches, rage & game events.",
        "min_seconds": 8,
        "max_seconds": 90,
        "default_layout": "stack",
        "themes": ["fail", "funny", "bug", "rage", "clutch", "skill", "chaos", "reveal"],
        "hashtags": ["#gaming", "#gamingclips", "#shorts", "#streamer", "#clutch"],
        "seed_queries": ["gaming shorts clutch", "streamer funny reaction", "gaming fail viral"],
        "reaction_examples": ["NO WAY", "HOLD ON!", "*LAUGHS*", "CLUTCH", "AIM"],
        "default_playbook": (
            "1. Open on the explosive reaction or clutch moment within the first 2 seconds.\n"
            "2. Keep clips punchy (12-35s) unless a story build-up is essential.\n"
            "3. Use stack/facecam+gameplay framing and bold Hormozi/MrBeast kinetic captions.\n"
            "4. Include game/character name naturally in title."
        ),
    },
    "gta6": {
        "id": "gta6",
        "name": "GTA 6 & RP",
        "description": "GTA VI trailers, leaks, Vice City breakdowns, and GTA RP funny/chaos moments.",
        "min_seconds": 10,
        "max_seconds": 75,
        "default_layout": "stack",
        "themes": ["trailer", "detail", "rp_chaos", "funny", "police_chase", "reveal"],
        "hashtags": ["#gta6", "#gtavi", "#gtarp", "#gaming", "#shorts"],
        "seed_queries": ["gta 6 hidden details", "gta 6 trailer breakdown", "gta rp funny moments"],
        "reaction_examples": ["WAIT WHAT", "VICE CITY", "INSANE", "*SIRENS*", "NO WAY"],
        "default_playbook": (
            "1. Highlight hidden details, physics reveals, or chaotic RP dialogue immediately.\n"
            "2. Lead with 'Did you notice...' or direct character reaction quotes.\n"
            "3. Keep captions high-contrast yellow/white at 74% height."
        ),
    },
    "irl": {
        "id": "irl",
        "name": "IRL & Street",
        "description": "IRL streams, public interviews, travel chaos, awkward encounters, and real-world reactions.",
        "min_seconds": 10,
        "max_seconds": 60,
        "default_layout": "center",
        "themes": ["encounter", "funny", "awkward", "wholesome", "street_interview", "shock"],
        "hashtags": ["#irl", "#streetinterview", "#reactions", "#viral", "#shorts"],
        "seed_queries": ["irl stream funny moment", "street interview viral", "public reaction shorts"],
        "reaction_examples": ["AWKWARD", "WAIT", "*SHOCKED*", "REAL TALK", "BRO"],
        "default_playbook": (
            "1. Start right before the stranger's unexpected reply or reaction.\n"
            "2. Use Face Tracking or 2-Speaker Split for interviews.\n"
            "3. Short 2-3 word chunks keep mobile viewers locked in."
        ),
    },
    "podcast": {
        "id": "podcast",
        "name": "Podcast & Interview",
        "description": "Podcasts, interviews & talk shows: stories, hot takes, confessions, debates & quotable lines.",
        "min_seconds": 15,
        "max_seconds": 75,
        "default_layout": "split_screen",
        "themes": ["story", "hot_take", "advice", "funny", "argument", "confession"],
        "hashtags": ["#podcast", "#podcastclips", "#interview", "#mindset", "#shorts"],
        "seed_queries": ["podcast clips viral", "podcast hot take", "podcast confession moment"],
        "reaction_examples": ["FACTS", "WAIT", "OH WOW", "SAY WHAT", "*LAUGHS*"],
        "default_playbook": (
            "1. Open on the hook line, NOT the host's long setup question.\n"
            "2. Ensure the story/take is 100% self-contained without needing context.\n"
            "3. Use 2-Speaker Split for debates or Face Tracking for solo monologues.\n"
            "4. Support Devanagari + Hinglish script switcher for Indian podcasts."
        ),
    },
    "events": {
        "id": "events",
        "name": "Live Events & Creator Drama",
        "description": "Award shows, boxing/creator events, stage moments, crowd roars, and viral announcements.",
        "min_seconds": 10,
        "max_seconds": 60,
        "default_layout": "blur_fill",
        "themes": ["announcement", "crowd_reaction", "callout", "winner", "upset"],
        "hashtags": ["#events", "#live", "#viral", "#trending", "#shorts"],
        "seed_queries": ["creator event viral moment", "live stage reaction", "crowd goes wild"],
        "reaction_examples": ["CROWD ROARS", "UPSET", "HISTORIC", "NO WAY", "BOOOOM"],
        "default_playbook": (
            "1. Capture the crowd/announcer energy peak in the first 3 seconds.\n"
            "2. Use Blurred Fill when wide stage framing matters."
        ),
    },
    "custom": {
        "id": "custom",
        "name": "Custom Niche",
        "description": "Your own custom niche rules, keywords, and AI scoring playbook.",
        "min_seconds": 15,
        "max_seconds": 90,
        "default_layout": "center",
        "themes": ["hook", "insight", "story", "viral", "tutorial"],
        "hashtags": ["#shorts", "#reels", "#viral", "#trending"],
        "seed_queries": ["viral shorts hook", "trending reels format"],
        "reaction_examples": ["WATCH THIS", "SECRET", "GAME CHANGER", "WAIT"],
        "default_playbook": (
            "1. Customize this playbook for your exact channel topic and audience.\n"
            "2. Run Trend Research to pull live YouTube Shorts keywords into this playbook."
        ),
    },
}


def research_niche_trends(niche_id: str, access_token: Optional[str] = None) -> dict[str, Any]:
    """
    Researches trending YouTube Shorts in the given niche using YouTube Data API v3
    (when API key or OAuth token is available), or generates structured niche trend insights.
    """
    pack = BUILTIN_NICHES.get(niche_id, BUILTIN_NICHES["custom"])
    queries = pack.get("seed_queries", ["viral shorts"])
    query_str = queries[0]
    api_key = os.getenv("YOUTUBE_API_KEY", "").strip()

    live_videos: list[dict[str, Any]] = []
    used_live_api = False

    if api_key or access_token:
        try:
            params = {
                "part": "snippet",
                "q": query_str,
                "type": "video",
                "videoDuration": "short",
                "order": "viewCount",
                "maxResults": "8",
            }
            if api_key:
                params["key"] = api_key
            url = f"https://www.googleapis.com/youtube/v3/search?{urllib.parse.urlencode(params)}"
            headers = {"User-Agent": "ClipForgeAI/1.0"}
            if access_token and not api_key:
                headers["Authorization"] = f"Bearer {access_token}"
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req, timeout=10) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                for item in data.get("items", []):
                    sn = item.get("snippet", {})
                    vid_id = item.get("id", {}).get("videoId")
                    if vid_id and sn.get("title"):
                        live_videos.append({
                            "video_id": vid_id,
                            "title": sn["title"],
                            "channel": sn.get("channelTitle", ""),
                            "url": f"https://youtube.com/shorts/{vid_id}",
                        })
                if live_videos:
                    used_live_api = True
        except Exception as e:
            logger.info(f"YouTube trend search API note ({niche_id}): {e}")

    # Extract top title patterns & keywords
    extracted_keywords = list(pack["themes"])
    if live_videos:
        words: list[str] = []
        for v in live_videos:
            for tok in v["title"].split():
                clean = "".join(ch for ch in tok if ch.isalnum()).lower()
                if len(clean) >= 4 and clean not in ("shorts", "viral", "video", "with", "this", "that"):
                    words.append(clean)
        freq: dict[str, int] = {}
        for w in words:
            freq[w] = freq.get(w, 0) + 1
        top_words = [k for k, _ in sorted(freq.items(), key=lambda x: x[1], reverse=True)[:8]]
        if top_words:
            extracted_keywords = top_words

    playbook_lines = [
        f"## {pack['name']} Trend Playbook",
        pack["default_playbook"],
        "",
        f"**Top Keywords:** {', '.join(extracted_keywords)}",
        f"**Recommended Hashtags:** {' '.join(pack['hashtags'])}",
        f"**Target Clip Length:** {pack['min_seconds']}s – {pack['max_seconds']}s | **Default Layout:** {pack['default_layout']}",
    ]
    if live_videos:
        playbook_lines.append("")
        playbook_lines.append("**Live Top-Performing Shorts References:**")
        for v in live_videos[:5]:
            playbook_lines.append(f"- {v['title']} ({v['channel']})")

    return {
        "niche_id": niche_id,
        "used_live_youtube_api": used_live_api,
        "keywords": extracted_keywords,
        "sample_videos": live_videos,
        "playbook_text": "\n".join(playbook_lines),
    }
