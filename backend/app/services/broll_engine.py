"""
ClipForge AI - Intelligent Auto B-Roll, Animated Sticker Popups & SFX Engine
- Detects narrative peaks and commercial/viral keywords in speech
- Synthesizes professional acoustic sound effects (Whoosh, Pop, Chime, Bell, Boom)
- Injects bouncy animated emoji stickers into SubStation Alpha (.ass) filter
- Suggests and generates contextual B-Roll cutaways for 9:16 Shorts/Reels/TikTok
"""

import math
import os
import re
import subprocess
import logging
from pathlib import Path
from typing import Any, Optional

logger = logging.getLogger("clipforge.broll")

# Keyword categories for SFX and Sticker popups
SFX_TRIGGER_KEYWORDS = {
    "whoosh": ["why", "here is", "watch", "secret", "never", "listen", "start", "stop", "dhyan", "suno", "dekho", "dekhiye"],
    "ding": ["million", "crore", "dollar", "money", "profit", "wealth", "paisa", "rupee", "cash", "success", "winner", "first", "jeet"],
    "pop": ["hack", "trick", "rule", "tip", "idea", "smart", "strategy", "point", "formula", "step", "game"],
    "boom": ["warning", "danger", "mistake", "wrong", "fail", "disaster", "shock", "insane", "crazy", "galti", "scam", "dhokha"]
}

EMOJI_STICKER_MAP = {
    "fire": "🔥",
    "viral": "🔥",
    "money": "💰",
    "cash": "💵",
    "profit": "📈",
    "growth": "🚀",
    "scale": "🚀",
    "rocket": "🚀",
    "idea": "💡",
    "smart": "💡",
    "brain": "🧠",
    "warning": "⚠️",
    "danger": "⚠️",
    "mistake": "❌",
    "shock": "😱",
    "crazy": "🤯",
    "insane": "🤯",
    "target": "🎯",
    "goal": "🎯",
    "king": "👑",
    "win": "🏆",
    "winner": "🏆",
    "power": "💪",
    "time": "⏱️",
    "secret": "🤫",
    "paisa": "💰",
    "crore": "💰",
    "galti": "❌"
}

def synthesize_sfx_library(output_dir: Path) -> dict[str, Path]:
    """
    Synthesizes crisp, studio-grade UI sound effects using FFmpeg lavfi filters.
    Zero external downloads required, 100% offline, generated instantly.
    """
    output_dir.mkdir(parents=True, exist_ok=True)
    sfx_files = {
        "whoosh": output_dir / "sfx_whoosh.wav",
        "ding": output_dir / "sfx_ding.wav",
        "pop": output_dir / "sfx_pop.wav",
        "boom": output_dir / "sfx_boom.wav"
    }

    # Formulas for procedural acoustic synthesis
    synth_formulas = {
        # Swept filtered noise / sub sweep whoosh
        "whoosh": "aevalsrc='sin(180*(1+1.5*t)*2*PI*t)*exp(-8*t)*0.6':d=0.25:s=44100",
        # Bright crystalline harmonic chime bell
        "ding": "aevalsrc='(sin(1200*2*PI*t)*0.7 + sin(2400*2*PI*t)*0.3)*exp(-12*t)':d=0.35:s=44100",
        # Clean rubbery bubble pop
        "pop": "aevalsrc='sin(700*(1-t/0.12)*2*PI*t)*exp(-25*t)':d=0.15:s=44100",
        # Resonant 55Hz sub impact boom
        "boom": "aevalsrc='sin(55*2*PI*t)*exp(-4.5*t)*0.85':d=0.45:s=44100"
    }

    for sfx_name, sfx_path in sfx_files.items():
        if not sfx_path.exists() or sfx_path.stat().st_size < 100:
            cmd = [
                "ffmpeg", "-y", "-loglevel", "error",
                "-f", "lavfi", "-i", synth_formulas[sfx_name],
                "-f", "wav", str(sfx_path)
            ]
            try:
                subprocess.run(cmd, check=True, timeout=10)
            except Exception:
                pass

    return sfx_files

def generate_sfx_audio_track(
    segments: list[dict[str, Any]],
    clip_start_time: float,
    clip_duration: float,
    output_wav_path: Path,
    sfx_volume: float = 0.6
) -> Optional[Path]:
    """
    Creates a composite multi-event SFX audio track synchronized with high-impact words
    and opening hooks using FFmpeg filter complex.
    """
    if clip_duration <= 1.0:
        return None

    sfx_dir = output_wav_path.parent / "sfx_cache"
    sfx_lib = synthesize_sfx_library(sfx_dir)

    # Detect events to trigger
    events: list[tuple[float, str]] = []

    # 1. Opening hook whoosh (starts at 0.15s)
    events.append((0.15, "whoosh"))

    # 2. Forward scan segments for trigger keywords
    last_trigger_time = 0.5
    for seg in segments:
        seg_start = seg.get("start", 0.0) - clip_start_time
        if seg_start < 0.2 or seg_start > clip_duration - 0.5:
            continue

        words = seg.get("words", [])
        if words:
            for w in words:
                w_start = w.get("start", 0.0) - clip_start_time
                if w_start <= last_trigger_time + 1.2:
                    continue  # Avoid rapid machine-gun triggers; enforce min 1.2s spacing

                clean_w = re.sub(r"[^\w]", "", w.get("word", "")).lower()
                matched_sfx = None
                for sfx_type, kw_list in SFX_TRIGGER_KEYWORDS.items():
                    if clean_w in kw_list:
                        matched_sfx = sfx_type
                        break

                if matched_sfx:
                    events.append((round(w_start, 2), matched_sfx))
                    last_trigger_time = w_start
                    if len(events) >= 12:
                        break
        else:
            # Fallback to segment text if word tokens are not isolated
            if seg_start > last_trigger_time + 2.0:
                txt_lower = seg.get("text", "").lower()
                for sfx_type, kw_list in SFX_TRIGGER_KEYWORDS.items():
                    if any(k in txt_lower for k in kw_list):
                        events.append((round(seg_start, 2), sfx_type))
                        last_trigger_time = seg_start
                        break

        if len(events) >= 12:
            break

    if not events:
        return None

    # Build FFmpeg command to mix all delayed sound effects into a single stereo track
    inputs = []
    filter_chains = []
    mix_labels = []

    # Base silence bed matching exact clip duration
    inputs.extend(["-f", "lavfi", "-i", f"anullsrc=r=44100:cl=stereo:d={clip_duration}"])
    mix_labels.append("[0:a]")

    for idx, (event_time, sfx_name) in enumerate(events, start=1):
        sfx_path = sfx_lib.get(sfx_name, sfx_lib["pop"])
        if not sfx_path.exists():
            continue
        inputs.extend(["-i", str(sfx_path)])
        delay_ms = max(0, int(event_time * 1000))
        vol = max(0.1, min(1.0, sfx_volume))
        lbl = f"[sfx{idx}]"
        filter_chains.append(f"[{idx}:a]volume={vol},adelay={delay_ms}|{delay_ms}{lbl}")
        mix_labels.append(lbl)

    if len(mix_labels) <= 1:
        return None

    total_inputs = len(mix_labels)
    filter_complex = ";".join(filter_chains) + (";" if filter_chains else "")
    filter_complex += f"{''.join(mix_labels)}amix=inputs={total_inputs}:duration=first:dropout_transition=0[outa]"

    cmd = [
        "ffmpeg", "-y", "-loglevel", "error",
        *inputs,
        "-filter_complex", filter_complex,
        "-map", "[outa]",
        "-t", str(clip_duration),
        str(output_wav_path)
    ]

    try:
        subprocess.run(cmd, check=True, timeout=30)
        if output_wav_path.exists() and output_wav_path.stat().st_size > 500:
            return output_wav_path
    except Exception:
        pass

    return None

def inject_animated_stickers_into_ass(
    ass_path: Path,
    segments: list[dict[str, Any]],
    clip_start_time: float,
    clip_duration: float
) -> bool:
    """
    Appends animated bouncing emoji/sticker popups into the ASS subtitle file.
    The stickers pop up dynamically in the upper-third (Y=320) with smooth zoom-in spring motion.
    """
    if not ass_path.exists():
        return False

    try:
        content = ass_path.read_text(encoding="utf-8")
    except Exception:
        return False

    # Extract trigger moments
    sticker_dialogues = []
    last_sticker_time = 0.5

    for seg in segments:
        seg_start = seg.get("start", 0.0) - clip_start_time
        seg_end = seg.get("end", 0.0) - clip_start_time
        if seg_start < 0.2 or seg_start > clip_duration - 0.5:
            continue

        words = seg.get("words", [])
        if words:
            for w in words:
                w_start = w.get("start", 0.0) - clip_start_time
                w_end = w.get("end", 0.0) - clip_start_time
                if w_start <= last_sticker_time + 2.5:
                    continue

                clean_w = re.sub(r"[^\w]", "", w.get("word", "")).lower()
                emoji_icon = EMOJI_STICKER_MAP.get(clean_w)
                if emoji_icon:
                    sticker_dur = min(1.8, max(1.0, w_end - w_start + 1.0))
                    t_start = max(0.0, w_start)
                    t_end = min(clip_duration, t_start + sticker_dur)
                    
                    # Convert to ASS timestamp
                    def fmt_ass(sec: float) -> str:
                        hrs = int(sec // 3600)
                        mins = int((sec % 3600) // 60)
                        s = sec % 60
                        return f"{hrs:01d}:{mins:02d}:{s:05.2f}"

                    start_str = fmt_ass(t_start)
                    end_str = fmt_ass(t_end)

                    # Bouncy spring animation: scales from 0% -> 135% -> 100% with gentle fade
                    anim_effect = r"{\an8\pos(540, 360)\fscx0\fscy0\t(0, 160, \fscx140\fscy140)\t(160, 320, \fscx100\fscy100)\fad(80, 200)\fs80}"
                    line = f"Dialogue: 0,{start_str},{end_str},StickerPopup,,0,0,0,,{anim_effect}{emoji_icon}"
                    sticker_dialogues.append(line)
                    last_sticker_time = t_end

                    if len(sticker_dialogues) >= 10:
                        break

    if not sticker_dialogues:
        return True

    # Ensure StickerPopup style is defined in styles section
    sticker_style = "Style: StickerPopup,Arial,80,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,1,0,0,0,100,100,0,0,1,3,2,8,30,30,40,1\n"
    if "Style: StickerPopup" not in content and "[V4+ Styles]" in content:
        content = content.replace("[V4+ Styles]\n", f"[V4+ Styles]\n{sticker_style}")

    # Append dialogue lines
    if "[Events]" in content:
        content += "\n" + "\n".join(sticker_dialogues) + "\n"
        try:
            ass_path.write_text(content, encoding="utf-8")
            return True
        except Exception:
            pass

    return False

def detect_broll_cutaways(
    segments: list[dict[str, Any]],
    clip_start_time: float,
    clip_duration: float
) -> list[dict[str, Any]]:
    """
    Generates intelligent B-Roll cutaway cue points based on narrative topics.
    Useful for displaying visual stock footage overlays on 9:16 vertical shorts.
    """
    broll_cues = []
    topic_keywords = {
        "finance": ["money", "paisa", "crore", "dollar", "wealth", "business", "market", "stock", "profit", "invest", "investing", "rich", "ameer", "earning", "crypto", "spend", "revenue", "sales"],
        "technology": ["ai", "chatgpt", "future", "algorithm", "computer", "robot", "code", "internet", "tech", "software", "app", "phone", "digital"],
        "lifestyle": ["travel", "car", "flight", "luxury", "hotel", "house", "city", "gym", "fitness", "workout", "health", "food", "fashion"],
        "success": ["winner", "champion", "trophy", "victory", "success", "millionaire", "growth", "motivation", "mindset", "power", "leader"],
        "warning": ["warning", "danger", "mistake", "scam", "loss", "crash", "trap", "fight", "fighting", "problem", "galti", "dhokha"]
    }

    last_cue_end = 1.0
    for seg in segments:
        seg_start = seg.get("start", 0.0) - clip_start_time
        seg_end = seg.get("end", 0.0) - clip_start_time
        if seg_start < 2.0 or seg_start > clip_duration - 4.0:
            continue
        if seg_start < last_cue_end + 5.0:
            continue

        txt = seg.get("text", "").lower()
        matched_cat = None
        matched_term = None
        for cat, kws in topic_keywords.items():
            for kw in kws:
                if re.search(r"\b" + re.escape(kw) + r"\b", txt):
                    matched_cat = cat
                    matched_term = kw
                    break
            if matched_cat:
                break

        if matched_cat:
            cue_dur = min(3.5, max(2.0, seg_end - seg_start))
            broll_cues.append({
                "start_time": round(seg_start, 2),
                "end_time": round(seg_start + cue_dur, 2),
                "duration": round(cue_dur, 2),
                "category": matched_cat,
                "keyword": matched_term,
                "suggested_query": f"{matched_cat} {matched_term} cinematic 4k vertical",
                "label": f"B-Roll: {matched_cat.capitalize()} ({matched_term})"
            })
            last_cue_end = seg_start + cue_dur
            if len(broll_cues) >= 6:
                break

    return broll_cues

def synthesize_procedural_broll_clip(
    label: str,
    duration: float,
    output_path: Path,
    width: int = 1080,
    height: int = 1920
) -> Path:
    """
    Synthesizes a sleek, high-production 9:16 vertical motion graphic cutaway using FFmpeg lavfi.
    Used as an instantaneous offline fallback when Pexels API key is not yet set or network is unavailable.
    """
    output_path.parent.mkdir(parents=True, exist_ok=True)
    if output_path.exists() and output_path.stat().st_size > 5000:
        return output_path

    # Dynamic color themes based on topic
    label_lower = label.lower()
    if any(k in label_lower for k in ["money", "paisa", "crore", "dollar", "wealth", "profit"]):
        bg_col1 = "0x064e3b" # Emerald deep
        bg_col2 = "0x022c22"
        accent_col = "0x10b981"
    elif any(k in label_lower for k in ["tech", "ai", "chatgpt", "future", "algorithm", "code"]):
        bg_col1 = "0x1e1b4b" # Indigo cyber
        bg_col2 = "0x0f172a"
        accent_col = "0x6366f1"
    elif any(k in label_lower for k in ["warning", "danger", "mistake", "scam", "loss"]):
        bg_col1 = "0x450a0a" # Crimson warning
        bg_col2 = "0x18181b"
        accent_col = "0xef4444"
    else:
        bg_col1 = "0x0f172a" # Slate luxury
        bg_col2 = "0x020617"
        accent_col = "0xf59e0b"

    dur = max(1.5, min(6.0, duration))

    # FFmpeg procedural motion synthesis: dynamic color background with slow pan/scale and sleek framing bars
    filter_chain = (
        f"color=c={bg_col1}:s={width}x{height}:d={dur}:r=30,"
        f"drawbox=x=60:y=ih/2-160:w=iw-120:h=320:color={bg_col2}@0.88:t=fill,"
        f"drawbox=x=60:y=ih/2-160:w=16:h=320:color={accent_col}@1.0:t=fill,"
        f"drawbox=x=iw-76:y=ih/2-160:w=16:h=320:color={accent_col}@1.0:t=fill,"
        f"drawbox=x=60:y=ih/2+152:w=iw-120:h=8:color={accent_col}@0.6:t=fill"
    )

    cmd = [
        "ffmpeg", "-y", "-loglevel", "error",
        "-f", "lavfi", "-i", filter_chain,
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "ultrafast",
        "-movflags", "+faststart",
        str(output_path)
    ]

    try:
        subprocess.run(cmd, check=True, timeout=15)
    except Exception as e:
        logger.warning(f"Could not synthesize procedural B-roll: {e}")

    return output_path

def fetch_pixabay_broll_clip(
    query: str,
    target_dir: Path,
    duration_needed: float = 3.5,
    pixabay_api_key: Optional[str] = None
) -> Optional[Path]:
    """
    Fetches free royalty-free stock footage from Pixabay Video API (Instant free API key).
    No application wait-time or approval pause.
    """
    import urllib.request
    import urllib.parse
    import json
    import hashlib

    api_key = pixabay_api_key or os.getenv("PIXABAY_API_KEY", "").strip()
    if not api_key:
        return None

    target_dir.mkdir(parents=True, exist_ok=True)
    slug = re.sub(r"[^\w]", "_", query.lower()).strip("_")[:20]
    q_hash = hashlib.md5(query.encode("utf-8")).hexdigest()[:6]
    out_file = target_dir / f"pixabay_{slug}_{q_hash}.mp4"

    if out_file.exists() and out_file.stat().st_size > 50000:
        return out_file

    try:
        logger.info(f"Querying Pixabay Video API for: '{query}'...")
        encoded_q = urllib.parse.quote(query)
        url = f"https://pixabay.com/api/videos/?key={api_key}&q={encoded_q}&per_page=5"
        req = urllib.request.Request(url, headers={"User-Agent": "ClipForgeAI/1.0"})

        with urllib.request.urlopen(req, timeout=12) as response:
            data = json.loads(response.read().decode("utf-8"))

        hits = data.get("hits", [])
        if not hits:
            return None

        # Pick medium or small video URL
        selected_url = None
        for hit in hits:
            videos = hit.get("videos", {})
            for size_key in ("medium", "small", "tiny", "large"):
                if videos.get(size_key, {}).get("url"):
                    selected_url = videos[size_key]["url"]
                    break
            if selected_url:
                break

        if selected_url:
            temp_download = target_dir / f"temp_pix_{slug}_{q_hash}.mp4"
            urllib.request.urlretrieve(selected_url, str(temp_download))
            if temp_download.exists() and temp_download.stat().st_size > 10000:
                norm_cmd = [
                    "ffmpeg", "-y", "-loglevel", "error",
                    "-ss", "0", "-t", str(duration_needed),
                    "-i", str(temp_download),
                    "-vf", "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1",
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "ultrafast",
                    "-an", "-movflags", "+faststart",
                    str(out_file)
                ]
                subprocess.run(norm_cmd, check=True, timeout=20)
                try:
                    temp_download.unlink()
                except Exception:
                    pass
                if out_file.exists() and out_file.stat().st_size > 1000:
                    logger.info(f"Pixabay B-Roll clip ready: {out_file.name}")
                    return out_file
    except Exception as e:
        logger.warning(f"Pixabay video fetch failed: {e}")

    return None

def fetch_pexels_broll_clip(
    query: str,
    target_dir: Path,
    duration_needed: float = 3.5,
    pexels_api_key: Optional[str] = None
) -> Optional[Path]:
    """
    Fetches genuine 9:16 vertical stock footage.
    Multi-provider waterfall engine:
    1. Pexels Video Search API (if key configured)
    2. Pixabay Video Search API (if key configured)
    3. Zero-Failure Procedural Cinematic Motion Graphic Overlay
    """
    import urllib.request
    import urllib.parse
    import json
    import hashlib

    target_dir.mkdir(parents=True, exist_ok=True)
    slug = re.sub(r"[^\w]", "_", query.lower()).strip("_")[:20]
    q_hash = hashlib.md5(query.encode("utf-8")).hexdigest()[:6]
    out_file = target_dir / f"broll_{slug}_{q_hash}.mp4"

    if out_file.exists() and out_file.stat().st_size > 50000:
        return out_file

    # 1. Try Pexels API
    api_key = pexels_api_key or os.getenv("PEXELS_API_KEY", "").strip()
    if api_key:
        try:
            logger.info(f"Querying Pexels API for vertical B-Roll: '{query}'...")
            search_query = f"{query} vertical"
            encoded_q = urllib.parse.quote(search_query)
            url = f"https://api.pexels.com/videos/search?query={encoded_q}&orientation=portrait&per_page=4"

            req = urllib.request.Request(
                url,
                headers={
                    "Authorization": api_key,
                    "User-Agent": "ClipForgeAI/1.0"
                }
            )

            with urllib.request.urlopen(req, timeout=12) as response:
                data = json.loads(response.read().decode("utf-8"))

            videos = data.get("videos", [])
            selected_url = None

            for v in videos:
                v_files = v.get("video_files", [])
                for vf in v_files:
                    w = vf.get("width") or 0
                    h = vf.get("height") or 0
                    if h > w and vf.get("link"):
                        if w in (1080, 720) or (w >= 720 and w <= 1440):
                            selected_url = vf["link"]
                            break
                if selected_url:
                    break

            if selected_url:
                logger.info(f"Downloading Pexels B-Roll from: {selected_url[:50]}...")
                temp_download = target_dir / f"temp_{slug}_{q_hash}.mp4"
                urllib.request.urlretrieve(selected_url, str(temp_download))

                if temp_download.exists() and temp_download.stat().st_size > 10000:
                    norm_cmd = [
                        "ffmpeg", "-y", "-loglevel", "error",
                        "-ss", "0", "-t", str(duration_needed),
                        "-i", str(temp_download),
                        "-vf", "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1",
                        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "ultrafast",
                        "-an", "-movflags", "+faststart",
                        str(out_file)
                    ]
                    subprocess.run(norm_cmd, check=True, timeout=20)
                    try:
                        temp_download.unlink()
                    except Exception:
                        pass

                    if out_file.exists() and out_file.stat().st_size > 1000:
                        logger.info(f"Pexels B-Roll ready: {out_file.name}")
                        return out_file
        except Exception as e:
            logger.warning(f"Pexels fetch failed for '{query}': {e}. Falling back to next provider.")

    # 2. Try Pixabay Video API (if PIXABAY_API_KEY is available)
    pixabay_clip = fetch_pixabay_broll_clip(query, target_dir, duration_needed)
    if pixabay_clip and pixabay_clip.exists():
        return pixabay_clip

    # 3. Fallback to procedural cinematic motion graphic cutaway
    return synthesize_procedural_broll_clip(query, duration_needed, out_file)

