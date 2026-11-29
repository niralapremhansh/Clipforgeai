"""
ClipForge AI - Thumbnail Generator
Extracts crisp video frames at given timestamps and renders customizable
text overlays, badges, and brand styling for high-CTR thumbnails.
"""

import logging
from pathlib import Path
from typing import Any, Optional
import cv2
from PIL import Image, ImageDraw, ImageFont
from app.config import settings

logger = logging.getLogger("clipforge.thumbnail")

def extract_frame(video_path: Path, timestamp: float, output_image_path: Path) -> Path:
    """Extracts a single high-quality frame from video at the specified timestamp."""
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise RuntimeError(f"Cannot open video for frame extraction: {video_path}")

    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    frame_number = int(timestamp * fps)
    cap.set(cv2.CAP_PROP_POS_FRAMES, frame_number)

    ret, frame = cap.read()
    cap.release()

    if not ret or frame is None:
        raise RuntimeError(f"Failed to capture video frame at timestamp {timestamp}s")

    output_image_path.parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(output_image_path), frame)
    return output_image_path

def get_default_font(size: int = 48) -> ImageFont.ImageFont:
    """Attempts to find a system font or falls back to Pillow default."""
    candidate_fonts = [
        "arial.ttf", "segoeui.ttf", "calibri.ttf", "DejaVuSans.ttf",
        "C:\\Windows\\Fonts\\arial.ttf", "C:\\Windows\\Fonts\\segoeui.ttf",
        "C:\\Windows\\Fonts\\Nirmala.ttf"  # Windows Devanagari/Hindi font!
    ]
    for font_path in candidate_fonts:
        try:
            return ImageFont.truetype(font_path, size)
        except Exception:
            continue
    return ImageFont.load_default()

def generate_thumbnail_with_overlay(
    frame_path: Path,
    output_path: Path,
    overlay_text: str,
    font_size: int = 56,
    text_color: str = "#FFFFFF",
    bg_box_color: Optional[str] = "#000000B0",  # Semi-transparent black box
    position: str = "bottom",  # top, center, bottom
    aspect_ratio: str = "9:16"  # 9:16 vertical or 16:9
) -> Path:
    """
    Renders high-CTR thumbnail with styled banner text overlay.
    """
    image = Image.open(frame_path).convert("RGBA")
    orig_w, orig_h = image.size

    # Resize/crop to target aspect ratio if needed
    if aspect_ratio == "9:16":
        target_w, target_h = 1080, 1920
        # Scale & center crop
        scale = max(target_w / orig_w, target_h / orig_h)
        new_w, new_h = int(orig_w * scale), int(orig_h * scale)
        image = image.resize((new_w, new_h), Image.Resampling.LANCZOS)
        left = (new_w - target_w) // 2
        top = (new_h - target_h) // 2
        image = image.crop((left, top, left + target_w, top + target_h))
    elif aspect_ratio == "16:9":
        target_w, target_h = 1920, 1080
        scale = max(target_w / orig_w, target_h / orig_h)
        new_w, new_h = int(orig_w * scale), int(orig_h * scale)
        image = image.resize((new_w, new_h), Image.Resampling.LANCZOS)
        left = (new_w - target_w) // 2
        top = (new_h - target_h) // 2
        image = image.crop((left, top, left + target_w, top + target_h))

    width, height = image.size
    draw = ImageDraw.Draw(image)
    font = get_default_font(font_size)

    if overlay_text.strip():
        # Wrap text into max 3 lines
        words = overlay_text.split()
        lines = []
        cur_line = []
        for w in words:
            cur_line.append(w)
            bbox = draw.textbbox((0, 0), " ".join(cur_line), font=font)
            if (bbox[2] - bbox[0]) > (width * 0.85):
                cur_line.pop()
                if cur_line:
                    lines.append(" ".join(cur_line))
                cur_line = [w]
        if cur_line:
            lines.append(" ".join(cur_line))

        lines = lines[:3]
        total_text_h = len(lines) * (font_size + 14)

        if position == "top":
            start_y = int(height * 0.12)
        elif position == "center":
            start_y = int((height - total_text_h) / 2)
        else:  # bottom
            start_y = int(height * 0.72)

        # Draw background banner box
        padding_y = 20
        box_top = max(0, start_y - padding_y)
        box_bottom = min(height, start_y + total_text_h + padding_y)
        overlay_layer = Image.new("RGBA", image.size, (0, 0, 0, 0))
        overlay_draw = ImageDraw.Draw(overlay_layer)

        box_rgba = (0, 0, 0, 200)
        overlay_draw.rectangle([(40, box_top), (width - 40, box_bottom)], fill=box_rgba)
        image = Image.alpha_composite(image, overlay_layer)
        draw = ImageDraw.Draw(image)

        # Render lines with drop shadow
        current_y = start_y
        for line in lines:
            bbox = draw.textbbox((0, 0), line, font=font)
            line_w = bbox[2] - bbox[0]
            line_x = int((width - line_w) / 2)
            # Outline / drop shadow
            draw.text((line_x + 3, current_y + 3), line, font=font, fill="#000000")
            draw.text((line_x, current_y), line, font=font, fill=text_color)
            current_y += (font_size + 14)

    output_path.parent.mkdir(parents=True, exist_ok=True)
    image.convert("RGB").save(str(output_path), "JPEG", quality=92)
    return output_path
