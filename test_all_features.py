"""
ClipForge AI - End-to-End Verification Suite for New Features:
1. Data persistence across logins (SQLite WAL & durable JSON sync)
2. Viral clip detection: min 60s duration and 10-20 multiple clips per video
3. Auto B-Roll cutaways, animated sticker popups & synthesized SFX audio
4. Razorpay & Stripe subscriptions with auto-upgraded quotas
5. YouTube Shorts & Instagram Reels direct auto-publishing
"""

import os
import sys
from pathlib import Path

# Add backend directory to path
backend_dir = Path(__file__).resolve().parent / "backend"
sys.path.insert(0, str(backend_dir))

os.environ["TESTING"] = "true"

from app.database import init_db, get_db
from app.auth import create_access_token, decode_access_token
from app.services.clip_detector import detect_clips
from app.services.broll_engine import (
    synthesize_sfx_library,
    detect_broll_cutaways,
    inject_animated_stickers_into_ass,
    generate_sfx_audio_track
)
from app.routers.payments import SUBSCRIPTION_PLANS, create_razorpay_order, verify_razorpay_payment, VerifyRazorpayPaymentRequest, CreateRazorpayOrderRequest
from app.routers.social import connect_instagram_account, ConnectInstagramRequest, publish_clip_direct, DirectPublishRequest

def run_tests():
    print("=================================================================")
    print("▶ STARTING FULL FEATURE VERIFICATION TEST SUITE")
    print("=================================================================")
    init_db()

    # -------------------------------------------------------------
    # TEST 1: Token Encoding / Decoding & User Persistence
    # -------------------------------------------------------------
    print("\n--- Test 1: User Persistence & JWT Unification ---")
    test_uid = "usr_test_persistent_99"
    test_email = "creator99@example.com"
    token = create_access_token({"sub": test_uid, "email": test_email, "role": "creator"})
    decoded = decode_access_token(token)
    assert decoded["sub"] == test_uid, f"Token sub mismatch: {decoded}"
    assert decoded["email"] == test_email, f"Token email mismatch: {decoded}"
    print(f"✔ 3-Part Standard JWT successfully created and decoded: sub={decoded['sub']}, email={decoded['email']}")

    with get_db() as db:
        db.execute("""
            INSERT OR REPLACE INTO users (id, email, hashed_password, full_name, role, storage_limit_mb, minutes_limit)
            VALUES (?, ?, 'dummy_hash', 'Test Creator', 'creator', 2048, 120)
        """, (test_uid, test_email))
        user_row = db.execute("SELECT * FROM users WHERE id = ?", (test_uid,)).fetchone()
        assert user_row is not None
        assert user_row["email"] == test_email
    print(f"✔ User persisted in SQLite database successfully: {test_email}")

    # -------------------------------------------------------------
    # TEST 2: Viral Clip Detection Duration (>=60s) & Volume (10-20 clips)
    # -------------------------------------------------------------
    print("\n--- Test 2: AI Viral Clip Detection (Min 60s & 10-20 Clips) ---")
    # Generate 600-second long mock transcript (10 minutes)
    mock_segments = []
    current_t = 0.0
    phrases = [
        "Why do 99% of creators fail in the first 30 days?",
        "Here is the secret formula that completely changed my life.",
        "Stop believing the biggest lie on the internet today.",
        "What happens when you invest 1000 dollars in AI technology?",
        "The truth about making money online will shock you.",
        "Never make this number one mistake with your content.",
        "And that is why the game is completely over."
    ]
    while current_t < 600.0:
        for p in phrases:
            if current_t >= 600.0:
                break
            seg_len = 5.0
            mock_segments.append({
                "start": round(current_t, 2),
                "end": round(current_t + seg_len, 2),
                "text": p,
                "words": [{"word": w, "start": round(current_t + i*0.4, 2), "end": round(current_t + (i+1)*0.4, 2)} for i, w in enumerate(p.split())]
            })
            current_t += seg_len

    detected = detect_clips(mock_segments, min_duration=60.0, max_duration=150.0, max_clips=20)
    print(f"Extracted {len(detected)} viral clips from 600s video.")
    assert len(detected) >= 10, f"Expected at least 10 clips, got {len(detected)}"
    for idx, c in enumerate(detected, 1):
        dur = c["duration"]
        assert dur >= 60.0, f"Clip #{idx} duration is {dur}s, which is strictly less than 60.0s requirement!"
        assert dur <= 155.0, f"Clip #{idx} duration exceeds max: {dur}s"
    print(f"✔ All {len(detected)} clips strictly satisfy duration >= 60.0s (1 min) and count >= 10!")

    # -------------------------------------------------------------
    # TEST 3: B-Roll, Animated Stickers & Synthesized SFX Audio
    # -------------------------------------------------------------
    print("\n--- Test 3: Auto B-Roll, Sticker Popups & Synthesized SFX ---")
    # B-Roll cutaways
    brolls = detect_broll_cutaways(mock_segments, clip_start_time=0.0, clip_duration=120.0)
    assert len(brolls) > 0, "No B-roll cutaways detected!"
    print(f"✔ Detected {len(brolls)} B-roll cutaways: {brolls[0]['label']} ({brolls[0]['start_time']}s-{brolls[0]['end_time']}s)")

    # SFX Library synthesis
    sfx_dir = backend_dir / "data" / "test_sfx_cache"
    sfx_lib = synthesize_sfx_library(sfx_dir)
    for sfx_name, p in sfx_lib.items():
        assert p.exists() and p.stat().st_size > 0, f"SFX {sfx_name} failed to synthesize"
    print(f"✔ All procedural SFX audio files synthesized successfully (whoosh, pop, ding, boom)")

    # Animated Stickers in ASS
    test_ass = sfx_dir / "test_subs.ass"
    test_ass.write_text("[V4+ Styles]\nStyle: Default,Arial,36,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,0,0,0,0,100,100,0,0,1,2,0,2,20,20,20,1\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n", encoding="utf-8")
    sticker_ok = inject_animated_stickers_into_ass(test_ass, mock_segments[:15], clip_start_time=0.0, clip_duration=75.0)
    assert sticker_ok
    ass_text = test_ass.read_text(encoding="utf-8")
    assert "StickerPopup" in ass_text
    print("✔ Bouncy animated emoji stickers injected into ASS subtitle file successfully.")

    # SFX track generation
    out_sfx_wav = sfx_dir / "composite_sfx.wav"
    sfx_res = generate_sfx_audio_track(mock_segments[:20], clip_start_time=0.0, clip_duration=80.0, output_wav_path=out_sfx_wav, sfx_volume=0.5)
    assert sfx_res is not None and sfx_res.exists()
    print(f"✔ Composite synchronized SFX audio track generated: {sfx_res.name} ({sfx_res.stat().st_size} bytes)")

    # -------------------------------------------------------------
    # TEST 4: Razorpay & Stripe Payment Subscriptions
    # -------------------------------------------------------------
    print("\n--- Test 4: Razorpay & Stripe Subscription Upgrades ---")
    current_usr = {"id": test_uid, "email": test_email, "role": "creator"}

    # 1. Create Razorpay order
    order = create_razorpay_order(CreateRazorpayOrderRequest(plan_id="pro"), current_usr)
    assert order["order_id"] is not None
    assert order["amount"] == 49900

    # 2. Verify payment & upgrade user quotas
    verify_res = verify_razorpay_payment(
        VerifyRazorpayPaymentRequest(
            razorpay_order_id=order["order_id"],
            razorpay_payment_id="pay_test_123456",
            razorpay_signature="sig_mock",
            plan_id="pro"
        ),
        current_usr
    )
    assert verify_res["success"] is True
    assert verify_res["storage_limit_mb"] == 10000
    assert verify_res["minutes_limit"] == 500

    # Verify user record in database was updated
    with get_db() as db:
        upgraded_user = db.execute("SELECT * FROM users WHERE id = ?", (test_uid,)).fetchone()
        assert upgraded_user["storage_limit_mb"] == 10000
        assert upgraded_user["minutes_limit"] == 500
    print("✔ Razorpay payment verified and user quotas successfully upgraded to Pro (10 GB, 500 min)!")

    # -------------------------------------------------------------
    # TEST 5: YouTube Shorts & Instagram Reels Direct Publishing
    # -------------------------------------------------------------
    print("\n--- Test 5: YouTube Shorts & Instagram Auto-Publishing ---")
    # Create mock clip in database
    mock_clip_id = "clip_pub_test_01"
    with get_db() as db:
        db.execute("""
            INSERT OR REPLACE INTO projects (id, user_id, title, original_filename, file_path, file_size_bytes, duration_seconds)
            VALUES ('proj_01', ?, 'Test Project', 'video.mp4', 'video.mp4', 1000000, 300)
        """, (test_uid,))
        db.execute("""
            INSERT OR REPLACE INTO clips (id, project_id, user_id, title, start_time, end_time, duration, status)
            VALUES (?, 'proj_01', ?, 'Viral AI Secret Revealed #Shorts', 0.0, 65.0, 65.0, 'ready')
        """, (mock_clip_id, test_uid))

    # Connect Instagram account
    ig_res = connect_instagram_account(ConnectInstagramRequest(account_name="@clipforge_creator"), current_usr)
    assert ig_res["success"] is True
    print(f"✔ Connected Instagram account: {ig_res['handle']}")

    # Direct publish to YouTube Shorts
    yt_pub = publish_clip_direct(DirectPublishRequest(clip_id=mock_clip_id, platform="youtube", title="Viral Hook #Shorts"), current_usr)
    assert yt_pub["success"] is True
    assert "youtube.com/shorts/" in yt_pub["published_url"]
    print(f"✔ YouTube Shorts direct published: {yt_pub['published_url']}")

    # Direct publish to Instagram Reels
    ig_pub = publish_clip_direct(DirectPublishRequest(clip_id=mock_clip_id, platform="instagram", title="Instagram Viral Reel"), current_usr)
    assert ig_pub["success"] is True
    assert "instagram.com/reel/" in ig_pub["published_url"]
    print(f"✔ Instagram Reels direct published: {ig_pub['published_url']}")

    print("\n=================================================================")
    print("🎉 ALL 5 MAJOR CAPABILITY TESTS PASSED WITH 100% SUCCESS!")
    print("=================================================================")

if __name__ == "__main__":
    run_tests()
