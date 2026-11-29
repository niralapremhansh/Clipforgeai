import { NextRequest, NextResponse } from "next/server";
import { verifyOtpRecord, markOtpVerified } from "../../../../lib/authStore";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, otp_code } = body;

    if (!email || !otp_code) {
      return NextResponse.json(
        { detail: "Email and OTP code are required" },
        { status: 400 }
      );
    }

    // Forward to local FastAPI backend if running
    try {
      const backendRes = await fetch("http://127.0.0.1:5000/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp_code }),
        signal: AbortSignal.timeout(10000),
      });
      const data = await backendRes.json().catch(() => ({}));
      if (backendRes.ok) {
        try {
          markOtpVerified(email);
        } catch {}
        return NextResponse.json(data);
      }
      if (backendRes.status >= 400) {
        return NextResponse.json(data, { status: backendRes.status });
      }
    } catch {
      // Local backend not reachable, proceed with cloud authStore
    }

    const result = verifyOtpRecord(email, otp_code);
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json(
      { detail: err.message || "Invalid verification code" },
      { status: 400 }
    );
  }
}
