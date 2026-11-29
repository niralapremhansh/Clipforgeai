import { NextRequest, NextResponse } from "next/server";
import { sendOtpRecord } from "../../../../lib/authStore";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, user_name } = body;

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { detail: "Please provide a valid email address" },
        { status: 400 }
      );
    }

    // Forward to local FastAPI backend if running (15s timeout for Gmail SMTP)
    try {
      const backendRes = await fetch("http://127.0.0.1:5000/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, user_name }),
        signal: AbortSignal.timeout(15000),
      });
      const data = await backendRes.json().catch(() => ({}));
      if (backendRes.ok || backendRes.status >= 400) {
        return NextResponse.json(data, { status: backendRes.status });
      }
    } catch {
      // Local backend not reachable, proceed with cloud authStore
    }

    const result = await sendOtpRecord(email, user_name);
    if (!result.success) {
      return NextResponse.json({ detail: result.message }, { status: 500 });
    }
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json(
      { detail: err.message || "Failed to dispatch OTP" },
      { status: 500 }
    );
  }
}
