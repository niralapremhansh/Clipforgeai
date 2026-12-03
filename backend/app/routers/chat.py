"""
ClipForge AI - In-App Creator Live Chat & Support Assistant Router
Provides real-time AI viral coaching, subtitle tips, video editing guides,
and troubleshooting support in both English and Hindi/Hinglish.
"""

import logging
import uuid
import re
from datetime import datetime
from typing import Any, Optional
import requests
from fastapi import APIRouter, Depends, status
from pydantic import BaseModel, Field
from app.auth import get_optional_current_user
from app.config import settings
from app.database import get_db

logger = logging.getLogger("clipforge.chat")

router = APIRouter(prefix="/chat", tags=["Creator Chat & Support"])

class ChatMessageRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000)

AI_KNOWLEDGE_BASE = [
    {
        "intent": "greetings",
        "keywords": ["hello", "hi", "hey", "namaste", "halo", "kaise ho", "kya kar sakte ho", "help me", "who are you", "kya ho"],
        "answer": (
            "👋 Hello! I am your ClipForge AI Creator Coach.\n\n"
            "I can help you with:\n"
            "• 🚀 Boosting your 0–100 Viral Score & crafting opening 3s hooks\n"
            "• 🎨 Hormozi, MrBeast & Karaoke subtitle presets & Auto-Emojis\n"
            "• 🗣️ Hindi & Hinglish transcription with Nirmala UI font rendering\n"
            "• 👥 2-Speaker podcast split screen & face tracking keyframes\n"
            "• ✂️ CapCut-style timeline editing, filters, splits & MP4 downloads\n"
            "• 📅 YouTube Shorts automated background scheduling\n\n"
            "How can I assist your content creation today?"
        ),
        "suggestions": [
            "How to boost Viral Score to 95+?",
            "How to use 2-speaker podcast split screen?",
            "Why is my download missing sound?",
            "How to use CapCut-style video editor?"
        ]
    },
    {
        "intent": "viral_score_and_hooks",
        "keywords": [
            "score", "viral", "algorithm", "hook", "views", "retention", "ranking",
            "reach", "engagement", "3 sec", "first 3", "curiosity", "hook score",
            "viral kaise kare", "views kaise badhaye", "hook kya hai", "reach kaise badhe"
        ],
        "answer": (
            "🎯 To boost your Viral Potential Score to 95+:\n"
            "1. **Hook in First 3s**: Open with a curiosity gap or shocking stat ('The #1 mistake with...', 'Stop doing this...').\n"
            "2. **Pacing**: Maintain conversational pacing between 130–160 Words Per Minute (WPM).\n"
            "3. **Dynamic Captions**: Use 'Hormozi' (bold kinetic pop) or 'Karaoke' mode so viewers read along without sound.\n"
            "4. **Smart Reframing**: Keep the speaker centered in 9:16 vertical crop so no gestures are cut off."
        ),
        "suggestions": [
            "What is the Hormozi subtitle preset?",
            "How to generate full video 60s cuts?",
            "How to enable 2-speaker face tracking?"
        ]
    },
    {
        "intent": "subtitles_and_presets",
        "keywords": [
            "subtitle", "caption", "preset", "hormozi", "mrbeast", "ali abdaal",
            "karaoke", "single word", "chunk", "sentence", "emoji", "auto emoji", "font",
            "stylish caption", "subtitle lagaye", "caption design", "subtitle design"
        ],
        "answer": (
            "✨ ClipForge offers 4 Subtitle Display Modes and 4 Styling Presets:\n"
            "• **Display Modes**: 'Karaoke' (word-by-word active glow), 'Single Word' (1 word pop-in for extreme retention), 'Chunk (2-3 words)', or 'Full Sentence'.\n"
            "• **Styling Presets**: 'Hormozi' (bold uppercase with electric yellow highlight), 'MrBeast' (kinetic bounce with cyan/yellow pop), 'Ali Abdaal' (cinematic serif), and 'Minimal Clean'.\n"
            "• **Auto-Emojis**: Toggle in the editor to automatically inject relevant emojis (🔥, 💰, 🚀) based on spoken keywords!"
        ),
        "suggestions": [
            "How to convert Devanagari to Roman Hinglish?",
            "How to export subtitles as SRT or VTT?",
            "How to adjust subtitle position on screen?"
        ]
    },
    {
        "intent": "hindi_and_hinglish",
        "keywords": [
            "hindi", "hinglish", "devanagari", "roman", "nirmala", "script",
            "transliterate", "translate", "language", "indian", "hindi caption",
            "hinglish kaise kare", "devanagari change", "font box", "tofu"
        ],
        "answer": (
            "🇮🇳 ClipForge has native first-class support for Hindi and Hinglish:\n"
            "• **Devanagari Font**: Subtitles render using Microsoft 'Nirmala UI' font to prevent tofu box glitches on Hindi characters (जैसे 'नमस्ते', 'भारत').\n"
            "• **1-Click Script Switcher**: Instantly switch between pure Devanagari Hindi and Roman Hinglish ('Aapka swagat hai') in the Studio.\n"
            "• **Multilingual Translation**: Select the 'Translate Subtitles' dropdown in Studio to generate English, Spanish, French, or Japanese captions."
        ),
        "suggestions": [
            "How to boost Viral Score to 95+?",
            "What is the Hormozi subtitle preset?",
            "How to export subtitles as SRT?"
        ]
    },
    {
        "intent": "face_tracking_and_speaker",
        "keywords": [
            "face", "tracking", "speaker", "camera", "focus", "center crop",
            "split", "podcast", "two speaker", "interview", "keyframe",
            "face track", "camera focus", "bol raha hai usko dikhana", "face visible"
        ],
        "answer": (
            "👤 Face Tracking & Multi-Speaker Controls:\n"
            "• **Auto Face Tracking**: Uses OpenCV facial detection to continuously keep the speaker's head in the center of the 9:16 vertical crop.\n"
            "• **Manual Timeline Keyframes**: In '/dashboard/edit-video', scrub to any second and click 'Speaker A (Left)' or 'Speaker B (Right)' to lock framing manually.\n"
            "• **👥 2-Speaker Split Screen**: Perfect for podcast interviews! Vertically stacks top and bottom speakers in 9:16 layout with an aesthetic separator."
        ),
        "suggestions": [
            "How to use CapCut-style video editor?",
            "Why is my download missing sound?",
            "How to auto-schedule to YouTube Shorts?"
        ]
    },
    {
        "intent": "video_editor_and_capcut_features",
        "keywords": [
            "edit video", "studio", "capcut", "timeline", "cut", "split clip",
            "zoom", "filter", "transition", "save session", "resume", "claude style",
            "scrubber", "playback speed", "video edit kaise kare", "edit save"
        ],
        "answer": (
            "✂️ ClipForge In-Browser Video Studio (`/dashboard/edit-video`):\n"
            "• **Non-destructive Timeline**: Split clips, trim start/end points, and zoom the timeline from 1.0x to 2.5x.\n"
            "• **Visual Effects**: Apply Cinematic, Vibrant, Warm, Retro, or B&W color grading filters.\n"
            "• **Camera Motion**: Add Slow Zoom In, Ken Burns, or Pan Left/Right camera animations.\n"
            "• **Auto-Resume (Claude-style)**: Your edits, timeline splits, caption styling, and playback position (`last_edit_position`) auto-save to SQLite so you never lose progress!"
        ),
        "suggestions": [
            "How to download rendered MP4 video?",
            "How to adjust subtitle position on screen?",
            "How to generate full video 60s cuts?"
        ]
    },
    {
        "intent": "download_and_audio",
        "keywords": [
            "download", "mp4", "sound", "audio", "volume", "render", "no sound",
            "silent", "music", "bitrate", "download kaise kare", "sound nahi aa rahi",
            "audio problem", "download shil se nahi ho rha"
        ],
        "answer": (
            "🔊 Video Rendering & Audio Integrity:\n"
            "• **Audio Stream Guarantee**: ClipForge renders video using AAC 192kbps stereo audio encoding (`-c:a aac -b:a 192k`), ensuring your voice and music are crisp and audible on mobile devices.\n"
            "• **Audio Normalization**: Toggle 'Loudness Normalization' in the Studio to level uneven mic volumes.\n"
            "• **1-Click MP4 Download**: Click 'Download MP4' in the Studio or Projects Library to save the rendered 1080x1920 vertical video directly to your PC."
        ),
        "suggestions": [
            "How to export subtitles as SRT or VTT?",
            "How to use CapCut-style video editor?",
            "How to auto-schedule to YouTube Shorts?"
        ]
    },
    {
        "intent": "full_video_60s_cuts",
        "keywords": [
            "full video", "60 sec", "60s", "auto cut", "chunk cut", "long video",
            "slice", "segment", "hook clip", "60 sec ka clip", "pura video tod tod ke"
        ],
        "answer": (
            "⏱️ ClipForge offers 2 distinct clipping strategies:\n"
            "1. **Viral Hook Clips**: AI analyzes speech sentiment, pacing, and keywords to extract the top 3-5 punchiest moments with high virality.\n"
            "2. **Full Video 60s Cuts**: Automatically divides your entire long-form video into consecutive, sequential 60-second vertical shorts—perfect for multi-part series (Part 1, Part 2, Part 3)!"
        ),
        "suggestions": [
            "How to boost Viral Score to 95+?",
            "What is the Hormozi subtitle preset?",
            "How to auto-schedule to YouTube Shorts?"
        ]
    },
    {
        "intent": "youtube_import_and_bot_error",
        "keywords": [
            "youtube import", "url import", "yt-dlp", "bot error", "cookies",
            "sign in to confirm", "bot", "import url", "youtube link", "download fail"
        ],
        "answer": (
            "📥 YouTube URL Import & Bot Authentication Notice:\n"
            "• When YouTube displays 'Sign in to confirm you’re not a bot', it means automated IP scraping was throttled by YouTube's anti-bot system.\n"
            "• **Recommended Fix**: Upload your video file directly using the 'Upload Video' tab (`/dashboard/upload`). Local uploads bypass all YouTube anti-bot restrictions and process 3x faster!"
        ),
        "suggestions": [
            "How to upload a local MP4 video?",
            "How to auto-schedule to YouTube Shorts?",
            "How to boost Viral Score to 95+?"
        ]
    },
    {
        "intent": "youtube_scheduling",
        "keywords": [
            "youtube", "shorts", "schedule", "publish", "oauth", "calendar",
            "channel", "social", "youtube par schedule", "shorts auto upload"
        ],
        "answer": (
            "📅 Automated YouTube Shorts Scheduling:\n"
            "1. Connect your channel under `/dashboard/social` using your Google account.\n"
            "2. In the Clip Editor or Content Calendar (`/dashboard/calendar`), select your desired publishing Date & Time.\n"
            "3. Add your title and tags (#shorts, #viral).\n"
            "4. Our background scheduler loop runs persistently, uploading your Short on time even if your browser tab is closed!"
        ),
        "suggestions": [
            "How to boost Viral Score to 95+?",
            "What is the Hormozi subtitle preset?",
            "How to use 2-speaker podcast split screen?"
        ]
    },
    {
        "intent": "subtitle_file_export",
        "keywords": [
            "export srt", "export vtt", "export ass", "download srt", "download subtitles",
            "transcript export", "srt download", "subtitle file", "export subtitles",
            "srt", "vtt", "ass file", ".srt", ".vtt", ".ass"
        ],
        "answer": (
            "📄 Export Subtitle Files in 3 Formats:\n"
            "In the Studio (`/dashboard/edit-video`), click 'Export Subtitles':\n"
            "• **.SRT (SubRip)**: Universal format compatible with YouTube, Premiere Pro, and CapCut.\n"
            "• **.VTT (WebVTT)**: Modern web subtitle format for HTML5 players.\n"
            "• **.ASS (SubStation Alpha)**: High-fidelity styled subtitles preserving exact fonts, colors, and karaoke tags."
        ),
        "suggestions": [
            "What is the Hormozi subtitle preset?",
            "How to convert Devanagari to Roman Hinglish?",
            "How to download rendered MP4 video?"
        ]
    },
    {
        "intent": "mcp_and_api",
        "keywords": [
            "mcp", "model context protocol", "claude", "api key", "agent",
            "developer", "automation", "tools"
        ],
        "answer": (
            "🤖 Model Context Protocol (MCP) & Developer Integration:\n"
            "ClipForge includes built-in MCP agent tools at `/api/mcp`.\n"
            "You can connect Claude Desktop or custom AI agents to list projects, analyze clips, trigger renders, and automate video workflows using your API key from `/dashboard/settings`."
        ),
        "suggestions": [
            "How to generate full video 60s cuts?",
            "How to auto-schedule to YouTube Shorts?",
            "What is the Hormozi subtitle preset?"
        ]
    },
    {
        "intent": "storage_and_quota",
        "keywords": [
            "storage", "limit", "minutes", "quota", "plan", "pricing",
            "upgrade", "free", "storage kitna milega", "minutes limit"
        ],
        "answer": (
            "📊 Workspace Limits & Quota:\n"
            "• **Creator Plan**: Includes 2,048 MB (2 GB) of local video storage and 120 processing minutes per month.\n"
            "• **Real-Time Meter**: Check your remaining storage and minutes anytime in the sidebar or `/dashboard/settings`."
        ),
        "suggestions": [
            "How to upload a local MP4 video?",
            "How to boost Viral Score to 95+?",
            "How to download rendered MP4 video?"
        ]
    }
]

DEFAULT_FALLBACK = (
    "As your ClipForge AI Creator Coach, I'm here to help you turn long videos into viral shorts!\n\n"
    "You can ask me about:\n"
    "• 🚀 Viral hooks & 0–100 scoring algorithm\n"
    "• 🎨 Subtitles (Hormozi, MrBeast, Karaoke, Nirmala UI Hindi)\n"
    "• 👥 2-Speaker podcast split screen & face tracking\n"
    "• ✂️ Video Studio editing, splitting, filters & MP4 download\n"
    "• 📅 YouTube Shorts automated scheduling"
)

DEFAULT_SUGGESTIONS = [
    "How to boost Viral Score to 95+?",
    "What is the Hormozi subtitle preset?",
    "How to use 2-speaker podcast split screen?",
    "Why is my download missing sound?"
]

def _query_gemini_coach(user_msg: str, user_name: Optional[str] = None) -> Optional[str]:
    """Calls Google Gemini API for dynamic AI Creator Coach responses when GEMINI_API_KEY is configured."""
    if not settings.GEMINI_API_KEY:
        return None
    try:
        name_ctx = f" The user's name is {user_name}." if user_name else ""
        system_prompt = (
            "You are the ClipForge AI Creator Coach inside ClipForge AI (https://clipforgeai.org), "
            "an AI video clipping, Faster-Whisper transcription, Hormozi/MrBeast/Karaoke animated subtitle, "
            "Hindi/Hinglish transliteration, 9:16 vertical crop, and YouTube/Instagram auto-publishing platform."
            f"{name_ctx} Reply concisely, helpfully, and accurately in the user's language (English, Hindi, or Hinglish). "
            "Use bullet points or **bold** highlights where helpful, and answer general creator, script, hook, summary, "
            "and YouTube/Reels strategy questions directly."
        )
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.GEMINI_MODEL}:generateContent"
        resp = requests.post(
            url,
            params={"key": settings.GEMINI_API_KEY},
            json={
                "systemInstruction": {"parts": [{"text": system_prompt}]},
                "contents": [{"role": "user", "parts": [{"text": user_msg}]}],
                "generationConfig": {"temperature": 0.7, "maxOutputTokens": 800},
            },
            timeout=20,
        )
        if resp.status_code == 200:
            data = resp.json()
            parts = data.get("candidates", [{}])[0].get("content", {}).get("parts", [])
            text = "".join(p.get("text", "") for p in parts).strip()
            if text:
                return text
        else:
            logger.warning(f"Gemini chat API returned {resp.status_code}: {resp.text[:200]}")
    except Exception as e:
        logger.warning(f"Gemini chat query failed ({e}), falling back to knowledge base.")
    return None

def generate_creator_ai_response(user_msg: str, user_name: Optional[str] = None) -> tuple[str, str, list[str]]:
    """
    Generates Creator AI Coach response: uses Gemini LLM when configured,
    with deterministic knowledge-base fallback.
    Returns (ai_reply, intent_tag, suggestions).
    """
    gemini_reply = _query_gemini_coach(user_msg, user_name)
    if gemini_reply:
        return gemini_reply, "gemini_ai", DEFAULT_SUGGESTIONS

    msg_clean = user_msg.lower().strip()

    best_entry = None
    best_score = 0

    for entry in AI_KNOWLEDGE_BASE:
        intent = entry["intent"]
        score = 0
        for kw in entry["keywords"]:
            # Word boundary regex prevents substring collisions (e.g. 'hi' inside 'hindi' or 'rahi')
            pattern = rf"(?:\b|_){re.escape(kw)}(?:\b|_)"
            if re.search(pattern, msg_clean):
                # Longer multi-word phrases get higher specificity weight
                score += len(kw.split()) * 10
                # Give specific feature intents precedence over generic greeting matches
                if intent != "greetings":
                    score += 15

        if score > best_score:
            best_score = score
            best_entry = entry

    if best_entry and best_score > 0:
        greeting_prefix = f"Hi {user_name}! " if user_name and best_entry["intent"] == "greetings" else ""
        reply = greeting_prefix + best_entry["answer"]
        return reply, best_entry["intent"], best_entry.get("suggestions", DEFAULT_SUGGESTIONS)

    # 2. Fallback guidance
    personal_greeting = f"Hi {user_name}, " if user_name else ""
    reply = f"{personal_greeting}{DEFAULT_FALLBACK}"
    return reply, "general_guidance", DEFAULT_SUGGESTIONS

@router.post("/message")
def send_chat_message(
    req: ChatMessageRequest,
    current_user: Optional[dict[str, Any]] = Depends(get_optional_current_user)
):
    """
    Receives creator question and returns intelligent AI assistant guidance.
    Works for authenticated users and guest visitors alike without 401 errors.
    """
    user_name = current_user.get("full_name") if current_user else None
    user_id = current_user.get("id") if current_user else None

    ai_reply, intent_tag, suggestions = generate_creator_ai_response(req.message, user_name)
    msg_id = str(uuid.uuid4())

    # Persist message to database
    try:
        with get_db() as db:
            db.execute("""
                INSERT INTO chat_messages (id, user_id, user_message, ai_reply, intent_tag)
                VALUES (?, ?, ?, ?, ?);
            """, (msg_id, user_id, req.message, ai_reply, intent_tag))
    except Exception:
        # Chat continues seamlessly even if DB logging encounters a transient issue
        pass

    return {
        "id": msg_id,
        "user_message": req.message,
        "reply": ai_reply,
        "intent": intent_tag,
        "suggestions": suggestions,
        "timestamp": datetime.utcnow().isoformat(),
        "agent": "ClipForge AI (Gemini)" if intent_tag == "gemini_ai" else "ClipForge Creator AI Coach"
    }

@router.get("/history")
def get_chat_history(
    current_user: Optional[dict[str, Any]] = Depends(get_optional_current_user)
):
    """
    Returns recent chat history for authenticated users along with starter questions.
    """
    history_items = []
    if current_user:
        try:
            with get_db() as db:
                rows = db.execute("""
                    SELECT id, user_message, ai_reply, intent_tag, created_at
                    FROM chat_messages
                    WHERE user_id = ?
                    ORDER BY created_at DESC
                    LIMIT 20;
                """, (current_user["id"],)).fetchall()
                for r in reversed(rows):
                    history_items.append({
                        "id": r["id"],
                        "user_message": r["user_message"],
                        "reply": r["ai_reply"],
                        "intent": r["intent_tag"],
                        "created_at": r["created_at"]
                    })
        except Exception:
            pass

    return {
        "starters": [
            "How do I boost my Viral Potential Score to 95+?",
            "How do I use the 2-speaker podcast split screen?",
            "How can I convert Devanagari subtitles to Roman Hinglish?",
            "What makes the Alex Hormozi subtitle preset so effective?",
            "Why is my download missing sound?",
            "How to use CapCut-style video editor?"
        ],
        "history": history_items
    }
