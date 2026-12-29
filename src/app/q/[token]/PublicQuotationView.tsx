"use client";

import { format, parseISO } from "date-fns";
import { Check, Copy, FileDown, Printer } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import { ServiceBadges } from "@/components/common/ServiceBadges";
import { PayPalIcon, WiseIcon } from "@/components/icons/PaymentIcons";
import { QuotationPageFrame } from "@/components/quotations/QuotationPageFrame";
import { QuotationPreview } from "@/components/quotations/QuotationPreview";
import { Button } from "@/components/ui/Button";
import { formatMoney } from "@/lib/finance/formatMoney";
import {
  quotationDownPayment,
  quotationSubtotal,
} from "@/lib/quotations/calculations";
import { QUOTATION_BANK_ACCOUNTS } from "@/lib/quotations/payment";
import { waitForOffscreenPreviewMount } from "@/lib/quotations/quotationCapture";
import type { QuotationDraft } from "@/lib/quotations/types";

function formatDisplayDate(iso: string): string {
  if (!iso) return "-";
  try {
    return format(parseISO(iso), "d MMM yyyy");
  } catch {
    return iso;
  }
}

export function PublicQuotationView({ draft }: { draft: QuotationDraft }) {
  const [exporting, setExporting] = useState(false);
  const [copiedBank, setCopiedBank] = useState<string | null>(null);
  const pdfExportRef = useRef<HTMLElement>(null);

  const items = draft.lineItems.filter((i) => i.description.trim());
  const deliverables = draft.deliverables.filter((d) => d.description.trim());
  const total = quotationSubtotal(draft.lineItems);
  const isFullPayment = draft.paymentTerms === "full";
  const downPayment = isFullPayment ? 0 : quotationDownPayment(draft.lineItems);
  const currency = draft.currency || "IDR";
  const isForeign = currency !== "IDR";
  const exchangeRate = draft.exchangeRateToIdr || 1;
  const totalIdr = isForeign ? Math.round(total * exchangeRate) : total;
  const downPaymentIdr = isForeign
    ? Math.round(downPayment * exchangeRate)
    : downPayment;
  const hasEventDetails = Boolean(
    draft.projectTitle.trim() ||
      draft.eventDate.trim() ||
      draft.eventLocation.trim() ||
      draft.eventDuration.trim()
  );

  const handleDownloadPdf = useCallback(async () => {
    setExporting(true);
    try {
      const [exportRoot, { exportQuotationPdf }] = await Promise.all([
        waitForOffscreenPreviewMount(pdfExportRef),
        import("@/lib/quotations/exportQuotationPdf"),
      ]);
      if (!exportRoot) {
        toast.error("Unable to prepare PDF right now");
        return;
      }
      await exportQuotationPdf(draft, exportRoot);
      toast.success("Quotation PDF downloaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Download failed");
    } finally {
      setExporting(false);
    }
  }, [draft]);

  const handleCopyAccount = useCallback(async (bank: string, number: string) => {
    const clean = number.replace(/\s+/g, "");
    try {
      await navigator.clipboard.writeText(clean);
      setCopiedBank(bank);
      toast.success(`${bank} account number copied`);
      window.setTimeout(() => {
        setCopiedBank((current) => (current === bank ? null : current));
      }, 2000);
    } catch {
      toast.error("Could not copy account number");
    }
  }, []);

  return (
    <div className="min-h-dvh bg-bg-primary text-text-primary flex flex-col">
      {/* Sticky Minimal Public Action Bar */}
      <header className="print:hidden sticky top-0 z-20 border-b border-border bg-bg-primary/95 backdrop-blur">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/logo/MH_logo.png"
              alt="Muhammad Hadid Photography"
              width={28}
              height={28}
              className="h-7 w-7 rounded-sm bg-white p-0.5 object-contain shrink-0"
            />
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-[0.12em] text-text-primary truncate leading-tight">
                Muhammad Hadid Photography
              </p>
              {draft.quoteNumber ? (
                <p className="text-[11px] text-text-muted tabular-nums truncate leading-tight mt-0.5">
                  Quotation · {draft.quoteNumber}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => window.print()}
              className="hidden sm:inline-flex"
              aria-label="Print quotation"
            >
              <Printer className="h-3.5 w-3.5 shrink-0" aria-hidden />
              Print
            </Button>
            <Button
              type="button"
              size="sm"
              loading={exporting}
              onClick={() => void handleDownloadPdf()}
              aria-label="Download PDF"
              data-testid="public-quotation-download-pdf"
            >
              {!exporting && (
                <FileDown className="h-3.5 w-3.5 shrink-0" aria-hidden />
              )}
              {exporting ? "Preparing…" : "Download PDF"}
            </Button>
          </div>
        </div>
      </header>

      {/* Offscreen A4 export target (mounted strictly while exporting PDF) */}
      {exporting ? (
        <div
          aria-hidden="true"
          style={{
            position: "fixed",
            left: "-9999px",
            top: 0,
            pointerEvents: "none",
          }}
        >
          <QuotationPreview ref={pdfExportRef} draft={draft} />
        </div>
      ) : null}

      <main className="flex-1 mx-auto w-full max-w-4xl px-4 sm:px-6 py-6 sm:py-10">
        {/* Desktop & Print: Crisp 1:1 A4 Document */}
        <div className="hidden md:block print:block">
          <QuotationPageFrame>
            <QuotationPreview draft={draft} />
          </QuotationPageFrame>
        </div>

        {/* Mobile: Native Readable Card Layout (no pinch-zooming tiny A4 text) */}
        <article
          data-testid="public-quotation-mobile"
          className="md:hidden print:hidden bg-white text-neutral-900 border border-neutral-200 divide-y divide-neutral-200 shadow-sm"
        >
          {/* Header */}
          <div className="p-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/logo/MH_logo.png"
                alt="Muhammad Hadid"
                width={40}
                height={40}
                className="w-10 h-10 object-contain shrink-0"
              />
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-[0.14em] text-neutral-900 leading-tight">
                  Muhammad Hadid
                </p>
                <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500 mt-0.5">
                  Photography
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500">
                Quotation
              </p>
              {draft.quoteNumber ? (
                <p className="text-[12px] text-neutral-800 tabular-nums mt-0.5">
                  {draft.quoteNumber}
                </p>
              ) : null}
            </div>
          </div>

          {/* Prepared for + Dates */}
          <div className="p-5 space-y-4 text-[13px]">
            <div>
              <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500 mb-1">
                Prepared for
              </p>
              <p className="text-[15px] font-medium text-neutral-900">
                {draft.clientName.trim() || "-"}
              </p>
              {draft.clientPhone.trim() ? (
                <p className="text-[12px] text-neutral-600 mt-0.5">
                  {draft.clientPhone.trim()}
                </p>
              ) : null}
              {draft.clientSocial.trim() ? (
                <p className="text-[12px] text-neutral-600 mt-0.5">
                  {draft.clientSocial.trim()}
                </p>
              ) : null}
            </div>
            <div className="grid grid-cols-2 gap-4 pt-3 border-t border-neutral-100">
              <div>
                <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500 mb-1">
                  Date
                </p>
                <p>{formatDisplayDate(draft.quoteDate)}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500 mb-1">
                  Valid until
                </p>
                <p>{formatDisplayDate(draft.validUntil)}</p>
              </div>
            </div>
          </div>

          {/* Event Details */}
          {hasEventDetails ? (
            <div className="p-5 space-y-3 text-[13px]">
              {draft.projectTitle.trim() ? (
                <div>
                  <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500 mb-1">
                    Event
                  </p>
                  <p className="font-medium text-neutral-900">
                    {draft.projectTitle.trim()}
                  </p>
                </div>
              ) : null}
              {draft.services && draft.services.length > 0 ? (
                <ServiceBadges
                  services={draft.services}
                  size="xs"
                  variant="light"
                />
              ) : null}
              <div className="grid grid-cols-2 gap-4 pt-1">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500 mb-1">
                    Event date
                  </p>
                  <p>{formatDisplayDate(draft.eventDate)}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500 mb-1">
                    Duration
                  </p>
                  <p>{draft.eventDuration.trim() || "-"}</p>
                </div>
              </div>
              {draft.eventLocation.trim() ? (
                <div>
                  <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500 mb-1">
                    Location
                  </p>
                  <p>{draft.eventLocation.trim()}</p>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Deliverables */}
          {deliverables.length > 0 ? (
            <div className="p-5">
              <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500 mb-3">
                Deliverables
              </p>
              <ul className="space-y-2 text-[13px] text-neutral-700">
                {deliverables.map((item) => (
                  <li key={item.id} className="flex gap-2 leading-relaxed">
                    <span className="text-neutral-400 shrink-0">·</span>
                    <span className="break-words">{item.description.trim()}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {/* Pricing & Totals */}
          {items.length > 0 ? (
            <div className="p-5 space-y-5">
              <div>
                <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500 mb-3">
                  Pricing
                </p>
                <ul className="divide-y divide-neutral-100">
                  {items.map((item) => (
                    <li
                      key={item.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3 text-[13px]"
                    >
                      <div className="min-w-0">
                        <p className="text-neutral-900 break-words">
                          {item.description.trim()}
                        </p>
                        <p className="text-[11px] text-neutral-500 tabular-nums mt-0.5">
                          {item.qty} × {formatMoney(item.unitPrice, currency)}
                        </p>
                      </div>
                      <p className="font-medium tabular-nums text-neutral-900 shrink-0">
                        {formatMoney(item.qty * item.unitPrice, currency)}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="border-t border-neutral-200 pt-4 space-y-3">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500">
                    Total
                  </p>
                  <div className="text-right">
                    <p className="text-[20px] font-light tracking-[0.03em] tabular-nums text-neutral-900">
                      {formatMoney(total, currency)}
                    </p>
                    {isForeign ? (
                      <p className="text-[11px] text-neutral-500 tabular-nums">
                        ≈ {formatMoney(totalIdr, "IDR")}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="border-t border-neutral-100 pt-3">
                  {isFullPayment ? (
                    <>
                      <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500 mb-1">
                        Payment terms
                      </p>
                      <p className="text-[14px] font-medium text-neutral-900">
                        Full payment on invoice
                      </p>
                      <p className="text-[12px] text-neutral-500 mt-1 leading-relaxed">
                        No advance deposit required. Billed in full upon
                        completion.
                      </p>
                    </>
                  ) : (
                    <div className="flex items-baseline justify-between gap-3">
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500">
                          Down payment (50%)
                        </p>
                        <p className="text-[11px] text-neutral-500 mt-0.5">
                          Required to secure the booking date
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-[15px] font-medium tabular-nums text-neutral-900">
                          {formatMoney(downPayment, currency)}
                        </p>
                        {isForeign ? (
                          <p className="text-[11px] text-neutral-500 tabular-nums">
                            ≈ {formatMoney(downPaymentIdr, "IDR")}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Bank Accounts with 1-tap Copy */}
              <div className="border-t border-neutral-100 pt-4 space-y-2.5">
                <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500">
                  Payment details
                </p>
                <div className="space-y-2">
                  {QUOTATION_BANK_ACCOUNTS.map((acc) => {
                    const isCopied = copiedBank === acc.bank;
                    return (
                      <div
                        key={acc.bank}
                        className="border border-neutral-200 bg-neutral-50 p-3 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-neutral-900">
                            {acc.bank} ·{" "}
                            <span className="font-normal text-neutral-600">
                              {acc.name}
                            </span>
                          </p>
                          <p className="text-[14px] font-mono tabular-nums tracking-[0.03em] text-neutral-900 mt-0.5">
                            {acc.number}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyAccount(acc.bank, acc.number)
                          }
                          aria-label={`Copy ${acc.bank} account number`}
                          className="inline-flex items-center gap-1 min-h-[36px] px-2.5 border border-neutral-300 bg-white text-[11px] text-neutral-700 hover:bg-neutral-100 transition-colors shrink-0"
                        >
                          {isCopied ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" aria-hidden />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px] text-neutral-600">
                  <span className="text-neutral-500">Also accepts:</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 border border-neutral-200 bg-white text-[10px] font-medium text-neutral-800">
                    <WiseIcon className="h-3 w-3 shrink-0" />
                    Wise
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 border border-neutral-200 bg-white text-[10px] font-medium text-neutral-800">
                    <PayPalIcon className="h-3 w-3 shrink-0" />
                    PayPal
                  </span>
                </div>
              </div>
            </div>
          ) : null}

          {/* Notes */}
          {draft.notes.trim() ? (
            <div className="p-5">
              <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500 mb-2">
                Notes
              </p>
              <p className="text-[13px] text-neutral-700 whitespace-pre-wrap leading-relaxed break-words">
                {draft.notes.trim()}
              </p>
            </div>
          ) : null}

          {/* Terms */}
          {draft.terms.trim() ? (
            <div className="p-5 bg-neutral-50">
              <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500 mb-2">
                Terms
              </p>
              <p className="text-[11px] text-neutral-600 leading-relaxed whitespace-pre-wrap break-words">
                {draft.terms.trim()}
              </p>
            </div>
          ) : null}

          {/* Footer */}
          <footer className="px-5 py-3 flex items-center justify-between text-[10px] uppercase tracking-[0.1em] text-neutral-500">
            <span>Indonesia · Available worldwide</span>
            <span>muhammad-hadid.com</span>
          </footer>
        </article>
      </main>
    </div>
  );
}
