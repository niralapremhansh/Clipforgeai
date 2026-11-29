"""
Tests for Two Clip Modes (Viral Hooks vs 60s Sequential Slicer),
Boundary Extension Caption Re-sync, and Active Speaker Auto-Focus.
"""

import json
import uuid
import pytest
from unittest.mock import MagicMock, patch
from pathlib import Path
from app.database import get_db, init_db
from app.routers.clips import auto_detect_clips, DetectClipsRequest
from app.services.clip_detector import (
    detect_clips,
    detect_full_video_60s_chunks,
    format_seconds_to_timestamp
)
from app.services.video_editor import detect_face_and_pose
from app.services.transcription import get_urdu_suppress_tokens

@pytest.fixture(scope="module", autouse=True)
def setup_db():
    init_db()

def test_format_seconds_to_timestamp():
    assert format_seconds_to_timestamp(0) == "0:00"
    assert format_seconds_to_timestamp(45) == "0:45"
    assert format_seconds_to_timestamp(65) == "1:05"
    assert format_seconds_to_timestamp(132) == "2:12"

def test_sequential_60s_full_video_coverage():
    """Verifies that sequential 60s chunking covers 100% of the video duration with zero gaps."""
    # 240-second (4-minute) video with segments every 15 seconds
    segments = [
        {"index": i, "start": float(i * 15), "end": float((i + 1) * 15), "text": f"Chapter statement {i}."}
        for i in range(16)
    ]
    chunks = detect_full_video_60s_chunks(segments, total_duration=240.0, target_chunk_seconds=60.0)
    
    assert len(chunks) == 4
    # Check 100% consecutive boundary continuity
    for idx in range(len(chunks) - 1):
        assert chunks[idx]["end_time"] == chunks[idx + 1]["start_time"]
    
    assert chunks[0]["start_time"] == 0.0
    assert chunks[-1]["end_time"] == 240.0
    for c in chunks:
        assert c["clip_type"] == "sequential_60s"
        assert "Part " in c["title"]

def test_custom_duration_video_slicer():
    """Verifies that the full video slicer dynamically adjusts to custom seconds (e.g. 30s, 45s, 90s)."""
    # 180-second video with segments every 10 seconds
    segments = [
        {"index": i, "start": float(i * 10), "end": float((i + 1) * 10), "text": f"Segment line {i}."}
        for i in range(18)
    ]
    # Slicing into 30s parts -> should produce 6 parts
    chunks_30 = detect_full_video_60s_chunks(segments, total_duration=180.0, target_chunk_seconds=30.0)
    assert len(chunks_30) == 6
    assert chunks_30[0]["start_time"] == 0.0
    assert chunks_30[-1]["end_time"] == 180.0
    for idx in range(len(chunks_30) - 1):
        assert chunks_30[idx]["end_time"] == chunks_30[idx + 1]["start_time"]

    # Slicing into 45s parts -> should produce 4 parts
    chunks_45 = detect_full_video_60s_chunks(segments, total_duration=180.0, target_chunk_seconds=45.0)
    assert len(chunks_45) == 4
    assert chunks_45[0]["start_time"] == 0.0
    assert chunks_45[-1]["end_time"] == 180.0

def test_short_video_sequential_single_chunk():
    """Videos under 75 seconds become a single Part 1 chunk."""
    segments = [{"index": 0, "start": 0.0, "end": 42.0, "text": "Quick intro and summary."}]
    chunks = detect_full_video_60s_chunks(segments, total_duration=42.0, target_chunk_seconds=60.0)
    assert len(chunks) == 1
    assert chunks[0]["start_time"] == 0.0
    assert chunks[0]["end_time"] == 42.0
    assert chunks[0]["title"] == "Part 1 (0:00 - 0:42)"
    assert chunks[0]["clip_type"] == "sequential_60s"

def test_urdu_suppress_tokens_extraction():
    """Ensures Urdu script tokens are correctly extracted from tokenizer to prevent hallucination."""
    mock_model = MagicMock()
    mock_tokenizer = MagicMock()
    mock_tokenizer.get_vocab_size.return_value = 5
    # Token 2 has Urdu character \u0627 (Alef), Token 3 has Devanagari \u0915 (Ka)
    mock_tokenizer.decode.side_effect = lambda ids: {
        0: "hello",
        1: "world",
        2: "سلام",   # Urdu / Arabic
        3: "नमस्ते",  # Hindi Devanagari
        4: "business"
    }[ids[0]]
    mock_model.hf_tokenizer = mock_tokenizer

    tokens = get_urdu_suppress_tokens(mock_model)
    assert 2 in tokens
    assert 3 not in tokens

def test_detect_face_and_pose_fallback_safe():
    """Verifies that face and active speaker analysis returns safe fallbacks on missing or short media."""
    res = detect_face_and_pose(Path("non_existent_video.mp4"), start_time=0.0, duration=10.0)
    assert res["center_x"] == 0.5
    assert res["center_y"] == 0.35
    assert res["smart_caption_y"] == 78.0

def test_auto_detect_clips_endpoint_modes():
    """Tests the /clips/{project_id}/detect endpoint for viral_hook and sequential_60s with custom chunk duration."""
    user_id = str(uuid.uuid4())
    proj_id = str(uuid.uuid4())
    trans_id = str(uuid.uuid4())

    with get_db() as db:
        db.execute("""
            INSERT INTO users (id, email, hashed_password, full_name)
            VALUES (?, ?, 'pw', 'Clip Tester');
        """, (user_id, f"test_{user_id[:6]}@example.com"))

        db.execute("""
            INSERT INTO projects (id, user_id, title, original_filename, file_path, file_size_bytes, duration_seconds)
            VALUES (?, ?, 'Test Viral Pod', 'pod.mp4', 'dummy.mp4', 1024, 180.0);
        """, (proj_id, user_id))

        db.execute("""
            INSERT INTO transcripts (id, project_id, language, full_text)
            VALUES (?, ?, 'en', 'Full transcript text');
        """, (trans_id, proj_id))

        for i in range(12):
            db.execute("""
                INSERT INTO transcript_segments (id, transcript_id, segment_index, start_time, end_time, text)
                VALUES (?, ?, ?, ?, ?, ?);
            """, (str(uuid.uuid4()), trans_id, i, float(i * 15), float((i + 1) * 15), f"Segment discussion sentence {i}."))

    current_user = {"id": user_id, "email": "test@example.com"}

    # 1. Test Mode: viral_hook
    req_hook = DetectClipsRequest(min_duration=15.0, max_duration=60.0, max_clips=3, mode="viral_hook")
    res_hook = auto_detect_clips(proj_id, req_hook, current_user=current_user)
    assert "clips" in res_hook
    assert len(res_hook["clips"]) >= 1
    assert res_hook["clips"][0]["clip_type"] == "viral_hook"

    # 2. Test Mode: sequential_60s with custom chunk_duration = 45s (180s total -> 4 parts)
    req_seq = DetectClipsRequest(mode="sequential_60s", chunk_duration=45.0)
    res_seq = auto_detect_clips(proj_id, req_seq, current_user=current_user)
    assert len(res_seq["clips"]) == 4
    for c in res_seq["clips"]:
        assert c["clip_type"] == "sequential_60s"
        assert "Part " in c["title"]

def test_boundary_extension_resync_and_clamping():
    """Verifies that resyncing or changing boundaries clamps safely and returns full range segments."""
    from app.routers.clips import resync_clip_transcript, ResyncTranscriptRequest, update_clip, UpdateClipRequest
    from app.services.video_editor import generate_ass_subtitles

    user_id = str(uuid.uuid4())
    proj_id = str(uuid.uuid4())
    trans_id = str(uuid.uuid4())
    clip_id = str(uuid.uuid4())

    with get_db() as db:
        db.execute("INSERT INTO users (id, email, hashed_password, full_name) VALUES (?, ?, 'pw', 'U');", (user_id, f"{user_id[:6]}@x.com"))
        db.execute("INSERT INTO projects (id, user_id, title, original_filename, file_path, file_size_bytes, duration_seconds) VALUES (?, ?, 'P', 'p.mp4', 'p.mp4', 100, 100.0);", (proj_id, user_id))
        db.execute("INSERT INTO transcripts (id, project_id, language, full_text) VALUES (?, ?, 'en', 't');", (trans_id, proj_id))
        for i in range(10):
            db.execute("INSERT INTO transcript_segments (id, transcript_id, segment_index, start_time, end_time, text) VALUES (?, ?, ?, ?, ?, ?);",
                       (str(uuid.uuid4()), trans_id, i, float(i * 10), float((i + 1) * 10), f"Phrase {i}."))
        db.execute("INSERT INTO clips (id, project_id, user_id, title, start_time, end_time, duration) VALUES (?, ?, ?, 'Clip', 20.0, 40.0, 20.0);",
                   (clip_id, proj_id, user_id))

    current_user = {"id": user_id, "email": "u@x.com"}

    # Resync with extended boundary: 10.0 to 80.0
    res = resync_clip_transcript(clip_id, ResyncTranscriptRequest(start_time=10.0, end_time=80.0), current_user=current_user)
    assert res["start_time"] == 10.0
    assert res["end_time"] == 80.0
    assert len(res["segments"]) >= 7

    # Update with out-of-bounds end_time (> 100s) -> should clamp to 100.0
    up = update_clip(clip_id, UpdateClipRequest(start_time=0.0, end_time=9999.0), current_user=current_user)
    assert up["end_time"] == 100.0
    assert up["start_time"] == 0.0
    assert up["duration"] == 100.0
