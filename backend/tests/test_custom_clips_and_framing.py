"""
ClipForge AI - Tests for Vertical Framing, Custom Clips, YouTube Shorts Scheduler & Deep Hooking
Verifies:
1. Custom clip creation (create_custom_clip) with auto-slicing captions.
2. Clip boundary adjustment (update_clip) re-slicing transcript segments.
3. YouTube Shorts scheduler (schedule_post) auto-queuing renders for draft clips.
4. Render MP4 download endpoint (download_clip_video) supporting token query.
5. All 4 Vertical Framing modes (Center, Face Track, Blur Fill, 2-Speaker Split) in FFmpeg.
6. Deep Hooking & Punchline engine (detect_clips & calculate_viral_score).
"""

import json
import shutil
import subprocess
import uuid
from pathlib import Path
import pytest

from app.auth import create_access_token, hash_password
from app.database import get_db, init_db
from app.routers.clips import create_custom_clip, update_clip, CreateCustomClipRequest, UpdateClipRequest
from app.routers.social import schedule_post, SchedulePostRequest
from app.routers.render import download_clip_video
from app.services.video_editor import render_clip
from app.services.clip_detector import detect_clips, calculate_viral_score, evaluate_deep_hook

@pytest.fixture(scope="module", autouse=True)
def setup_db():
    init_db()

@pytest.fixture(scope="module")
def sample_project_and_user(tmp_path_factory):
    """Sets up a test user, test video, project, and transcript with segments."""
    user_id = str(uuid.uuid4())
    proj_id = str(uuid.uuid4())
    trans_id = str(uuid.uuid4())

    tmp_dir = tmp_path_factory.mktemp("test_media")
    dummy_video = tmp_dir / "test_video.mp4"

    ffmpeg = shutil.which("ffmpeg") or "ffmpeg"
    cmd = [
        ffmpeg, "-y",
        "-f", "lavfi", "-i", "testsrc=duration=4:size=1280x720:rate=30",
        "-f", "lavfi", "-i", "sine=frequency=1000:duration=4",
        "-c:v", "libx264", "-c:a", "aac", str(dummy_video)
    ]
    subprocess.run(cmd, capture_output=True, check=True)

    with get_db() as db:
        # Create user
        db.execute(
            "INSERT INTO users (id, email, hashed_password, full_name, role) VALUES (?, ?, ?, ?, 'creator')",
            (user_id, f"test_{user_id[:6]}@clipforge.ai", hash_password("pass123"), "Test Creator")
        )
        # Create project
        db.execute("""
            INSERT INTO projects (
                id, user_id, title, original_filename, file_path, file_size_bytes,
                duration_seconds, width, height, fps, video_codec, audio_codec, status
            ) VALUES (?, ?, ?, ?, ?, ?, 120.0, 1280, 720, 30.0, 'h264', 'aac', 'ready');
        """, (proj_id, user_id, "Masterclass Podcast", "test_video.mp4", str(dummy_video), 50000))

        # Create transcript
        db.execute(
            "INSERT INTO transcripts (id, project_id, language, full_text) VALUES (?, ?, 'en', 'Why do most startups fail?')",
            (trans_id, proj_id)
        )

        # Create transcript segments
        test_segments = [
            (0, 0.0, 5.0, "Why do most startups fail in their first year?"),
            (1, 5.0, 12.0, "The biggest mistake they make is not talking to users."),
            (2, 12.0, 22.0, "If you want to build a ₹10 crore business, test first."),
            (3, 22.0, 35.0, "And that is why you should never launch blind! Boom.")
        ]
        for idx, s, e, txt in test_segments:
            db.execute("""
                INSERT INTO transcript_segments (id, transcript_id, segment_index, start_time, end_time, text, words_json)
                VALUES (?, ?, ?, ?, ?, ?, ?);
            """, (str(uuid.uuid4()), trans_id, idx, s, e, txt, json.dumps([{"word": w, "start": s, "end": e} for w in txt.split()])))

    token = create_access_token({"sub": user_id, "email": "test@clipforge.ai"})
    user_dict = {
        "id": user_id,
        "email": f"test_{user_id[:6]}@clipforge.ai",
        "full_name": "Test Creator",
        "role": "creator"
    }

    return {
        "user": user_dict,
        "user_id": user_id,
        "project_id": proj_id,
        "token": token,
        "video_path": dummy_video
    }

def test_feature_1_create_custom_clip_with_auto_sliced_captions(sample_project_and_user):
    """Verifies create_custom_clip creates a clip and automatically attaches sliced captions."""
    p_id = sample_project_and_user["project_id"]
    user = sample_project_and_user["user"]

    req = CreateCustomClipRequest(
        title="Startups Biggest Mistake",
        start_time=4.5,
        end_time=25.0,
        aspect_ratio="9:16",
        framing_mode="split_screen"
    )

    data = create_custom_clip(p_id, req, current_user=user)

    assert data["title"] == "Startups Biggest Mistake"
    assert data["start_time"] == 4.5
    assert data["end_time"] == 25.0
    assert data["duration"] == 20.5
    assert data["framing_mode"] == "split_screen"
    assert "segments" in data
    # Sliced segments overlapping [4.5, 25.0]
    assert len(data["segments"]) >= 2
    assert any("biggest mistake" in s["text"].lower() for s in data["segments"])

def test_feature_2_update_clip_boundaries_and_resync_captions(sample_project_and_user):
    """Verifies update_clip re-slices transcript segments when start/end times change."""
    p_id = sample_project_and_user["project_id"]
    user = sample_project_and_user["user"]

    # First create a custom clip
    c_res = create_custom_clip(p_id, CreateCustomClipRequest(
        title="Initial Clip",
        start_time=0.0,
        end_time=10.0
    ), current_user=user)
    clip_id = c_res["id"]

    # Update boundaries to [15.0, 35.0]
    update_req = UpdateClipRequest(
        start_time=15.0,
        end_time=35.0,
        framing_mode="blur_fill"
    )
    updated = update_clip(clip_id, update_req, current_user=user)

    assert updated["start_time"] == 15.0
    assert updated["end_time"] == 35.0
    assert updated["framing_mode"] == "blur_fill"
    assert "segments" in updated
    # Should contain segment 2 and 3
    texts = [s["text"] for s in updated["segments"]]
    assert any("boom" in t.lower() for t in texts)

def test_feature_3_schedule_draft_clip_auto_queues_rendering(sample_project_and_user):
    """Verifies scheduling a draft clip auto-queues rendering in background instead of rejecting with 400."""
    p_id = sample_project_and_user["project_id"]
    user = sample_project_and_user["user"]

    # Create draft clip
    c_res = create_custom_clip(p_id, CreateCustomClipRequest(
        title="Short for YouTube",
        start_time=0.0,
        end_time=20.0
    ), current_user=user)
    clip_id = c_res["id"]

    schedule_req = SchedulePostRequest(
        clip_id=clip_id,
        platform="youtube",
        title="Why Startups Fail #Shorts",
        description="Watch full breakdown on YouTube.",
        tags="#shorts,#viral,#trending",
        scheduled_time="2026-10-30T10:00:00"
    )

    data = schedule_post(schedule_req, background_tasks=None, current_user=user)
    assert data["title"] == "Why Startups Fail #Shorts"
    assert data["status"] == "scheduled"
    assert data["clip_id"] == clip_id

def test_feature_4_download_clip_token_auth(sample_project_and_user, tmp_path):
    """Verifies download_clip_video supports downloading with ?token= parameter."""
    p_id = sample_project_and_user["project_id"]
    token = sample_project_and_user["token"]
    user = sample_project_and_user["user"]

    c_res = create_custom_clip(p_id, CreateCustomClipRequest(
        title="Download Test Clip",
        start_time=0.0,
        end_time=3.0
    ), current_user=user)
    clip_id = c_res["id"]

    # Mark as ready with dummy output file
    rendered_file = tmp_path / "rendered.mp4"
    rendered_file.write_bytes(b"dummy mp4 video bytes")

    with get_db() as db:
        db.execute(
            "UPDATE clips SET status = 'ready', rendered_file_path = ? WHERE id = ?",
            (str(rendered_file), clip_id)
        )

    # Call download_clip_video with token query parameter
    resp = download_clip_video(clip_id, token=token, credentials=None)
    assert resp.status_code == 200
    assert resp.path == str(rendered_file)

def test_feature_5_all_four_framing_modes(sample_project_and_user, tmp_path):
    """Verifies that all 4 vertical framing modes render valid MP4 files with FFmpeg."""
    in_video = sample_project_and_user["video_path"]
    modes = ["center", "face_track", "blur_fill", "split_screen"]

    dummy_segments = [
        {"start": 0.5, "end": 2.0, "text": "Testing Vertical Reframing", "words": [{"word": "Testing", "start": 0.5, "end": 1.0}]}
    ]

    for mode in modes:
        out_video = tmp_path / f"test_render_{mode}.mp4"
        result = render_clip(
            input_video_path=in_video,
            output_video_path=out_video,
            start_time=0.5,
            end_time=2.5,
            aspect_ratio="9:16",
            framing_mode=mode,
            segments=dummy_segments,
            burn_subtitles=True,
            normalize_audio=True
        )

        assert out_video.exists()
        assert result["file_size_bytes"] > 2000
        assert result["width"] == 1080
        assert result["height"] == 1920
        assert result["aspect_ratio"] == "9:16"
        out_video.unlink()

def test_feature_6_deep_hooking_and_punchline_detection():
    """Verifies that deep hooking engine scores viral curiosity questions, penalizes fillers, and rewards punchlines."""
    # Question + Curiosity hook
    score_q, desc_q = evaluate_deep_hook("Why does nobody talk about this hidden marketing secret?")
    assert score_q >= 25
    assert "question" in desc_q.lower() or "intrigue" in desc_q.lower()

    # Conversational filler opener (should be penalized)
    score_filler, desc_filler = evaluate_deep_hook("Yeah basically um like I said we were just hanging out.")
    assert score_filler <= 12
    assert "filler" in desc_filler.lower()

    # Candidate segments with punchline and resolution
    candidate = [
        {"start": 0.0, "end": 8.0, "text": "What is the #1 reason founders go bankrupt?"},
        {"start": 8.0, "end": 20.0, "text": "They spend ₹50 lakh on marketing before having a product."},
        {"start": 20.0, "end": 32.0, "text": "And that is why the company dies! Boom."}
    ]
    viral = calculate_viral_score(candidate, duration=32.0)
    assert viral["total_score"] >= 85
    assert viral["breakdown"]["hook_strength"]["score"] >= 24
