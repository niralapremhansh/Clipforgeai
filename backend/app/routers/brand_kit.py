"""
ClipForge AI - Brand Kit Router
Manages creator colors, logos, fonts, watermarks, and subtitle presets.
"""

import json
from pathlib import Path
from typing import Any, Optional
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from pydantic import BaseModel
from app.auth import get_current_user
from app.config import settings
from app.database import get_db, row_to_dict

router = APIRouter(prefix="/brand-kit", tags=["Brand Kit"])

class BrandKitUpdateRequest(BaseModel):
    brand_name: Optional[str] = None
    primary_color: Optional[str] = None
    secondary_color: Optional[str] = None
    font_family: Optional[str] = None
    watermark_text: Optional[str] = None
    watermark_position: Optional[str] = None
    watermark_size: Optional[int] = None
    watermark_opacity: Optional[int] = None
    watermark_color: Optional[str] = None
    caption_preset: Optional[dict[str, Any]] = None

@router.get("/")
def get_user_brand_kit(current_user: dict[str, Any] = Depends(get_current_user)):
    """Returns brand kit for authenticated user."""
    with get_db() as db:
        row = db.execute("SELECT * FROM brand_kits WHERE user_id = ?", (current_user["id"],)).fetchone()
        if not row:
            return None
        res = dict(row)
        if res.get("caption_preset_json"):
            try:
                res["caption_preset"] = json.loads(res["caption_preset_json"])
            except Exception:
                res["caption_preset"] = {}
        return res

@router.put("/")
def update_user_brand_kit(req: BrandKitUpdateRequest, current_user: dict[str, Any] = Depends(get_current_user)):
    """Updates brand styling, colors, and typography preferences."""
    with get_db() as db:
        existing = db.execute("SELECT id FROM brand_kits WHERE user_id = ?", (current_user["id"],)).fetchone()

        updates = []
        params = []
        if req.brand_name is not None:
            updates.append("brand_name = ?")
            params.append(req.brand_name)
        if req.primary_color is not None:
            updates.append("primary_color = ?")
            params.append(req.primary_color)
        if req.secondary_color is not None:
            updates.append("secondary_color = ?")
            params.append(req.secondary_color)
        if req.font_family is not None:
            updates.append("font_family = ?")
            params.append(req.font_family)
        if req.watermark_text is not None:
            updates.append("watermark_text = ?")
            params.append(req.watermark_text)
        if req.watermark_position is not None:
            pos = req.watermark_position if req.watermark_position in {"top-left", "top-right", "bottom-left", "bottom-right", "center"} else "top-right"
            updates.append("watermark_position = ?")
            params.append(pos)
        if req.watermark_size is not None:
            updates.append("watermark_size = ?")
            params.append(max(14, min(72, int(req.watermark_size))))
        if req.watermark_opacity is not None:
            updates.append("watermark_opacity = ?")
            params.append(max(10, min(100, int(req.watermark_opacity))))
        if req.watermark_color is not None:
            updates.append("watermark_color = ?")
            params.append(req.watermark_color[:16])
        if req.caption_preset is not None:
            updates.append("caption_preset_json = ?")
            params.append(json.dumps(req.caption_preset))

        if existing:
            if updates:
                query = f"UPDATE brand_kits SET {', '.join(updates)}, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?"
                params.append(current_user["id"])
                db.execute(query, params)
        else:
            import uuid
            brand_id = str(uuid.uuid4())
            pos = req.watermark_position if req.watermark_position in {"top-left", "top-right", "bottom-left", "bottom-right", "center"} else "top-right"
            db.execute("""
                INSERT INTO brand_kits (
                    id, user_id, brand_name, primary_color, secondary_color, font_family,
                    watermark_text, watermark_position, watermark_size, watermark_opacity, watermark_color, caption_preset_json
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
            """, (
                brand_id, current_user["id"], req.brand_name or "My Brand",
                req.primary_color or "#6366F1", req.secondary_color or "#EC4899",
                req.font_family or "Inter", req.watermark_text, pos,
                max(14, min(72, int(req.watermark_size or 28))),
                max(10, min(100, int(req.watermark_opacity or 70))),
                (req.watermark_color or "#FFFFFF")[:16],
                json.dumps(req.caption_preset) if req.caption_preset else None
            ))

        updated_row = db.execute("SELECT * FROM brand_kits WHERE user_id = ?", (current_user["id"],)).fetchone()
        res = dict(updated_row)
        if res.get("caption_preset_json"):
            res["caption_preset"] = json.loads(res["caption_preset_json"])
        return res

@router.post("/font/upload")
def upload_custom_font(
    file: UploadFile = File(...),
    current_user: dict[str, Any] = Depends(get_current_user)
):
    """
    Uploads a custom creator font file (.ttf or .otf) for subtitle rendering (Clucap feature).
    """
    import uuid
    filename = Path(file.filename or "font.ttf").name
    ext = Path(filename).suffix.lower()
    if ext not in (".ttf", ".otf"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported font format. Only .ttf and .otf font files are supported."
        )

    font_dir = (settings.FONTS_PATH / current_user["id"]).resolve()
    font_dir.mkdir(parents=True, exist_ok=True)
    safe_filename = f"{uuid.uuid4().hex[:8]}_{filename}"
    destination = (font_dir / safe_filename).resolve()
    if not str(destination).startswith(str(font_dir)):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid font filename")

    content = file.file.read()
    if len(content) > 15 * 1024 * 1024:  # 15 MB font limit
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="Font file exceeds 15MB limit")
    if len(content) < 4 or content[:4] not in (b"\x00\x01\x00\x00", b"OTTO", b"true", b"typ1"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid TTF/OTF font magic header")

    with open(destination, "wb") as f:
        f.write(content)

    font_family_name = Path(filename).stem

    with get_db() as db:
        existing = db.execute("SELECT id FROM brand_kits WHERE user_id = ?", (current_user["id"],)).fetchone()
        if existing:
            db.execute("UPDATE brand_kits SET font_family = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?", (font_family_name, current_user["id"]))
        else:
            import uuid
            brand_id = str(uuid.uuid4())
            db.execute("""
                INSERT INTO brand_kits (id, user_id, brand_name, font_family)
                VALUES (?, ?, 'My Brand', ?);
            """, (brand_id, current_user["id"], font_family_name))

    return {
        "success": True,
        "font_name": font_family_name,
        "filename": filename,
        "font_path": str(destination),
        "file_size_bytes": len(content),
        "message": f"Custom font '{font_family_name}' successfully installed for subtitle rendering."
    }
