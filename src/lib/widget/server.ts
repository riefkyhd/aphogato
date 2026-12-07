import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { logServerError } from "@/lib/api/logError";
import { getJakartaTodayIso } from "@/lib/calendar/productionTimeline";
import {
  WIDGET_EVENTS_SELECT,
  type WidgetEventRow,
} from "@/lib/widget/buildSummary";
import {
  isMissingWidgetTokensTableError,
  type WidgetTokenMetadata,
} from "@/lib/widget/token";

const DEFAULT_LOOKBACK_DAYS = 180;

function shiftIsoDays(isoDate: string, deltaDays: number): string {
  const baseMs = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(baseMs)) return isoDate;
  return new Date(baseMs + deltaDays * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Load active (non-revoked) widget token metadata for a user without exposing hashes.
 */
export async function loadActiveWidgetToken(
  supabase: SupabaseClient,
  userId: string
): Promise<{ token: WidgetTokenMetadata | null; migrationPending: boolean }> {
  const { data, error } = await supabase
    .from("widget_tokens")
    .select("id, label, token_prefix, created_at, last_used_at")
    .eq("user_id", userId)
    .is("revoked_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    if (isMissingWidgetTokensTableError(error)) {
      return { token: null, migrationPending: true };
    }
    logServerError("widget.loadActiveWidgetToken", error);
    return { token: null, migrationPending: false };
  }

  return {
    token: (data as WidgetTokenMetadata | null) ?? null,
    migrationPending: false,
  };
}

/**
 * Fetch narrow non-cancelled shoot columns bounded to recent/upcoming shoots plus any open editing/review items.
 */
export async function loadWidgetEvents(
  supabase: SupabaseClient
): Promise<WidgetEventRow[]> {
  const todayIso = getJakartaTodayIso();
  const lookbackIso = shiftIsoDays(todayIso, -DEFAULT_LOOKBACK_DAYS);

  const { data, error } = await supabase
    .from("events")
    .select(WIDGET_EVENTS_SELECT)
    .neq("status", "cancelled")
    .or(
      `shoot_date.gte.${lookbackIso},production_stage.in.(editing,review)`
    )
    .order("shoot_date", { ascending: true })
    .limit(200);

  if (error) {
    throw new Error(`[widget.events] ${error.message}`);
  }

  return (data ?? []) as WidgetEventRow[];
}
