import type { SavedQuotation } from "@/lib/quotations/db";
import type { QuotationDraft } from "@/lib/quotations/types";

const DEFAULT_COUNTRY_CODE = "62";
const MIN_E164_DIGITS = 7;
const MAX_E164_DIGITS = 15;

/**
 * Normalize a phone number string into E.164 digits (without leading '+')
 * suitable for `https://wa.me/<digits>`.
 *
 * Rules:
 * - Strips all non-digit characters (spaces, dashes, parens, dots, '+').
 * - Strips international exit prefix `00` (e.g. `0062812...` -> `62812...`).
 * - Converts local leading `0` (e.g. Indonesian `0812...`) to `defaultCountryCode` (`62812...`).
 * - Preserves already-prefixed international numbers (e.g. `+65...`, `+1...`, `62...`).
 * - Returns `null` if the resulting digit count is outside valid E.164 bounds (7–15 digits).
 */
export function normalizeWhatsAppPhone(
  raw: string | null | undefined,
  defaultCountryCode: string = DEFAULT_COUNTRY_CODE
): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let digits = trimmed.replace(/\D/g, "");
  if (!digits) return null;

  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0")) {
    const cleanCode = defaultCountryCode.replace(/\D/g, "");
    digits = `${cleanCode}${digits.slice(1)}`;
  }

  if (digits.length < MIN_E164_DIGITS || digits.length > MAX_E164_DIGITS) {
    return null;
  }

  return digits;
}

/**
 * Build a `https://wa.me/<digits>` URL with an optional pre-filled message.
 * Returns `null` when the phone number is empty or invalid.
 */
export function buildWhatsAppUrl(
  phone: string | null | undefined,
  message?: string,
  defaultCountryCode: string = DEFAULT_COUNTRY_CODE
): string | null {
  const normalized = normalizeWhatsAppPhone(phone, defaultCountryCode);
  if (!normalized) return null;

  const trimmedMessage = message?.trim();
  if (trimmedMessage) {
    return `https://wa.me/${normalized}?text=${encodeURIComponent(trimmedMessage)}`;
  }
  return `https://wa.me/${normalized}`;
}

/**
 * Build the public client-facing quotation URL (`/q/<share_token_or_id>`).
 */
export function buildPublicQuotationUrl(
  origin: string,
  quote: Pick<SavedQuotation, "id" | "share_token">
): string {
  const key = quote.share_token?.trim() || quote.id;
  const base = origin.replace(/\/+$/, "");
  return `${base}/q/${encodeURIComponent(key)}`;
}

function composeQuotationMessage({
  clientName,
  quoteNumber,
  projectTitle,
  shareUrl,
}: {
  clientName?: string | null;
  quoteNumber?: string | null;
  projectTitle?: string | null;
  shareUrl?: string | null;
}): string {
  const cleanName = clientName?.trim();
  const cleanTitle = projectTitle?.trim();
  const cleanQuoteNo = quoteNumber?.trim();
  const cleanUrl = shareUrl?.trim();

  const greeting = cleanName ? `Hi ${cleanName}` : "Hi";
  const subject = cleanTitle
    ? `for ${cleanTitle}`
    : cleanQuoteNo
      ? `(${cleanQuoteNo})`
      : "";
  const intro = subject
    ? `${greeting}, here's your quotation ${subject}`
    : `${greeting}, here's your quotation`;

  if (cleanUrl) {
    return `${intro}:\n${cleanUrl}\n\nLet me know if you have any questions!`;
  }

  return `${intro}. Let me know if you have any questions!`;
}

/**
 * Build a short, friendly WhatsApp message for the active QuotationDraft.
 */
export function buildQuotationWhatsAppMessage(
  draft: QuotationDraft,
  options?: { fallbackQuoteNumber?: string; shareUrl?: string | null }
): string {
  return composeQuotationMessage({
    clientName: draft.clientName,
    quoteNumber: draft.quoteNumber?.trim() || options?.fallbackQuoteNumber,
    projectTitle: draft.projectTitle,
    shareUrl: options?.shareUrl,
  });
}

/**
 * Build a short, friendly WhatsApp message for a SavedQuotation in the archive.
 */
export function buildSavedQuotationWhatsAppMessage(
  quote: SavedQuotation,
  shareUrl?: string | null
): string {
  return composeQuotationMessage({
    clientName: quote.client_name,
    quoteNumber: quote.quote_number,
    projectTitle: quote.project_title,
    shareUrl,
  });
}
