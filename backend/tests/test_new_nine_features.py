"""
Tests for the 9 Advanced ScaleReach.ai & Clucap.com Feature Integrations:
1. YouTube & Twitch Direct Link Downloader (yt-dlp)
2. Auto-Emoji Engine
3. One-Click Script Switcher (Devanagari <-> Hinglish Transliteration)
4. 2-Speaker Podcast Split-Screen Layout
5. Signature Creator Subtitle Presets (Hormozi, MrBeast, Ali Abdaal, Desi Creator)
6. Custom Font Upload in Brand Kit
7. Multi-Platform Ready-to-Post Packages (TikTok, Instagram, LinkedIn, X, Shorts)
8. Global Multi-Language Translation
9. In-App Creator Live Chat & Support Community Widget
"""

import io
import subprocess
import uuid
from unittest.mock import patch
import pytest
from fastapi import HTTPException, UploadFile
from app.services.url_importer import is_social_video_url, validate_url_safe
from app.services.emoji_engine import get_emoji_for_word, enrich_segments_with_emojis
from app.services.transliteration import devanagari_to_hinglish
from app.services.translator import translate_text, translate_segments
from app.services.video_editor import generate_ass_subtitles, render_clip
from app.routers.brand_kit import upload_custom_font
from app.routers.social import get_multiplatform_publish_package
from app.routers.chat import send_chat_message, get_chat_history, ChatMessageRequest
from app.database import get_db

def create_mock_user():
    user_id = str(uuid.uuid4())
    email = f"creator_{user_id[:6]}@clipforge.ai"
    with get_db() as db:
        db.execute("""
            INSERT INTO users (id, email, hashed_password, full_name, role)
            VALUES (?, ?, 'dummy_hash', 'Pro Creator', 'creator');
        """, (user_id, email))
    return {
        "id": user_id,
        "email": email,
        "full_name": "Pro Creator",
        "role": "creator"
    }

# -------------------------------------------------------------
# 1. YouTube & Twitch Direct Link Downloader
# -------------------------------------------------------------
def test_feature_1_social_video_url_recognition():
    valid_urls = [
        "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        "https://youtu.be/dQw4w9WgXcQ",
        "https://youtube.com/shorts/3xyz987",
        "https://www.twitch.tv/videos/12345678",
        "https://clips.twitch.tv/BraveScaryLlama",
        "https://vimeo.com/123456789"
    ]
    for u in valid_urls:
        assert is_social_video_url(u) is True, f"Failed for {u}"

    non_video_urls = [
        "https://example.com/index.html",
        "https://github.com/torvalds/linux",
        "http://localhost:8080/internal"
    ]
    for u in non_video_urls:
        assert is_social_video_url(u) is False

def test_feature_1_ssrf_safety_on_url_import():
    dangerous_urls = [
        "http://127.0.0.1:8000/secret.mp4",
        "http://169.254.169.254/latest/meta-data/",
        "http://localhost/router.mp4"
    ]
    for u in dangerous_urls:
        with pytest.raises(ValueError):
            validate_url_safe(u)

def test_feature_1_ytdlp_multi_strategy_antibot(tmp_path):
    """Verifies that yt-dlp configures Android/iOS mobile client and cookie fallbacks."""
    from app.services.url_importer import _download_ytdlp_sync

    captured_opts = []

    class MockYoutubeDL:
        def __init__(self, opts):
            captured_opts.append(opts)
        def __enter__(self):
            return self
        def __exit__(self, *args):
            pass
        def download(self, urls):
            # Simulate writing the downloaded file
            out_file.write_bytes(b"fake mp4 video stream data 123456789")

    out_file = tmp_path / "dummy_output.mp4"

    with patch("yt_dlp.YoutubeDL", side_effect=MockYoutubeDL):
        bytes_got = _download_ytdlp_sync("https://youtu.be/dQw4w9WgXcQ", out_file, 500 * 1024 * 1024)
        assert bytes_got > 0
        assert len(captured_opts) >= 1
        # Check that Android/iOS player clients were configured for bot bypass
        first_opt = captured_opts[0]
        assert "extractor_args" in first_opt
        assert "android" in first_opt["extractor_args"]["youtube"]["player_client"]
        assert "ios" in first_opt["extractor_args"]["youtube"]["player_client"]

# -------------------------------------------------------------
# 2. Auto-Emoji Engine
# -------------------------------------------------------------
def test_feature_2_auto_emoji_keyword_matching():
    assert get_emoji_for_word("money") == "💰"
    assert get_emoji_for_word("dollars") == "💵"
    assert get_emoji_for_word("fire") == "🔥"
    assert get_emoji_for_word("viral") == "🔥"
    assert get_emoji_for_word("trending") == "🚀"
    assert get_emoji_for_word("love") == "❤️"
    assert get_emoji_for_word("paisa") == "💰"
    assert get_emoji_for_word("crore") == "💰"
    assert get_emoji_for_word("car") == "🏎️"
    assert get_emoji_for_word("unknownxyzword") is None

def test_feature_2_auto_emoji_segment_enrichment():
    segments = [
        {
            "id": "seg_1",
            "start": 0.0,
            "end": 2.5,
            "text": "How this startup made crazy money and went viral",
            "words": [
                {"word": "How", "start": 0.0, "end": 0.2},
                {"word": "this", "start": 0.2, "end": 0.4},
                {"word": "startup", "start": 0.4, "end": 0.9},
                {"word": "made", "start": 0.9, "end": 1.1},
                {"word": "crazy", "start": 1.1, "end": 1.5},
                {"word": "money", "start": 1.5, "end": 1.9},
                {"word": "and", "start": 1.9, "end": 2.1},
                {"word": "went", "start": 2.1, "end": 2.3},
                {"word": "viral", "start": 2.3, "end": 2.5}
            ]
        }
    ]
    enriched = enrich_segments_with_emojis(segments)
    enriched_text = enriched[0]["text"]
    assert "💰" in enriched_text
    assert "🔥" in enriched_text
    assert "🤯" in enriched_text
    money_word = next(w for w in enriched[0]["words"] if "money" in w["word"].lower())
    assert "💰" in money_word["word"]

# -------------------------------------------------------------
# 3. One-Click Script Switcher (Devanagari <-> Hinglish)
# -------------------------------------------------------------
def test_feature_3_devanagari_to_hinglish_transliteration():
    hindi_1 = "नमस्ते दोस्तों आज हम बात करेंगे"
    hinglish_1 = devanagari_to_hinglish(hindi_1)
    assert "namaste" in hinglish_1.lower()
    assert "dosto" in hinglish_1.lower()

    hindi_2 = "यह वीडियो बहुत वायरल होगा"
    hinglish_2 = devanagari_to_hinglish(hindi_2)
    assert "yeh" in hinglish_2.lower()
    assert "video" in hinglish_2.lower()
    assert "viral" in hinglish_2.lower()

    mixed = "startups aur marketing ke naye hacks"
    mixed_out = devanagari_to_hinglish(mixed)
    assert "startups" in mixed_out
    assert "marketing" in mixed_out

# -------------------------------------------------------------
# 4. 2-Speaker Podcast Split-Screen Layout
# -------------------------------------------------------------
def test_feature_4_split_screen_framing_mode(tmp_path):
    out_file = tmp_path / "fake_output.mp4"

    def fake_ffmpeg(cmd, **kwargs):
        out_file.touch()
        return subprocess.CompletedProcess(cmd, returncode=0)

    with patch("subprocess.run", side_effect=fake_ffmpeg) as mock_run:
        render_clip(
            input_video_path=tmp_path / "fake_input.mp4",
            output_video_path=out_file,
            start_time=0.0,
            end_time=10.0,
            aspect_ratio="9:16",
            framing_mode="split_screen",
            burn_subtitles=False
        )
        assert mock_run.called
        cmd_args = mock_run.call_args[0][0]
        cmd_str = " ".join(str(a) for a in cmd_args)
        assert "vstack" in cmd_str
        assert "left_spk" in cmd_str
        assert "right_spk" in cmd_str
        assert "crop=" in cmd_str

# -------------------------------------------------------------
# 5. Signature Creator Subtitle Presets
# -------------------------------------------------------------
def test_feature_5_creator_subtitle_presets(tmp_path):
    segments = [
        {
            "start": 0.0,
            "end": 2.0,
            "text": "The secret to growing fast",
            "words": [
                {"word": "The", "start": 0.0, "end": 0.3},
                {"word": "secret", "start": 0.3, "end": 0.8},
                {"word": "to", "start": 0.8, "end": 1.0},
                {"word": "growing", "start": 1.0, "end": 1.5},
                {"word": "fast", "start": 1.5, "end": 2.0}
            ]
        }
    ]

    # Test Hormozi Preset
    hormozi_ass = tmp_path / "hormozi.ass"
    generate_ass_subtitles(
        segments=segments,
        clip_start_time=0.0,
        output_ass_path=hormozi_ass,
        preset="hormozi",
        auto_emojis=False
    )
    assert hormozi_ass.exists()
    hormozi_content = hormozi_ass.read_text(encoding="utf-8")
    assert "Arial Black" in hormozi_content

    # Test MrBeast Preset
    mrbeast_ass = tmp_path / "mrbeast.ass"
    generate_ass_subtitles(
        segments=segments,
        clip_start_time=0.0,
        output_ass_path=mrbeast_ass,
        preset="mrbeast",
        auto_emojis=False
    )
    assert mrbeast_ass.exists()
    mrbeast_content = mrbeast_ass.read_text(encoding="utf-8")
    assert "&H00FFF000" in mrbeast_content or "\\fscx120" in mrbeast_content

    # Test Desi Creator Preset
    desi_ass = tmp_path / "desi.ass"
    generate_ass_subtitles(
        segments=segments,
        clip_start_time=0.0,
        output_ass_path=desi_ass,
        preset="desi_creator",
        auto_emojis=False
    )
    assert desi_ass.exists()
    desi_content = desi_ass.read_text(encoding="utf-8")
    assert "ClipDefault" in desi_content

# -------------------------------------------------------------
# 6. Custom Font Upload in Brand Kit
# -------------------------------------------------------------
def test_feature_6_custom_font_upload():
    mock_user = create_mock_user()

    # Valid .ttf font file upload
    fake_ttf_bytes = b"\x00\x01\x00\x00\x00\x0c\x00\x80\x00\x03\x00\x20" + (b"A" * 1024)
    file_upload = UploadFile(filename="ViralFontBold.ttf", file=io.BytesIO(fake_ttf_bytes))
    res = upload_custom_font(file=file_upload, current_user=mock_user)
    assert res["success"] is True
    assert res["font_name"] == "ViralFontBold"
    assert "font_path" in res

    # Disallowed extension should raise HTTPException 400
    fake_exe = UploadFile(filename="bad_script.exe", file=io.BytesIO(b"executable"))
    with pytest.raises(HTTPException) as exc_info:
        upload_custom_font(file=fake_exe, current_user=mock_user)
    assert exc_info.value.status_code == 400

# -------------------------------------------------------------
# 7. Multi-Platform Posting Packages (TikTok, IG, LinkedIn, X, Shorts)
# -------------------------------------------------------------
def test_feature_7_multi_platform_publish_package():
    mock_user = create_mock_user()
    user_id = mock_user["id"]
    project_id = str(uuid.uuid4())
    clip_id = str(uuid.uuid4())

    with get_db() as db:
        db.execute("""
            INSERT INTO projects (id, user_id, title, original_filename, file_path, file_size_bytes, duration_seconds, status)
            VALUES (?, ?, 'ScaleReach Test Podcast', 'podcast.mp4', '/fake/path.mp4', 1000, 120.0, 'ready');
        """, (project_id, user_id))

        db.execute("""
            INSERT INTO clips (id, project_id, user_id, title, hook_text, start_time, end_time, duration, viral_score, status)
            VALUES (?, ?, ?, 'How to Build a 10 Cr Startup', 'You are doing marketing completely wrong', 10.0, 40.0, 30.0, 92, 'ready');
        """, (clip_id, project_id, user_id))

    res = get_multiplatform_publish_package(clip_id=clip_id, current_user=mock_user)
    pkg = res["package"]

    # Verify all 5 platform payloads
    assert "tiktok" in pkg
    assert "instagram" in pkg
    assert "linkedin" in pkg
    assert "twitter" in pkg
    assert "youtube" in pkg

    # Verify platform-specific rules
    assert pkg["tiktok"]["character_limit"] == 2200
    assert pkg["twitter"]["character_limit"] == 280
    assert len(pkg["twitter"]["post_text"]) <= 280
    assert "#shorts" in pkg["youtube"]["hashtags"].lower() or "#viral" in pkg["youtube"]["hashtags"].lower()
    assert "Key Takeaways:" in pkg["linkedin"]["post_text"]

# -------------------------------------------------------------
# 8. Global Multi-Language Translation
# -------------------------------------------------------------
def test_feature_8_global_language_translation():
    with patch("deep_translator.GoogleTranslator.translate", return_value="Hola amigo, bienvenido al mundo de la IA"):
        text = "Hello friend, welcome to the world of AI"
        translated = translate_text(text, target_lang="es")
        assert "Hola" in translated

    segments = [
        {"id": "1", "start": 0.0, "end": 2.0, "text": "Good morning everyone"}
    ]
    with patch("deep_translator.GoogleTranslator.translate", return_value="Buenos dias a todos"):
        translated_segs = translate_segments(segments, target_lang="es")
        assert len(translated_segs) == 1
        assert translated_segs[0]["start"] == 0.0
        assert translated_segs[0]["end"] == 2.0
        assert "Buenos" in translated_segs[0]["text"]

# -------------------------------------------------------------
# 9. In-App Creator Live Chat & Support Community Widget
# -------------------------------------------------------------
def test_feature_9_ai_creator_chat():
    mock_user = create_mock_user()

    # 1. Ask AI Creator Coach a question
    chat_req = ChatMessageRequest(message="How do I make my opening hook more viral for YouTube Shorts?")
    chat_res = send_chat_message(req=chat_req, current_user=mock_user)
    assert "reply" in chat_res
    assert len(chat_res["reply"]) > 20
    assert "Viral Potential" in chat_res["reply"] or "hook" in chat_res["reply"].lower()

    # 2. Verify history retrieval
    history = get_chat_history(current_user=mock_user)
    assert "starters" in history
    assert len(history["starters"]) >= 3
