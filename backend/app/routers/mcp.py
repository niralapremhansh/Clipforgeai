"""
ClipForge AI - Model Context Protocol (MCP) Server Router
Implements standard JSON-RPC 2.0 tool endpoints for autonomous AI coding agents
(e.g., Antigravity, Claude, Cursor) to automate clipping workflows.
"""

import json
import logging
from typing import Any
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from app.auth import get_current_user
from app.database import get_db
from app.services.clip_detector import detect_clips
from app.services.content_assistant import generate_heuristic_content

logger = logging.getLogger("clipforge.mcp")
router = APIRouter(prefix="/mcp", tags=["Model Context Protocol (MCP)"])

class MCPToolCallRequest(BaseModel):
    name: str = Field(..., description="Tool name to invoke")
    arguments: dict[str, Any] = Field(default_factory=dict, description="Arguments for the tool")

AVAILABLE_TOOLS = [
  {
    "name": "clipforge_list_projects",
    "description": "Returns a list of video projects and uploaded source media for the current user.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "limit": {"type": "integer", "default": 10, "description": "Maximum number of projects to return"}
      }
    }
  },
  {
    "name": "clipforge_detect_highlights",
    "description": "Analyzes transcript to find the highest-scoring viral highlight candidates with explainable scores.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "projectId": {"type": "string", "description": "Project identifier to analyze"},
        "minDuration": {"type": "number", "default": 20, "description": "Minimum duration in seconds"},
        "maxDuration": {"type": "number", "default": 55, "description": "Maximum duration in seconds"}
      },
      "required": ["projectId"]
    }
  },
  {
    "name": "clipforge_generate_content",
    "description": "Generates 5 viral titles, 3 hooks, SEO descriptions, hashtags, and educational quiz MCQs.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "clipId": {"type": "string", "description": "Clip identifier to generate content for"},
        "language": {"type": "string", "default": "en", "description": "Output language (en, hi)"}
      },
      "required": ["clipId"]
    }
  },
  {
    "name": "clipforge_get_viral_score",
    "description": "Retrieves the explainable viral potential score (0-100) and component breakdown for a clip.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "clipId": {"type": "string", "description": "Clip identifier"}
      },
      "required": ["clipId"]
    }
  }
]

@router.get("/tools/list")
def list_mcp_tools(current_user: dict = Depends(get_current_user)):
    """Returns the list of available MCP tools for AI agents."""
    return {
        "tools": AVAILABLE_TOOLS,
        "protocol_version": "2024-11-05",
        "server_info": {
            "name": "clipforge-mcp-server",
            "version": "1.0.0"
        }
    }

@router.post("/tools/call")
def call_mcp_tool(req: MCPToolCallRequest, current_user: dict = Depends(get_current_user)):
    """Executes an MCP tool on behalf of an authenticated AI agent within tenant isolation."""
    tool_name = req.name
    args = req.arguments

    with get_db() as conn:
        if tool_name == "clipforge_list_projects":
            limit = int(args.get("limit", 10))
            rows = conn.execute(
                "SELECT id, title, duration_seconds, status, created_at FROM projects WHERE user_id = ? ORDER BY created_at DESC LIMIT ?",
                (current_user["id"], limit)
            ).fetchall()
            projects = [dict(r) for r in rows]
            return {
                "content": [
                    {"type": "text", "text": json.dumps({"projects": projects, "count": len(projects)})}
                ]
            }

        elif tool_name == "clipforge_detect_highlights":
            project_id = args.get("projectId")
            if not project_id:
                raise HTTPException(status_code=400, detail="projectId argument is required")

            proj = conn.execute(
                "SELECT id FROM projects WHERE id = ? AND user_id = ?",
                (project_id, current_user["id"])
            ).fetchone()
            if not proj:
                raise HTTPException(status_code=404, detail="Project not found")

            transcript_row = conn.execute(
                "SELECT id FROM transcripts WHERE project_id = ?",
                (project_id,)
            ).fetchone()
            if not transcript_row:
                raise HTTPException(status_code=400, detail="Project transcript is not yet generated")

            seg_rows = conn.execute(
                "SELECT start_time, end_time, text, words_json FROM transcript_segments WHERE transcript_id = ? ORDER BY segment_index ASC",
                (transcript_row["id"],)
            ).fetchall()

            segments = []
            for r in seg_rows:
                seg_dict = {
                    "start": r["start_time"],
                    "end": r["end_time"],
                    "text": r["text"],
                    "words": json.loads(r["words_json"]) if r["words_json"] else []
                }
                segments.append(seg_dict)

            min_d = float(args.get("minDuration", 20.0))
            max_d = float(args.get("maxDuration", 55.0))
            candidates = detect_clips(segments, min_duration=min_d, max_duration=max_d)

            return {
                "content": [
                    {"type": "text", "text": json.dumps({"candidates": candidates, "detected_count": len(candidates)})}
                ]
            }

        elif tool_name == "clipforge_get_viral_score":
            clip_id = args.get("clipId")
            if not clip_id:
                raise HTTPException(status_code=400, detail="clipId argument is required")

            clip = conn.execute(
                "SELECT id, title, viral_score, score_breakdown_json, hook_text, reason FROM clips WHERE id = ? AND user_id = ?",
                (clip_id, current_user["id"])
            ).fetchone()
            if not clip:
                raise HTTPException(status_code=404, detail="Clip not found")

            breakdown = json.loads(clip["score_breakdown_json"]) if clip["score_breakdown_json"] else {}
            return {
                "content": [
                    {"type": "text", "text": json.dumps({
                        "clip_id": clip["id"],
                        "title": clip["title"],
                        "viral_score": clip["viral_score"],
                        "score_breakdown": breakdown,
                        "hook_text": clip["hook_text"],
                        "reason": clip["reason"]
                    })}
                ]
            }

        elif tool_name == "clipforge_generate_content":
            clip_id = args.get("clipId")
            if not clip_id:
                raise HTTPException(status_code=400, detail="clipId argument is required")

            clip = conn.execute(
                "SELECT id, project_id, start_time, end_time, hook_text FROM clips WHERE id = ? AND user_id = ?",
                (clip_id, current_user["id"])
            ).fetchone()
            if not clip:
                raise HTTPException(status_code=404, detail="Clip not found")

            transcript_row = conn.execute(
                "SELECT id FROM transcripts WHERE project_id = ?",
                (clip["project_id"],)
            ).fetchone()
            full_text = clip["hook_text"] or "Great video highlight"

            if transcript_row:
                seg_rows = conn.execute(
                    "SELECT text FROM transcript_segments WHERE transcript_id = ? AND start_time >= ? AND end_time <= ?",
                    (transcript_row["id"], clip["start_time"] - 1.0, clip["end_time"] + 1.0)
                ).fetchall()
                if seg_rows:
                    full_text = " ".join([r["text"] for r in seg_rows])

            lang = args.get("language", "en")
            pkg = generate_heuristic_content(
                transcript_text=full_text,
                clip_title=clip["title"] if "title" in clip.keys() else "Highlight",
                hook_text=clip["hook_text"] or "",
                language=lang
            )
            return {
                "content": [
                    {"type": "text", "text": json.dumps(pkg)}
                ]
            }

        else:
            raise HTTPException(status_code=404, detail=f"Unknown tool: {tool_name}")
