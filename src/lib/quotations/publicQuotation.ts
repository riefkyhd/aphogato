import "server-only";
import { cache } from "react";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { normalizeQuotation, type SavedQuotation } from "@/lib/quotations/db";

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PUBLIC_QUOTATION_COLUMNS_WITH_TOKEN =
  "id, share_token, quote_number, quote_date, valid_until, currency, exchange_rate_to_idr, exchange_rate_date, total_idr, payment_terms, services, client_name, client_phone, client_social, project_title, event_date, event_location, event_duration, line_items, deliverables, notes, terms, subtotal, parent_id, revision, project_id, status, created_at, updated_at";

const PUBLIC_QUOTATION_COLUMNS_LEGACY =
  "id, quote_number, quote_date, valid_until, currency, exchange_rate_to_idr, exchange_rate_date, total_idr, payment_terms, services, client_name, client_phone, client_social, project_title, event_date, event_location, event_duration, line_items, deliverables, notes, terms, subtotal, parent_id, revision, project_id, status, created_at, updated_at";

function isMissingColumnError(error: {
  code?: string;
  message?: string;
} | null): boolean {
  if (!error) return false;
  return (
    error.code === "42703" ||
    error.code === "PGRST204" ||
    Boolean(error.message?.includes("share_token"))
  );
}

/**
 * Load a quotation for the public client view `/q/[token]`.
 *
 * Looks up by `share_token` first, and falls back to `id` (UUID) so links work
 * seamlessly even before migration `0036_quotation_share_token.sql` is applied.
 */
export const loadPublicQuotationByToken = cache(
  async function loadPublicQuotationByToken(
    rawToken: string
  ): Promise<SavedQuotation | null> {
    const token = rawToken.trim();
    if (!TOKEN_PATTERN.test(token)) return null;

    const supabase = createAdminSupabase();

    // 1. Try lookup by dedicated share_token column
    const byShareToken = await supabase
      .from("quotations")
      .select(PUBLIC_QUOTATION_COLUMNS_WITH_TOKEN)
      .eq("share_token", token)
      .maybeSingle();

    if (!byShareToken.error && byShareToken.data) {
      return normalizeQuotation(
        byShareToken.data as unknown as Record<string, unknown>
      );
    }

    // 2. Fallback: lookup by UUID id (works for legacy links or pre-migration DB)
    if (!UUID_PATTERN.test(token)) {
      return null;
    }

    const columns: string = isMissingColumnError(byShareToken.error)
      ? PUBLIC_QUOTATION_COLUMNS_LEGACY
      : PUBLIC_QUOTATION_COLUMNS_WITH_TOKEN;

    const byId = await supabase
      .from("quotations")
      .select(columns)
      .eq("id", token)
      .maybeSingle();

    if (byId.error || !byId.data) return null;

    return normalizeQuotation(byId.data as unknown as Record<string, unknown>);
  }
);
