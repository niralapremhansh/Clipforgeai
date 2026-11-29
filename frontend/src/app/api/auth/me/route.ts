import { NextRequest, NextResponse } from "next/server";
import { getUserProfile } from "../../../../lib/authStore";

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "");

  const user = getUserProfile(token);
  if (!user) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json({
    user,
    brand_kit: {
      brand_name: `${user.full_name}'s Brand`,
      primary_color: "#6366F1",
      secondary_color: "#EC4899",
      font_family: "Inter",
    },
  });
}
