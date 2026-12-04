import { format, parseISO } from "date-fns";
import { forwardRef, memo } from "react";
import { formatMoney } from "@/lib/finance/formatMoney";
import type { InvoiceDraft } from "@/lib/invoices/types";
import {
  quotationFinalBalance,
  quotationSubtotal,
} from "@/lib/quotations/calculations";
import { QUOTATION_BANK_ACCOUNTS } from "@/lib/quotations/payment";
import { QUOTATION_PAGE_WIDTH_PX } from "@/lib/quotations/quotationPage";
import { PayPalIcon, WiseIcon } from "@/components/icons/PaymentIcons";

function formatTermsParagraph(text: string): string {
  return text.replace(/\s*\n+\s*/g, " ").trim();
}

function formatDisplayDate(iso: string): string {
  if (!iso) return "-";
  try {
    return format(parseISO(iso), "d MMM yyyy");
  } catch {
    return iso;
  }
}

function MetaLabel({ children }: { children: React.ReactNode }) {
  return (
    <dt className="text-[10px] uppercase tracking-[0.1em] text-neutral-500 mb-[4px] leading-none">
      {children}
    </dt>
  );
}

/** Print-layout invoice preview — fixed 794px A4 structure with explicit px units. */
export const InvoicePreview = memo(
  forwardRef<HTMLElement, { draft: InvoiceDraft }>(
  function InvoicePreview({ draft }, ref) {
    const items = draft.lineItems.filter((item) => item.description.trim());
    const deliverables = draft.deliverables.filter((item) =>
      item.description.trim()
    );
    const total = quotationSubtotal(draft.lineItems);
    const balanceDue = quotationFinalBalance(draft.lineItems, draft.depositPaid);
    const isFullPayment = draft.paymentMode === "full" || draft.depositPaid <= 0;
    const currency = draft.currency || "IDR";
    const isForeign = currency !== "IDR";
    const exchangeRate = draft.exchangeRateToIdr || 1;
    const totalIdr = isForeign ? Math.round(total * exchangeRate) : total;
    const balanceDueIdr = isForeign
      ? Math.round(balanceDue * exchangeRate)
      : balanceDue;
    const hasEventDetails =
      draft.projectTitle.trim() ||
      draft.eventDate.trim() ||
      draft.eventLocation.trim() ||
      draft.eventDuration.trim();

    return (
      <article
        ref={ref}
        style={{
          width: `${QUOTATION_PAGE_WIDTH_PX}px`,
          boxSizing: "border-box",
          fontFamily:
            'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
          fontSize: "13px",
          lineHeight: "1.5",
        }}
        className="quotation-document border border-neutral-200 bg-white text-neutral-900"
      >
        <header className="quotation-header border-b border-neutral-200 px-[32px] py-[24px]">
          <div className="flex items-center justify-between gap-[16px]">
            <div className="flex items-center gap-[12px] min-w-0">
              <div className="w-[48px] h-[48px] shrink-0 overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/logo/MH_logo.png"
                  alt="Muhammad Hadid"
                  width={48}
                  height={48}
                  className="w-[48px] h-[48px] block object-contain"
                />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-[0.14em] text-neutral-900 leading-tight m-0">
                  Muhammad Hadid
                </p>
                <p className="text-[11px] uppercase tracking-[0.1em] text-neutral-500 leading-tight m-0 mt-[2px]">
                  Photography
                </p>
              </div>
            </div>
            <div className="text-right pl-[16px] shrink-0 max-w-[260px]">
              <p className="text-[11px] uppercase tracking-[0.1em] text-neutral-500 leading-tight m-0">
                Invoice
              </p>
              {draft.invoiceNumber ? (
                <p className="text-[12px] text-neutral-700 mt-[4px] tabular-nums break-words m-0">
                  {draft.invoiceNumber}
                </p>
              ) : null}
            </div>
          </div>
        </header>

        <section className="quotation-meta px-[32px] py-[24px] border-b border-neutral-200 text-[13px]">
          <dl className="grid grid-cols-3 gap-[16px] m-0">
            <div>
              <MetaLabel>Invoice date</MetaLabel>
              <dd className="m-0">{formatDisplayDate(draft.invoiceDate)}</dd>
            </div>
            <div>
              <MetaLabel>Due date</MetaLabel>
              <dd className="m-0">{formatDisplayDate(draft.dueDate)}</dd>
            </div>
            <div>
              <MetaLabel>Prepared for</MetaLabel>
              <dd className="m-0 break-words">
                {draft.clientName.trim() || "-"}
              </dd>
              {draft.clientPhone.trim() ? (
                <dd className="text-neutral-600 text-[12px] mt-[2px] break-words m-0">
                  {draft.clientPhone.trim()}
                </dd>
              ) : null}
              {draft.clientSocial.trim() ? (
                <dd className="text-neutral-600 text-[12px] mt-[2px] break-words m-0">
                  {draft.clientSocial.trim()}
                </dd>
              ) : null}
            </div>
          </dl>
          {draft.quoteNumber.trim() ? (
            <p className="text-[12px] text-neutral-600 mt-[16px] m-0">
              Reference quotation{" "}
              <span className="text-neutral-900 tabular-nums">
                {draft.quoteNumber.trim()}
              </span>
            </p>
          ) : null}
        </section>

        {hasEventDetails ? (
          <section className="quotation-event px-[32px] py-[24px] border-b border-neutral-200 text-[13px]">
            <dl className="grid grid-cols-2 gap-[16px] m-0">
              {draft.projectTitle.trim() ? (
                <div className="col-span-2">
                  <MetaLabel>Event</MetaLabel>
                  <dd className="break-words m-0">
                    {draft.projectTitle.trim()}
                  </dd>
                </div>
              ) : null}
              <div>
                <MetaLabel>Event date</MetaLabel>
                <dd className="m-0">{formatDisplayDate(draft.eventDate)}</dd>
              </div>
              <div>
                <MetaLabel>Duration</MetaLabel>
                <dd className="m-0">{draft.eventDuration.trim() || "-"}</dd>
              </div>
              <div className="col-span-2">
                <MetaLabel>Location</MetaLabel>
                <dd className="break-words m-0">
                  {draft.eventLocation.trim() || "-"}
                </dd>
              </div>
            </dl>
          </section>
        ) : null}

        {deliverables.length > 0 ? (
          <section className="quotation-deliverables px-[32px] py-[20px] border-b border-neutral-200">
            <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500 mb-[12px] m-0">
              Deliverables
            </p>
            <ul className="space-y-[8px] text-[13px] text-neutral-700 m-0 p-0 list-none">
              {deliverables.map((item) => (
                <li key={item.id} className="flex gap-[8px] leading-relaxed m-0">
                  <span className="text-neutral-400 shrink-0">·</span>
                  <span className="break-words">{item.description.trim()}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <div className="px-[32px] py-[24px]">
          {items.length === 0 ? (
            <p className="py-[32px] text-center text-neutral-500 text-[12px] m-0">
              Select a quotation to preview the invoice
            </p>
          ) : (
            <>
              <section className="quotation-line-item">
                <table className="w-full text-[13px] border-collapse">
                  <thead>
                    <tr className="text-[10px] uppercase tracking-[0.1em] text-neutral-500 border-b border-neutral-200">
                      <th className="text-left font-normal pb-[12px] pr-[16px]">
                        Description
                      </th>
                      <th className="text-right font-normal pb-[12px] w-[48px]">
                        Qty
                      </th>
                      <th className="text-right font-normal pb-[12px] w-[112px]">
                        Rate
                      </th>
                      <th className="text-right font-normal pb-[12px] w-[112px]">
                        Amount
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => (
                      <tr
                        key={item.id}
                        className="border-b border-neutral-100 align-top"
                      >
                        <td className="py-[12px] pr-[16px] text-neutral-900 break-words">
                          {item.description.trim()}
                        </td>
                        <td className="py-[12px] text-right tabular-nums text-neutral-600">
                          {item.qty}
                        </td>
                        <td className="py-[12px] text-right tabular-nums text-neutral-600">
                          {formatMoney(item.unitPrice, currency)}
                        </td>
                        <td className="py-[12px] text-right tabular-nums text-neutral-900">
                          {formatMoney(item.qty * item.unitPrice, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>

              <div className="mt-[24px] pt-[16px] border-t border-neutral-200 space-y-[16px]">
                <section className="quotation-totals flex justify-end">
                  <div className="w-full max-w-[320px] space-y-[12px] text-right">
                    {isFullPayment ? (
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500 mb-[4px] m-0">
                          Total amount due
                        </p>
                        <p className="text-[18px] font-light tracking-[0.04em] tabular-nums text-neutral-900 m-0">
                          {formatMoney(total, currency)}
                        </p>
                        {isForeign ? (
                          <p className="text-[11px] text-neutral-500 mt-[2px] tabular-nums m-0">
                            ≈ {formatMoney(totalIdr, "IDR")}
                          </p>
                        ) : null}
                      </div>
                    ) : (
                      <>
                        <div>
                          <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500 mb-[4px] m-0">
                            Total contract value
                          </p>
                          <p className="text-[15px] tabular-nums text-neutral-900 m-0">
                            {formatMoney(total, currency)}
                          </p>
                          {isForeign ? (
                            <p className="text-[11px] text-neutral-500 mt-[2px] tabular-nums m-0">
                              ≈ {formatMoney(totalIdr, "IDR")}
                            </p>
                          ) : null}
                        </div>
                        <div className="border-t border-neutral-100 pt-[12px]">
                          <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500 mb-[4px] m-0">
                            Deposit paid
                          </p>
                          <p className="text-[15px] tabular-nums text-neutral-900 m-0">
                            {formatMoney(draft.depositPaid, currency)}
                          </p>
                          <p className="text-[12px] text-neutral-500 mt-[6px] leading-relaxed m-0">
                            Received per quotation. Non-refundable.
                          </p>
                        </div>
                        <div className="border-t border-neutral-200 pt-[12px]">
                          <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500 mb-[4px] m-0">
                            Balance due
                          </p>
                          <p className="text-[18px] font-light tracking-[0.04em] tabular-nums text-neutral-900 m-0">
                            {formatMoney(balanceDue, currency)}
                          </p>
                          {isForeign ? (
                            <p className="text-[11px] text-neutral-500 mt-[2px] tabular-nums m-0">
                              ≈ {formatMoney(balanceDueIdr, "IDR")}
                            </p>
                          ) : null}
                        </div>
                      </>
                    )}
                  </div>
                </section>
                <section className="quotation-payment border-t border-neutral-100 pt-[16px] space-y-[12px]">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500 mb-[4px] m-0">
                      Payment
                    </p>
                    <p className="text-[12px] text-neutral-500 leading-relaxed m-0">
                      {isFullPayment
                        ? "Transfer the total amount due to one of the bank accounts below:"
                        : "Transfer the balance due to one of the bank accounts below:"}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-[10px]">
                    {QUOTATION_BANK_ACCOUNTS.map((acc) => (
                      <div
                        key={acc.bank}
                        className="border border-neutral-200 p-[10px] bg-neutral-50"
                      >
                        <p className="text-[11px] font-medium text-neutral-900 m-0">
                          {acc.bank} ·{" "}
                          <span className="font-normal text-neutral-600">
                            {acc.name}
                          </span>
                        </p>
                        <p className="text-[14px] font-mono tabular-nums tracking-[0.03em] text-neutral-900 mt-[4px] m-0">
                          {acc.number}
                        </p>
                      </div>
                    ))}
                  </div>
                  <div className="pt-[8px] border-t border-neutral-100 flex items-center justify-between gap-[8px]">
                    <div className="flex items-center gap-[6px] text-[11px] text-neutral-600">
                      <span className="text-neutral-500">Also accepts:</span>
                      <span
                        className="inline-flex items-center gap-[6px] px-[8px] py-[2px] border border-neutral-200 bg-white text-[10px] font-medium text-neutral-800 rounded-none"
                        title="Wise"
                      >
                        <WiseIcon className="h-[12px] w-[12px] text-neutral-800 shrink-0" />
                        <span>Wise</span>
                      </span>
                      <span
                        className="inline-flex items-center gap-[6px] px-[8px] py-[2px] border border-neutral-200 bg-white text-[10px] font-medium text-neutral-800 rounded-none"
                        title="PayPal"
                      >
                        <PayPalIcon className="h-[12px] w-[12px] text-neutral-800 shrink-0" />
                        <span>PayPal</span>
                      </span>
                    </div>
                    <span className="text-[10px] text-neutral-400">
                      International transfers available upon request
                    </span>
                  </div>
                </section>
              </div>
            </>
          )}
        </div>

        {draft.notes.trim() ? (
          <div className="px-[32px] py-[20px] border-t border-neutral-200">
            <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500 mb-[8px] m-0">
              Notes
            </p>
            <p className="text-[13px] text-neutral-700 whitespace-pre-wrap leading-relaxed break-words m-0">
              {draft.notes.trim()}
            </p>
          </div>
        ) : null}

        <div className="border-t border-neutral-200">
          {draft.terms.trim() ? (
            <section className="quotation-terms px-[32px] pt-[12px] pb-[8px] bg-neutral-50">
              <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500 mb-[4px] m-0">
                Terms
              </p>
              <p className="text-[10px] text-neutral-500 leading-[1.45] break-words text-justify m-0">
                {formatTermsParagraph(draft.terms)}
              </p>
            </section>
          ) : null}

          <footer className="border-t border-neutral-200 px-[32px] py-[10px]">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.1em] text-neutral-500">
              <span>Indonesia · Available worldwide</span>
              <span className="whitespace-nowrap">muhammad-hadid.com</span>
            </div>
          </footer>
        </div>
      </article>
    );
  }
)
);
