import "server-only";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { getPrivacyPinHash } from "@/lib/privacy/settings";
import {
  PRIVACY_COOKIE_NAME,
  createPrivacySessionToken,
  verifyPrivacySessionToken,
} from "@/lib/privacy/token";
import { createServerSupabase } from "@/lib/supabase/server";

function getSigningSecret(): string | null {
  return (
    process.env.PRIVACY_SESSION_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    null
  );
}

/**
 * Evaluate whether the current authenticated request is unlocked for PIN-gated
 * server data. Returns `true` if no PIN is configured, or if a valid signed
 * HttpOnly unlock cookie matches the current user and current PIN hash.
 */
export async function getServerPrivacyStatus(options?: {
  userId?: string;
  pinHash?: string | null;
}): Promise<{ pinEnabled: boolean; unlocked: boolean }> {
  const pinHash =
    options?.pinHash !== undefined
      ? options.pinHash
      : await getPrivacyPinHash();

  if (!pinHash) {
    return { pinEnabled: false, unlocked: true };
  }

  let userId = options?.userId;
  if (!userId) {
    const supabase = createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    userId = user?.id;
  }

  if (!userId) {
    return { pinEnabled: true, unlocked: false };
  }

  const secret = getSigningSecret();
  if (!secret) {
    return { pinEnabled: true, unlocked: false };
  }

  const token = cookies().get(PRIVACY_COOKIE_NAME)?.value;
  const unlocked = verifyPrivacySessionToken(token, {
    userId,
    pinHash,
    secret,
  });

  return { pinEnabled: true, unlocked };
}

export function attachPrivacySessionCookie(
  response: NextResponse,
  {
    userId,
    pinHash,
    ttlMinutes,
  }: { userId: string; pinHash: string; ttlMinutes: number }
): void {
  const secret = getSigningSecret();
  if (!secret) return;

  const ttlMs = Math.max(1, ttlMinutes) * 60 * 1000;
  const { token } = createPrivacySessionToken({
    userId,
    pinHash,
    ttlMs,
    secret,
  });

  response.cookies.set(PRIVACY_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(ttlMs / 1000),
  });
}

export function clearPrivacySessionCookie(response: NextResponse): void {
  response.cookies.set(PRIVACY_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}
