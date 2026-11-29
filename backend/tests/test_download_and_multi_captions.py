"""
Unit and Integration Tests for:
1. Direct MP4 downloads with on-the-fly auto-rendering.
2. Multi-layout caption generation (single_word, chunk_2_3, karaoke, sentence).
3. Hindi Devanagari font fallback to Nirmala UI to prevent missing matras/glyphs.
4. Subtitle exports in SRT, VTT, ASS, TXT, and JSON formats.
"""

import json
import uuid
from pathlib import Path
import pytest
from app.auth import create_access_token
from app.database import get_db
from app.services.video_editor import generate_ass_subtitles

def test_ass_multi_display_modes(tmp_path):
    """Verifies that all 4 display modes generate valid ASS subtitle events."""
    segs = [
        {
            "start": 0.0,
            "end": 3.0,
            "text": "Yeh video viral hone wali hai",
            "words": [
                {"word": "Yeh", "start": 0.0, "end": 0.5},
                {"word": "video", "start": 0.5, "end": 1.0},
                {"word": "viral", "start": 1.0, "end": 1.6},
                {"word": "hone", "start": 1.6, "end": 2.2},
                {"word": "wali", "start": 2.2, "end": 2.6},
                {"word": "hai", "start": 2.6, "end": 3.0}
            ]
        }
    ]

    # 1. Karaoke Mode (sentence with active word highlight)
    ass_karaoke = tmp_path / "karaoke.ass"
    generate_ass_subtitles(segs, 0.0, ass_karaoke, style_config={"display_mode": "karaoke", "preset": "hormozi"})
    c_karaoke = ass_karaoke.read_text(encoding="utf-8")
    assert "Dialogue: 0" in c_karaoke
    assert "\\k" in c_karaoke

    # 2. Single Word Pop Mode
    ass_single = tmp_path / "single_word.ass"
    generate_ass_subtitles(segs, 0.0, ass_single, style_config={"display_mode": "single_word", "preset": "mrbeast"})
    c_single = ass_single.read_text(encoding="utf-8")
    assert "Dialogue: 0" in c_single
    assert "{\\fscx120\\fscy120}Yeh{\\r}" in c_single or "Yeh" in c_single

    # 3. 2-3 Word Chunks Mode
    ass_chunk = tmp_path / "chunk_2_3.ass"
    generate_ass_subtitles(segs, 0.0, ass_chunk, style_config={"display_mode": "chunk_2_3", "preset": "submagic"})
    c_chunk = ass_chunk.read_text(encoding="utf-8")
    assert "Dialogue: 0" in c_chunk
    assert "Yeh" in c_chunk and "video" in c_chunk and "viral" in c_chunk

    # 4. Clean Sentence Mode
    ass_sent = tmp_path / "sentence.ass"
    generate_ass_subtitles(segs, 0.0, ass_sent, style_config={"display_mode": "sentence", "preset": "clean_reveal"})
    c_sent = ass_sent.read_text(encoding="utf-8")
    assert "Dialogue: 0" in c_sent
    assert "Yeh video viral hone wali hai" in c_sent

def test_ass_devanagari_hindi_font_fallback(tmp_path):
    """Verifies that Devanagari Hindi text automatically triggers Nirmala UI font fallback."""
    hindi_segs = [
        {
            "start": 0.0,
            "end": 2.0,
            "text": "नमस्ते दोस्तों आपका स्वागत है",
            "words": [
                {"word": "नमस्ते", "start": 0.0, "end": 0.6},
                {"word": "दोस्तों", "start": 0.6, "end": 1.2},
                {"word": "स्वागत", "start": 1.2, "end": 2.0}
            ]
        }
    ]

    ass_hindi = tmp_path / "hindi.ass"
    generate_ass_subtitles(hindi_segs, 0.0, ass_hindi, style_config={"font_name": "Impact", "preset": "hormozi"})
    c_hindi = ass_hindi.read_text(encoding="utf-8")
    # Font must be switched to Nirmala UI to prevent square boxes on Windows
    assert "Nirmala UI" in c_hindi
    assert "नमस्ते" in c_hindi

def test_caption_types_and_export_endpoints():
    """Tests the new multi-caption preview and multi-format export endpoints directly."""
    from app.routers.clips import (
        generate_multiple_caption_types,
        apply_caption_type,
        export_clip_subtitles,
        ApplyCaptionTypeRequest
    )
    from app.routers.render import download_clip_video

    user_id = str(uuid.uuid4())
    proj_id = str(uuid.uuid4())
    trans_id = str(uuid.uuid4())
    clip_id = str(uuid.uuid4())

    with get_db() as db:
        db.execute("""
            INSERT INTO users (id, email, hashed_password, full_name)
            VALUES (?, ?, 'hash', 'Caption Tester');
        """, (user_id, f"test_{user_id[:6]}@example.com"))

        db.execute("""
            INSERT INTO projects (id, user_id, title, original_filename, file_path, file_size_bytes, duration_seconds, status)
            VALUES (?, ?, 'Test Video Project', 'dummy.mp4', 'dummy.mp4', 1024, 60.0, 'ready');
        """, (proj_id, user_id))

        db.execute("""
            INSERT INTO transcripts (id, project_id, language, full_text)
            VALUES (?, ?, 'hi', 'Welcome to ClipForge');
        """, (trans_id, proj_id))

        words = [
            {"word": "Welcome", "start": 5.0, "end": 5.8},
            {"word": "to", "start": 5.8, "end": 6.1},
            {"word": "ClipForge", "start": 6.1, "end": 7.0}
        ]
        db.execute("""
            INSERT INTO transcript_segments (id, transcript_id, segment_index, start_time, end_time, text, words_json)
            VALUES (?, ?, 0, 5.0, 7.0, 'Welcome to ClipForge', ?);
        """, (str(uuid.uuid4()), trans_id, json.dumps(words)))

        db.execute("""
            INSERT INTO clips (id, project_id, user_id, title, start_time, end_time, duration, aspect_ratio, status)
            VALUES (?, ?, ?, 'Test Clip Export', 4.0, 10.0, 6.0, '9:16', 'draft');
        """, (clip_id, proj_id, user_id))

    user_mock = {"id": user_id, "email": f"test_{user_id[:6]}@example.com", "role": "creator"}
    token = create_access_token({"sub": user_id, "role": "creator"})

    # 1. Test generate-caption-types
    data = generate_multiple_caption_types(clip_id, current_user=user_mock)
    assert "layouts" in data
    assert any(l["id"] == "karaoke" for l in data["layouts"])
    assert any(l["id"] == "single_word" for l in data["layouts"])
    assert any(l["id"] == "chunk_2_3" for l in data["layouts"])
    assert "presets" in data
    assert len(data["presets"]) >= 8

    # 2. Test apply-caption-type
    res_apply = apply_caption_type(
        clip_id,
        ApplyCaptionTypeRequest(display_mode="single_word", preset="mrbeast"),
        current_user=user_mock
    )
    assert res_apply["success"] is True
    assert res_apply["display_mode"] == "single_word"

    # 3. Test Subtitle Exports (.srt, .vtt, .ass, .txt, .json)
    for fmt in ["srt", "vtt", "ass", "txt", "json"]:
        res_export = export_clip_subtitles(clip_id, fmt, current_user=user_mock)
        assert res_export.status_code == 200
        content = res_export.body.decode("utf-8") if isinstance(res_export.body, bytes) else str(res_export.body)
        assert len(content) > 0
        if fmt == "srt":
            assert "00:00:" in content
            assert "Welcome to ClipForge" in content
        elif fmt == "vtt":
            assert "WEBVTT" in content
        elif fmt == "ass":
            assert "[Script Info]" in content
        elif fmt == "json":
            json_data = json.loads(content)
            assert json_data["clip_id"] == clip_id
            assert len(json_data["segments"]) > 0

    # 4. Test download endpoint with pre-rendered dummy file
    import tempfile
    with tempfile.NamedTemporaryFile(suffix=".mp4", delete=False) as tmp_vid:
        tmp_vid.write(b"\x00\x00\x00 ftypisom")
        dummy_path = tmp_vid.name

    with get_db() as db:
        db.execute("UPDATE clips SET status = 'ready', rendered_file_path = ? WHERE id = ?", (dummy_path, clip_id))

    download_resp = download_clip_video(clip_id, token=token)
    assert download_resp.status_code == 200
    assert "attachment;" in download_resp.headers.get("Content-Disposition", "")
    assert ".mp4" in download_resp.headers.get("Content-Disposition", "")
