"""
End-to-End Media Pipeline Tests:
Creates real synthetic test media with FFmpeg and executes:
1. Video probing (metadata extraction).
2. Clip rendering with 9:16 vertical reframing and ASS subtitles.
3. Thumbnail frame extraction and text overlay.
"""

import subprocess
import shutil
from pathlib import Path
import pytest
from app.services.video_probe import probe_video
from app.services.video_editor import render_clip
from app.services.thumbnail_generator import extract_frame, generate_thumbnail_with_overlay

@pytest.fixture(scope="module")
def sample_video_path(tmp_path_factory):
    """Generates a real 4-second 720p MP4 test video with audio using FFmpeg."""
    tmp_dir = tmp_path_factory.mktemp("media")
    video_path = tmp_dir / "sample_test_video.mp4"

    ffmpeg_cmd = shutil.which("ffmpeg") or "ffmpeg"
    cmd = [
        ffmpeg_cmd,
        "-y",
        "-f", "lavfi", "-i", "testsrc=duration=4:size=1280x720:rate=30",
        "-f", "lavfi", "-i", "sine=frequency=1000:duration=4",
        "-c:v", "libx264",
        "-preset", "ultrafast",
        "-c:a", "aac",
        "-b:a", "128k",
        "-pix_fmt", "yuv420p",
        str(video_path)
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    assert res.returncode == 0, f"FFmpeg sample generation failed: {res.stderr}"
    assert video_path.exists()
    return video_path

def test_ffprobe_metadata_extraction(sample_video_path):
    """Verifies that ffprobe accurately detects duration, resolution, codecs, and fps."""
    meta = probe_video(sample_video_path)

    assert meta["width"] == 1280
    assert meta["height"] == 720
    assert meta["duration_seconds"] >= 3.8
    assert meta["video_codec"] == "h264"
    assert meta["audio_codec"] == "aac"
    assert meta["aspect_ratio"] == "16:9"
    assert meta["fps"] == 30.0

def test_ffmpeg_render_vertical_clip(sample_video_path, tmp_path):
    """Verifies that render_clip trims, reframes to 9:16 (1080x1920), burns subtitles, and outputs valid playable MP4."""
    out_clip = tmp_path / "rendered_vertical_clip.mp4"
    dummy_segments = [
        {"start": 0.5, "end": 2.5, "text": "This is a real vertical clip."}
    ]

    result = render_clip(
        input_video_path=sample_video_path,
        output_video_path=out_clip,
        start_time=0.5,
        end_time=3.0,
        aspect_ratio="9:16",
        framing_mode="center",
        segments=dummy_segments,
        burn_subtitles=True,
        normalize_audio=True
    )

    assert out_clip.exists()
    assert result["file_size_bytes"] > 1000
    assert result["aspect_ratio"] == "9:16"
    assert result["width"] == 1080
    assert result["height"] == 1920

    # Probe rendered output to ensure valid encoding
    rendered_meta = probe_video(out_clip)
    assert rendered_meta["width"] == 1080
    assert rendered_meta["height"] == 1920
    assert rendered_meta["video_codec"] == "h264"
    assert rendered_meta["duration_seconds"] >= 2.0

def test_thumbnail_pipeline(sample_video_path, tmp_path):
    """Verifies frame extraction and custom text overlay thumbnail generation."""
    frame_path = tmp_path / "frame_at_1s.jpg"
    extract_frame(sample_video_path, timestamp=1.0, output_image_path=frame_path)
    assert frame_path.exists()
    assert frame_path.stat().st_size > 1000

    thumb_path = tmp_path / "final_thumbnail.jpg"
    generate_thumbnail_with_overlay(
        frame_path=frame_path,
        output_path=thumb_path,
        overlay_text="VIRAL REEL HOOK",
        font_size=40,
        aspect_ratio="9:16"
    )
    assert thumb_path.exists()
    assert thumb_path.stat().st_size > 1000
