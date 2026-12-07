import crypto from "node:crypto";

export const WIDGET_TOKEN_PREFIX = "aph_wgt_";
const WIDGET_TOKEN_REGEX = /^aph_wgt_[0-9a-f]{64}$/;

export interface GeneratedWidgetToken {
  plaintext: string;
  hash: string;
  prefix: string;
}

export interface WidgetTokenMetadata {
  id: string;
  label: string;
  token_prefix: string;
  created_at: string;
  last_used_at: string | null;
}

/** SHA-256 hex digest of a plaintext widget token. */
export function hashWidgetToken(token: string): string {
  return crypto.createHash("sha256").update(token, "utf8").digest("hex");
}

/** Generate a new random widget token and return plaintext + SHA-256 hash + 12-char display prefix. */
export function generateWidgetToken(): GeneratedWidgetToken {
  const randomHex = crypto.randomBytes(32).toString("hex");
  const plaintext = `${WIDGET_TOKEN_PREFIX}${randomHex}`;
  return {
    plaintext,
    hash: hashWidgetToken(plaintext),
    prefix: plaintext.slice(0, 12),
  };
}

/** Validate expected token prefix and 64-char hex secret format before hitting the database. */
export function isValidWidgetTokenFormat(token: string): boolean {
  return WIDGET_TOKEN_REGEX.test(token);
}

/** Constant-time verification of two SHA-256 hex digests. */
export function verifyWidgetTokenHash(
  candidateHash: string,
  storedHash: string
): boolean {
  if (!candidateHash || !storedHash) return false;
  const a = Buffer.from(candidateHash, "utf8");
  const b = Buffer.from(storedHash, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/** Extract Bearer token strictly from the Authorization header (never query strings). */
export function extractBearerToken(
  request: Pick<Request, "headers">
): string | null {
  const authHeader = request.headers.get("authorization");
  if (!authHeader) return null;
  const match = authHeader.trim().match(/^Bearer\s+(\S+)$/i);
  if (!match) return null;
  const token = match[1]?.trim();
  return token ? token : null;
}

/** True when Supabase/PostgREST reports that migration 0035_widget_tokens.sql is not applied yet. */
export function isMissingWidgetTokensTableError(
  error: { code?: string | null; message?: string | null } | null | undefined
): boolean {
  if (!error) return false;
  if (error.code === "42P01" || error.code === "PGRST205") return true;
  const msg = (error.message ?? "").toLowerCase();
  return (
    msg.includes("widget_tokens") &&
    (msg.includes("does not exist") ||
      msg.includes("could not find") ||
      msg.includes("schema cache"))
  );
}
