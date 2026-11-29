import { NextRequest, NextResponse } from "next/server";
import { googleLoginUser } from "../../../../lib/authStore";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, name, credential, access_token } = body;

    if (!credential && !access_token && (!email || !email.includes("@"))) {
      return NextResponse.json(
        { detail: "Valid Google credential, access token, or email is required" },
        { status: 400 }
      );
    }

    // Forward to local FastAPI backend if running (10s timeout for Google tokeninfo/userinfo verification)
    try {
      const backendRes = await fetch("http://127.0.0.1:5000/api/auth/google-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10000),
      });
      const data = await backendRes.json().catch(() => ({}));
      if (backendRes.ok || backendRes.status >= 400) {
        return NextResponse.json(data, { status: backendRes.status });
      }
    } catch {
      // Local backend not reachable, proceed with cloud authStore
    }

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { detail: "Backend unavailable to verify Google token." },
        { status: 503 }
      );
    }

    const result = googleLoginUser(email, name);
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json(
      { detail: err.message || "Google authentication failed" },
      { status: 500 }
    );
  }
}
