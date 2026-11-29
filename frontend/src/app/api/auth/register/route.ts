import { NextRequest, NextResponse } from "next/server";
import { registerUser, upsertUser } from "../../../../lib/authStore";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, password, full_name, role, admin_key, verification_code, language_pref } = body;

    if (!email || !password || !full_name) {
      return NextResponse.json(
        { detail: "Email, password, and full name are required" },
        { status: 400 }
      );
    }

    // Forward to local FastAPI backend if running
    try {
      const backendRes = await fetch("http://127.0.0.1:5000/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10000),
      });
      const data = await backendRes.json().catch(() => ({}));
      if (backendRes.ok) {
        // Keep authStore and disk storage in sync
        try {
          upsertUser({
            id: data.user?.id,
            email,
            password,
            full_name,
            role: data.user?.role || role,
            language_pref,
          });
        } catch {}
        return NextResponse.json(data, { status: 201 });
      }
      if (backendRes.status >= 400) {
        return NextResponse.json(data, { status: backendRes.status });
      }
    } catch {
      // Local backend not reachable, proceed with cloud authStore
    }

    const result = registerUser({
      email,
      password,
      full_name,
      role,
      admin_key,
      verification_code,
      language_pref,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(
      { detail: err.message || "Registration failed" },
      { status: 400 }
    );
  }
}
