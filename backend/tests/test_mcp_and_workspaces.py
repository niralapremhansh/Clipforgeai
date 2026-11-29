"""
Tests for Model Context Protocol (MCP) Server and Workspaces / Team Management.
"""

import os
os.environ["TESTING"] = "true"

import uuid
import pytest
from fastapi.testclient import TestClient
from app.main import app

@pytest.fixture
def client():
    return TestClient(app)

def test_mcp_tools_list_and_call(client):
    unique_email = f"mcp_{uuid.uuid4().hex[:6]}@example.com"
    reg = client.post("/api/auth/register", json={
        "email": unique_email,
        "password": "SecurePassword123!",
        "full_name": "MCP Agent User"
    })
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Test tools list
    resp = client.get("/api/mcp/tools/list", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "tools" in data
    tool_names = [t["name"] for t in data["tools"]]
    assert "clipforge_list_projects" in tool_names
    assert "clipforge_detect_highlights" in tool_names
    assert "clipforge_generate_content" in tool_names
    assert "clipforge_get_viral_score" in tool_names

    # 2. Test tool call: list projects
    call_resp = client.post("/api/mcp/tools/call", json={
        "name": "clipforge_list_projects",
        "arguments": {"limit": 5}
    }, headers=headers)
    assert call_resp.status_code == 200
    call_data = call_resp.json()
    assert "content" in call_data
    assert len(call_data["content"]) > 0

def test_workspaces_crud_and_invites(client):
    owner_email = f"owner_{uuid.uuid4().hex[:6]}@studio.com"
    reg1 = client.post("/api/auth/register", json={
        "email": owner_email,
        "password": "Password123!",
        "full_name": "Studio Owner"
    })
    assert reg1.status_code == 201
    token1 = reg1.json()["access_token"]
    headers1 = {"Authorization": f"Bearer {token1}"}

    # 1. Create workspace
    create_resp = client.post("/api/workspaces", json={"name": "Alpha Studio"}, headers=headers1)
    assert create_resp.status_code == 201
    w_id = create_resp.json()["id"]

    # 2. List workspaces
    list_resp = client.get("/api/workspaces", headers=headers1)
    assert list_resp.status_code == 200
    workspaces = list_resp.json()
    assert any(w["id"] == w_id for w in workspaces)

    # 3. Invite member
    invited_email = f"editor_{uuid.uuid4().hex[:6]}@studio.com"
    invite_resp = client.post(f"/api/workspaces/{w_id}/invite", json={
        "email": invited_email,
        "role": "editor"
    }, headers=headers1)
    assert invite_resp.status_code == 201
    assert invite_resp.json()["email"] == invited_email

    # 4. List members
    members_resp = client.get(f"/api/workspaces/{w_id}/members", headers=headers1)
    assert members_resp.status_code == 200
    members = members_resp.json()["members"]
    assert any(m["invited_email"] == invited_email for m in members)

    # 5. User 2 (unauthorized) cannot invite or inspect members
    outsider_email = f"outsider_{uuid.uuid4().hex[:6]}@other.com"
    reg2 = client.post("/api/auth/register", json={
        "email": outsider_email,
        "password": "Password123!",
        "full_name": "Outsider"
    })
    assert reg2.status_code == 201
    token2 = reg2.json()["access_token"]
    headers2 = {"Authorization": f"Bearer {token2}"}

    forbidden_resp = client.get(f"/api/workspaces/{w_id}/members", headers=headers2)
    assert forbidden_resp.status_code == 403

def test_developer_api_keys(client):
    dev_email = f"dev_{uuid.uuid4().hex[:6]}@example.com"
    reg = client.post("/api/auth/register", json={
        "email": dev_email,
        "password": "Password123!",
        "full_name": "Developer"
    })
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Create API key
    key_resp = client.post("/api/workspaces/api-keys/create", json={"name": "CLI Script Key"}, headers=headers)
    assert key_resp.status_code == 201
    key_data = key_resp.json()
    assert "secret_api_key" in key_data
    assert key_data["secret_api_key"].startswith("clip_")
    key_id = key_data["id"]

    # 2. List keys
    list_keys = client.get("/api/workspaces/api-keys/list", headers=headers)
    assert list_keys.status_code == 200
    assert any(k["id"] == key_id for k in list_keys.json())

    # 3. Revoke key
    del_resp = client.delete(f"/api/workspaces/api-keys/{key_id}", headers=headers)
    assert del_resp.status_code == 200
