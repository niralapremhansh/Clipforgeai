import { NextRequest, NextResponse } from "next/server";
import { resetUserPassword } from "../../../../lib/authStore";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body?.email || "").trim().toLowerCase();
    const otp_code = String(body?.otp_code || "").trim();
    const new_password = String(body?.new_password || "");

    if (!email || !otp_code || !new_password) {
      return NextResponse.json(
        { detail: "Email, reset code, and new password are required" },
        { status: 400 }
      );
    }

    try {
      const backendRes = await fetch("http://127.0.0.1:5000/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp_code, new_password }),
        signal: AbortSignal.timeout(5000),
      });
      const data = await backendRes.json().catch(() => ({}));
      if (backendRes.ok || backendRes.status >= 400) {
        return NextResponse.json(data, { status: backendRes.status });
      }
    } catch {
      // Cloud mode fallback
    }

    const res = resetUserPassword(email, otp_code, new_password);
    return NextResponse.json(res);
  } catch (err: any) {
    return NextResponse.json(
      { detail: err?.message || "Failed to reset password" },
      { status: 400 }
    );
  }
}
