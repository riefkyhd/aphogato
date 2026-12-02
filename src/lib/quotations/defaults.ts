import { addDays, format } from "date-fns";
import { nanoid } from "nanoid";
import type {
  QuotationDeliverable,
  QuotationDraft,
  QuotationLineItem,
} from "@/lib/quotations/types";

export const QUOTATION_STORAGE_KEY = "aphogato-quotation-draft-v1";

export const LEGACY_QUOTATION_TERMS =
  "This quotation is valid until the date above. To secure the booking date, a 50% deposit is required. The deposit is non-refundable. The remaining balance is due before the final photos are delivered. What is included is listed in the deliverables and pricing above. Extra hours, retouching, or travel outside the agreed location will be discussed separately. You may share the photos on social media and print them for personal use. Please ask first if you plan to use them commercially or share them with vendors. Copyright stays with Muhammad Hadid until full payment is received. Selected images may be used for portfolio and social media unless you prefer otherwise.";

export const DEFAULT_QUOTATION_TERMS =
  "This quotation is valid until the date above. To secure the booking date, a 50% deposit is required. The deposit is non-refundable. The remaining balance is due no later than D-1 or on D-Day after the event. What is included is listed in the deliverables and pricing above. Extra hours, retouching, or travel outside the agreed location will be discussed separately. You may share the photos on social media and print them for personal use. Please ask first if you plan to use them commercially or share them with vendors. Copyright stays with Muhammad Hadid until full payment is received. Selected images may be used for portfolio and social media unless you prefer otherwise.";

export const DEFAULT_QUOTATION_TERMS_FULL =
  "This quotation is valid until the date above. Payment is due in full upon invoice delivery after completion of the event/project. What is included is listed in the deliverables and pricing above. Extra hours, retouching, or travel outside the agreed location will be discussed separately. You may share the photos on social media and print them for personal use. Please ask first if you plan to use them commercially or share them with vendors. Copyright stays with Muhammad Hadid until full payment is received. Selected images may be used for portfolio and social media unless you prefer otherwise.";

export function resolveDefaultQuotationTerms(
  paymentTerms: "split" | "full" = "split"
): string {
  return paymentTerms === "full"
    ? DEFAULT_QUOTATION_TERMS_FULL
    : DEFAULT_QUOTATION_TERMS;
}

export function isKnownDefaultQuotationTerms(terms: string): boolean {
  const normalized = terms.trim();
  return (
    normalized === "" ||
    normalized === DEFAULT_QUOTATION_TERMS ||
    normalized === DEFAULT_QUOTATION_TERMS_FULL ||
    normalized === LEGACY_QUOTATION_TERMS
  );
}

export function createEmptyLineItem(): QuotationLineItem {
  return { id: nanoid(), description: "", qty: 1, unitPrice: 0 };
}

export function createEmptyDeliverable(): QuotationDeliverable {
  return { id: nanoid(), description: "" };
}

export function createBlankQuotation(quoteNumber = ""): QuotationDraft {
  const now = new Date();
  return {
    quoteNumber,
    quoteDate: format(now, "yyyy-MM-dd"),
    validUntil: format(addDays(now, 14), "yyyy-MM-dd"),
    currency: "IDR",
    exchangeRateToIdr: 1,
    exchangeRateDate: null,
    paymentTerms: "split",
    services: ["photography"],
    clientName: "",
    clientPhone: "",
    clientSocial: "",
    projectTitle: "",
    eventDate: "",
    eventLocation: "",
    eventDuration: "",
    deliverables: [{ id: "initial-deliverable-1", description: "" }],
    lineItems: [{ id: "initial-item-1", description: "", qty: 1, unitPrice: 0 }],
    notes: "",
    terms: DEFAULT_QUOTATION_TERMS,
  };
}
