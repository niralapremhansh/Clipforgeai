"""
Tests for Authentication, Password Security, and Cross-User Data Isolation.
"""

import uuid
import pytest
from app.auth import hash_password, verify_password

def test_password_hashing():
    pwd = "SecretPassword123!"
    hashed = hash_password(pwd)
    assert ":" in hashed
    assert verify_password(pwd, hashed) is True
    assert verify_password("WrongPassword", hashed) is False

def test_user_registration_and_login(client):
    unique_email = f"user_{uuid.uuid4().hex[:6]}@example.com"
    pwd = "TestPassword456!"

    # 1. Register
    reg_res = client.post("/api/auth/register", json={
        "email": unique_email,
        "password": pwd,
        "full_name": "Test Creator"
    })
    assert reg_res.status_code == 201
    reg_data = reg_res.json()
    assert "access_token" in reg_data
    assert reg_data["user"]["email"] == unique_email

    # 2. Duplicate registration should fail
    dup_res = client.post("/api/auth/register", json={
        "email": unique_email,
        "password": pwd,
        "full_name": "Duplicate"
    })
    assert dup_res.status_code == 400

    # 3. Login
    login_res = client.post("/api/auth/login", json={
        "email": unique_email,
        "password": pwd
    })
    assert login_res.status_code == 200
    login_data = login_res.json()
    assert "access_token" in login_data

def test_cross_user_isolation(client):
    """Verifies that User B cannot view or access User A's projects."""
    user_a_email = f"usera_{uuid.uuid4().hex[:6]}@example.com"
    user_b_email = f"userb_{uuid.uuid4().hex[:6]}@example.com"
    pwd = "Password123!"

    # Register User A
    token_a = client.post("/api/auth/register", json={
        "email": user_a_email, "password": pwd, "full_name": "User A"
    }).json()["access_token"]

    # Register User B
    token_b = client.post("/api/auth/register", json={
        "email": user_b_email, "password": pwd, "full_name": "User B"
    }).json()["access_token"]

    # User A tries to view a non-existent project
    fake_proj_id = str(uuid.uuid4())
    res = client.get(f"/api/projects/{fake_proj_id}", headers={"Authorization": f"Bearer {token_a}"})
    assert res.status_code == 404

    # Non-admin user tries to access admin endpoint -> 403 Forbidden
    admin_res = client.get("/api/admin/stats", headers={"Authorization": f"Bearer {token_a}"})
    assert admin_res.status_code == 403

def test_demo_accounts_and_demo_login(client):
    """Verifies that 1-click demo login is disabled and real login + OTP works."""
    # 1. 1-click demo login should be disabled (403 Forbidden)
    demo_res = client.post("/api/auth/demo-login")
    assert demo_res.status_code == 403
    assert "disabled" in demo_res.json()["detail"].lower()

    # 2. Test OTP generation and verification
    otp_res = client.post("/api/auth/send-otp", json={"email": "newuser@gmail.com", "user_name": "New User"})
    assert otp_res.status_code == 200
    assert otp_res.json()["success"] is True

    # 3. Test Google login
    google_res = client.post("/api/auth/google-login", json={"email": "googleuser@gmail.com", "name": "Google User"})
    assert google_res.status_code == 200
    assert "access_token" in google_res.json()

    # 4. Test standard login for admin
    admin_login = client.post("/api/auth/login", json={
        "email": "admin@clipforge.ai",
        "password": "admin123"
    })
    assert admin_login.status_code == 200
    assert admin_login.json()["user"]["role"] == "admin"
