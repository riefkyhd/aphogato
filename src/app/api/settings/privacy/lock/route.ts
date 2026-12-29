import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/api/requireAuth";
import { clearPrivacySessionCookie } from "@/lib/privacy/serverCookie";

export const runtime = "nodejs";

export async function POST() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const response = NextResponse.json({ ok: true });
  clearPrivacySessionCookie(response);
  return response;
}
