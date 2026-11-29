"""
Tests for Bidirectional Script Switcher (Devanagari ⇄ Hinglish)
Verifies:
1. Devanagari to Roman Hinglish transliteration with clean formatting and no orphan diacritics.
2. Roman Hinglish to Devanagari Hindi transliteration.
3. Intelligent auto-detection of script with toggle_script.
4. Word-level timestamp preservation for karaoke subtitle sync.
5. POST /api/transcripts/{project_id}/transliterate endpoint with empty or target body.
6. POST /api/clips/clip/{clip_id}/transliterate endpoint directly from Clip Editor.
"""

import json
import uuid
import pytest
from app.services.transliteration import (
    devanagari_to_hinglish,
    hinglish_to_devanagari,
    toggle_script,
    is_devanagari
)
from app.routers.transcription import transliterate_project_transcript, TransliterateRequest
from app.routers.clips import transliterate_clip_subtitles
from app.database import get_db

def create_mock_user():
    user_id = str(uuid.uuid4())
    email = f"translit_{user_id[:6]}@clipforge.ai"
    with get_db() as db:
        db.execute("""
            INSERT INTO users (id, email, hashed_password, full_name, role)
            VALUES (?, ?, 'dummy_hash', 'Script Tester', 'creator');
        """, (user_id, email))
    return {
        "id": user_id,
        "email": email,
        "full_name": "Script Tester",
        "role": "creator"
    }

def test_script_detection():
    assert is_devanagari("नमस्ते दोस्तों आज हम बात करेंगे") is True
    assert is_devanagari("namaste dosto aaj hum baat karenge") is False
    assert is_devanagari("Shorts aur viral clips") is False

def test_devanagari_to_hinglish_accuracy():
    dev = "नमस्ते दोस्तों आज हम बात करेंगे यह वीडियो बहुत वायरल होगा"
    hing = devanagari_to_hinglish(dev)
    hing_lower = hing.lower()

    assert "namaste" in hing_lower
    assert "dosto" in hing_lower
    assert "aaj" in hing_lower
    assert "hum" in hing_lower
    assert "baat" in hing_lower
    assert "karenge" in hing_lower
    assert "yeh" in hing_lower
    assert "video" in hing_lower
    assert "viral" in hing_lower
    assert "hoga" in hing_lower
    # Ensure no raw Devanagari diacritics remain
    assert "ं" not in hing
    assert "ँ" not in hing

def test_hinglish_to_devanagari_accuracy():
    hing = "namaste dosto aaj hum baat karenge yeh video bahut viral hoga"
    dev = hinglish_to_devanagari(hing)

    assert "नमस्ते" in dev
    assert "दोस्तों" in dev or "दोस्त" in dev
    assert "आज" in dev
    assert "हम" in dev
    assert "बात" in dev
    assert "करेंगे" in dev
    assert "यह" in dev
    assert "वीडियो" in dev
    assert "वायरल" in dev
    assert is_devanagari(dev) is True

def test_toggle_script_bidirectional():
    # 1. Start with Devanagari -> should toggle to Hinglish
    dev = "नमस्ते दोस्तों आज हम बात करेंगे"
    hing, script1 = toggle_script(dev)
    assert script1 == "hinglish"
    assert "namaste" in hing.lower()

    # 2. Toggle Hinglish -> should toggle back to Devanagari
    back_to_dev, script2 = toggle_script(hing)
    assert script2 == "devanagari"
    assert is_devanagari(back_to_dev) is True

def test_transliterate_project_transcript_endpoint():
    user = create_mock_user()
    user_id = user["id"]
    project_id = str(uuid.uuid4())
    transcript_id = str(uuid.uuid4())

    with get_db() as db:
        db.execute("""
            INSERT INTO projects (id, user_id, title, original_filename, file_path, file_size_bytes, status)
            VALUES (?, ?, 'Hindi Podcast', 'podcast.mp4', 'dummy.mp4', 5000, 'ready');
        """, (project_id, user_id))

        db.execute("""
            INSERT INTO transcripts (id, project_id, language, full_text)
            VALUES (?, ?, 'hi', 'नमस्ते दोस्तों आज का सीक्रेट वीडियो');
        """, (transcript_id, project_id))

        words = [
            {"word": "नमस्ते", "start": 0.0, "end": 0.5},
            {"word": "दोस्तों", "start": 0.5, "end": 1.2},
            {"word": "आज", "start": 1.2, "end": 1.5},
            {"word": "का", "start": 1.5, "end": 1.8},
            {"word": "सीक्रेट", "start": 1.8, "end": 2.4},
            {"word": "वीडियो", "start": 2.4, "end": 3.0}
        ]
        db.execute("""
            INSERT INTO transcript_segments (id, transcript_id, segment_index, start_time, end_time, text, words_json)
            VALUES (?, ?, 0, 0.0, 3.0, 'नमस्ते दोस्तों आज का सीक्रेट वीडियो', ?);
        """, (str(uuid.uuid4()), transcript_id, json.dumps(words)))

    # 1. Call transliterate without body (None req) - should toggle to Hinglish
    res1 = transliterate_project_transcript(project_id=project_id, req=None, current_user=user)
    assert res1["success"] is True
    assert res1["script"] == "hinglish"
    assert res1["segments_updated"] == 1

    # Verify DB updated
    with get_db() as db:
        trans_row = db.execute("SELECT full_text, language FROM transcripts WHERE id = ?", (transcript_id,)).fetchone()
        assert "namaste" in trans_row["full_text"].lower()
        assert trans_row["language"] == "hi-Latn"

        seg_row = db.execute("SELECT text, words_json FROM transcript_segments WHERE transcript_id = ?", (transcript_id,)).fetchone()
        assert "namaste" in seg_row["text"].lower()
        seg_words = json.loads(seg_row["words_json"])
        assert len(seg_words) == 6
        assert seg_words[0]["word"].lower() == "namaste"
        assert seg_words[0]["start"] == 0.0
        assert seg_words[0]["end"] == 0.5

    # 2. Call transliterate again - should toggle back to Devanagari
    res2 = transliterate_project_transcript(project_id=project_id, req=TransliterateRequest(), current_user=user)
    assert res2["success"] is True
    assert res2["script"] == "devanagari"

    with get_db() as db:
        trans_row = db.execute("SELECT full_text, language FROM transcripts WHERE id = ?", (transcript_id,)).fetchone()
        assert "नमस्ते" in trans_row["full_text"]
        assert trans_row["language"] == "hi"

def test_transliterate_clip_subtitles_endpoint():
    user = create_mock_user()
    user_id = user["id"]
    project_id = str(uuid.uuid4())
    transcript_id = str(uuid.uuid4())
    clip_id = str(uuid.uuid4())

    with get_db() as db:
        db.execute("""
            INSERT INTO projects (id, user_id, title, original_filename, file_path, file_size_bytes, status)
            VALUES (?, ?, 'Clip Test Project', 'clip.mp4', 'dummy.mp4', 5000, 'ready');
        """, (project_id, user_id))

        db.execute("""
            INSERT INTO transcripts (id, project_id, language, full_text)
            VALUES (?, ?, 'hi', 'यह वीडियो वायरल होगा');
        """, (transcript_id, project_id))

        words = [
            {"word": "यह", "start": 10.0, "end": 10.4},
            {"word": "वीडियो", "start": 10.4, "end": 11.0},
            {"word": "वायरल", "start": 11.0, "end": 11.6},
            {"word": "होगा", "start": 11.6, "end": 12.0}
        ]
        db.execute("""
            INSERT INTO transcript_segments (id, transcript_id, segment_index, start_time, end_time, text, words_json)
            VALUES (?, ?, 0, 10.0, 12.0, 'यह वीडियो वायरल होगा', ?);
        """, (str(uuid.uuid4()), transcript_id, json.dumps(words)))

        db.execute("""
            INSERT INTO clips (id, project_id, user_id, title, start_time, end_time, duration, status)
            VALUES (?, ?, ?, 'Viral Moment', 10.0, 12.0, 2.0, 'draft');
        """, (clip_id, project_id, user_id))

    # Call clip transliterate endpoint
    res = transliterate_clip_subtitles(clip_id=clip_id, current_user=user)
    assert res["success"] is True
    assert res["script"] == "hinglish"
    assert len(res["segments"]) == 1
    assert "yeh" in res["segments"][0]["text"].lower()
    assert "video" in res["segments"][0]["text"].lower()
    assert res["segments"][0]["words"][0]["word"].lower() == "yeh"
    assert res["segments"][0]["words"][0]["start"] == 10.0
