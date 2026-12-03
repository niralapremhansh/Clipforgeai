"""
ClipForge AI - Interactive Gmail SMTP Email Service
Sends branded, interactive verification emails and OTP codes via Gmail SMTP.
"""

import smtplib
import socket
import os
import logging
import requests
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import Optional

logger = logging.getLogger("clipforge.email_service")

# Email Delivery Configuration (HTTPS APIs preferred on cloud hosts, with IPv4 Gmail SMTP)
RESEND_API_KEY = os.getenv("RESEND_API_KEY", "").strip()
RESEND_FROM_EMAIL = os.getenv("RESEND_FROM_EMAIL", "").strip()
BREVO_API_KEY = os.getenv("BREVO_API_KEY", "").strip()
GMAIL_SMTP_HOST = os.getenv("GMAIL_SMTP_HOST", "smtp.gmail.com")
GMAIL_SMTP_PORT = int(os.getenv("GMAIL_SMTP_PORT", "587"))
GMAIL_SENDER_EMAIL = os.getenv("GMAIL_SENDER_EMAIL", "").strip()
GMAIL_APP_PASSWORD = os.getenv("GMAIL_APP_PASSWORD", "").replace(" ", "").strip()

def render_otp_email_html(otp_code: str, user_name: str = "Creator") -> str:
    """Renders a modern, interactive HTML email template for Gmail OTP verification."""
    # Split code for spaced visual presentation
    spaced_code = " ".join(list(otp_code))
    
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your ClipForge AI Verification Code</title>
  <style>
    body {{
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      background-color: #090d16;
      margin: 0;
      padding: 0;
      color: #e2e8f0;
    }}
    .email-container {{
      max-width: 580px;
      margin: 30px auto;
      background: #0f172a;
      border: 1px solid #1e293b;
      border-radius: 20px;
      overflow: hidden;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
    }}
    .header {{
      background: linear-gradient(135deg, #4f46e5 0%, #db2777 50%, #f59e0b 100%);
      padding: 32px 24px;
      text-align: center;
    }}
    .header h1 {{
      margin: 0;
      color: #ffffff;
      font-size: 26px;
      font-weight: 800;
      letter-spacing: -0.5px;
    }}
    .header p {{
      margin: 6px 0 0;
      color: rgba(255, 255, 255, 0.9);
      font-size: 13px;
      font-weight: 500;
    }}
    .content {{
      padding: 36px 32px;
      text-align: center;
    }}
    .greeting {{
      font-size: 16px;
      color: #f8fafc;
      margin-bottom: 12px;
      font-weight: 600;
    }}
    .instructions {{
      font-size: 14px;
      color: #94a3b8;
      line-height: 1.6;
      margin-bottom: 28px;
    }}
    .otp-wrapper {{
      background: #020617;
      border: 2px dashed #6366f1;
      border-radius: 16px;
      padding: 24px;
      margin: 20px 0 28px;
      display: inline-block;
      width: 85%;
    }}
    .otp-code {{
      font-family: 'Courier New', Courier, monospace;
      font-size: 38px;
      font-weight: 800;
      letter-spacing: 8px;
      color: #fde047;
      text-shadow: 0 2px 10px rgba(253, 224, 71, 0.3);
      margin: 0;
    }}
    .otp-caption {{
      font-size: 12px;
      color: #818cf8;
      margin-top: 8px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 1px;
    }}
    .timer-badge {{
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: rgba(239, 68, 68, 0.15);
      border: 1px solid rgba(239, 68, 68, 0.3);
      color: #f87171;
      font-size: 12px;
      font-weight: 600;
      padding: 6px 14px;
      border-radius: 9999px;
      margin-bottom: 24px;
    }}
    .security-notice {{
      font-size: 12px;
      color: #64748b;
      line-height: 1.5;
      border-top: 1px solid #1e293b;
      padding-top: 20px;
      text-align: left;
    }}
    .footer {{
      background: #090d16;
      padding: 20px;
      text-align: center;
      font-size: 11px;
      color: #475569;
      border-top: 1px solid #1e293b;
    }}
  </style>
</head>
<body>
  <div class="email-container">
    <div class="header">
      <h1>ClipForge AI</h1>
      <p>Next-Gen Video Highlights & Viral Clip Studio</p>
    </div>
    <div class="content">
      <div class="greeting">Hello {user_name},</div>
      <p class="instructions">
        Thank you for choosing ClipForge AI. Use the 6-digit verification code below to verify your Gmail account and activate your studio access.
      </p>

      <div class="otp-wrapper">
        <div class="otp-code">{spaced_code}</div>
        <div class="otp-caption">One-Time Verification Code</div>
      </div>

      <div>
        <span class="timer-badge">
          &#9201; Code expires in 10 minutes
        </span>
      </div>

      <div class="security-notice">
        <strong>Security Tip:</strong> Never share this code with anyone. ClipForge AI staff will never ask for your verification code. If you did not request this OTP, you can safely ignore this email.
      </div>
    </div>
    <div class="footer">
      &copy; 2026 ClipForge AI &bull; Automated Identity Verification &bull; All rights reserved.
    </div>
  </div>
</body>
</html>"""

def _resolve_ipv4(host: str, port: int) -> str:
    """Forces IPv4 resolution so containers without IPv6 routing don't fail with ENETUNREACH."""
    try:
        infos = socket.getaddrinfo(host, port, socket.AF_INET, socket.SOCK_STREAM)
        if infos:
            return infos[0][4][0]
    except Exception:
        pass
    return host


def _deliver_email(clean_to: str, subject: str, html_content: str, plain_text: str, user_name: str = "Creator") -> dict:
    """Shared email delivery via Brevo/Resend HTTPS API or IPv4 Gmail SMTP."""
    if RESEND_API_KEY:
        try:
            from_addr = RESEND_FROM_EMAIL or (f"ClipForge AI <{GMAIL_SENDER_EMAIL}>" if GMAIL_SENDER_EMAIL else "ClipForge AI <onboarding@resend.dev>")
            r = requests.post(
                "https://api.resend.com/emails",
                headers={"Authorization": f"Bearer {RESEND_API_KEY}", "Content-Type": "application/json"},
                json={"from": from_addr, "to": [clean_to], "subject": subject, "html": html_content, "text": plain_text},
                timeout=12,
            )
            if r.status_code in (200, 201):
                return {"sent": True, "method": "resend_https"}
            logger.warning(f"Resend API returned {r.status_code}: {r.text[:200]}")
        except Exception as e:
            logger.warning(f"Resend API send failed: {e}")

    if BREVO_API_KEY and GMAIL_SENDER_EMAIL:
        try:
            r = requests.post(
                "https://api.brevo.com/v3/smtp/email",
                headers={"api-key": BREVO_API_KEY, "Content-Type": "application/json"},
                json={
                    "sender": {"name": "ClipForge AI", "email": GMAIL_SENDER_EMAIL},
                    "to": [{"email": clean_to, "name": user_name}],
                    "subject": subject,
                    "htmlContent": html_content,
                    "textContent": plain_text,
                },
                timeout=12,
            )
            if r.status_code in (200, 201, 202):
                return {"sent": True, "method": "brevo_https"}
            logger.warning(f"Brevo API returned {r.status_code}: {r.text[:200]}")
        except Exception as e:
            logger.warning(f"Brevo API send failed: {e}")

    if not GMAIL_SENDER_EMAIL or not GMAIL_APP_PASSWORD:
        return {"sent": False, "error": "Email provider credentials not configured.", "method": "unconfigured"}

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = f"ClipForge AI <{GMAIL_SENDER_EMAIL}>"
    msg["To"] = clean_to
    msg.attach(MIMEText(plain_text, "plain", "utf-8"))
    msg.attach(MIMEText(html_content, "html", "utf-8"))

    last_err = ""
    smtp_ip = _resolve_ipv4(GMAIL_SMTP_HOST, GMAIL_SMTP_PORT)
    for use_ssl, port in ((False, GMAIL_SMTP_PORT), (True, 465)):
        try:
            logger.info(f"Connecting to Gmail SMTP ({smtp_ip}:{port}, ssl={use_ssl}) for {clean_to}...")
            if use_ssl:
                server = smtplib.SMTP_SSL(smtp_ip, port, timeout=3)
            else:
                server = smtplib.SMTP(smtp_ip, port, timeout=3)
                server.ehlo()
                server.starttls()
                server.ehlo()
            server.login(GMAIL_SENDER_EMAIL, GMAIL_APP_PASSWORD)
            server.send_message(msg, from_addr=GMAIL_SENDER_EMAIL, to_addrs=[clean_to])
            server.quit()
            logger.info(f"Successfully sent email to {clean_to} via Gmail SMTP ({port}).")
            return {"sent": True, "method": f"gmail_smtp_{port}"}
        except Exception as e:
            last_err = str(e)
            logger.warning(f"Gmail SMTP ({port}) failed for {clean_to}: {e}")

    return {"sent": False, "error": last_err, "method": "smtp_failed"}


def send_otp_email(to_email: str, otp_code: str, user_name: str = "Creator") -> dict:
    """Sends an interactive HTML verification email."""
    clean_to = to_email.strip().lower()
    subject = f"{otp_code} is your ClipForge AI Verification Code"
    html_content = render_otp_email_html(otp_code, user_name)
    plain_text = (
        f"Your ClipForge AI Verification Code is: {otp_code}\n\n"
        f"This code will expire in 10 minutes.\n"
        f"If you did not request this code, please ignore this email."
    )
    return _deliver_email(clean_to, subject, html_content, plain_text, user_name=user_name)


def send_plan_expiry_reminder_email(
    to_email: str,
    user_name: str,
    plan_name: str,
    days_remaining: int,
    expires_at_str: str,
) -> dict:
    """Sends a 5-day plan expiry reminder email to paid users."""
    clean_to = to_email.strip().lower()
    day_word = "day" if days_remaining == 1 else "days"
    subject = f"Reminder: Your ClipForge AI {plan_name} plan expires in {days_remaining} {day_word}"
    plain_text = (
        f"Hi {user_name},\n\n"
        f"Your ClipForge AI {plan_name} subscription will expire in {days_remaining} {day_word} (on {expires_at_str}).\n"
        f"Renew now at https://clipforgeai.org/pricing to keep your daily/monthly processing limits, 1080p clean exports, and cloud file retention.\n\n"
        f"- ClipForge AI Team"
    )
    html_content = f"""<!DOCTYPE html>
<html lang="en">
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;background:#090d16;color:#e2e8f0;padding:24px;">
  <div style="max-width:560px;margin:0 auto;background:#0f172a;border:1px solid #1e293b;border-radius:16px;padding:28px;">
    <h2 style="margin:0 0 8px 0;color:#ffffff;">ClipForge AI — Plan Expiry Reminder</h2>
    <p style="color:#94a3b8;font-size:14px;">Hi {user_name},</p>
    <p style="font-size:14px;line-height:1.6;">
      Your <strong>{plan_name}</strong> plan is expiring in <strong style="color:#fbbf24;">{days_remaining} {day_word}</strong>
      (Expiry: <code>{expires_at_str}</code>).
    </p>
    <p style="font-size:13px;color:#cbd5e1;line-height:1.6;">
      Renew before expiry so your 1080p watermark-free exports, daily processing minutes, and cloud file retention continue without interruption.
    </p>
    <div style="margin:22px 0;">
      <a href="https://clipforgeai.org/pricing" style="background:#4f46e5;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:700;font-size:14px;display:inline-block;">
        Renew / Manage Plan
      </a>
    </div>
    <p style="font-size:11px;color:#64748b;">&copy; 2026 ClipForge AI &bull; https://clipforgeai.org</p>
  </div>
</body>
</html>"""
    return _deliver_email(clean_to, subject, html_content, plain_text, user_name=user_name)
