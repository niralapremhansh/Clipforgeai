import { NextRequest, NextResponse } from "next/server";
import { requestPasswordReset } from "../../../../lib/authStore";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body?.email || "").trim().toLowerCase();
    if (!email || !email.includes("@")) {
      return NextResponse.json({ detail: "Valid email address is required" }, { status: 400 });
    }

    try {
      const backendRes = await fetch("http://127.0.0.1:5000/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
        signal: AbortSignal.timeout(10000),
      });
      const data = await backendRes.json().catch(() => ({}));
      if (backendRes.ok || backendRes.status === 429 || backendRes.status === 400) {
        return NextResponse.json(data, { status: backendRes.status });
      }
    } catch {
      // Cloud mode fallback
    }

    const res = await requestPasswordReset(email);
    return NextResponse.json(res);
  } catch (err: any) {
    return NextResponse.json(
      { detail: err?.message || "Failed to send password reset code" },
      { status: 500 }
    );
  }
}
