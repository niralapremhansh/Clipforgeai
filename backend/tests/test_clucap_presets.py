"""
Tests for Clucap-style Subtitle Presets and Green-Screen Chromakey Exports.
"""

import os
os.environ["TESTING"] = "true"

from pathlib import Path
import pytest
from app.services.video_editor import generate_ass_subtitles, render_chromakey_subtitles
from app.services.video_probe import probe_video

def test_clucap_neon_and_glow_presets(tmp_path):
    segments = [
        {
            "start": 0.0,
            "end": 2.5,
            "text": "Never make this mistake in coding.",
            "words": [
                {"start": 0.0, "end": 0.5, "word": "Never"},
                {"start": 0.5, "end": 1.0, "word": "make"},
                {"start": 1.0, "end": 1.5, "word": "this"},
                {"start": 1.5, "end": 2.0, "word": "mistake"},
                {"start": 2.0, "end": 2.5, "word": "in coding."}
            ]
        }
    ]

    # 1. Test Neon Preset
    neon_ass = tmp_path / "neon.ass"
    generate_ass_subtitles(segments, 0.0, neon_ass, style_config={"preset": "neon"})
    assert neon_ass.exists()
    neon_content = neon_ass.read_text(encoding="utf-8")
    assert "PlayResX: 1080" in neon_content
    assert "\\k" in neon_content

    # 2. Test Bounce Kinetic Pop
    bounce_ass = tmp_path / "bounce.ass"
    generate_ass_subtitles(segments, 0.0, bounce_ass, style_config={"animation_style": "bounce"})
    assert bounce_ass.exists()
    bounce_content = bounce_ass.read_text(encoding="utf-8")
    assert "\\fscx120\\fscy120" in bounce_content

def test_chromakey_green_screen_render(tmp_path):
    out_video = tmp_path / "green_screen_subs.mp4"
    segments = [
        {
            "start": 0.0,
            "end": 2.0,
            "text": "Viral hook on green screen.",
            "words": [
                {"start": 0.0, "end": 1.0, "word": "Viral"},
                {"start": 1.0, "end": 2.0, "word": "hook."}
            ]
        }
    ]

    res = render_chromakey_subtitles(
        output_video_path=out_video,
        duration=2.0,
        segments=segments,
        chromakey_color="0x00FF00",
        width=540,
        height=960
    )
    assert out_video.exists()
    assert res["file_size_bytes"] > 0

    # Probe properties with ffprobe
    meta = probe_video(out_video)
    assert meta["width"] == 540
    assert meta["height"] == 960

def test_extended_presets_and_y_offset_placement(tmp_path):
    segments = [
        {"start": 0.0, "end": 2.0, "text": "Viral hook luxury", "words": []}
    ]
    # Test red_alert preset with custom y_offset_percent
    red_ass = tmp_path / "red.ass"
    generate_ass_subtitles(
        segments,
        0.0,
        red_ass,
        style_config={"preset": "red_alert", "y_offset_percent": 25.0, "horizontal_align": "center"}
    )
    assert red_ass.exists()
    content = red_ass.read_text(encoding="utf-8")
    assert "ClipDefault" in content

    # Test golden_luxury preset with custom lower third
    gold_ass = tmp_path / "gold.ass"
    generate_ass_subtitles(
        segments,
        0.0,
        gold_ass,
        style_config={"preset": "golden_luxury", "y_offset_percent": 75.0, "horizontal_align": "right"}
    )
    assert gold_ass.exists()

def test_ai_clip_position_analyzer():
    from app.routers.clips import analyze_clip_ai_position
    # Test 2-speaker split screen placement
    pos_split = analyze_clip_ai_position("dummy.mp4", 5.0, "split_screen")
    assert pos_split["position"] == "middle"
    assert pos_split["y_offset_percent"] == 50.0

    # Test general fallback
    pos_gen = analyze_clip_ai_position("non_existent_video.mp4", 0.0, "center")
    assert "position" in pos_gen
    assert "y_offset_percent" in pos_gen
    assert "reason" in pos_gen
