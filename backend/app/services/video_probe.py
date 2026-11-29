"""
ClipForge AI - Video Probe Service
Extracts rich video & audio stream metadata using ffprobe.
"""

import json
import subprocess
import shutil
from pathlib import Path
from typing import Any, Optional

def get_ffprobe_path() -> str:
    """Finds ffprobe executable on system PATH."""
    ffprobe_cmd = shutil.which("ffprobe")
    if not ffprobe_cmd:
        # Fallback to ffmpeg directory or common Windows paths
        ffmpeg_cmd = shutil.which("ffmpeg")
        if ffmpeg_cmd:
            candidate = Path(ffmpeg_cmd).parent / "ffprobe.exe"
            if candidate.exists():
                return str(candidate)
        return "ffprobe"
    return ffprobe_cmd

def probe_video(file_path: str | Path) -> dict[str, Any]:
    """
    Probes video file using ffprobe and extracts technical stream details:
    duration, width, height, fps, aspect_ratio, video_codec, audio_codec, sample_rate.
    """
    path_obj = Path(file_path)
    if not path_obj.exists():
        raise FileNotFoundError(f"Video file not found: {file_path}")

    cmd = [
        get_ffprobe_path(),
        "-v", "quiet",
        "-print_format", "json",
        "-show_format",
        "-show_streams",
        str(path_obj)
    ]

    try:
        result = subprocess.run(cmd, capture_output=True, text=True, check=True)
        data = json.loads(result.stdout)
    except subprocess.CalledProcessError as e:
        raise RuntimeError(f"ffprobe failed to analyze video: {e.stderr}")
    except json.JSONDecodeError as e:
        raise RuntimeError(f"Failed to parse ffprobe output: {str(e)}")

    streams = data.get("streams", [])
    format_info = data.get("format", {})

    video_stream = next((s for s in streams if s.get("codec_type") == "video"), None)
    audio_stream = next((s for s in streams if s.get("codec_type") == "audio"), None)

    width = 0
    height = 0
    fps = 30.0
    video_codec = "unknown"
    duration = float(format_info.get("duration", 0.0))

    if video_stream:
        width = int(video_stream.get("width", 0))
        height = int(video_stream.get("height", 0))
        video_codec = video_stream.get("codec_name", "unknown")
        
        # Calculate frame rate
        r_frame_rate = video_stream.get("r_frame_rate", "30/1")
        try:
            if "/" in r_frame_rate:
                num, den = r_frame_rate.split("/")
                fps = round(float(num) / float(den), 2) if float(den) > 0 else 30.0
            else:
                fps = float(r_frame_rate)
        except Exception:
            fps = 30.0

        if duration == 0.0 and "duration" in video_stream:
            try:
                duration = float(video_stream["duration"])
            except Exception:
                pass

    audio_codec = audio_stream.get("codec_name", "none") if audio_stream else "none"
    sample_rate = int(audio_stream.get("sample_rate", 0)) if audio_stream else 0
    channels = int(audio_stream.get("channels", 0)) if audio_stream else 0

    aspect_ratio = "16:9"
    if width > 0 and height > 0:
        ratio = width / height
        if abs(ratio - (9/16)) < 0.15:
            aspect_ratio = "9:16"
        elif abs(ratio - 1.0) < 0.15:
            aspect_ratio = "1:1"
        elif abs(ratio - (4/5)) < 0.15:
            aspect_ratio = "4:5"
        elif abs(ratio - (16/9)) < 0.2:
            aspect_ratio = "16:9"

    return {
        "duration": round(duration, 2),
        "duration_seconds": round(duration, 2),
        "width": width,
        "height": height,
        "fps": fps,
        "video_codec": video_codec,
        "audio_codec": audio_codec,
        "sample_rate": sample_rate,
        "channels": channels,
        "aspect_ratio": aspect_ratio,
        "size_bytes": path_obj.stat().st_size,
        "bitrate": int(format_info.get("bit_rate", 0))
    }
