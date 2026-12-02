"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FileDown, FileSpreadsheet, FileText, X } from "lucide-react";
import { toast } from "sonner";
import { FinanceReportPages } from "@/components/finance/FinanceReportPages";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { exportFinanceReportPdf } from "@/lib/finance/exportFinancePdf";
import {
  buildFinanceReportData,
  FINANCE_REPORT_PAGE_WIDTH_PX,
  type FinanceReportSections,
} from "@/lib/finance/reportPagination";
import { useBodyScrollLock } from "@/lib/hooks/useBodyScrollLock";
import type { ExpenseEntry, IncomeEntry } from "@/lib/types";

type EventRef = {
  id: string;
  title: string;
  shoot_date: string;
};

type ProjectRef = {
  id: string;
  name: string;
};

export interface ExportFinanceReportModalProps {
  open: boolean;
  onClose: () => void;
  year: number;
  month: number | null;
  periodLabel: string;
  income: IncomeEntry[];
  expenses: ExpenseEntry[];
  events: EventRef[];
  projects: ProjectRef[];
  selectedEventId?: string;
  onDownloadCsv: () => void;
}

export function ExportFinanceReportModal({
  open,
  onClose,
  year,
  month,
  periodLabel,
  income,
  expenses,
  events,
  projects,
  selectedEventId,
  onDownloadCsv,
}: ExportFinanceReportModalProps) {
  useBodyScrollLock(open);

  const exportPageRefs = useRef<(HTMLDivElement | null)[]>([]);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const [previewScale, setPreviewScale] = useState(0.56);
  const [exporting, setExporting] = useState(false);

  const defaultTitle = month
    ? `Financial Report · ${periodLabel}`
    : `Annual Financial Report · ${periodLabel}`;
  const [reportTitle, setReportTitle] = useState(defaultTitle);
  const [subtitleNote, setSubtitleNote] = useState("");
  const [sections, setSections] = useState<FinanceReportSections>({
    includeOverview: true,
    includeProfitability: true,
    includeIncomeLedger: true,
    includeExpenseLedger: true,
  });

  useEffect(() => {
    if (!open) return;
    setReportTitle(
      month
        ? `Financial Report · ${periodLabel}`
        : `Annual Financial Report · ${periodLabel}`
    );
  }, [open, month, periodLabel]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !exporting) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, exporting, onClose]);

  useEffect(() => {
    if (!open) return;
    const el = previewContainerRef.current;
    if (!el) return;

    const updateScale = () => {
      const available = Math.max(240, el.clientWidth - 32);
      setPreviewScale(
        Math.min(0.68, Math.max(0.32, available / FINANCE_REPORT_PAGE_WIDTH_PX))
      );
    };

    updateScale();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, [open]);

  const report = useMemo(
    () =>
      buildFinanceReportData({
        year,
        month,
        periodLabel,
        income,
        expenses,
        events,
        projects,
        selectedEventId,
        sections,
      }),
    [year, month, periodLabel, income, expenses, events, projects, selectedEventId, sections]
  );

  exportPageRefs.current.length = report.pages.length;

  const registerExportPageRef = useCallback(
    (index: number, el: HTMLDivElement | null) => {
      exportPageRefs.current[index] = el;
    },
    []
  );

  const handleDownloadPdf = useCallback(async () => {
    const elements = exportPageRefs.current.filter(
      (el): el is HTMLDivElement => el !== null
    );
    if (elements.length === 0) {
      toast.error("Report pages are not ready for export");
      return;
    }

    setExporting(true);
    try {
      await exportFinanceReportPdf(elements, { year, month });
      toast.success(`Exported ${periodLabel} PDF report`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to export finance PDF"
      );
    } finally {
      setExporting(false);
    }
  }, [year, month, periodLabel]);

  if (!open) return null;

  const toggleSection = (key: keyof FinanceReportSections) => {
    setSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-finance-report-title"
    >
      <div className="relative w-full max-w-6xl max-h-[94vh] flex flex-col border border-border bg-bg-elevated shadow-2xl overflow-hidden rounded-sm">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-bg-secondary">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-sm bg-text-primary text-bg-primary flex items-center justify-center">
              <FileText className="h-4 w-4" aria-hidden />
            </div>
            <div>
              <h2
                id="export-finance-report-title"
                className="text-sm font-medium uppercase tracking-[0.05em] text-text-primary"
              >
                Finance Report PDF
              </h2>
              <p className="text-[11px] text-text-muted">
                Editorial A4 financial statement for {periodLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={exporting}
            className="p-1.5 text-text-muted hover:text-text-primary transition-colors"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body: Controls + Multi-page A4 Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] flex-1 overflow-hidden divide-y lg:divide-y-0 lg:divide-x divide-border">
          {/* Controls Column */}
          <div className="p-5 space-y-5 overflow-y-auto bg-bg-secondary/40">
            <div className="border border-border bg-bg-primary/50 p-3.5 space-y-1.5">
              <p className="text-[10px] uppercase tracking-label text-text-muted">
                Period & Scope
              </p>
              <p className="text-[13px] font-medium text-text-primary">
                {report.overview.periodLabel}
              </p>
              <p className="text-[11px] text-text-secondary">
                {report.overview.scopeLabel} · {report.pages.length}{" "}
                {report.pages.length === 1 ? "page" : "pages"} (A4)
              </p>
            </div>

            <div>
              <Label htmlFor="finance-report-title">Report title</Label>
              <Input
                id="finance-report-title"
                value={reportTitle}
                onChange={(e) => setReportTitle(e.target.value)}
                placeholder="Financial Report"
                className="mt-1.5"
              />
            </div>

            <div>
              <Label htmlFor="finance-report-note">Prepared note (optional)</Label>
              <Input
                id="finance-report-note"
                value={subtitleNote}
                onChange={(e) => setSubtitleNote(e.target.value)}
                placeholder="e.g. Internal studio review / Tax archive"
                className="mt-1.5"
              />
            </div>

            <div className="border border-border p-4 bg-bg-primary/40 space-y-3">
              <span className="text-[11px] uppercase tracking-label text-text-muted block font-medium">
                Include Sections
              </span>
              <div className="space-y-2.5">
                <label className="flex items-center gap-2.5 cursor-pointer text-[12px] text-text-primary">
                  <input
                    type="checkbox"
                    checked={sections.includeOverview}
                    onChange={() => toggleSection("includeOverview")}
                    className="rounded-sm border-border text-text-primary focus:ring-0"
                  />
                  <span>Overview, KPIs & Charts</span>
                </label>
                <label className="flex items-center gap-2.5 cursor-pointer text-[12px] text-text-primary">
                  <input
                    type="checkbox"
                    checked={sections.includeProfitability}
                    onChange={() => toggleSection("includeProfitability")}
                    className="rounded-sm border-border text-text-primary focus:ring-0"
                  />
                  <span>Shoot Profitability Breakdown</span>
                </label>
                <label className="flex items-center gap-2.5 cursor-pointer text-[12px] text-text-primary">
                  <input
                    type="checkbox"
                    checked={sections.includeIncomeLedger}
                    onChange={() => toggleSection("includeIncomeLedger")}
                    className="rounded-sm border-border text-text-primary focus:ring-0"
                  />
                  <span>
                    Income Ledger ({report.overview.incomeCount})
                  </span>
                </label>
                <label className="flex items-center gap-2.5 cursor-pointer text-[12px] text-text-primary">
                  <input
                    type="checkbox"
                    checked={sections.includeExpenseLedger}
                    onChange={() => toggleSection("includeExpenseLedger")}
                    className="rounded-sm border-border text-text-primary focus:ring-0"
                  />
                  <span>
                    Expense Ledger ({report.overview.expenseCount})
                  </span>
                </label>
              </div>
            </div>

            <div className="pt-2 space-y-2.5">
              <Button
                type="button"
                className="w-full !min-h-[44px] uppercase tracking-label font-medium"
                loading={exporting}
                disabled={exporting}
                onClick={() => void handleDownloadPdf()}
              >
                <FileDown className="h-4 w-4 mr-2" aria-hidden />
                Download PDF Report
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="w-full !min-h-[40px]"
                disabled={exporting}
                onClick={onDownloadCsv}
              >
                <FileSpreadsheet className="h-3.5 w-3.5 mr-2" aria-hidden />
                Download Raw CSV
              </Button>
            </div>
          </div>

          {/* Live Scaled Preview Column */}
          <div
            ref={previewContainerRef}
            className="p-4 sm:p-6 bg-bg-primary/70 overflow-y-auto max-h-[calc(94vh-74px)] flex flex-col items-center"
          >
            <div className="w-full max-w-[540px] flex items-center justify-between mb-4 text-[11px] uppercase tracking-label text-text-muted">
              <span>Live A4 Preview</span>
              <span>
                {report.pages.length}{" "}
                {report.pages.length === 1 ? "Page" : "Pages"} · 210 × 297 mm
              </span>
            </div>

            <FinanceReportPages
              report={report}
              reportTitle={reportTitle || defaultTitle}
              subtitleNote={subtitleNote}
              scale={previewScale}
            />
          </div>
        </div>

        {/* 1:1 High-Resolution Offscreen Export Target (794x1123px A4, scale=1, opacity: 1) */}
        <div
          aria-hidden="true"
          style={{
            position: "fixed",
            left: "-9999px",
            top: 0,
            pointerEvents: "none",
          }}
        >
          <FinanceReportPages
            report={report}
            reportTitle={reportTitle || defaultTitle}
            subtitleNote={subtitleNote}
            scale={1}
            registerPageRef={registerExportPageRef}
          />
        </div>
      </div>
    </div>
  );
}
