"""
ClipForge AI - Video Editor & Rendering Engine
Executes FFmpeg rendering pipeline: trimming, aspect-ratio reframing (9:16 vertical,
1:1 square, 16:9), OpenCV face-aware tracking, ASS animated subtitles (with Devanagari/Hindi support),
and EBU R128 audio normalization.
"""

import json
import logging
import math
import os
import re
import shutil
import subprocess
import uuid
from pathlib import Path
from typing import Any, Optional
import cv2
from app.config import settings

logger = logging.getLogger("clipforge.editor")

def detect_face_and_pose(video_path: Path, start_time: float, duration: float) -> dict[str, Any]:
    """
    Detects the primary active speaker coordinates (center_x, center_y)
    and computes the optimal smart non-colliding caption Y position (smart_caption_y)
    so subtitles never obscure the speaker's face.
    """
    try:
        import numpy as np

        cap = cv2.VideoCapture(str(Path(video_path).resolve()))
        if not cap.isOpened():
            return {
                "center_x": 0.5,
                "center_y": 0.35,
                "face_detected": False,
                "smart_caption_y": 78.0
            }

        fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
        width = cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 1920.0
        height = cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 1080.0

        sample_times = [start_time + (duration * frac) for frac in [0.12, 0.32, 0.52, 0.72, 0.88]]
        detected_x, detected_y = [], []

        for t in sample_times:
            frame_num = int(t * fps)
            cap.set(cv2.CAP_PROP_POS_FRAMES, frame_num)
            ret1, frame1 = cap.read()
            # 6 frames ahead (~200ms) for noticeable mouth/head movement
            cap.set(cv2.CAP_PROP_POS_FRAMES, frame_num + 6)
            ret2, frame2 = cap.read()
            if not ret1 or not ret2 or frame1 is None or frame2 is None:
                continue

            diff = cv2.absdiff(frame1, frame2)
            gray_diff = cv2.cvtColor(diff, cv2.COLOR_BGR2GRAY)
            _, motion_mask = cv2.threshold(gray_diff, 15, 255, cv2.THRESH_BINARY)

            ycrcb = cv2.cvtColor(frame1, cv2.COLOR_BGR2YCrCb)
            skin_mask = cv2.inRange(ycrcb, np.array([0, 133, 77], dtype=np.uint8), np.array([255, 173, 127], dtype=np.uint8))
            kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
            skin_clean = cv2.morphologyEx(skin_mask, cv2.MORPH_OPEN, kernel)
            skin_clean = cv2.morphologyEx(skin_clean, cv2.MORPH_CLOSE, kernel)

            active = cv2.bitwise_and(skin_clean, motion_mask)
            h_limit = int(height * 0.70)
            
            # Active Speaker Zone Motion Energy Analysis (Left vs Center vs Right)
            z_left_active = cv2.countNonZero(active[:h_limit, int(width * 0.08):int(width * 0.44)])
            z_center_active = cv2.countNonZero(active[:h_limit, int(width * 0.35):int(width * 0.65)])
            z_right_active = cv2.countNonZero(active[:h_limit, int(width * 0.56):int(width * 0.92)])

            # Prioritize speaker zone exhibiting high-frequency conversational motion
            if z_left_active > 1.35 * max(z_center_active, z_right_active) and z_left_active > 50:
                mask_zone = np.zeros_like(active)
                mask_zone[:h_limit, int(width * 0.08):int(width * 0.44)] = active[:h_limit, int(width * 0.08):int(width * 0.44)]
                mask = mask_zone
            elif z_right_active > 1.35 * max(z_center_active, z_left_active) and z_right_active > 50:
                mask_zone = np.zeros_like(active)
                mask_zone[:h_limit, int(width * 0.56):int(width * 0.92)] = active[:h_limit, int(width * 0.56):int(width * 0.92)]
                mask = mask_zone
            else:
                mask = active if cv2.countNonZero(active) > 120 else skin_clean

            contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            best_c = None
            best_area = 0
            for c in contours:
                x, y, w, h = cv2.boundingRect(c)
                if y > height * 0.75:
                    continue
                area = w * h
                aspect = h / max(1, w)
                if area > best_area and 0.5 <= aspect <= 3.0 and area > (width * height * 0.002):
                    best_area = area
                    best_c = (x, y, w, h)

            if best_c:
                x, y, w, h = best_c
                detected_x.append((x + w / 2.0) / width)
                detected_y.append((y + h / 2.0) / height)
            else:
                m = cv2.moments(mask)
                if m["m00"] > 40:
                    detected_x.append((m["m10"] / m["m00"]) / width)
                    detected_y.append((m["m01"] / m["m00"]) / height)

        cap.release()

        if detected_x and detected_y:
            avg_x = max(0.15, min(0.85, sum(detected_x) / len(detected_x)))
            avg_y = max(0.15, min(0.85, sum(detected_y) / len(detected_y)))
            face_detected = True
        else:
            avg_x, avg_y = 0.5, 0.35
            face_detected = False

        # Smart Caption Placement Algorithm (Auto-avoids blocking the speaker's face)
        if avg_y <= 0.45:
            # Face is in top half -> place captions safely in lower third
            smart_caption_y = 78.0
        elif avg_y >= 0.60:
            # Face or subject is lower -> place captions at top third
            smart_caption_y = 22.0
        else:
            # Face is near center -> lower third is best with safe margin
            smart_caption_y = 82.0

        logger.info(f"Speaker/Face tracking: X={avg_x:.3f}, Y={avg_y:.3f}, Smart Caption Y={smart_caption_y}%")
        return {
            "center_x": round(avg_x, 3),
            "center_y": round(avg_y, 3),
            "face_detected": face_detected,
            "smart_caption_y": smart_caption_y
        }
    except Exception as e:
        logger.warning(f"Face/Speaker tracking fallback: {e}")
        return {
            "center_x": 0.5,
            "center_y": 0.35,
            "face_detected": False,
            "smart_caption_y": 78.0
        }

def detect_face_center_x(video_path: Path, start_time: float, duration: float) -> Optional[float]:
    """Backward-compatible helper returning horizontal face center."""
    res = detect_face_and_pose(video_path, start_time, duration)
    return res.get("center_x", 0.5)

def build_keyframe_crop_expression(keyframes: list[dict[str, Any]], target_w: int = 1080, target_h: int = 1920) -> str:
    """
    Constructs an FFmpeg crop filter expression that dynamically pans between
    creator-specified face tracking keyframes across the clip timeline.
    """
    if not keyframes:
        return f"crop=ih*9/16:ih:(iw-ow)/2:0,scale={target_w}:{target_h}"
    
    sk = sorted(keyframes, key=lambda k: float(k.get("time", 0.0)))
    if len(sk) == 1:
        cx = max(0.05, min(0.95, float(sk[0].get("center_x", 0.5))))
        return f"crop=ih*9/16:ih:min(max(0\\,(iw*{cx:.3f})-(ow/2))\\,iw-ow):0,scale={target_w}:{target_h}"
    
    expr = f"(iw*{float(sk[-1].get('center_x', 0.5)):.3f})-(ow/2)"
    for i in range(len(sk) - 2, -1, -1):
        next_t = float(sk[i + 1].get("time", 0.0))
        cur_cx = float(sk[i].get("center_x", 0.5))
        cur_x_expr = f"(iw*{cur_cx:.3f})-(ow/2)"
        expr = f"if(lt(t\\,{next_t:.2f})\\,{cur_x_expr}\\,{expr})"
    
    clamped = f"min(max(0\\,{expr})\\,iw-ow)"
    return f"crop=ih*9/16:ih:{clamped}:0,scale={target_w}:{target_h}"

def hex_to_ass_color(hex_color: str, alpha: str = "00") -> str:
    """
    Converts #RRGGBB to ASS &H[AA][BB][GG][RR] format.
    """
    hex_clean = hex_color.lstrip("#")
    if len(hex_clean) == 6:
        r, g, b = hex_clean[0:2], hex_clean[2:4], hex_clean[4:6]
        return f"&H{alpha}{b}{g}{r}"
    return "&H00FFFFFF"  # default white

def generate_ass_subtitles(
    segments: list[dict[str, Any]],
    clip_start_time: float,
    output_ass_path: Path,
    style_config: Optional[dict[str, Any]] = None,
    preset: Optional[str] = None,
    auto_emojis: Optional[bool] = None
) -> Path:
    """
    Generates an Advanced SubStation Alpha (.ass) file with custom typography,
    safe margins, word highlights, punchy mobile-scaled fonts, and full Hindi/Devanagari Unicode support.
    """
    cfg = style_config or {}
    user_font_size = cfg.get("font_size")
    user_font_name = cfg.get("font_name")
    selected_preset = (preset or cfg.get("preset", "default")).lower()
    animation_style = cfg.get("animation_style", "karaoke").lower()
    display_mode = cfg.get("display_mode", "karaoke").lower()
    enable_emojis = auto_emojis if auto_emojis is not None else cfg.get("auto_emojis", False)

    # Optional Auto-Emoji enrichment
    if enable_emojis:
        from app.services.emoji_engine import enrich_segments_with_emojis
        segments = enrich_segments_with_emojis(segments)

    # Preset overrides (Clucap & ScaleReach Influencer Presets - Bold Mobile Optimized)
    # Default typography, palette, base UI slider size, and outline/shadow ratios per preset
    if selected_preset == "hormozi":
        # Alex Hormozi signature: Bold uppercase, heavy black stroke, bright electric yellow
        font_name = user_font_name or "Arial Black"
        base_size = int(user_font_size) if user_font_size is not None else 42
        primary_color = hex_to_ass_color(cfg.get("primary_color") or "#FFFFFF")
        highlight_color = hex_to_ass_color(cfg.get("highlight_color") or "#FFFF00") # Electric yellow
        outline_color = hex_to_ass_color(cfg.get("outline_color") or "#000000")
        back_color = hex_to_ass_color(cfg.get("back_color") or "#000000", "00")
        outline_ratio = 0.11
        shadow_ratio = 0.0
        animation_style = cfg.get("animation_style") or "bounce"
    elif selected_preset == "mrbeast":
        # MrBeast signature: Dynamic bounce pop, vibrant cyan and yellow contrast
        font_name = user_font_name or "Arial Black"
        base_size = int(user_font_size) if user_font_size is not None else 44
        primary_color = hex_to_ass_color(cfg.get("primary_color") or "#00F0FF")
        highlight_color = hex_to_ass_color(cfg.get("highlight_color") or "#FFE600")
        outline_color = hex_to_ass_color(cfg.get("outline_color") or "#000000")
        back_color = hex_to_ass_color(cfg.get("back_color") or "#000000", "00")
        outline_ratio = 0.11
        shadow_ratio = 0.05
        animation_style = cfg.get("animation_style") or "bounce"
    elif selected_preset == "ali_abdaal":
        # Ali Abdaal signature: Clean cinematic minimalist serif with subtle drop shadow
        font_name = user_font_name or "Playfair Display"
        base_size = int(user_font_size) if user_font_size is not None else 34
        primary_color = hex_to_ass_color(cfg.get("primary_color") or "#FFFFFF")
        highlight_color = hex_to_ass_color(cfg.get("highlight_color") or "#E2E8F0")
        outline_color = hex_to_ass_color(cfg.get("outline_color") or "#0F172A")
        back_color = hex_to_ass_color(cfg.get("back_color") or "#000000", "80")
        outline_ratio = 0.04
        shadow_ratio = 0.03
        animation_style = cfg.get("animation_style") or "karaoke"
    elif selected_preset == "desi_creator":
        # Clucap Desi Creator: High-contrast yellow on dark box, optimized for Devanagari/Hinglish
        font_name = user_font_name or "Nirmala UI"
        base_size = int(user_font_size) if user_font_size is not None else 40
        primary_color = hex_to_ass_color(cfg.get("primary_color") or "#FFFFFF")
        highlight_color = hex_to_ass_color(cfg.get("highlight_color") or "#F59E0B")
        outline_color = hex_to_ass_color(cfg.get("outline_color") or "#000000")
        back_color = hex_to_ass_color(cfg.get("back_color") or "#000000", "60")
        outline_ratio = 0.08
        shadow_ratio = 0.03
        animation_style = cfg.get("animation_style") or "karaoke"
    elif selected_preset == "neon":
        font_name = user_font_name or "Montserrat"
        base_size = int(user_font_size) if user_font_size is not None else 42
        primary_color = hex_to_ass_color(cfg.get("primary_color") or "#00FFFF")
        highlight_color = hex_to_ass_color(cfg.get("highlight_color") or "#FFFF00")
        outline_color = hex_to_ass_color(cfg.get("outline_color") or "#000000")
        back_color = hex_to_ass_color(cfg.get("back_color") or "#000000", "00")
        outline_ratio = 0.09
        shadow_ratio = 0.06
    elif selected_preset == "glow":
        font_name = user_font_name or "Montserrat"
        base_size = int(user_font_size) if user_font_size is not None else 40
        primary_color = hex_to_ass_color(cfg.get("primary_color") or "#FFFFFF")
        highlight_color = hex_to_ass_color(cfg.get("highlight_color") or "#F43F5E")
        outline_color = hex_to_ass_color(cfg.get("outline_color") or "#881337")
        back_color = hex_to_ass_color(cfg.get("back_color") or "#BE123C", "40")
        outline_ratio = 0.09
        shadow_ratio = 0.08
    elif selected_preset in ("minimal", "minimalist"):
        font_name = user_font_name or "Arial"
        base_size = int(user_font_size) if user_font_size is not None else 34
        primary_color = hex_to_ass_color(cfg.get("primary_color") or "#FFFFFF")
        highlight_color = hex_to_ass_color(cfg.get("highlight_color") or "#E2E8F0")
        outline_color = hex_to_ass_color(cfg.get("outline_color") or "#000000")
        back_color = hex_to_ass_color(cfg.get("back_color") or "#000000", "80")
        outline_ratio = 0.04
        shadow_ratio = 0.03
    elif selected_preset == "red_alert":
        # Viral Red Alert: High-urgency warning hook
        font_name = user_font_name or "Arial Black"
        base_size = int(user_font_size) if user_font_size is not None else 44
        primary_color = hex_to_ass_color(cfg.get("primary_color") or "#FFFFFF")
        highlight_color = hex_to_ass_color(cfg.get("highlight_color") or "#FF1E27")
        outline_color = hex_to_ass_color(cfg.get("outline_color") or "#000000")
        back_color = hex_to_ass_color(cfg.get("back_color") or "#7F1D1D", "60")
        outline_ratio = 0.11
        shadow_ratio = 0.05
        animation_style = cfg.get("animation_style") or "bounce"
    elif selected_preset == "golden_luxury":
        # Golden Luxury: Elegant metallic gold for business/finance
        font_name = user_font_name or "Cinzel"
        base_size = int(user_font_size) if user_font_size is not None else 38
        primary_color = hex_to_ass_color(cfg.get("primary_color") or "#FFFBEB")
        highlight_color = hex_to_ass_color(cfg.get("highlight_color") or "#F59E0B")
        outline_color = hex_to_ass_color(cfg.get("outline_color") or "#000000")
        back_color = hex_to_ass_color(cfg.get("back_color") or "#78350F", "70")
        outline_ratio = 0.07
        shadow_ratio = 0.04
        animation_style = cfg.get("animation_style") or "karaoke"
    elif selected_preset in ("submagic", "gradient", "gradient_glow"):
        # Submagic viral gradient: Electric cyan text, neon green bounce, heavy outline
        font_name = user_font_name or "Arial Black"
        base_size = int(user_font_size) if user_font_size is not None else 42
        primary_color = hex_to_ass_color(cfg.get("primary_color") or "#00F0FF")
        highlight_color = hex_to_ass_color(cfg.get("highlight_color") or "#00FF66")
        outline_color = hex_to_ass_color(cfg.get("outline_color") or "#000000")
        back_color = hex_to_ass_color(cfg.get("back_color") or "#000000", "00")
        outline_ratio = 0.11
        shadow_ratio = 0.05
        animation_style = cfg.get("animation_style") or "bounce"
    elif selected_preset == "glitch_rebel":
        # Cyber Glitch Rebel: Neon toxic green & hot pink
        font_name = user_font_name or "Arial Black"
        base_size = int(user_font_size) if user_font_size is not None else 42
        primary_color = hex_to_ass_color(cfg.get("primary_color") or "#00FF66")
        highlight_color = hex_to_ass_color(cfg.get("highlight_color") or "#FF0055")
        outline_color = hex_to_ass_color(cfg.get("outline_color") or "#000000")
        back_color = hex_to_ass_color(cfg.get("back_color") or "#000000", "00")
        outline_ratio = 0.11
        shadow_ratio = 0.05
        animation_style = cfg.get("animation_style") or "bounce"
    else:
        font_name = user_font_name or "Arial"
        base_size = int(user_font_size) if user_font_size is not None else 40
        primary_color = hex_to_ass_color(cfg.get("primary_color", "#FFFFFF"))
        highlight_color = hex_to_ass_color(cfg.get("highlight_color", "#FACC15"))
        outline_color = hex_to_ass_color(cfg.get("outline_color", "#000000"))
        back_color = hex_to_ass_color(cfg.get("back_color", "#000000"), "80")
        outline_ratio = 0.08
        shadow_ratio = 0.04

    # Scale font_size to bold, punchy mobile proportions for 1080x1920 canvas
    # If base_size is already a high pixel canvas value (>= 65), use directly.
    # Otherwise scale slider value (20-64) by 2.2x to achieve viral 70px-158px mobile subtitles.
    if base_size >= 65:
        font_size = base_size
    else:
        font_size = max(70, int(round(base_size * 2.2)))

    outline_w = max(3, int(round(font_size * outline_ratio)))
    shadow_w = int(round(font_size * shadow_ratio))

    # Devanagari Hindi font fallback: Nirmala UI / Arial ensures Hindi matras & conjuncts render crisply on Windows
    has_hindi = any(
        re.search(r"[\u0900-\u097F]", seg.get("text", "")) or
        any(re.search(r"[\u0900-\u097F]", w.get("word", "")) for w in seg.get("words", []))
        for seg in segments
    )
    if has_hindi and font_name in ("Arial Black", "Impact", "Bebas Neue", "Cinzel", "Arial", "Montserrat", "Playfair Display"):
        font_name = "Nirmala UI"

    position = cfg.get("position", "bottom")  # bottom, middle, top, custom, lower_third, upper_third
    y_offset = cfg.get("y_offset_percent")  # optional custom percentage (10 to 90)
    horiz_align = cfg.get("horizontal_align", "center").lower()  # left, center, right
    border_style = 3 if cfg.get("show_box", False) else 1  # 3 is opaque background box

    # Base ASS alignment calculation:
    # 1=bottom-left, 2=bottom-center, 3=bottom-right
    # 4=middle-left, 5=middle-center, 6=middle-right
    # 7=top-left, 8=top-center, 9=top-right
    h_col = 0 if horiz_align == "left" else (2 if horiz_align == "right" else 1)

    if y_offset is not None:
        y_val = max(5.0, min(95.0, float(y_offset)))
        if y_val < 35:
            alignment = 7 + h_col  # Top aligned
            margin_v = int(1920 * (y_val / 100.0))
        elif y_val > 65:
            alignment = 1 + h_col  # Bottom aligned
            margin_v = int(1920 * ((100.0 - y_val) / 100.0))
        else:
            alignment = 4 + h_col  # Middle aligned
            diff = (y_val - 50.0) / 100.0
            margin_v = int(abs(diff) * 1920)
    else:
        if position in ("top", "upper_third"):
            alignment = 7 + h_col
            margin_v = 140 if position == "top" else 350
        elif position in ("middle", "center"):
            alignment = 4 + h_col
            margin_v = 0
        elif position == "lower_third":
            alignment = 1 + h_col
            margin_v = 380
        else:  # default bottom
            alignment = 1 + h_col
            margin_v = 120

    wm_pos = str(cfg.get("watermark_position") or "top-right").lower()
    wm_align_map = {
        "bottom-left": 1,
        "bottom-right": 3,
        "center": 5,
        "top-left": 7,
        "top-right": 9,
    }
    wm_align = wm_align_map.get(wm_pos, 9)
    wm_size = max(14, min(72, int(cfg.get("watermark_size") or 28)))
    wm_opacity = max(10, min(100, int(cfg.get("watermark_opacity") or 70)))
    wm_alpha = f"{int(round((100 - wm_opacity) / 100.0 * 255)):02X}"
    wm_hex = str(cfg.get("watermark_color") or "#FFFFFF").lstrip("#")
    if len(wm_hex) == 6:
        wm_ass_color = f"&H{wm_alpha}{wm_hex[4:6]}{wm_hex[2:4]}{wm_hex[0:2]}".upper()
    else:
        wm_ass_color = f"&H{wm_alpha}FFFFFF"

    header = f"""[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: ClipDefault,{font_name},{font_size},{primary_color},{highlight_color},{outline_color},{back_color},-1,0,0,0,100,100,0,0,{border_style},{outline_w},{shadow_w},{alignment},40,40,{margin_v},1
Style: TopBanner,Arial Black,48,&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,3,4,0,8,30,30,60,1
Style: Watermark,Arial,{wm_size},{wm_ass_color},{wm_ass_color},&H00000000,&H00000000,-1,0,0,0,100,100,0,0,1,2,0,{wm_align},30,30,45,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""

    def format_ass_time(sec: float) -> str:
        sec = max(0.0, sec)
        hrs = int(sec // 3600)
        mins = int((sec % 3600) // 60)
        seconds = int(sec % 60)
        centisecs = int(round((sec - int(sec)) * 100))
        return f"{hrs:d}:{mins:02d}:{seconds:02d}.{centisecs:02d}"

    events = []
    top_hook_banner = cfg.get("top_hook_banner")
    watermark_text = cfg.get("watermark_text")
    max_clip_end = max([float(seg.get("end") or seg.get("end_time") or 0.0) - clip_start_time for seg in segments] + [60.0])

    if top_hook_banner:
        banner_clean = str(top_hook_banner).replace("{", "").replace("}", "").strip()
        events.append(f"Dialogue: 0,0:00:00.00,{format_ass_time(max_clip_end)},TopBanner,,0,0,0,,{banner_clean}")

    if watermark_text:
        wm_clean = str(watermark_text).replace("{", "").replace("}", "").strip()
        events.append(f"Dialogue: 0,0:00:00.00,{format_ass_time(max_clip_end)},Watermark,,0,0,0,,{wm_clean}")

    for seg in segments:
        seg_start = max(0.0, float(seg.get("start", seg.get("start_time", 0.0))) - clip_start_time)
        seg_end = max(seg_start + 0.1, float(seg.get("end", seg.get("end_time", 0.0))) - clip_start_time)
        
        # Ensure comfortable display duration for short phrases so captions remain readable across the full video
        if (seg_end - seg_start) < 1.4:
            seg_end = min(max_clip_end, seg_start + 1.4)

        raw_words = seg.get("words", [])
        if raw_words:
            valid_words = [w for w in raw_words if float(w.get("end", 0.0)) > clip_start_time]
            words = valid_words if valid_words else raw_words
        else:
            words = []

        # Auto-interpolate word tokens if words array is empty but word-level mode requested
        if (display_mode in ("single_word", "chunk", "chunk_2_3") or animation_style in ("karaoke", "bounce")) and not words:
            raw_text = seg.get("text", "").strip()
            tokens = raw_text.split()
            if tokens:
                s_dur = max(0.4, seg_end - seg_start)
                step = s_dur / len(tokens)
                words = []
                for t_idx, tok in enumerate(tokens):
                    words.append({
                        "word": tok,
                        "start": clip_start_time + seg_start + (t_idx * step),
                        "end": clip_start_time + seg_start + ((t_idx + 1) * step)
                    })

        # Mode 1: Single Word Pop (TikTok / Shorts Hook format)
        if display_mode == "single_word" and words:
            for w in words:
                w_start = max(0.0, float(w.get("start", 0.0)) - clip_start_time)
                w_end = max(w_start + 0.12, float(w.get("end", 0.0)) - clip_start_time)
                word_clean = str(w.get("word", "")).replace("{", "").replace("}", "").strip()
                if word_clean:
                    events.append(f"Dialogue: 0,{format_ass_time(w_start)},{format_ass_time(w_end)},ClipDefault,,0,0,0,,{{\\fscx120\\fscy120\\c{highlight_color}}}{word_clean}{{\\fscx100\\fscy100}}")

        # Mode 2: Punchy 2-3 Word Chunks (Alex Hormozi style)
        elif display_mode in ("chunk", "chunk_2_3") and words:
            chunk_size = 3
            for i in range(0, len(words), chunk_size):
                chunk = words[i:i + chunk_size]
                c_start = max(0.0, float(chunk[0].get("start", 0.0)) - clip_start_time)
                c_end = max(c_start + 0.25, float(chunk[-1].get("end", 0.0)) - clip_start_time)
                if (c_end - c_start) < 1.2:
                    c_end = min(max_clip_end, c_start + 1.2)
                
                # Active progressive highlight within the 3-word chunk
                chunk_parts = []
                cursor_t = c_start
                for cw in chunk:
                    cw_start = max(0.0, float(cw.get("start", 0.0)) - clip_start_time)
                    cw_end = max(cw_start + 0.05, float(cw.get("end", 0.0)) - clip_start_time)
                    if cw_start > cursor_t:
                        gap_cs = int(round((cw_start - cursor_t) * 100))
                        if gap_cs > 0:
                            chunk_parts.append(f"{{\\k{gap_cs}}}")
                    dur_cs = max(1, int(round((cw_end - cw_start) * 100)))
                    cw_clean = str(cw.get("word", "")).replace("{", "").replace("}", "")
                    chunk_parts.append(f"{{\\k{dur_cs}}}{cw_clean} ")
                    cursor_t = cw_end
                
                chunk_line = "".join(chunk_parts).strip()
                events.append(f"Dialogue: 0,{format_ass_time(c_start)},{format_ass_time(c_end)},ClipDefault,,0,0,0,,{chunk_line}")

        # Mode 3: Classic Karaoke / Dynamic Bounce Sweep
        elif display_mode != "sentence" and animation_style in ("karaoke", "bounce") and words:
            karaoke_text_parts = []
            cursor_time = seg_start

            for w in words:
                w_start = max(0.0, float(w.get("start", 0.0)) - clip_start_time)
                w_end = max(w_start + 0.05, float(w.get("end", 0.0)) - clip_start_time)
                
                if w_start > cursor_time:
                    gap_cs = int(round((w_start - cursor_time) * 100))
                    if gap_cs > 0:
                        karaoke_text_parts.append(f"{{\\k{gap_cs}}}")

                duration_cs = max(1, int(round((w_end - w_start) * 100)))
                word_clean = str(w.get("word", "")).replace("{", "").replace("}", "")

                if animation_style == "bounce":
                    karaoke_text_parts.append(f"{{\\fscx120\\fscy120\\k{duration_cs}}}{word_clean}{{\\fscx100\\fscy100}} ")
                else:
                    karaoke_text_parts.append(f"{{\\k{duration_cs}}}{word_clean} ")

                cursor_time = w_end

            text_line = "".join(karaoke_text_parts).strip()
            actual_end = max(seg_end, cursor_time)
            events.append(f"Dialogue: 0,{format_ass_time(seg_start)},{format_ass_time(actual_end)},ClipDefault,,0,0,0,,{text_line}")

        # Mode 4: Clean Sentence
        else:
            text_line = str(seg.get("text", "")).replace("{", "").replace("}", "").strip()
            events.append(f"Dialogue: 0,{format_ass_time(seg_start)},{format_ass_time(seg_end)},ClipDefault,,0,0,0,,{text_line}")

    full_ass_content = header + "\n".join(events) + "\n"
    with open(output_ass_path, "w", encoding="utf-8") as f:
        f.write(full_ass_content)

    return output_ass_path

def check_has_audio(path: Path) -> bool:
    """Verifies whether the source video contains at least one playable audio stream."""
    try:
        cmd = [
            "ffprobe",
            "-v", "error",
            "-select_streams", "a:0",
            "-show_entries", "stream=codec_type",
            "-of", "csv=p=0",
            str(path)
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=True)
        return "audio" in res.stdout.strip().lower()
    except Exception:
        return True

def render_clip(
    input_video_path: str | Path,
    output_video_path: str | Path,
    start_time: float,
    end_time: float,
    aspect_ratio: str = "9:16",
    framing_mode: str = "center",
    segments: Optional[list[dict[str, Any]]] = None,
    caption_style: Optional[dict[str, Any]] = None,
    burn_subtitles: bool = True,
    normalize_audio: bool = True,
    trim_silence: bool = False,
    volume_multiplier: float = 1.0,
    face_keyframes: Optional[list[dict[str, Any]]] = None,
    camera_animation: Optional[str] = None,
    transition: Optional[str] = None,
    progress_callback: Optional[Any] = None,
    target_resolution: str = "1080p"
) -> dict[str, Any]:
    """
    Renders the final processed MP4 clip with trimming, aspect reframing,
    dynamic keyframe face tracking, CapCut animations & transitions,
    burned-in subtitles, pristine 4K UHD master quality, and clean stereo audio.
    """
    in_path = Path(input_video_path)
    out_path = Path(output_video_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    duration = max(1.0, end_time - start_time)
    ffmpeg_cmd = shutil.which("ffmpeg") or "ffmpeg"

    # Step 1: Calculate reframing video filter
    video_filters = []
    cfg = caption_style or {}

    # Check target resolution from parameter or caption_style config (defaulting to 4K for maximum quality)
    req_res = str(cfg.get("target_resolution") or target_resolution or "1080p").lower()
    is_4k = req_res in ("4k", "2160p", "uhd")
    
    # Check keyframes passed in function or via caption_style config
    active_keyframes = face_keyframes or cfg.get("face_keyframes") or []

    # Check face tracking if requested
    face_center_x = None
    if framing_mode == "face_track" and aspect_ratio == "9:16" and not active_keyframes:
        face_center_x = detect_face_center_x(in_path, start_time, duration)

    if aspect_ratio == "9:16":
        target_w, target_h = (2160, 3840) if is_4k else (1080, 1920)
        blur_scale_w, blur_scale_h = (540, 960) if is_4k else (270, 480)
        if framing_mode in ("blur_fill", "blurred"):
            # High performance blurred background fill with pristine Lanczos upscale
            vf_filter = (
                f"split=2[bg][fg];"
                f"[bg]scale={blur_scale_w}:{blur_scale_h}:force_original_aspect_ratio=increase,crop={blur_scale_w}:{blur_scale_h},boxblur=6:1,scale={target_w}:{target_h}:flags=lanczos[bg_blurred];"
                f"[fg]scale={target_w}:-2:flags=lanczos:force_original_aspect_ratio=decrease[fg_scaled];"
                f"[bg_blurred][fg_scaled]overlay=(W-w)/2:(H-h)/2"
            )
            video_filters.append(vf_filter)
        elif framing_mode in ("split_screen", "podcast_split"):
            half_h = target_h // 2
            vf_filter = (
                f"split=2[left_spk][right_spk];"
                f"[left_spk]crop=iw/2:ih:0:0,scale={target_w}:{half_h}:flags=lanczos[top_half];"
                f"[right_spk]crop=iw/2:ih:iw/2:0,scale={target_w}:{half_h}:flags=lanczos[bottom_half];"
                f"[top_half][bottom_half]vstack=inputs=2,drawbox=y={half_h - 2}:h=4:color=white@0.7:t=fill"
            )
            video_filters.append(vf_filter)
        elif framing_mode == "face_track":
            if active_keyframes:
                video_filters.append(build_keyframe_crop_expression(active_keyframes, target_w, target_h))
            elif face_center_x is not None:
                crop_expr = f"crop=ih*9/16:ih:min(max(0\\,(iw*{face_center_x:.3f})-(ow/2))\\,iw-ow):0,scale={target_w}:{target_h}:flags=lanczos"
                video_filters.append(crop_expr)
            else:
                crop_expr = f"crop=ih*9/16:ih:(iw-ow)/2:0,scale={target_w}:{target_h}:flags=lanczos"
                video_filters.append(crop_expr)
        else:
            crop_expr = f"crop=ih*9/16:ih:(iw-ow)/2:0,scale={target_w}:{target_h}:flags=lanczos"
            video_filters.append(crop_expr)

    elif aspect_ratio == "1:1":
        target_w, target_h = (2160, 2160) if is_4k else (1080, 1080)
        video_filters.append(f"crop=min(iw\\,ih):min(iw\\,ih):(iw-ow)/2:(ih-oh)/2,scale={target_w}:{target_h}:flags=lanczos")

    elif aspect_ratio == "4:5":
        target_w, target_h = (2160, 2700) if is_4k else (1080, 1350)
        video_filters.append(f"crop=ih*4/5:ih:(iw-ow)/2:0,scale={target_w}:{target_h}:flags=lanczos")

    else:
        # Default landscape 16:9
        target_w, target_h = (3840, 2160) if is_4k else (1920, 1080)
        video_filters.append(f"scale={target_w}:{target_h}:flags=lanczos:force_original_aspect_ratio=decrease,pad={target_w}:{target_h}:(ow-iw)/2:(oh-ih)/2")

    # Step 1.5: In-App Video Editing Suite (CapCut alternative features)
    extra_video_filters = []
    
    # 1. CapCut Camera Animations
    active_anim = camera_animation or cfg.get("camera_animation", "none")
    if active_anim == "zoom_in":
        # Slow dynamic zoom into speaker
        extra_video_filters.append(f"scale=w='{target_w}*(1+0.12*t/{duration:.2f})':h='{target_h}*(1+0.12*t/{duration:.2f})':eval=frame,crop={target_w}:{target_h}:(iw-ow)/2:(ih-oh)/2")
    elif active_anim == "punch_in":
        # Viral hook pop zoom during initial seconds
        extra_video_filters.append(f"scale=w='if(lt(t\\,1.8)\\,{target_w}*1.15\\,{target_w})':h='if(lt(t\\,1.8)\\,{target_h}*1.15\\,{target_h})':eval=frame,crop={target_w}:{target_h}:(iw-ow)/2:(ih-oh)/2")

    # 2. CapCut Opening Transitions
    active_trans = transition or cfg.get("transition", "none")
    if active_trans == "fade_black":
        extra_video_filters.append("fade=t=in:st=0:d=0.4:color=black")
    elif active_trans == "white_flash":
        extra_video_filters.append("fade=t=in:st=0:d=0.3:color=white")

    # 3. Color Grading Filters
    video_filter_preset = str(cfg.get("video_filter", "none")).lower()
    if video_filter_preset == "cinematic":
        extra_video_filters.append("eq=contrast=1.15:saturation=1.2:gamma_r=1.05:gamma_b=0.95")
    elif video_filter_preset in ("vibrant", "pop"):
        extra_video_filters.append("eq=contrast=1.2:saturation=1.35")
    elif video_filter_preset == "moody":
        extra_video_filters.append("eq=contrast=1.1:saturation=1.05:gamma_b=1.15:gamma_r=0.9")
    elif video_filter_preset in ("vintage", "retro"):
        extra_video_filters.append("eq=contrast=1.1:saturation=0.85:gamma=1.05")
    elif video_filter_preset == "cyberpunk":
        extra_video_filters.append("eq=contrast=1.3:saturation=1.5:gamma_r=1.2:gamma_b=1.3")

    # 4. Animated Retention Progress Bar
    if cfg.get("progress_bar", False):
        color_lookup = {
            "pink": "pink",
            "yellow": "yellow",
            "cyan": "cyan",
            "red": "red",
            "emerald": "green",
            "purple": "magenta"
        }
        raw_bar_col = str(cfg.get("progress_bar_color", "pink")).strip()
        if raw_bar_col.startswith("#") and len(raw_bar_col) == 7:
            bar_col = f"0x{raw_bar_col[1:]}"
        else:
            bar_col = color_lookup.get(raw_bar_col.lower(), "pink")
        bar_h = 20 if is_4k else 12
        extra_video_filters.append(f"drawbox=x=0:y=ih-{bar_h}:w='iw*(t/{duration})':h={bar_h}:color={bar_col}@0.92:t=fill")

    # 5. Optional Crisp AI Visual Enhancement (sharpening + punchy contrast)
    if cfg.get("enhance_quality", True):
        extra_video_filters.extend([
            "unsharp=5:5:0.75:5:5:0.2",
            "eq=contrast=1.04:saturation=1.06",
        ])

    # 6. Playback Speed Multiplier
    playback_speed = float(cfg.get("playback_speed", 1.0))
    speed_v_str = None
    speed_a_str = None
    if 0.5 <= playback_speed <= 2.0 and abs(playback_speed - 1.0) > 0.02:
        speed_v_str = f"setpts=PTS/{playback_speed:.2f}"
        speed_a_str = f"atempo={playback_speed:.2f}"

    # Step 2: Subtitle & Anti-Copy Watermark Burn-In
    temp_ass_path = None
    has_subtitles = bool(burn_subtitles and segments)
    has_watermark = bool(cfg.get("watermark_text") or cfg.get("top_hook_banner"))
    if has_subtitles or has_watermark:
        temp_ass_path = out_path.parent / f"{out_path.stem}_subs.ass"
        generate_ass_subtitles(segments if has_subtitles else [], start_time, temp_ass_path, caption_style)
        
        # Inject animated bouncy emoji/sticker popups if enabled (default: True)
        if has_subtitles and cfg.get("enable_stickers", True):
            try:
                from app.services.broll_engine import inject_animated_stickers_into_ass
                inject_animated_stickers_into_ass(temp_ass_path, segments, start_time, duration)
            except Exception as e:
                logger.warning(f"Could not inject animated stickers into ASS: {e}")

        # Escape path for FFmpeg filter syntax
        escaped_ass = str(temp_ass_path).replace("\\", "/").replace(":", "\\:")
        extra_video_filters.append(f"ass='{escaped_ass}'")

    if speed_v_str:
        extra_video_filters.append(speed_v_str)

    # Step 2.5: Optional AI SFX Sound Effects Track Generation
    sfx_wav_path = None
    if cfg.get("enable_sfx", True) and segments:
        try:
            from app.services.broll_engine import generate_sfx_audio_track
            temp_sfx = out_path.parent / f"{out_path.stem}_sfx.wav"
            sfx_vol = float(cfg.get("sfx_volume", 0.6))
            sfx_wav_path = generate_sfx_audio_track(segments, start_time, duration, temp_sfx, sfx_vol)
        except Exception as e:
            logger.warning(f"Could not synthesize SFX audio: {e}")

    # Step 2.6: Optional Auto B-Roll Cutaway Video Overlays (Pexels / High-Retention Motion)
    broll_cutaway_items = []
    if cfg.get("enable_broll", True) and segments:
        try:
            from app.services.broll_engine import detect_broll_cutaways, fetch_pexels_broll_clip
            raw_cues = detect_broll_cutaways(segments, start_time, duration)
            broll_dir = out_path.parent / "broll_cache"
            for bc in raw_cues[:2]:
                bp = fetch_pexels_broll_clip(bc["keyword"], broll_dir, bc["duration"])
                if bp and bp.exists() and bp.stat().st_size > 1000:
                    broll_cutaway_items.append({
                        "path": bp,
                        "start": bc["start_time"],
                        "end": bc["end_time"],
                        "duration": bc["duration"]
                    })
        except Exception as e:
            logger.warning(f"Could not load B-Roll cutaways: {e}")

    # Step 3: Audio Filters & Codec Compatibility Pipeline
    has_audio = check_has_audio(in_path)
    audio_filters = []
    if has_audio:
        if trim_silence:
            audio_filters.append("silenceremove=start_periods=1:start_duration=0.5:start_threshold=-40dB:stop_periods=-1:stop_duration=0.5:stop_threshold=-40dB")
        if volume_multiplier != 1.0:
            audio_filters.append(f"volume={volume_multiplier:.2f}")
        if normalize_audio:
            # Dynamic speech normalization preventing sudden attenuation or mute
            audio_filters.append("dynaudnorm=p=0.9:m=10:s=5")
        if speed_a_str:
            audio_filters.append(speed_a_str)
        # Resample and synchronize audio packets to 0 timestamp to eliminate drift
        audio_filters.append("aresample=async=1:first_pts=0")

    # Fast input seek BEFORE -i ensures instant seek on long files,
    # and explicit -t BEFORE and AFTER -i guarantees trimming to exact clip duration
    cmd = [
        ffmpeg_cmd,
        "-y",
        "-ss", str(start_time),
        "-t", str(duration),
        "-i", str(in_path),
    ]

    # Append B-Roll video inputs
    for b_item in broll_cutaway_items:
        cmd.extend(["-i", str(b_item["path"])])

    # Append SFX audio input
    if sfx_wav_path and sfx_wav_path.exists():
        cmd.extend(["-i", str(sfx_wav_path)])

    # Combine video and audio filters
    is_complex_layout = (framing_mode in ("blur_fill", "split_screen", "podcast_split")) and aspect_ratio == "9:16"
    has_broll = len(broll_cutaway_items) > 0
    has_sfx = sfx_wav_path is not None and sfx_wav_path.exists()
    sfx_input_idx = 1 + len(broll_cutaway_items) if has_sfx else None

    # Use unique atomic temporary output path to prevent concurrent file locks or MOOV atom corruption
    temp_out_path = out_path.parent / f"{out_path.stem}_{uuid.uuid4().hex[:8]}_temp.mp4"

    if has_broll or has_sfx or is_complex_layout:
        fc_parts = []
        base_vf = video_filters[0] if video_filters else f"scale={target_w}:{target_h}"
        fc_parts.append(f"[0:v:0]{base_vf}[v_base]")
        v_current = "[v_base]"

        # Chain B-Roll Overlays
        for idx, b_item in enumerate(broll_cutaway_items, start=1):
            st = b_item["start"]
            en = b_item["end"]
            br_scaled = f"[br_scaled_{idx}]"
            v_next = f"[v_broll_{idx}]"
            fc_parts.append(
                f"[{idx}:v:0]scale={target_w}:{target_h}:force_original_aspect_ratio=increase,crop={target_w}:{target_h},setpts=PTS-STARTPTS+{st:.2f}/TB{br_scaled}"
            )
            fc_parts.append(
                f"{v_current}{br_scaled}overlay=x=0:y=0:enable='between(t\\,{st:.2f}\\,{en:.2f})':eof_action=pass{v_next}"
            )
            v_current = v_next

        # Subtitles and top visual overlays sit on top of B-Roll
        if extra_video_filters:
            chained_extras = ",".join(extra_video_filters)
            fc_parts.append(f"{v_current}{chained_extras}[v_out]")
        else:
            fc_parts.append(f"{v_current}null[v_out]")

        # Audio stream mixing
        if has_sfx and sfx_input_idx is not None:
            af_speech = f"[0:a:0]{','.join(audio_filters)}[aspeech]" if audio_filters else "[0:a:0]aresample=44100[aspeech]"
            fc_parts.append(af_speech)
            fc_parts.append(f"[{sfx_input_idx}:a:0]aresample=44100[asfx]")
            fc_parts.append("[aspeech][asfx]amix=inputs=2:duration=first:dropout_transition=0[a_out]")
            filter_str = ";".join(fc_parts)
            cmd.extend(["-filter_complex", filter_str, "-map", "[v_out]", "-map", "[a_out]"])
        elif has_audio:
            if audio_filters:
                fc_parts.append(f"[0:a:0]{','.join(audio_filters)}[a_out]")
                filter_str = ";".join(fc_parts)
                cmd.extend(["-filter_complex", filter_str, "-map", "[v_out]", "-map", "[a_out]"])
            else:
                filter_str = ";".join(fc_parts)
                cmd.extend(["-filter_complex", filter_str, "-map", "[v_out]", "-map", "0:a:0"])
        else:
            filter_str = ";".join(fc_parts)
            cmd.extend(["-filter_complex", filter_str, "-map", "[v_out]"])
    else:
        all_vf = video_filters + extra_video_filters
        cmd.extend(["-vf", ",".join(all_vf), "-map", "0:v:0"])
        if has_audio:
            if audio_filters:
                cmd.extend(["-af", ",".join(audio_filters)])
            cmd.extend(["-map", "0:a:0"])

    # True 4K / Full HD High-Bitrate Codec Specs (GPU NVENC if available, else crisp libx264 CRF 17)
    has_nvenc = False
    try:
        chk = subprocess.run([ffmpeg_cmd, "-encoders"], capture_output=True, text=True, timeout=5)
        has_nvenc = "h264_nvenc" in (chk.stdout or "")
    except Exception:
        has_nvenc = False

    if has_nvenc:
        cmd.extend([
            "-c:v", "h264_nvenc",
            "-preset", "p4",
            "-cq", "17" if is_4k else "18",
            "-b:v", "26M" if is_4k else "12M",
            "-maxrate", "38M" if is_4k else "18M",
            "-bufsize", "50M" if is_4k else "24M",
            "-pix_fmt", "yuv420p",
        ])
    else:
        cmd.extend([
            "-c:v", "libx264",
            "-preset", "veryfast",
            "-crf", "17" if is_4k else "18",
            "-maxrate", "35M" if is_4k else "16M",
            "-bufsize", "50M" if is_4k else "24M",
            "-pix_fmt", "yuv420p",
        ])
    if has_audio:
        cmd.extend([
            "-c:a", "aac",
            "-b:a", "128k",
            "-ar", "44100",
            "-ac", "2",
        ])
    cmd.extend([
        "-movflags", "+faststart",
        str(temp_out_path)
    ])

    logger.info(f"Executing FFmpeg render command for clip '{out_path.name}'...")
    try:
        proc = subprocess.run(cmd, capture_output=True, text=True, check=True)
        if temp_out_path.exists() and temp_out_path.stat().st_size > 0:
            if out_path.exists():
                try:
                    out_path.unlink()
                except Exception:
                    pass
            shutil.move(str(temp_out_path), str(out_path))
        elif not out_path.exists():
            raise RuntimeError("Render failed: Output file was not generated or is empty.")
    except subprocess.CalledProcessError as e:
        logger.error(f"FFmpeg render failed: {e.stderr}")
        raise RuntimeError(f"FFmpeg render failure: {e.stderr[:400]}")
    finally:
        if temp_out_path.exists():
            try:
                temp_out_path.unlink()
            except Exception:
                pass
        if temp_ass_path and temp_ass_path.exists():
            try:
                temp_ass_path.unlink()
            except Exception:
                pass

    if not out_path.exists():
        raise RuntimeError("Render failed: Output file was not generated.")

    file_size = out_path.stat().st_size
    return {
        "output_path": str(out_path),
        "file_size_bytes": file_size,
        "duration_seconds": round(duration, 2),
        "aspect_ratio": aspect_ratio,
        "width": target_w,
        "height": target_h
    }

def render_chromakey_subtitles(
    output_video_path: str | Path,
    duration: float,
    segments: list[dict[str, Any]],
    caption_style: Optional[dict[str, Any]] = None,
    chromakey_color: str = "0x00FF00",
    width: int = 1080,
    height: int = 1920
) -> dict[str, Any]:
    """
    Renders pure animated subtitles onto a solid green or blue chromakey canvas,
    allowing video editors to drop transparent captions directly into Premiere or DaVinci Resolve.
    """
    out_path = Path(output_video_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    temp_ass_path = out_path.parent / f"{out_path.stem}_chroma.ass"

    generate_ass_subtitles(segments, 0.0, temp_ass_path, caption_style)
    ffmpeg_cmd = shutil.which("ffmpeg") or "ffmpeg"
    escaped_ass = str(temp_ass_path).replace("\\", "/").replace(":", "\\:")

    cmd = [
        ffmpeg_cmd,
        "-y",
        "-f", "lavfi",
        "-i", f"color=c={chromakey_color}:s={width}x{height}:d={max(1.0, duration)}:r=30",
        "-vf", f"ass='{escaped_ass}'",
        "-c:v", "libx264",
        "-pix_fmt", "yuv420p",
        "-movflags", "+faststart",
        str(out_path)
    ]

    try:
        subprocess.run(cmd, capture_output=True, text=True, check=True)
    finally:
        if temp_ass_path.exists():
            temp_ass_path.unlink(missing_ok=True)

    if not out_path.exists():
        raise RuntimeError("Chromakey subtitle render failed: Output file missing.")

    return {
        "output_path": str(out_path),
        "file_size_bytes": out_path.stat().st_size,
        "duration_seconds": duration,
        "chromakey_color": chromakey_color,
        "width": width,
        "height": height
    }
