import { NextResponse } from "next/server";
import { logServerError, withErrorHandler } from "@/lib/api/logError";
import { requireAuth } from "@/lib/api/requireAuth";
import { getSiteUrl } from "@/lib/siteUrl";
import { buildWidgetSummary } from "@/lib/widget/buildSummary";
import { loadActiveWidgetToken, loadWidgetEvents } from "@/lib/widget/server";
import {
  generateWidgetToken,
  isMissingWidgetTokensTableError,
  type WidgetTokenMetadata,
} from "@/lib/widget/token";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store",
} as const;

const DEFAULT_TOKEN_LABEL = "Phone Widget";
const MAX_LABEL_LEN = 40;

export const GET = withErrorHandler(
  "settings.widgetToken.GET",
  async (request: Request) => {
    const auth = await requireAuth();
    if (!auth.ok) return auth.response;

    const wantsPreview =
      new URL(request.url).searchParams.get("preview") === "1";

    const [tokenState, events] = await Promise.all([
      loadActiveWidgetToken(auth.supabase, auth.user.id),
      wantsPreview ? loadWidgetEvents(auth.supabase) : Promise.resolve(null),
    ]);

    return NextResponse.json(
      {
        configured: Boolean(tokenState.token),
        token: tokenState.token,
        migrationPending: tokenState.migrationPending,
        ...(events !== null
          ? { preview: buildWidgetSummary(events, getSiteUrl()) }
          : {}),
      },
      { headers: NO_STORE_HEADERS }
    );
  }
);

export const POST = withErrorHandler(
  "settings.widgetToken.POST",
  async (request: Request) => {
    const auth = await requireAuth();
    if (!auth.ok) return auth.response;

    let label = DEFAULT_TOKEN_LABEL;
    try {
      const body = (await request.json()) as { label?: unknown };
      if (typeof body?.label === "string") {
        const trimmed = body.label.trim().slice(0, MAX_LABEL_LEN);
        if (trimmed) label = trimmed;
      }
    } catch {
      // Optional JSON body; default label is used when empty
    }

    const nowIso = new Date().toISOString();
    const { error: revokeError } = await auth.supabase
      .from("widget_tokens")
      .update({ revoked_at: nowIso })
      .eq("user_id", auth.user.id)
      .is("revoked_at", null);

    if (revokeError) {
      if (isMissingWidgetTokensTableError(revokeError)) {
        return NextResponse.json(
          {
            error:
              "Apply migration 0035_widget_tokens.sql in Supabase SQL Editor before generating tokens.",
          },
          { status: 503, headers: NO_STORE_HEADERS }
        );
      }
      logServerError("settings.widgetToken.revokeBeforeCreate", revokeError);
      return NextResponse.json(
        { error: "Failed to rotate widget token" },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    const generated = generateWidgetToken();
    const { data: inserted, error: insertError } = await auth.supabase
      .from("widget_tokens")
      .insert({
        user_id: auth.user.id,
        label,
        token_hash: generated.hash,
        token_prefix: generated.prefix,
      })
      .select("id, label, token_prefix, created_at, last_used_at")
      .single();

    if (insertError) {
      if (isMissingWidgetTokensTableError(insertError)) {
        return NextResponse.json(
          {
            error:
              "Apply migration 0035_widget_tokens.sql in Supabase SQL Editor before generating tokens.",
          },
          { status: 503, headers: NO_STORE_HEADERS }
        );
      }
      logServerError("settings.widgetToken.insert", insertError);
      return NextResponse.json(
        { error: "Failed to create widget token" },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        token: inserted as WidgetTokenMetadata,
        plaintext: generated.plaintext,
      },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  }
);

export const DELETE = withErrorHandler(
  "settings.widgetToken.DELETE",
  async () => {
    const auth = await requireAuth();
    if (!auth.ok) return auth.response;

    const { error } = await auth.supabase
      .from("widget_tokens")
      .update({ revoked_at: new Date().toISOString() })
      .eq("user_id", auth.user.id)
      .is("revoked_at", null);

    if (error) {
      if (isMissingWidgetTokensTableError(error)) {
        return NextResponse.json(
          {
            error:
              "Apply migration 0035_widget_tokens.sql in Supabase SQL Editor first.",
          },
          { status: 503, headers: NO_STORE_HEADERS }
        );
      }
      logServerError("settings.widgetToken.revoke", error);
      return NextResponse.json(
        { error: "Failed to revoke widget token" },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      { revoked: true },
      { headers: NO_STORE_HEADERS }
    );
  }
);
