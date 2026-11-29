"""
Tests for Scheduler, Content Calendar, and Social Post Queue.
"""

import uuid
from app.database import get_db

def test_schedule_post_and_calendar(client):
    unique_email = f"scheduler_{uuid.uuid4().hex[:6]}@example.com"
    pwd = "Password123!"

    # 1. Register user
    reg_res = client.post("/api/auth/register", json={
        "email": unique_email,
        "password": pwd,
        "full_name": "Schedule Tester"
    })
    token = reg_res.json()["access_token"]
    user_id = reg_res.json()["user"]["id"]

    # 2. Insert dummy project and ready clip
    proj_id = str(uuid.uuid4())
    clip_id = str(uuid.uuid4())
    with get_db() as db:
        db.execute("""
            INSERT INTO projects (id, user_id, title, original_filename, file_path, file_size_bytes, status)
            VALUES (?, ?, 'Test Proj', 'vid.mp4', 'dummy_path.mp4', 1000, 'ready');
        """, (proj_id, user_id))

        db.execute("""
            INSERT INTO clips (id, project_id, user_id, title, start_time, end_time, duration, status, rendered_file_path)
            VALUES (?, ?, ?, 'Test Clip for Post', 0.0, 15.0, 15.0, 'ready', 'dummy_rendered.mp4');
        """, (clip_id, proj_id, user_id))

    # 3. Schedule the post
    sched_res = client.post("/api/social/schedule", json={
        "clip_id": clip_id,
        "platform": "youtube",
        "title": "Mastering Startup Growth #Shorts",
        "description": "Short explanation of growth hacking.",
        "tags": "#growth,#startup",
        "scheduled_time": "2026-10-30T10:00:00"
    }, headers={"Authorization": f"Bearer {token}"})

    assert sched_res.status_code == 201
    post_data = sched_res.json()
    assert post_data["title"] == "Mastering Startup Growth #Shorts"
    assert post_data["status"] == "scheduled"

    # 4. Query Content Calendar
    cal_res = client.get("/api/social/calendar", headers={"Authorization": f"Bearer {token}"})
    assert cal_res.status_code == 200
    items = cal_res.json()
    assert len(items) >= 1
    assert items[0]["clip_id"] == clip_id

    # 5. Delete / Cancel Post
    del_res = client.delete(f"/api/social/posts/{post_data['id']}", headers={"Authorization": f"Bearer {token}"})
    assert del_res.status_code == 204
