"""
ClipForge AI - Niche Packs & Trend Research Router
"""

import json
import uuid
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.auth import get_current_user
from app.database import get_db
from app.services.niche_packs import BUILTIN_NICHES, research_niche_trends

router = APIRouter(prefix="/niches", tags=["Niche Packs & Trends"])


class UpdatePlaybookRequest(BaseModel):
    playbook_text: str
    keywords: Optional[list[str]] = None


@router.get("/")
def list_niche_packs(current_user: dict[str, Any] = Depends(get_current_user)):
    """Returns all built-in niche packs merged with the current user's custom/researched playbooks."""
    with get_db() as db:
        rows = db.execute(
            "SELECT niche_id, playbook_text, trend_keywords_json, updated_at FROM niche_playbooks WHERE user_id = ?",
            (current_user["id"],),
        ).fetchall()
        user_map = {r["niche_id"]: dict(r) for r in rows}

    packs = []
    for nid, pack in BUILTIN_NICHES.items():
        custom = user_map.get(nid)
        keywords = pack["themes"]
        if custom and custom.get("trend_keywords_json"):
            try:
                keywords = json.loads(custom["trend_keywords_json"])
            except Exception:
                pass
        packs.append({
            **pack,
            "playbook_text": custom["playbook_text"] if custom else pack["default_playbook"],
            "keywords": keywords,
            "customized": bool(custom),
            "updated_at": custom["updated_at"] if custom else None,
        })
    return packs


@router.put("/{niche_id}/playbook")
def save_niche_playbook(
    niche_id: str,
    req: UpdatePlaybookRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    """Saves user's edited niche playbook."""
    if niche_id not in BUILTIN_NICHES:
        raise HTTPException(status_code=404, detail="Niche pack not found")

    pack = BUILTIN_NICHES[niche_id]
    kw_json = json.dumps(req.keywords if req.keywords is not None else pack["themes"])

    with get_db() as db:
        db.execute(
            """
            INSERT INTO niche_playbooks (id, user_id, niche_id, name, playbook_text, trend_keywords_json, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(user_id, niche_id) DO UPDATE SET
                playbook_text = excluded.playbook_text,
                trend_keywords_json = excluded.trend_keywords_json,
                updated_at = CURRENT_TIMESTAMP;
            """,
            (str(uuid.uuid4()), current_user["id"], niche_id, pack["name"], req.playbook_text, kw_json),
        )
    return {"success": True, "niche_id": niche_id, "playbook_text": req.playbook_text}


@router.post("/{niche_id}/research-trends")
def run_niche_trend_research(
    niche_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
):
    """Runs trend research for the niche and persists the refreshed playbook for the current user."""
    if niche_id not in BUILTIN_NICHES:
        raise HTTPException(status_code=404, detail="Niche pack not found")

    access_token = None
    with get_db() as db:
        yt_acc = db.execute(
            "SELECT access_token FROM social_accounts WHERE user_id = ? AND platform = 'youtube' AND is_connected = 1 LIMIT 1",
            (current_user["id"],),
        ).fetchone()
        if yt_acc and yt_acc["access_token"]:
            access_token = yt_acc["access_token"]

    result = research_niche_trends(niche_id, access_token=access_token)
    pack = BUILTIN_NICHES[niche_id]

    with get_db() as db:
        db.execute(
            """
            INSERT INTO niche_playbooks (id, user_id, niche_id, name, playbook_text, trend_keywords_json, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(user_id, niche_id) DO UPDATE SET
                playbook_text = excluded.playbook_text,
                trend_keywords_json = excluded.trend_keywords_json,
                updated_at = CURRENT_TIMESTAMP;
            """,
            (
                str(uuid.uuid4()),
                current_user["id"],
                niche_id,
                pack["name"],
                result["playbook_text"],
                json.dumps(result["keywords"]),
            ),
        )

    return result
