"""
ClipForge AI - Fast Transcription Engine Tests
Verifies CUDA/CPU auto-detection, greedy decoding configuration (beam_size=1),
offline-first model caching, and multi-speed modes.
"""

import os
from unittest.mock import MagicMock, patch
from pathlib import Path
import pytest
from app.config import settings
from app.services.transcription import (
    get_engine_status,
    get_whisper_model,
    transcribe_video,
    extract_audio_wav
)

def test_engine_status_hardware_detection():
    """Verifies get_engine_status detects system capabilities correctly."""
    status = get_engine_status()
    assert "device" in status
    assert "compute_type" in status
    assert "cpu_cores" in status
    assert status["cpu_cores"] >= 1
    assert "speed_multiplier" in status
    assert "hardware_badge" in status

def test_speed_mode_hyperparameters():
    """Verifies that 'fast' mode configures greedy decoding (beam_size=1) and disables previous text conditioning."""
    mock_model = MagicMock()
    mock_info = MagicMock()
    mock_info.language = "en"
    mock_info.language_probability = 0.99
    mock_info.duration = 10.0

    mock_segment = MagicMock()
    mock_segment.words = []
    mock_segment.text = "Hello world fast transcription"
    mock_segment.start = 0.0
    mock_segment.end = 2.5
    mock_segment.no_speech_prob = 0.05

    mock_model.transcribe.return_value = ([mock_segment], mock_info)

    with patch("app.services.transcription.get_whisper_model", return_value=mock_model), \
         patch("app.services.transcription.extract_audio_wav", return_value=Path("dummy.wav")), \
         patch("pathlib.Path.exists", return_value=True):

        # 1. Test fast mode
        result_fast = transcribe_video("dummy_video.mp4", speed_mode="fast")
        assert result_fast["speed_mode"] == "fast"
        assert result_fast["full_text"] == "Hello world fast transcription"
        
        args, kwargs = mock_model.transcribe.call_args
        assert kwargs["beam_size"] == 1
        assert kwargs["best_of"] == 1
        assert kwargs["condition_on_previous_text"] is False
        assert kwargs["temperature"] == 0.0
        assert kwargs["vad_filter"] is True

        # 2. Test balanced mode
        result_balanced = transcribe_video("dummy_video.mp4", speed_mode="balanced")
        assert result_balanced["speed_mode"] == "balanced"
        args, kwargs = mock_model.transcribe.call_args
        assert kwargs["beam_size"] == 2
        assert kwargs["condition_on_previous_text"] is False

        # 3. Test accurate mode
        result_accurate = transcribe_video("dummy_video.mp4", speed_mode="accurate")
        assert result_accurate["speed_mode"] == "accurate"
        args, kwargs = mock_model.transcribe.call_args
        assert kwargs["beam_size"] == 5
        assert kwargs["condition_on_previous_text"] is True

def test_extract_audio_wav_command():
    """Verifies that extract_audio_wav invokes FFmpeg with multithreaded fast flags."""
    with patch("subprocess.run") as mock_run:
        mock_run.return_value = MagicMock(returncode=0)
        output_wav = Path("test_audio.wav")
        extract_audio_wav(Path("test_input.mp4"), output_wav)
        
        args = mock_run.call_args[0][0]
        assert "-threads" in args
        assert "0" in args
        assert "-vn" in args
        assert "-ar" in args
        assert "16000" in args

def test_auto_transcribe_flag_on_upload():
    """Verifies that upload_video sets initial_status='transcribing' and spawns background worker when auto_transcribe=True."""
    import uuid
    from unittest.mock import MagicMock, patch
    from fastapi.testclient import TestClient
    from app.main import app

    client = TestClient(app)
    unique_email = f"auto_{uuid.uuid4().hex[:6]}@example.com"
    reg_res = client.post("/api/auth/register", json={
        "email": unique_email,
        "password": "Password123!",
        "full_name": "Auto Transcribe Tester"
    })
    assert reg_res.status_code == 201
    token = reg_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    fake_video_bytes = b"\x00" * 1024
    files = {"file": ("demo.mp4", fake_video_bytes, "video/mp4")}
    data = {
        "title": "Auto Transcribe Test",
        "auto_transcribe": "true",
        "language": "auto",
        "speed_mode": "balanced"
    }

    mock_meta = {
        "width": 1920,
        "height": 1080,
        "duration": 45.0,
        "duration_seconds": 45.0,
        "fps": 30.0,
        "video_codec": "h264",
        "audio_codec": "aac",
        "size_bytes": 1024
    }

    with patch("app.routers.projects.probe_video", return_value=mock_meta), \
         patch("app.routers.transcription.run_transcription_background") as mock_bg:

        response = client.post("/api/projects/upload", headers=headers, files=files, data=data)
        assert response.status_code == 201, response.text
        proj = response.json()
        assert proj["title"] == "Auto Transcribe Test"
        assert proj["status"] == "transcribing"
        # Background worker must have been spawned
        assert mock_bg.called
        bg_args = mock_bg.call_args[0]
        assert bg_args[0] == proj["id"]
        assert bg_args[3] is None  # "auto" language normalized to None for Whisper auto-detection
        assert bg_args[4] == "balanced"

def test_auto_transcribe_disabled_on_upload():
    """Verifies that upload_video sets status='uploaded' and does not run transcription when auto_transcribe=False."""
    import uuid
    from unittest.mock import patch
    from fastapi.testclient import TestClient
    from app.main import app

    client = TestClient(app)
    unique_email = f"noauto_{uuid.uuid4().hex[:6]}@example.com"
    reg_res = client.post("/api/auth/register", json={
        "email": unique_email,
        "password": "Password123!",
        "full_name": "Manual Transcribe Tester"
    })
    assert reg_res.status_code == 201
    token = reg_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    fake_video_bytes = b"\x00" * 1024
    files = {"file": ("demo2.mp4", fake_video_bytes, "video/mp4")}
    data = {
        "title": "Manual Transcribe Test",
        "auto_transcribe": "false"
    }

    mock_meta = {
        "width": 1920,
        "height": 1080,
        "duration": 30.0,
        "duration_seconds": 30.0,
        "fps": 30.0,
        "video_codec": "h264",
        "audio_codec": "aac",
        "size_bytes": 1024
    }

    with patch("app.routers.projects.probe_video", return_value=mock_meta), \
         patch("app.routers.transcription.run_transcription_background") as mock_bg:

        response = client.post("/api/projects/upload", headers=headers, files=files, data=data)
        assert response.status_code == 201, response.text
        proj = response.json()
        assert proj["status"] == "uploaded"
        assert not mock_bg.called

def test_auto_transcribe_flag_on_url_import():
    """Verifies that import_video_url sets initial_status='transcribing' and spawns background worker when auto_transcribe=True."""
    import uuid
    from unittest.mock import patch
    from fastapi.testclient import TestClient
    from app.main import app

    client = TestClient(app)
    unique_email = f"auto_url_{uuid.uuid4().hex[:6]}@example.com"
    reg_res = client.post("/api/auth/register", json={
        "email": unique_email,
        "password": "Password123!",
        "full_name": "URL Auto Transcribe Tester"
    })
    assert reg_res.status_code == 201
    token = reg_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import_data = {
        "url": "https://example.com/sample_podcast.mp4",
        "title": "URL Podcast Project",
        "auto_transcribe": True,
        "language": "hi",
        "speed_mode": "balanced"
    }

    mock_meta = {
        "width": 1920,
        "height": 1080,
        "duration": 120.0,
        "duration_seconds": 120.0,
        "fps": 30.0,
        "video_codec": "h264",
        "audio_codec": "aac",
        "size_bytes": 2048
    }

    async def mock_download_video(url, output_path, max_size_bytes):
        output_path.write_bytes(b"\x00" * 2048)
        return 2048

    with patch("app.routers.projects.download_video_from_url", side_effect=mock_download_video), \
         patch("app.routers.projects.probe_video", return_value=mock_meta), \
         patch("app.routers.transcription.run_transcription_background") as mock_bg:

        response = client.post("/api/projects/import-url", headers=headers, json=import_data)
        assert response.status_code == 201, response.text
        proj = response.json()
        assert proj["title"] == "URL Podcast Project"
        assert proj["status"] == "transcribing"
        assert mock_bg.called
        bg_args = mock_bg.call_args[0]
        assert bg_args[0] == proj["id"]
        assert bg_args[3] == "hi"
        assert bg_args[4] == "balanced"

def test_clean_input_url_normalizer():
    """Verifies that clean_input_url handles missing protocols, mobile share text, and surrounding quotes."""
    from app.services.url_importer import clean_input_url

    # 1. Domain without protocol
    assert clean_input_url("youtube.com/watch?v=dQw4w9WgXcQ") == "https://youtube.com/watch?v=dQw4w9WgXcQ"
    assert clean_input_url("www.youtube.com/shorts/abc123xyz") == "https://www.youtube.com/shorts/abc123xyz"

    # 2. Embedded URL in mobile share text
    assert clean_input_url("Check out this podcast: https://youtu.be/abc123xyz watch it now") == "https://youtu.be/abc123xyz"

    # 3. Surrounding quotes and whitespace
    assert clean_input_url(' "https://www.twitch.tv/videos/12345" ') == "https://www.twitch.tv/videos/12345"

def test_is_direct_media_url_detection():
    """Verifies detection of direct video file extensions versus streaming page URLs."""
    from app.services.url_importer import is_direct_media_url

    assert is_direct_media_url("https://example.com/assets/video.mp4") is True
    assert is_direct_media_url("https://cdn.site.com/movie.MOV") is True
    assert is_direct_media_url("https://storage.googleapis.com/bucket/clip.webm?token=123") is True
    assert is_direct_media_url("https://www.youtube.com/watch?v=dQw4w9WgXcQ") is False
    assert is_direct_media_url("https://www.instagram.com/reel/C-12345/") is False
    assert is_direct_media_url("https://www.tiktok.com/@creator/video/12345678") is False
