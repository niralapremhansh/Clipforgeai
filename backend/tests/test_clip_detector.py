"""
Tests for Intelligent Clip Detection, Hook Analysis, and Viral Potential Scoring.
"""

from app.services.clip_detector import (
    calculate_viral_score,
    detect_clips,
    detect_full_video_60s_chunks,
    evaluate_hook,
    evaluate_completeness,
    evaluate_pacing,
    evaluate_curiosity
)

def test_hook_evaluation():
    score1, desc1 = evaluate_hook("Why does nobody talk about this marketing mistake?")
    assert score1 >= 18
    assert "engaging question" in desc1 or "hook trigger" in desc1

    score2, desc2 = evaluate_hook("Today we are going to look at some standard charts.")
    assert score2 < 18

    # Hindi hook test
    score_hi, desc_hi = evaluate_hook("क्या आप जानते हैं यह 1 गलती आपका पूरा बिजनेस बर्बाद कर सकती है?")
    assert score_hi >= 18

def test_completeness_evaluation():
    complete_segs = [
        {"start": 0.0, "end": 5.0, "text": "Here is the key insight you need."},
        {"start": 5.0, "end": 10.0, "text": "Always focus on first principles."}
    ]
    score_comp, desc_comp = evaluate_completeness(complete_segs)
    assert score_comp >= 20

    hanging_segs = [
        {"start": 0.0, "end": 5.0, "text": "And then we looked at"},
        {"start": 5.0, "end": 10.0, "text": "the market because we wanted"}
    ]
    score_hang, desc_hang = evaluate_completeness(hanging_segs)
    assert score_hang < score_comp

def test_detect_clips_pipeline():
    dummy_segments = [
        {"index": 0, "start": 0.0, "end": 8.0, "text": "Why do most startup founders fail in their first year?"},
        {"index": 1, "start": 8.0, "end": 18.0, "text": "The secret is that they build products without talking to customers."},
        {"index": 2, "start": 18.0, "end": 28.0, "text": "If you want real growth, test your hypothesis with ten people first."},
        {"index": 3, "start": 28.0, "end": 38.0, "text": "This simple rule will save you months of wasted effort."},
        {"index": 4, "start": 38.0, "end": 48.0, "text": "Now moving on to the next topic of financial accounting."}
    ]

    clips = detect_clips(dummy_segments, min_duration=15.0, max_duration=40.0, max_clips=2)
    assert len(clips) >= 1
    top_clip = clips[0]
    assert "viral_score" in top_clip
    assert top_clip["viral_score"] >= 65
    assert "score_breakdown" in top_clip
    assert top_clip["duration"] >= 15.0

def test_detect_full_video_60s_chunks():
    # 180-second video with segments every 10 seconds
    dummy_segments = [
        {"index": i, "start": float(i * 10), "end": float((i + 1) * 10), "text": f"Sentence number {i}."}
        for i in range(18)
    ]
    chunks = detect_full_video_60s_chunks(dummy_segments, total_duration=180.0, target_chunk_seconds=60.0)
    assert len(chunks) == 3
    assert chunks[0]["start_time"] == 0.0
    assert chunks[0]["end_time"] == 60.0
    assert chunks[0]["clip_type"] == "sequential_60s"
    assert chunks[1]["start_time"] == 60.0
    assert chunks[1]["end_time"] == 120.0
    assert chunks[2]["start_time"] == 120.0
    assert chunks[2]["end_time"] == 180.0
    assert "Part 1" in chunks[0]["title"]
    assert "Part 2" in chunks[1]["title"]
    assert "Part 3" in chunks[2]["title"]
