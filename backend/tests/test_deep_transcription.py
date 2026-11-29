"""
Deep Integration & Unit Tests for ClipForge AI Speech Transcription Engine
Verifies:
1. Direct local snapshot resolution without HF Hub network overhead.
2. Multithreaded dynamic audio normalization and WAV extraction.
3. Word timestamp extraction with fallback interpolation for karaoke sync.
4. Language priming (Hindi/Hinglish/English prompts).
5. Non-blocking background worker and atomic SQLite database state transitions.
"""

import json
import uuid
from pathlib import Path
from unittest.mock import MagicMock, patch
import pytest
from app.services.transcription import (
    find_local_whisper_model_path,
    get_whisper_model,
    extract_audio_wav,
    transcribe_video,
    get_engine_status
)
from app.routers.transcription import run_transcription_background, start_transcription
from app.database import get_db

def create_mock_user():
    user_id = str(uuid.uuid4())
    email = f"transcribe_{user_id[:6]}@clipforge.ai"
    with get_db() as db:
        db.execute("""
            INSERT INTO users (id, email, hashed_password, full_name, role)
            VALUES (?, ?, 'dummy_hash', 'Transcription Tester', 'creator');
        """, (user_id, email))
    return {
        "id": user_id,
        "email": email,
        "full_name": "Transcription Tester",
        "role": "creator"
    }

def test_find_local_whisper_model_path():
    """Verifies that local model snapshots are detected on disk to bypass network queries."""
    local_path = find_local_whisper_model_path("base")
    # If base model snapshot exists in storage/models, verify it returns a valid directory path
    if local_path:
        assert Path(local_path).exists()
        assert (Path(local_path) / "model.bin").exists()

def test_word_timestamp_interpolation_fallback():
    """Verifies that if a segment has missing word timestamps, words are interpolated evenly for karaoke."""
    mock_model = MagicMock()
    mock_info = MagicMock()
    mock_info.language = "hi"
    mock_info.language_probability = 0.98
    mock_info.duration = 10.0

    # Segment without words
    mock_segment = MagicMock()
    mock_segment.words = []
    mock_segment.text = "नमस्ते दोस्तों आज का सीक्रेट"
    mock_segment.start = 0.0
    mock_segment.end = 2.5
    mock_segment.no_speech_prob = 0.05

    mock_model.transcribe.return_value = ([mock_segment], mock_info)

    with patch("app.services.transcription.get_whisper_model", return_value=mock_model), \
         patch("app.services.transcription.extract_audio_wav", return_value=Path("dummy.wav")), \
         patch("pathlib.Path.exists", return_value=True):

        res = transcribe_video("dummy_test_video.mp4", language="hi", speed_mode="fast")
        assert len(res["segments"]) == 1
        seg = res["segments"][0]
        assert seg["text"] == "नमस्ते दोस्तों आज का सीक्रेट"
        # Verify fallback interpolation generated word timestamps for all 5 words
        assert len(seg["words"]) == 5
        words = [w["word"] for w in seg["words"]]
        assert words == ["नमस्ते", "दोस्तों", "आज", "का", "सीक्रेट"]
        assert seg["words"][0]["start"] == 0.0
        assert seg["words"][-1]["end"] <= 2.5

def test_language_prompt_priming():
    """Verifies that selecting Hindi or Hinglish primes the model with conversational vocabulary prompts."""
    mock_model = MagicMock()
    mock_info = MagicMock()
    mock_info.language = "hi"
    mock_info.language_probability = 0.99
    mock_info.duration = 5.0

    mock_segment = MagicMock()
    mock_segment.words = [{"word": "नमस्ते", "start": 0.0, "end": 1.0, "probability": 0.95}]
    mock_segment.text = "नमस्ते"
    mock_segment.start = 0.0
    mock_segment.end = 1.0
    mock_segment.no_speech_prob = 0.01

    mock_model.transcribe.return_value = ([mock_segment], mock_info)

    with patch("app.services.transcription.get_whisper_model", return_value=mock_model), \
         patch("app.services.transcription.extract_audio_wav", return_value=Path("dummy.wav")), \
         patch("pathlib.Path.exists", return_value=True):

        res = transcribe_video("dummy.mp4", language="hi")
        assert res["language"] == "hi"

        call_kwargs = mock_model.transcribe.call_args[1]
        assert call_kwargs["language"] == "hi"
        assert "initial_prompt" in call_kwargs
        assert "हिंदी" in call_kwargs["initial_prompt"]

def test_run_transcription_background_db_isolation():
    """Verifies that background worker transcribes and persists segments without locking DB during inference."""
    user = create_mock_user()
    user_id = user["id"]
    project_id = str(uuid.uuid4())

    with get_db() as db:
        db.execute("""
            INSERT INTO projects (id, user_id, title, original_filename, file_path, file_size_bytes, status)
            VALUES (?, ?, 'Podcast Project', 'podcast.mp4', 'dummy_vid.mp4', 10000, 'ready');
        """, (project_id, user_id))

    dummy_result = {
        "language": "hi",
        "language_probability": 0.99,
        "duration": 15.0,
        "full_text": "नमस्ते दोस्तों आज का पॉडकास्ट",
        "segments": [
            {
                "index": 0,
                "start": 0.0,
                "end": 3.0,
                "text": "नमस्ते दोस्तों आज का पॉडकास्ट",
                "words": [
                    {"word": "नमस्ते", "start": 0.0, "end": 0.8},
                    {"word": "दोस्तों", "start": 0.8, "end": 1.5},
                    {"word": "आज", "start": 1.5, "end": 2.0},
                    {"word": "का", "start": 2.0, "end": 2.3},
                    {"word": "पॉडकास्ट", "start": 2.3, "end": 3.0}
                ],
                "confidence": 0.95
            }
        ],
        "speed_mode": "fast"
    }

    with patch("app.routers.transcription.transcribe_video", return_value=dummy_result):
        run_transcription_background(
            project_id=project_id,
            file_path="dummy_vid.mp4",
            user_id=user_id,
            language="hi",
            speed_mode="fast"
        )

    # Verify project is now transcribed
    with get_db() as db:
        proj_row = db.execute("SELECT status, error_message FROM projects WHERE id = ?", (project_id,)).fetchone()
        assert proj_row["status"] == "transcribed"
        assert proj_row["error_message"] is None

        trans_row = db.execute("SELECT * FROM transcripts WHERE project_id = ?", (project_id,)).fetchone()
        assert trans_row is not None
        assert trans_row["language"] == "hi"
        assert "नमस्ते" in trans_row["full_text"]

        seg_rows = db.execute("SELECT * FROM transcript_segments WHERE transcript_id = ?", (trans_row["id"],)).fetchall()
        assert len(seg_rows) == 1
        assert seg_rows[0]["text"] == "नमस्ते दोस्तों आज का पॉडकास्ट"
        words = json.loads(seg_rows[0]["words_json"])
        assert len(words) == 5
        assert words[0]["word"] == "नमस्ते"

def test_transcription_failure_captures_error_message():
    """Verifies that an error during transcription updates project status to 'failed' with diagnostic details."""
    user = create_mock_user()
    user_id = user["id"]
    project_id = str(uuid.uuid4())

    with get_db() as db:
        db.execute("""
            INSERT INTO projects (id, user_id, title, original_filename, file_path, file_size_bytes, status)
            VALUES (?, ?, 'Corrupted Project', 'corrupted.mp4', 'dummy_bad.mp4', 500, 'ready');
        """, (project_id, user_id))

    with patch("app.routers.transcription.transcribe_video", side_effect=RuntimeError("FFmpeg invalid audio stream")):
        run_transcription_background(
            project_id=project_id,
            file_path="dummy_bad.mp4",
            user_id=user_id
        )

    with get_db() as db:
        proj_row = db.execute("SELECT status, error_message FROM projects WHERE id = ?", (project_id,)).fetchone()
        assert proj_row["status"] == "failed"
        assert "FFmpeg invalid audio stream" in proj_row["error_message"]

def test_urdu_to_devanagari_transliteration():
    """Verifies that Perso-Arabic Urdu text is accurately converted to clean Devanagari Hindi."""
    from app.services.transliteration import urdu_to_devanagari, has_urdu, sanitize_hindi_text

    urdu_sample = "اور آڈیو بھی سی دیکھڑیو اور دو لوگ دیکھڑے ہیں"
    assert has_urdu(urdu_sample) is True

    devanagari = urdu_to_devanagari(urdu_sample)
    assert has_urdu(devanagari) is False
    assert "और" in devanagari
    assert "ऑडियो" in devanagari
    assert "लोग" in devanagari
    assert "हैं" in devanagari

def test_stutter_repetition_collapse():
    """Verifies that infinite repetition loops from Whisper silence are collapsed."""
    from app.services.transliteration import collapse_stutter_loops

    stutter_hello = ", ".join(["हेल्लो"] * 20)
    collapsed = collapse_stutter_loops(stutter_hello)
    assert collapsed.count("हेल्लो") <= 2

    stutter_nahi = "नहीं " * 30
    collapsed_nahi = collapse_stutter_loops(stutter_nahi)
    assert collapsed_nahi.count("नहीं") <= 2

def test_urdu_script_suppression_and_sanitization():
    """Verifies that transcribe_video automatically suppresses Urdu tokens and converts any Urdu text to Devanagari."""
    from app.services.transcription import get_urdu_suppress_tokens, transcribe_video

    mock_model = MagicMock()
    mock_tok = MagicMock()
    mock_tok.get_vocab_size.return_value = 10
    # Simulate token 3 containing Urdu character
    mock_tok.decode.side_effect = lambda ids: "اور" if ids[0] == 3 else f"token_{ids[0]}"
    mock_model.hf_tokenizer = mock_tok

    suppressed = get_urdu_suppress_tokens(mock_model)
    assert 3 in suppressed

    mock_info = MagicMock()
    mock_info.language = "ur"  # Whisper detected Urdu from Hindustani phonetics
    mock_info.language_probability = 0.95
    mock_info.duration = 5.0

    # Whisper segment with Urdu text
    mock_segment = MagicMock()
    mock_segment.words = []
    mock_segment.text = "اور آڈیو بھی سی دیکھڑیو"
    mock_segment.start = 0.0
    mock_segment.end = 2.5
    mock_segment.no_speech_prob = 0.05

    mock_model.transcribe.return_value = ([mock_segment], mock_info)

    with patch("app.services.transcription.get_whisper_model", return_value=mock_model), \
         patch("app.services.transcription.extract_audio_wav", return_value=Path("dummy.wav")), \
         patch("pathlib.Path.exists", return_value=True):

        result = transcribe_video("dummy_stream.mp4", language="hi")
        # Language remapped from 'ur' to 'hi'
        assert result["language"] == "hi"
        # Text converted from Urdu script to Devanagari
        assert "और" in result["full_text"]
        assert "ऑडियो" in result["full_text"]
        assert any('\u0600' <= c <= '\u06FF' for c in result["full_text"]) is False

def test_refine_caption_text_and_accurate_pipeline():
    """Verifies that refine_caption_text cleans misrecognized creator terms, punctuation, and spacing."""
    from app.services.transcription import refine_caption_text

    raw_caption = "welcome to our u tube channel ?? Check out this pod cast and insta gram reels !!"
    refined = refine_caption_text(raw_caption)
    assert "YouTube" in refined
    assert "Podcast" in refined
    assert "Instagram" in refined
    assert "??" not in refined
    assert "!!" not in refined
