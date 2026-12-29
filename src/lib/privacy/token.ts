import crypto from "node:crypto";

export const PRIVACY_COOKIE_NAME = "aphogato_pin_session";

function fingerprintPinHash(pinHash: string): string {
  return crypto
    .createHash("sha256")
    .update(pinHash)
    .digest("hex")
    .slice(0, 12);
}

function signPayload(payload: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

/**
 * Create a tamper-proof HMAC-SHA256 token binding the unlock session to:
 * - `userId` (cannot be reused across accounts)
 * - `expiresAtMs` (server-enforced TTL matching user preference)
 * - `pinHash` fingerprint (automatically invalidated if PIN is changed/removed)
 */
export function createPrivacySessionToken({
  userId,
  pinHash,
  ttlMs,
  secret,
  nowMs = Date.now(),
}: {
  userId: string;
  pinHash: string;
  ttlMs: number;
  secret: string;
  nowMs?: number;
}): { token: string; expiresAtMs: number } {
  const expiresAtMs = nowMs + Math.max(60_000, ttlMs);
  const fp = fingerprintPinHash(pinHash);
  const payload = `${userId}.${expiresAtMs}.${fp}`;
  const sig = signPayload(payload, secret);
  return { token: `${payload}.${sig}`, expiresAtMs };
}

/**
 * Verify a signed privacy session token in constant time.
 */
export function verifyPrivacySessionToken(
  token: string | undefined | null,
  {
    userId,
    pinHash,
    secret,
    nowMs = Date.now(),
  }: {
    userId: string;
    pinHash: string;
    secret: string;
    nowMs?: number;
  }
): boolean {
  if (!token || !userId || !pinHash || !secret) return false;

  const parts = token.split(".");
  if (parts.length !== 4) return false;

  const [tokenUserId, expiresStr, tokenFp, providedSig] = parts;
  if (tokenUserId !== userId) return false;

  const expiresAtMs = Number(expiresStr);
  if (!Number.isFinite(expiresAtMs) || nowMs >= expiresAtMs) return false;

  const expectedFp = fingerprintPinHash(pinHash);
  if (tokenFp !== expectedFp) return false;

  const expectedSig = signPayload(
    `${tokenUserId}.${expiresStr}.${tokenFp}`,
    secret
  );

  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length) return false;

  return crypto.timingSafeEqual(a, b);
}
