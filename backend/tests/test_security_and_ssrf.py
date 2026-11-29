"""
Tests for Security, SSRF Protection, and Input Sanitization.
"""

import os
os.environ["TESTING"] = "true"

import uuid
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.services.url_importer import validate_url_safe

@pytest.fixture
def client():
    return TestClient(app)

def test_ssrf_validator_blocks_internal_and_metadata():
    # 1. Blocks localhost
    with pytest.raises(ValueError, match="SSRF Protection"):
        validate_url_safe("http://localhost/video.mp4")

    # 2. Blocks 127.0.0.1
    with pytest.raises(ValueError, match="SSRF Protection"):
        validate_url_safe("http://127.0.0.1:8000/media.mp4")

    # 3. Blocks AWS / GCP / Azure Instance Metadata Service (169.254.169.254)
    with pytest.raises(ValueError, match="SSRF Protection"):
        validate_url_safe("http://169.254.169.254/latest/meta-data/")

    # 4. Blocks RFC-1918 Private Subnets
    with pytest.raises(ValueError, match="SSRF Protection"):
        validate_url_safe("http://192.168.1.1/secret.mov")

    with pytest.raises(ValueError, match="SSRF Protection"):
        validate_url_safe("http://10.0.0.5/backup.mp4")

    # 5. Blocks non-http protocols (e.g. file://, gopher://, ftp://)
    with pytest.raises(ValueError, match="Invalid URL scheme"):
        validate_url_safe("file:///etc/passwd")

def test_import_url_endpoint_rejects_ssrf(client):
    unique_email = f"ssrf_{uuid.uuid4().hex[:6]}@example.com"
    reg = client.post("/api/auth/register", json={
        "email": unique_email,
        "password": "Password123!",
        "full_name": "SSRF Tester"
    })
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Attempt to import from internal metadata
    resp = client.post("/api/projects/import-url", json={
        "url": "http://169.254.169.254/latest/meta-data/"
    }, headers=headers)
    assert resp.status_code == 400
    assert "SSRF" in resp.json()["detail"]
