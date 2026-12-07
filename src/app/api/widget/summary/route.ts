import { NextResponse } from "next/server";
import { logServerError, withErrorHandler } from "@/lib/api/logError";
import { rateLimitOrResponse } from "@/lib/api/withRateLimit";
import { getSiteUrl } from "@/lib/siteUrl";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { buildWidgetSummary } from "@/lib/widget/buildSummary";
import { loadWidgetEvents } from "@/lib/widget/server";
import {
  extractBearerToken,
  hashWidgetToken,
  isMissingWidgetTokensTableError,
  isValidWidgetTokenFormat,
  verifyWidgetTokenHash,
} from "@/lib/widget/token";

export const dynamic = "force-dynamic";

const LAST_USED_THROTTLE_MS = 15 * 60 * 1000;

const WIDGET_RESPONSE_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
} as const;

function widgetJson(body: unknown, status: number = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: WIDGET_RESPONSE_HEADERS,
  });
}

export const GET = withErrorHandler(
  "widget.summary",
  async (request: Request) => {
    const limited = rateLimitOrResponse(request, "widget-summary", 60, 60_000);
    if (limited) {
      limited.headers.set("Cache-Control", WIDGET_RESPONSE_HEADERS["Cache-Control"]);
      limited.headers.set("X-Robots-Tag", WIDGET_RESPONSE_HEADERS["X-Robots-Tag"]);
      return limited;
    }

    const url = new URL(request.url);
    if (url.searchParams.has("token")) {
      return widgetJson(
        { error: "Pass token via Authorization: Bearer header" },
        400
      );
    }

    const bearerToken = extractBearerToken(request);
    if (!bearerToken || !isValidWidgetTokenFormat(bearerToken)) {
      return widgetJson({ error: "Unauthorized" }, 401);
    }

    const candidateHash = hashWidgetToken(bearerToken);
    const admin = createAdminSupabase();

    const { data: tokenRow, error: tokenError } = await admin
      .from("widget_tokens")
      .select("id, user_id, token_hash, last_used_at")
      .eq("token_hash", candidateHash)
      .is("revoked_at", null)
      .maybeSingle();

    if (tokenError) {
      if (isMissingWidgetTokensTableError(tokenError)) {
        return widgetJson(
          {
            error:
              "Widget tokens table is not initialized. Apply migration 0035_widget_tokens.sql.",
          },
          503
        );
      }
      logServerError("widget.summary.tokenLookup", tokenError);
      return widgetJson({ error: "Internal server error" }, 500);
    }

    if (
      !tokenRow ||
      !verifyWidgetTokenHash(candidateHash, tokenRow.token_hash)
    ) {
      return widgetJson({ error: "Invalid or revoked token" }, 401);
    }

    const now = new Date();
    const lastUsedMs = tokenRow.last_used_at
      ? Date.parse(tokenRow.last_used_at)
      : Number.NaN;
    const shouldTouchLastUsed =
      Number.isNaN(lastUsedMs) ||
      now.getTime() - lastUsedMs >= LAST_USED_THROTTLE_MS;

    const touchLastUsed = async () => {
      if (!shouldTouchLastUsed) return;
      try {
        await admin
          .from("widget_tokens")
          .update({ last_used_at: now.toISOString() })
          .eq("id", tokenRow.id);
      } catch (err) {
        logServerError("widget.summary.lastUsedUpdate", err);
      }
    };

    const [events] = await Promise.all([
      loadWidgetEvents(admin),
      touchLastUsed(),
    ]);

    const payload = buildWidgetSummary(events, getSiteUrl(), now);
    return widgetJson(payload, 200);
  }
);
