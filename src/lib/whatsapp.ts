import { format, parseISO } from "date-fns";
import { formatMoney } from "@/lib/finance/formatMoney";
import { quotationGrandTotal } from "@/lib/quotations/calculations";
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

function formatReadableDate(iso: string | null | undefined): string | null {
  const value = iso?.trim();
  if (!value) return null;
  try {
    return format(parseISO(value), "d MMM yyyy");
  } catch {
    return value;
  }
}

function composeQuotationMessage({
  clientName,
  quoteNumber,
  projectTitle,
  eventDate,
  totalAmount,
  currency,
  validUntil,
}: {
  clientName?: string | null;
  quoteNumber?: string | null;
  projectTitle?: string | null;
  eventDate?: string | null;
  totalAmount?: number | null;
  currency?: string | null;
  validUntil?: string | null;
}): string {
  const cleanName = clientName?.trim();
  const greeting = cleanName ? `Hi ${cleanName},` : "Hi there,";

  const cleanQuoteNo = quoteNumber?.trim();
  const cleanTitle = projectTitle?.trim();
  const formattedEventDate = formatReadableDate(eventDate);

  const quoteRef = cleanQuoteNo ? ` (${cleanQuoteNo})` : "";
  const projectPart = cleanTitle ? ` for ${cleanTitle}` : "";
  const datePart = formattedEventDate ? ` on ${formattedEventDate}` : "";

  const lines: string[] = [
    greeting,
    "",
    "Thank you for reaching out to Muhammad Hadid Photography!",
    `Please find attached your quotation${quoteRef}${projectPart}${datePart}.`,
  ];

  const detailLines: string[] = [];
  if (typeof totalAmount === "number" && totalAmount > 0) {
    detailLines.push(`Total: ${formatMoney(totalAmount, currency || "IDR")}`);
  }
  const formattedValidUntil = formatReadableDate(validUntil);
  if (formattedValidUntil) {
    detailLines.push(`Valid until: ${formattedValidUntil}`);
  }

  if (detailLines.length > 0) {
    lines.push("", ...detailLines);
  }

  lines.push(
    "",
    "Please let me know if you have any questions or would like to adjust anything. Looking forward to working together!"
  );

  return lines.join("\n");
}

/**
 * Build a ready-to-send WhatsApp cover message for the active QuotationDraft.
 */
export function buildQuotationWhatsAppMessage(
  draft: QuotationDraft,
  fallbackQuoteNumber?: string
): string {
  return composeQuotationMessage({
    clientName: draft.clientName,
    quoteNumber: draft.quoteNumber?.trim() || fallbackQuoteNumber,
    projectTitle: draft.projectTitle,
    eventDate: draft.eventDate,
    totalAmount: quotationGrandTotal(draft.lineItems),
    currency: draft.currency,
    validUntil: draft.validUntil,
  });
}

/**
 * Build a ready-to-send WhatsApp cover message for a SavedQuotation in the archive.
 */
export function buildSavedQuotationWhatsAppMessage(
  quote: SavedQuotation
): string {
  return composeQuotationMessage({
    clientName: quote.client_name,
    quoteNumber: quote.quote_number,
    projectTitle: quote.project_title,
    eventDate: quote.event_date,
    totalAmount: quote.subtotal,
    currency: quote.currency,
    validUntil: quote.valid_until,
  });
}
