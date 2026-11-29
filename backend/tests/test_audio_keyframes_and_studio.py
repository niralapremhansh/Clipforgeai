"""
Tests for Audio Sound Verification, Dynamic Keyframe Face Tracking,
CapCut Animations & Transitions, and Studio Hub Endpoints.
"""

import json
import uuid
import subprocess
from pathlib import Path
import pytest
from app.services.video_editor import (
    build_keyframe_crop_expression,
    generate_ass_subtitles,
    render_clip,
)
from app.database import get_db

def test_build_keyframe_crop_expression():
    """Verifies that multi-keyframe expressions are correctly constructed with nested if/then and clamping."""
    kfs = [
        {"time": 0.0, "center_x": 0.25},
        {"time": 8.0, "center_x": 0.75},
        {"time": 15.0, "center_x": 0.50}
    ]
    expr = build_keyframe_crop_expression(kfs, 1080, 1920)
    assert "crop=ih*9/16:ih:min(max(0\\," in expr
    assert "if(lt(t\\,8.00)" in expr
    assert "if(lt(t\\,15.00)" in expr
    assert "scale=1080:1920" in expr

def test_ass_large_punchy_mobile_font_sizes(tmp_path):
    """Verifies that captions are rendered with bold, mobile-readable font sizes (>70px) and heavy outlines for 1080x1920 canvas."""
    ass_path = tmp_path / "test_subs.ass"
    segs = [
        {"start": 0.0, "end": 2.5, "text": "Viral Hook Subtitle", "words": [
            {"word": "Viral", "start": 0.0, "end": 0.8},
            {"word": "Hook", "start": 0.8, "end": 1.5},
            {"word": "Subtitle", "start": 1.5, "end": 2.5}
        ]}
    ]
    # Test Hormozi preset (scaled to 92px on 1080x1920 PlayRes)
    generate_ass_subtitles(segs, 0.0, ass_path, preset="hormozi")
    content = ass_path.read_text(encoding="utf-8")
    assert "Style: ClipDefault,Arial Black,92" in content
    assert ",10,0," in content  # outline width 10

    # Test MrBeast preset (scaled to 97px on 1080x1920 PlayRes)
    generate_ass_subtitles(segs, 0.0, ass_path, preset="mrbeast")
    content_mb = ass_path.read_text(encoding="utf-8")
    assert "Style: ClipDefault,Arial Black,97" in content_mb
    assert ",11,5," in content_mb  # outline width 11, shadow 5

    # Test custom user font size slider override
    generate_ass_subtitles(segs, 0.0, ass_path, style_config={"font_size": 50}, preset="hormozi")
    content_custom = ass_path.read_text(encoding="utf-8")
    assert "Style: ClipDefault,Arial Black,110" in content_custom

def test_render_clip_audio_stream_integrity(tmp_path):
    """
    Renders a synthetic video with an audio sine wave tone to verify that
    audio is preserved, encoded as 44.1kHz AAC stereo, and has non-zero duration.
    """
    in_video = tmp_path / "input_with_audio.mp4"
    out_video = tmp_path / "rendered_output.mp4"

    # Create 3-second 16:9 test video with 440Hz test audio tone
    create_cmd = [
        "ffmpeg", "-y",
        "-f", "lavfi", "-i", "testsrc=duration=3:size=640x360:rate=30",
        "-f", "lavfi", "-i", "sine=frequency=440:duration=3",
        "-c:v", "libx264", "-c:a", "aac", "-ar", "44100", "-ac", "2",
        str(in_video)
    ]
    subprocess.run(create_cmd, capture_output=True, check=True)

    kfs = [{"time": 0.0, "center_x": 0.3}, {"time": 1.5, "center_x": 0.7}]
    res = render_clip(
        input_video_path=in_video,
        output_video_path=out_video,
        start_time=0.5,
        end_time=2.5,
        aspect_ratio="9:16",
        face_keyframes=kfs,
        camera_animation="zoom_in",
        transition="white_flash",
        normalize_audio=True
    )
    assert Path(res["output_path"]).exists()
    assert res["file_size_bytes"] > 0

    # Probe output streams to guarantee audio is present and stereo 44.1kHz
    probe_cmd = ["ffprobe", "-v", "quiet", "-print_format", "json", "-show_streams", str(out_video)]
    probe_res = subprocess.run(probe_cmd, capture_output=True, text=True, check=True)
    probe_data = json.loads(probe_res.stdout)
    audio_streams = [s for s in probe_data.get("streams", []) if s.get("codec_type") == "audio"]
    assert len(audio_streams) >= 1
    assert audio_streams[0]["codec_name"] == "aac"
    assert int(audio_streams[0]["channels"]) == 2
    assert int(audio_streams[0]["sample_rate"]) == 44100

def test_clip_studio_and_session_endpoints():
    """Tests session auto-save, keyframe updates, and listing user clips in the Studio hub."""
    from app.routers.clips import (
        SaveKeyframesRequest,
        SaveSessionRequest,
        update_clip_keyframes,
        save_clip_session,
        get_clip,
        list_all_user_clips,
    )

    uid = uuid.uuid4().hex[:8]
    user_id = f"test-user-studio-{uid}"
    proj_id = f"test-proj-studio-{uid}"
    clip_id = f"test-clip-studio-{uid}"

    with get_db() as db:
        db.execute("""
            INSERT INTO users (id, email, hashed_password, full_name)
            VALUES (?, ?, 'hash', 'Studio Tester');
        """, (user_id, f"studio_{uid}@example.com"))

        db.execute("""
            INSERT INTO projects (id, user_id, title, original_filename, file_path, file_size_bytes)
            VALUES (?, ?, 'Studio Demo Video', 'demo.mp4', 'dummy.mp4', 1000);
        """, (proj_id, user_id))

        db.execute("""
            INSERT INTO clips (id, project_id, user_id, title, start_time, end_time, duration, status)
            VALUES (?, ?, ?, 'Viral Keyframe Clip', 10.0, 30.0, 20.0, 'draft');
        """, (clip_id, proj_id, user_id))

    user_mock = {"id": user_id, "email": "test@example.com", "role": "creator"}

    # 1. Save manual keyframes
    kfs = [
        {"time": 0.0, "center_x": 0.25, "label": "Speaker A (Left)"},
        {"time": 7.5, "center_x": 0.75, "label": "Speaker B (Right)"}
    ]
    kf_res = update_clip_keyframes(clip_id, SaveKeyframesRequest(keyframes=kfs), current_user=user_mock)
    assert kf_res["count"] == 2

    # 2. Auto-save session (Claude-style resume timestamp)
    sess_res = save_clip_session(clip_id, SaveSessionRequest(
        last_edit_position=14.8,
        face_keyframes=kfs,
        caption_style={"preset": "hormozi", "video_filter": "cinematic"}
    ), current_user=user_mock)
    assert sess_res["last_edit_position"] == 14.8

    # 3. Retrieve clip and verify session position & keyframes are preserved
    clip_data = get_clip(clip_id, current_user=user_mock)
    assert clip_data["last_edit_position"] == 14.8
    assert len(clip_data["face_keyframes"]) == 2

    # 4. List all user clips for Studio Hub
    clips_list = list_all_user_clips(current_user=user_mock)
    assert len(clips_list) >= 1
    found_clip = next(c for c in clips_list if c["id"] == clip_id)
    assert found_clip["project_title"] == "Studio Demo Video"
    assert found_clip["last_edit_position"] == 14.8
