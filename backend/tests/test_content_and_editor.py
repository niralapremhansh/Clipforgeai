"""
Tests for AI Content Assistant, Subtitle Generation, and Video Editor Filters.
"""

from pathlib import Path
from app.services.content_assistant import generate_heuristic_content, extract_keywords
from app.services.video_editor import generate_ass_subtitles, hex_to_ass_color

def test_content_assistant_english():
    transcript = "Why do 90% of students struggle with focus during study sessions? The real secret is active recall."
    content = generate_heuristic_content(transcript, "Mastering Focus", "Why do students struggle?")

    assert len(content["titles"]) == 5
    assert len(content["hooks"]) == 3
    assert len(content["hashtags"]) >= 5
    assert "#shorts" in content["hashtags"]
    assert "educational_mcq" in content
    assert len(content["educational_mcq"]["options"]) == 4

def test_content_assistant_hindi():
    transcript = "अगर आप अपनी जिंदगी में सफल होना चाहते हैं तो यह 1 गलती कभी मत करना। समय की कद्र करना सीखो।"
    content = generate_heuristic_content(transcript, "सफलता का नियम", "यह गलती कभी मत करना", language="hi")

    assert len(content["titles"]) == 5
    assert any("गलती" in t or "सफल" in t for t in content["titles"])

def test_ass_subtitle_generation(tmp_path):
    segments = [
        {"start": 0.0, "end": 2.5, "text": "Welcome to ClipForge AI.", "words": [
            {"word": "Welcome", "start": 0.0, "end": 0.8},
            {"word": "to", "start": 0.8, "end": 1.1},
            {"word": "ClipForge", "start": 1.1, "end": 1.8},
            {"word": "AI.", "start": 1.8, "end": 2.5}
        ]}
    ]
    out_ass = tmp_path / "test.ass"
    generate_ass_subtitles(segments, clip_start_time=0.0, output_ass_path=out_ass)

    assert out_ass.exists()
    content = out_ass.read_text(encoding="utf-8")
    assert "[Script Info]" in content
    assert "Dialogue:" in content
    assert "Welcome" in content

def test_hex_to_ass_color():
    white_ass = hex_to_ass_color("#FFFFFF")
    assert white_ass == "&H00FFFFFF"

    yellow_ass = hex_to_ass_color("#FACC15")
    # #FACC15 -> R=FA, G=CC, B=15 -> ASS is &H0015CCFA
    assert yellow_ass == "&H0015CCFA"
