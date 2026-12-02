import {
  createBlankQuotation,
  createEmptyDeliverable,
  DEFAULT_QUOTATION_TERMS,
} from "@/lib/quotations/defaults";
import {
  type SavedQuotation,
  savedQuotationToDraft,
} from "@/lib/quotations/db";
import { peekNextBaseQuoteNumber } from "@/lib/quotations/quoteNumber";
import type { QuotationDraft } from "@/lib/quotations/types";

const LEGACY_QUOTATION_TERMS =
  "This quotation is valid until the date above. To secure the booking date, a 50% deposit is required. The deposit is non-refundable. The remaining balance is due before the final photos are delivered. What is included is listed in the deliverables and pricing above. Extra hours, retouching, or travel outside the agreed location will be discussed separately. You may share the photos on social media and print them for personal use. Please ask first if you plan to use them commercially or share them with vendors. Copyright stays with Muhammad Hadid until full payment is received. Selected images may be used for portfolio and social media unless you prefer otherwise.";

export type QuotationSessionSnapshot = {
  draft: QuotationDraft;
  savedId: string | null;
  revisionParentId: string | null;
  draftRevision: number;
};

function normalizeDraft(
  parsed: QuotationDraft & { clientEmail?: string }
): QuotationDraft {
  return {
    ...parsed,
    clientPhone: parsed.clientPhone ?? "",
    clientSocial: parsed.clientSocial ?? parsed.clientEmail ?? "",
    paymentTerms: parsed.paymentTerms ?? "split",
    services: Array.isArray(parsed.services) ? parsed.services : ["photography"],
    eventDate: parsed.eventDate ?? "",
    eventLocation: parsed.eventLocation ?? "",
    eventDuration: parsed.eventDuration ?? "",
    terms:
      parsed.terms === LEGACY_QUOTATION_TERMS
        ? DEFAULT_QUOTATION_TERMS
        : parsed.terms,
    deliverables:
      parsed.deliverables?.length > 0
        ? parsed.deliverables
        : [createEmptyDeliverable()],
  };
}

function snapshotFromSaved(row: SavedQuotation): QuotationSessionSnapshot {
  return {
    draft: savedQuotationToDraft(row),
    savedId: row.id,
    revisionParentId: row.parent_id,
    draftRevision: row.revision,
  };
}

export function parseStoredQuotationSession(
  raw: string
): QuotationSessionSnapshot | null {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return null;

    if ("draft" in parsed && parsed.draft && typeof parsed.draft === "object") {
      const stored = parsed as {
        draft: QuotationDraft & { clientEmail?: string };
        savedId?: unknown;
        revisionParentId?: unknown;
        draftRevision?: unknown;
      };
      const draft = normalizeDraft(stored.draft);
      if (!draft.lineItems?.length) return null;
      return {
        draft,
        savedId: typeof stored.savedId === "string" ? stored.savedId : null,
        revisionParentId:
          typeof stored.revisionParentId === "string"
            ? stored.revisionParentId
            : null,
        draftRevision:
          typeof stored.draftRevision === "number" ? stored.draftRevision : 0,
      };
    }

    const legacy = parsed as QuotationDraft & { clientEmail?: string };
    if (!legacy.lineItems?.length) return null;
    return {
      draft: normalizeDraft(legacy),
      savedId: null,
      revisionParentId: null,
      draftRevision: 0,
    };
  } catch {
    return null;
  }
}

export function resolveRestoredQuotationSession(
  snapshot: QuotationSessionSnapshot,
  savedQuotations: SavedQuotation[]
): QuotationSessionSnapshot {
  if (snapshot.savedId) {
    const row = savedQuotations.find((q) => q.id === snapshot.savedId);
    if (row) return snapshotFromSaved(row);
  }

  const byNumber = savedQuotations.find(
    (q) => q.quote_number === snapshot.draft.quoteNumber.trim()
  );
  if (byNumber) {
    return snapshotFromSaved(byNumber);
  }

  return snapshot;
}

export function blankQuotationSession(
  savedQuotations: SavedQuotation[]
): QuotationSessionSnapshot {
  return {
    draft: createBlankQuotation(peekNextBaseQuoteNumber(savedQuotations)),
    savedId: null,
    revisionParentId: null,
    draftRevision: 0,
  };
}

export function serializeQuotationSession(
  snapshot: QuotationSessionSnapshot
): string {
  return JSON.stringify(snapshot);
}
