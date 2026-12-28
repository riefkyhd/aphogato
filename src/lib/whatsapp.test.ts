import { describe, expect, it } from "vitest";
import {
  buildQuotationWhatsAppMessage,
  buildSavedQuotationWhatsAppMessage,
  buildWhatsAppUrl,
  normalizeWhatsAppPhone,
} from "./whatsapp";
import type { SavedQuotation } from "./quotations/db";
import type { QuotationDraft } from "./quotations/types";

describe("normalizeWhatsAppPhone", () => {
  it("normalizes Indonesian local 08 numbers to 628", () => {
    expect(normalizeWhatsAppPhone("081234567890")).toBe("6281234567890");
    expect(normalizeWhatsAppPhone("0812-3456-7890")).toBe("6281234567890");
    expect(normalizeWhatsAppPhone("0812 3456 7890")).toBe("6281234567890");
  });

  it("strips + and punctuation from international numbers", () => {
    expect(normalizeWhatsAppPhone("+62 812 3456 7890")).toBe("6281234567890");
    expect(normalizeWhatsAppPhone("+65 9123 4567")).toBe("6591234567");
    expect(normalizeWhatsAppPhone("+1 (415) 555-2671")).toBe("14155552671");
    expect(normalizeWhatsAppPhone("6281234567890")).toBe("6281234567890");
  });

  it("strips 00 international exit prefix without prepending default country code", () => {
    expect(normalizeWhatsAppPhone("0062 812 3456 7890")).toBe("6281234567890");
    expect(normalizeWhatsAppPhone("0065 9123 4567")).toBe("6591234567");
  });

  it("returns null for empty, non-numeric, too short, or too long inputs", () => {
    expect(normalizeWhatsAppPhone("")).toBeNull();
    expect(normalizeWhatsAppPhone("   ")).toBeNull();
    expect(normalizeWhatsAppPhone(null)).toBeNull();
    expect(normalizeWhatsAppPhone(undefined)).toBeNull();
    expect(normalizeWhatsAppPhone("abc")).toBeNull();
    expect(normalizeWhatsAppPhone("12345")).toBeNull();
    expect(normalizeWhatsAppPhone("0812")).toBeNull();
    expect(normalizeWhatsAppPhone("1234567890123456")).toBeNull();
  });
});

describe("buildWhatsAppUrl", () => {
  it("builds a bare wa.me URL when no message is given", () => {
    expect(buildWhatsAppUrl("0812-3456-7890")).toBe(
      "https://wa.me/6281234567890"
    );
  });

  it("encodes message text into the query string", () => {
    const url = buildWhatsAppUrl("+62 812 3456 7890", "Hi Andrew & Katherine!\nLine 2");
    expect(url).toBe(
      "https://wa.me/6281234567890?text=Hi%20Andrew%20%26%20Katherine!%0ALine%202"
    );
  });

  it("ignores whitespace-only messages", () => {
    expect(buildWhatsAppUrl("081234567890", "   \n  ")).toBe(
      "https://wa.me/6281234567890"
    );
  });

  it("returns null when phone is invalid", () => {
    expect(buildWhatsAppUrl("123", "Hello")).toBeNull();
  });
});

describe("buildQuotationWhatsAppMessage", () => {
  const baseDraft: QuotationDraft = {
    quoteNumber: "QT-2026-042",
    quoteDate: "2026-12-28",
    validUntil: "2027-01-11",
    currency: "IDR",
    exchangeRateToIdr: 1,
    exchangeRateDate: null,
    paymentTerms: "split",
    services: ["photography"],
    clientName: "Andrew & Katherine",
    clientPhone: "081234567890",
    clientSocial: "@andrew",
    projectTitle: "Andrew & Katherine Wedding",
    eventDate: "2027-06-15",
    eventLocation: "Hotel Mulia, Jakarta",
    eventDuration: "Full day",
    deliverables: [{ id: "d1", description: "400+ edited photos" }],
    lineItems: [
      { id: "i1", description: "Wedding photography", qty: 1, unitPrice: 15000000 },
    ],
    notes: "",
    terms: "",
  };

  it("includes client name, quote number, event, date, total, and valid until", () => {
    const msg = buildQuotationWhatsAppMessage(baseDraft);
    expect(msg).toContain("Hi Andrew & Katherine,");
    expect(msg).toContain("Muhammad Hadid Photography");
    expect(msg).toContain("(QT-2026-042)");
    expect(msg).toContain("for Andrew & Katherine Wedding on 15 Jun 2027.");
    expect(msg).toContain("Total: Rp 15.000.000");
    expect(msg).toContain("Valid until: 11 Jan 2027");
  });

  it("uses fallback quote number and omits missing optional fields cleanly", () => {
    const minimal: QuotationDraft = {
      ...baseDraft,
      quoteNumber: "",
      clientName: "",
      projectTitle: "",
      eventDate: "",
      validUntil: "",
      lineItems: [{ id: "i1", description: "", qty: 1, unitPrice: 0 }],
    };

    const msg = buildQuotationWhatsAppMessage(minimal, "QT-2026-099");
    expect(msg).toContain("Hi there,");
    expect(msg).toContain("Please find attached your quotation (QT-2026-099).");
    expect(msg).not.toContain("Total:");
    expect(msg).not.toContain("Valid until:");
  });

  it("formats foreign currency totals accurately", () => {
    const sgdDraft: QuotationDraft = {
      ...baseDraft,
      currency: "SGD",
      lineItems: [
        { id: "i1", description: "Destination shoot", qty: 1, unitPrice: 2500 },
      ],
    };

    const msg = buildQuotationWhatsAppMessage(sgdDraft);
    expect(msg).toContain("Total: S$2,500.00");
  });
});

describe("buildSavedQuotationWhatsAppMessage", () => {
  it("builds message from a SavedQuotation archive entry", () => {
    const saved: SavedQuotation = {
      id: "q-1",
      quote_number: "QT-2026-010",
      parent_id: null,
      revision: 0,
      quote_date: "2026-12-28",
      valid_until: "2027-01-11",
      currency: "IDR",
      exchange_rate_to_idr: 1,
      exchange_rate_date: null,
      total_idr: 8000000,
      payment_terms: "split",
      client_name: "Rina & Budi",
      client_phone: "08123456789",
      client_social: null,
      project_title: "Rina & Budi Engagement",
      event_date: "2027-02-14",
      event_location: "Bali",
      event_duration: "4 hours",
      deliverables: [],
      line_items: [],
      subtotal: 8000000,
      notes: null,
      terms: null,
      services: ["photography"],
      project_id: null,
      status: "draft",
      created_at: "2026-12-28T00:00:00Z",
      updated_at: "2026-12-28T00:00:00Z",
    };

    const msg = buildSavedQuotationWhatsAppMessage(saved);
    expect(msg).toContain("Hi Rina & Budi,");
    expect(msg).toContain("(QT-2026-010)");
    expect(msg).toContain("for Rina & Budi Engagement on 14 Feb 2027.");
    expect(msg).toContain("Total: Rp 8.000.000");
    expect(msg).toContain("Valid until: 11 Jan 2027");
  });
});
