import { describe, expect, it } from "vitest";
import {
  createBlankQuotation,
  DEFAULT_QUOTATION_TERMS,
  DEFAULT_QUOTATION_TERMS_FULL,
  isKnownDefaultQuotationTerms,
  LEGACY_QUOTATION_TERMS,
  resolveDefaultQuotationTerms,
} from "@/lib/quotations/defaults";
import { parseStoredQuotationSession } from "@/lib/quotations/sessionStorage";

describe("quotation default terms", () => {
  it("defaults new blank quotations to split payment with D-1/D-Day terms", () => {
    const draft = createBlankQuotation("MH-202612-0001");
    expect(draft.paymentTerms).toBe("split");
    expect(draft.terms).toBe(DEFAULT_QUOTATION_TERMS);
    expect(draft.terms).toContain("no later than D-1 or on D-Day after the event");
  });

  it("recognizes split, full, legacy, and empty terms for structure toggles", () => {
    expect(isKnownDefaultQuotationTerms(DEFAULT_QUOTATION_TERMS)).toBe(true);
    expect(isKnownDefaultQuotationTerms(`  ${DEFAULT_QUOTATION_TERMS_FULL} \n`)).toBe(true);
    expect(isKnownDefaultQuotationTerms(LEGACY_QUOTATION_TERMS)).toBe(true);
    expect(isKnownDefaultQuotationTerms("   ")).toBe(true);
    expect(isKnownDefaultQuotationTerms("Custom client contract clause.")).toBe(false);
    expect(resolveDefaultQuotationTerms("split")).toBe(DEFAULT_QUOTATION_TERMS);
    expect(resolveDefaultQuotationTerms("full")).toBe(DEFAULT_QUOTATION_TERMS_FULL);
  });

  it("migrates untouched legacy default terms in stored localStorage sessions", () => {
    const base = createBlankQuotation("MH-202612-0002");
    const raw = JSON.stringify({
      draft: { ...base, terms: LEGACY_QUOTATION_TERMS },
      savedId: null,
      revisionParentId: null,
      draftRevision: 0,
    });
    const parsed = parseStoredQuotationSession(raw);
    expect(parsed?.draft.terms).toBe(DEFAULT_QUOTATION_TERMS);
  });
});
