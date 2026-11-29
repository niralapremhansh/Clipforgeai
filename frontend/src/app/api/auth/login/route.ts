import { NextRequest, NextResponse } from "next/server";
import { loginUser, upsertUser } from "../../../../lib/authStore";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { detail: "Email and password are required" },
        { status: 400 }
      );
    }

    // Try forwarding to local FastAPI backend if running (quick 500ms timeout)
    try {
      const backendRes = await fetch("http://127.0.0.1:5000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
        signal: AbortSignal.timeout(1500),
      });
      const data = await backendRes.json().catch(() => ({}));
      if (backendRes.ok) {
        try {
          upsertUser({
            id: data.user?.id,
            email,
            password,
            full_name: data.user?.full_name,
            role: data.user?.role,
            language_pref: data.user?.language_pref,
          });
        } catch {}
        return NextResponse.json(data);
      }
      if (backendRes.status === 401 || backendRes.status === 403 || backendRes.status === 429) {
        return NextResponse.json(data, { status: backendRes.status });
      }
    } catch {
      // Local backend not reachable or timed out, proceed with cloud authStore
    }

    const result = loginUser(email, password);
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json(
      { detail: err.message || "Invalid email or password" },
      { status: 401 }
    );
  }
}
