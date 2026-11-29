"""
ClipForge AI - Automated Tests for Creator Chatbot & Live Support Assistant
Validates guest/public access (no 401), authenticated personalization,
bilingual English/Hindi intent matching, history retrieval, and input validation.
"""

import uuid
import pytest
from app.database import get_db

def test_chat_public_access_no_auth_required(client):
    """Verifies that guest visitors can use the chatbot without 401 Unauthorized errors."""
    resp = client.post("/api/chat/message", json={"message": "Hello, how does ClipForge work?"})
    assert resp.status_code == 200
    data = resp.json()
    assert "id" in data
    assert "reply" in data
    assert data["intent"] == "greetings"
    assert "suggestions" in data
    assert len(data["suggestions"]) > 0
    assert data["agent"] == "ClipForge Creator AI Coach"

def test_chat_authenticated_access_with_personalization(client):
    """Verifies that logged-in users receive personalized responses and messages are saved in database."""
    unique_email = f"chat_user_{uuid.uuid4().hex[:6]}@example.com"
    reg_res = client.post("/api/auth/register", json={
        "email": unique_email,
        "password": "Password123!",
        "full_name": "Priya Sharma"
    })
    assert reg_res.status_code == 201
    token = reg_res.json()["access_token"]
    user_id = reg_res.json()["user"]["id"]

    # Send greeting message with auth header
    msg_res = client.post(
        "/api/chat/message",
        json={"message": "Namaste! What can you do?"},
        headers={"Authorization": f"Bearer {token}"}
    )
    assert msg_res.status_code == 200
    msg_data = msg_res.json()
    assert "Priya Sharma" in msg_data["reply"]
    assert msg_data["intent"] == "greetings"

    # Verify message was persisted to SQLite chat_messages table
    with get_db() as db:
        saved = db.execute("SELECT * FROM chat_messages WHERE user_id = ? AND id = ?", (user_id, msg_data["id"])).fetchone()
        assert saved is not None
        assert saved["user_message"] == "Namaste! What can you do?"
        assert saved["intent_tag"] == "greetings"

def test_chat_all_core_knowledge_intents(client):
    """Verifies that all 12 core product intents are recognized accurately."""
    test_cases = [
        ("How to boost my viral score and retention rate?", "viral_score_and_hooks"),
        ("Tell me about the Hormozi and MrBeast subtitle presets", "subtitles_and_presets"),
        ("Does it support Devanagari Hindi and Roman Hinglish with Nirmala font?", "hindi_and_hinglish"),
        ("How does 2-speaker podcast split screen and face tracking work?", "face_tracking_and_speaker"),
        ("Can I use CapCut-style timeline editing, filters and resume edits?", "video_editor_and_capcut_features"),
        ("Why is there no sound in the downloaded mp4 render?", "download_and_audio"),
        ("How do I create full video 60 sec cut slices?", "full_video_60s_cuts"),
        ("YouTube url import says sign in to confirm you're not a bot", "youtube_import_and_bot_error"),
        ("How do I schedule YouTube Shorts on the calendar?", "youtube_scheduling"),
        ("How to export subtitles as SRT or VTT?", "subtitle_file_export"),
        ("How to connect MCP agent tools and API keys?", "mcp_and_api"),
        ("What is my monthly storage limit and processing minutes?", "storage_and_quota"),
    ]

    for query, expected_intent in test_cases:
        resp = client.post("/api/chat/message", json={"message": query})
        assert resp.status_code == 200, f"Query '{query}' failed with status {resp.status_code}"
        data = resp.json()
        assert data["intent"] == expected_intent, f"Query '{query}' expected '{expected_intent}' but got '{data['intent']}'"
        assert len(data["reply"]) > 50

def test_chat_hindi_and_hinglish_queries(client):
    """Verifies that queries written in Hindi / Hinglish match corresponding feature intents."""
    hindi_queries = [
        ("video download kaise kare sound nahi aa rahi", "download_and_audio"),
        ("face tracking kaam nahi kar raha camera focus", "face_tracking_and_speaker"),
        ("60 sec ka clip kaise banaye pura video tod tod ke", "full_video_60s_cuts"),
        ("hindi caption kaise lagaye devanagari change", "hindi_and_hinglish"),
        ("viral kaise kare views kaise badhaye hook", "viral_score_and_hooks"),
        ("stylish caption design subtitle lagaye", "subtitles_and_presets"),
    ]

    for query, expected_intent in hindi_queries:
        resp = client.post("/api/chat/message", json={"message": query})
        assert resp.status_code == 200
        data = resp.json()
        assert data["intent"] == expected_intent, f"Hindi query '{query}' matched '{data['intent']}' instead of '{expected_intent}'"

def test_chat_history_endpoint(client):
    """Verifies that /api/chat/history returns starters and user conversation items."""
    unique_email = f"history_user_{uuid.uuid4().hex[:6]}@example.com"
    reg_res = client.post("/api/auth/register", json={
        "email": unique_email,
        "password": "Password123!",
        "full_name": "Rohan Verma"
    })
    token = reg_res.json()["access_token"]

    # 1. Unauthenticated history check (returns starters)
    anon_hist = client.get("/api/chat/history")
    assert anon_hist.status_code == 200
    assert len(anon_hist.json()["starters"]) >= 4

    # 2. Authenticated user sends a message
    client.post(
        "/api/chat/message",
        json={"message": "What is the Hormozi subtitle preset?"},
        headers={"Authorization": f"Bearer {token}"}
    )

    # 3. Authenticated history check (returns the user's message)
    auth_hist = client.get("/api/chat/history", headers={"Authorization": f"Bearer {token}"})
    assert auth_hist.status_code == 200
    hist_data = auth_hist.json()
    assert len(hist_data["history"]) >= 1
    last_item = hist_data["history"][-1]
    assert last_item["user_message"] == "What is the Hormozi subtitle preset?"
    assert last_item["intent"] == "subtitles_and_presets"

def test_chat_validation_constraints(client):
    """Verifies that empty messages and oversized messages (>1000 chars) are rejected properly."""
    # Empty message
    empty_res = client.post("/api/chat/message", json={"message": ""})
    assert empty_res.status_code == 422

    # Whitespace only
    ws_res = client.post("/api/chat/message", json={"message": "   "})
    assert ws_res.status_code == 200  # Fallback gracefully handled or trimmed

    # Oversized message (>1000 chars)
    giant_msg = "A" * 1005
    oversized_res = client.post("/api/chat/message", json={"message": giant_msg})
    assert oversized_res.status_code == 422
