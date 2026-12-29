import { describe, expect, it } from "vitest";
import {
  buildPublicQuotationUrl,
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
    const url = buildWhatsAppUrl(
      "+62 812 3456 7890",
      "Hi Andrew & Katherine!\nLine 2"
    );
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

describe("buildPublicQuotationUrl", () => {
  it("prefers share_token when present", () => {
    expect(
      buildPublicQuotationUrl("https://studio.example.com/", {
        id: "11111111-2222-3333-4444-555555555555",
        share_token: "abc123def456gh78",
      })
    ).toBe("https://studio.example.com/q/abc123def456gh78");
  });

  it("falls back to UUID id when share_token is absent", () => {
    expect(
      buildPublicQuotationUrl("https://studio.example.com", {
        id: "11111111-2222-3333-4444-555555555555",
        share_token: null,
      })
    ).toBe(
      "https://studio.example.com/q/11111111-2222-3333-4444-555555555555"
    );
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

  it("builds a short casual message with the online quotation link when provided", () => {
    const msg = buildQuotationWhatsAppMessage(baseDraft, {
      shareUrl: "https://studio.example.com/q/abc123def456gh78",
    });
    expect(msg).toBe(
      "Hi Andrew & Katherine, here's your quotation for Andrew & Katherine Wedding:\nhttps://studio.example.com/q/abc123def456gh78\n\nLet me know if you have any questions!"
    );
  });

  it("builds a concise casual message without link for unsaved drafts", () => {
    const msg = buildQuotationWhatsAppMessage(baseDraft);
    expect(msg).toBe(
      "Hi Andrew & Katherine, here's your quotation for Andrew & Katherine Wedding. Let me know if you have any questions!"
    );
  });

  it("falls back to quote number or plain greeting when fields are blank", () => {
    const minimal: QuotationDraft = {
      ...baseDraft,
      quoteNumber: "",
      clientName: "",
      projectTitle: "",
    };

    expect(
      buildQuotationWhatsAppMessage(minimal, {
        fallbackQuoteNumber: "QT-2026-099",
      })
    ).toBe(
      "Hi, here's your quotation (QT-2026-099). Let me know if you have any questions!"
    );

    expect(buildQuotationWhatsAppMessage(minimal)).toBe(
      "Hi, here's your quotation. Let me know if you have any questions!"
    );
  });
});

describe("buildSavedQuotationWhatsAppMessage", () => {
  it("builds casual message with share link from a SavedQuotation archive entry", () => {
    const saved: SavedQuotation = {
      id: "q-1",
      share_token: "tok123456789abcd",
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

    const msg = buildSavedQuotationWhatsAppMessage(
      saved,
      "https://studio.example.com/q/tok123456789abcd"
    );
    expect(msg).toBe(
      "Hi Rina & Budi, here's your quotation for Rina & Budi Engagement:\nhttps://studio.example.com/q/tok123456789abcd\n\nLet me know if you have any questions!"
    );
  });
});
