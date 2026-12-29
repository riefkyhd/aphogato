import { describe, expect, it } from "vitest";
import {
  createPrivacySessionToken,
  verifyPrivacySessionToken,
} from "./token";

describe("privacy session token signing and verification", () => {
  const secret = "test-privacy-secret-key-1234567890";
  const userId = "user-uuid-123";
  const pinHash = "$2a$10$abcdef1234567890abcdef1234567890";

  it("verifies a valid unexpired token for matching user and pin hash", () => {
    const now = 1_700_000_000_000;
    const { token } = createPrivacySessionToken({
      userId,
      pinHash,
      ttlMs: 30 * 60 * 1000,
      secret,
      nowMs: now,
    });

    expect(
      verifyPrivacySessionToken(token, {
        userId,
        pinHash,
        secret,
        nowMs: now + 10 * 60 * 1000,
      })
    ).toBe(true);
  });

  it("rejects expired tokens", () => {
    const now = 1_700_000_000_000;
    const { token } = createPrivacySessionToken({
      userId,
      pinHash,
      ttlMs: 15 * 60 * 1000,
      secret,
      nowMs: now,
    });

    expect(
      verifyPrivacySessionToken(token, {
        userId,
        pinHash,
        secret,
        nowMs: now + 15 * 60 * 1000,
      })
    ).toBe(false);
  });

  it("rejects tokens when PIN hash changes (PIN rotated or removed)", () => {
    const now = 1_700_000_000_000;
    const { token } = createPrivacySessionToken({
      userId,
      pinHash,
      ttlMs: 30 * 60 * 1000,
      secret,
      nowMs: now,
    });

    expect(
      verifyPrivacySessionToken(token, {
        userId,
        pinHash: "$2a$10$differentPinHashValue000000000000",
        secret,
        nowMs: now + 1000,
      })
    ).toBe(false);
  });

  it("rejects tokens belonging to another user or with tampered signature", () => {
    const now = 1_700_000_000_000;
    const { token } = createPrivacySessionToken({
      userId,
      pinHash,
      ttlMs: 30 * 60 * 1000,
      secret,
      nowMs: now,
    });

    expect(
      verifyPrivacySessionToken(token, {
        userId: "other-user",
        pinHash,
        secret,
        nowMs: now + 1000,
      })
    ).toBe(false);

    const tampered = token.slice(0, -2) + (token.endsWith("aa") ? "bb" : "aa");
    expect(
      verifyPrivacySessionToken(tampered, {
        userId,
        pinHash,
        secret,
        nowMs: now + 1000,
      })
    ).toBe(false);

    expect(
      verifyPrivacySessionToken("malformed-token", {
        userId,
        pinHash,
        secret,
        nowMs: now + 1000,
      })
    ).toBe(false);
  });
});
