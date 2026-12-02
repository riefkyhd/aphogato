"use client";

import { format, parseISO } from "date-fns";
import { formatMoney } from "@/lib/finance/formatMoney";
import {
  FINANCE_REPORT_PAGE_HEIGHT_PX,
  FINANCE_REPORT_PAGE_WIDTH_PX,
  type FinanceReportData,
  type FinanceReportOverviewData,
  type FinanceReportPage,
} from "@/lib/finance/reportPagination";

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatCompactIdr(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1_000_000_000) {
    return `${sign}${(abs / 1_000_000_000).toFixed(1).replace(/\.0$/, "")}B`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)}k`;
  }
  return `${sign}${Math.round(abs)}`;
}

function formatDateDisplay(iso: string): string {
  if (!iso) return "-";
  try {
    return format(parseISO(iso), "d MMM yyyy");
  } catch {
    return iso;
  }
}

function PageShell({
  children,
  pageNumber,
  totalPages,
  generatedLabel,
  scale = 1,
  pageRef,
}: {
  children: React.ReactNode;
  pageNumber: number;
  totalPages: number;
  generatedLabel: string;
  scale?: number;
  pageRef?: (el: HTMLDivElement | null) => void;
}) {
  const hasScale = scale !== 1;
  const width = FINANCE_REPORT_PAGE_WIDTH_PX;
  const height = FINANCE_REPORT_PAGE_HEIGHT_PX;

  return (
    <div
      style={{
        width: `${Math.round(width * scale)}px`,
        height: `${Math.round(height * scale)}px`,
        overflow: "hidden",
      }}
      className="relative shrink-0 shadow-md"
    >
      <div
        ref={pageRef}
        style={{
          width: `${width}px`,
          height: `${height}px`,
          boxSizing: "border-box",
          fontFamily:
            'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
          fontSize: "12px",
          lineHeight: "1.45",
          ...(hasScale
            ? {
                transform: `scale(${scale})`,
                transformOrigin: "top left",
              }
            : {}),
        }}
        className="flex flex-col justify-between bg-white text-neutral-900 border border-neutral-200 select-none"
      >
        <div className="flex-1 flex flex-col overflow-hidden">{children}</div>
        <footer className="border-t border-neutral-200 px-[36px] py-[12px] flex items-center justify-between text-[10px] uppercase tracking-[0.12em] text-neutral-500 bg-neutral-50">
          <span>Muhammad Hadid Studio · {generatedLabel}</span>
          <span className="tabular-nums font-medium text-neutral-700">
            Page {pageNumber} of {totalPages}
          </span>
        </footer>
      </div>
    </div>
  );
}

function RunningHeader({
  reportTitle,
  periodLabel,
}: {
  reportTitle: string;
  periodLabel: string;
}) {
  return (
    <header className="border-b border-neutral-200 px-[36px] py-[16px] flex items-center justify-between gap-[16px] bg-neutral-50">
      <div className="flex items-center gap-[10px] min-w-0">
        <div className="w-[28px] h-[28px] shrink-0 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/logo/MH_logo.png"
            alt="Muhammad Hadid"
            width={28}
            height={28}
            className="w-[28px] h-[28px] block object-contain"
          />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-[0.16em] text-neutral-900 font-medium leading-tight m-0">
            Muhammad Hadid
          </p>
          <p className="text-[9px] uppercase tracking-[0.12em] text-neutral-500 leading-tight m-0 mt-[2px]">
            {reportTitle}
          </p>
        </div>
      </div>
      <div className="text-right shrink-0">
        <span className="inline-block border border-neutral-300 bg-white px-[10px] py-[3px] text-[10px] uppercase tracking-[0.12em] text-neutral-700 font-medium">
          {periodLabel}
        </span>
      </div>
    </header>
  );
}

function MonthlyCashflowSvgChart({
  overview,
}: {
  overview: FinanceReportOverviewData;
}) {
  const maxVal = Math.max(
    ...overview.months.flatMap((m) => [m.income, m.expenses]),
    1
  );

  const svgWidth = 320;
  const svgHeight = 144;
  const chartTop = 10;
  const chartBottom = 118;
  const chartHeight = chartBottom - chartTop;
  const leftPad = 36;
  const rightPad = 6;
  const plotWidth = svgWidth - leftPad - rightPad;
  const slotWidth = plotWidth / 12;

  return (
    <div>
      <svg
        width={svgWidth}
        height={svgHeight}
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        className="w-full h-auto block"
      >
        {/* Horizontal gridlines */}
        {[0, 0.5, 1].map((ratio) => {
          const y = chartBottom - chartHeight * ratio;
          const labelVal = Math.round(maxVal * ratio);
          return (
            <g key={ratio}>
              <line
                x1={leftPad}
                y1={y}
                x2={svgWidth - rightPad}
                y2={y}
                stroke={ratio === 0 ? "#D4D4D4" : "#EFEFEF"}
                strokeWidth={1}
                strokeDasharray={ratio === 0 ? undefined : "2 2"}
              />
              <text
                x={leftPad - 5}
                y={y + 3}
                textAnchor="end"
                fontSize="8"
                fill="#737373"
              >
                {ratio === 0 ? "0" : formatCompactIdr(labelVal)}
              </text>
            </g>
          );
        })}

        {/* 12 Month Bars */}
        {overview.months.map((m, idx) => {
          const slotX = leftPad + idx * slotWidth;
          const isFocused = overview.activeMonth === m.month;
          const incomeH =
            m.income > 0 ? Math.max(3, (m.income / maxVal) * chartHeight) : 0;
          const expenseH =
            m.expenses > 0
              ? Math.max(3, (m.expenses / maxVal) * chartHeight)
              : 0;
          const barW = 7;
          const gap = 2;
          const pairStartX = slotX + (slotWidth - (barW * 2 + gap)) / 2;

          return (
            <g key={m.month}>
              {isFocused && (
                <rect
                  x={slotX + 1}
                  y={chartTop - 4}
                  width={slotWidth - 2}
                  height={chartHeight + 24}
                  fill="#F5F5F5"
                  rx={2}
                />
              )}
              {incomeH > 0 && (
                <rect
                  x={pairStartX}
                  y={chartBottom - incomeH}
                  width={barW}
                  height={incomeH}
                  fill={
                    overview.activeMonth && !isFocused ? "#86EFAC" : "#15803D"
                  }
                  rx={1}
                />
              )}
              {expenseH > 0 && (
                <rect
                  x={pairStartX + barW + gap}
                  y={chartBottom - expenseH}
                  width={barW}
                  height={expenseH}
                  fill={
                    overview.activeMonth && !isFocused ? "#FCD34D" : "#B45309"
                  }
                  rx={1}
                />
              )}
              <text
                x={slotX + slotWidth / 2}
                y={chartBottom + 14}
                textAnchor="middle"
                fontSize="8"
                fontWeight={isFocused ? "700" : "400"}
                fill={isFocused ? "#171717" : "#737373"}
              >
                {MONTH_SHORT[idx]}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="mt-[8px] flex items-center justify-between text-[10px] text-neutral-500">
        <div className="flex items-center gap-[14px]">
          <span className="inline-flex items-center gap-[5px]">
            <span className="inline-block w-[8px] h-[8px] bg-[#15803D]" />
            <span>Income</span>
          </span>
          <span className="inline-flex items-center gap-[5px]">
            <span className="inline-block w-[8px] h-[8px] bg-[#B45309]" />
            <span>Expenses</span>
          </span>
        </div>
        {overview.activeMonth !== null && (
          <span className="text-[9px] uppercase tracking-[0.08em] text-neutral-600">
            Highlighted: {MONTH_SHORT[overview.activeMonth - 1]}
          </span>
        )}
      </div>
    </div>
  );
}

function OverviewPageContent({
  overview,
  reportTitle,
  subtitleNote,
}: {
  overview: FinanceReportOverviewData;
  reportTitle: string;
  subtitleNote: string;
}) {
  const topCategories = overview.categoryRows.slice(0, 5);
  const maxCategoryAmount = Math.max(
    ...topCategories.map((c) => c.amount),
    1
  );

  const firstHalfMonths = overview.months.slice(0, 6);
  const secondHalfMonths = overview.months.slice(6, 12);

  return (
    <>
      {/* 1. Editorial Studio Header */}
      <header className="border-b border-neutral-200 px-[36px] py-[24px] flex items-center justify-between gap-[16px]">
        <div className="flex items-center gap-[14px] min-w-0">
          <div className="w-[46px] h-[46px] shrink-0 overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/logo/MH_logo.png"
              alt="Muhammad Hadid"
              width={46}
              height={46}
              className="w-[46px] h-[46px] block object-contain"
            />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.2em] text-neutral-900 font-semibold leading-tight m-0">
              Muhammad Hadid
            </p>
            <p className="text-[10px] uppercase tracking-[0.14em] text-neutral-500 leading-tight m-0 mt-[3px]">
              Photography Studio
            </p>
            {subtitleNote.trim() ? (
              <p className="text-[11px] text-neutral-600 m-0 mt-[4px] truncate max-w-[380px]">
                {subtitleNote.trim()}
              </p>
            ) : null}
          </div>
        </div>

        <div className="text-right shrink-0">
          <p className="text-[10px] uppercase tracking-[0.16em] text-neutral-500 m-0 leading-none">
            {overview.scopeLabel}
          </p>
          <h1 className="text-[20px] font-light tracking-[0.04em] uppercase text-neutral-900 m-0 mt-[5px] leading-tight">
            {reportTitle}
          </h1>
          <p className="text-[11px] uppercase tracking-[0.12em] text-neutral-700 font-medium m-0 mt-[4px]">
            {overview.periodLabel}
          </p>
        </div>
      </header>

      {/* Main Overview Body */}
      <div className="px-[36px] py-[22px] flex flex-col gap-[16px]">
        {/* 2. Hero KPI Strip */}
        <div className="grid grid-cols-3 gap-[12px]">
          <div className="border border-neutral-200 border-t-[3px] border-t-[#15803D] bg-white p-[14px]">
            <p className="text-[10px] uppercase tracking-[0.12em] text-neutral-500 m-0">
              Total Income
            </p>
            <p className="text-[20px] font-light tracking-[0.02em] tabular-nums text-neutral-900 m-0 mt-[8px]">
              {formatMoney(overview.periodIncome, "IDR")}
            </p>
            <p className="text-[10px] text-neutral-500 m-0 mt-[6px]">
              {overview.incomeCount} recorded{" "}
              {overview.incomeCount === 1 ? "entry" : "entries"}
            </p>
          </div>

          <div className="border border-neutral-200 border-t-[3px] border-t-[#B45309] bg-white p-[14px]">
            <p className="text-[10px] uppercase tracking-[0.12em] text-neutral-500 m-0">
              Total Expenses
            </p>
            <p className="text-[20px] font-light tracking-[0.02em] tabular-nums text-neutral-900 m-0 mt-[8px]">
              {formatMoney(overview.periodExpenses, "IDR")}
            </p>
            <p className="text-[10px] text-neutral-500 m-0 mt-[6px]">
              {overview.expenseCount} recorded{" "}
              {overview.expenseCount === 1 ? "entry" : "entries"}
            </p>
          </div>

          <div className="border border-neutral-900 bg-neutral-900 text-white p-[14px]">
            <div className="flex items-center justify-between gap-[6px]">
              <p className="text-[10px] uppercase tracking-[0.12em] text-neutral-300 m-0">
                Net Profit
              </p>
              {overview.marginPercent !== null ? (
                <span className="text-[9px] uppercase tracking-[0.08em] px-[6px] py-[2px] border border-neutral-700 bg-neutral-800 text-neutral-200 tabular-nums">
                  {Math.round(overview.marginPercent)}% Margin
                </span>
              ) : null}
            </div>
            <p className="text-[20px] font-light tracking-[0.02em] tabular-nums text-white m-0 mt-[8px]">
              {formatMoney(overview.periodNet, "IDR")}
            </p>
            <p className="text-[10px] text-neutral-400 m-0 mt-[6px]">
              {overview.periodNet >= 0 ? "Positive cashflow" : "Net deficit"}
            </p>
          </div>
        </div>

        {/* 3. Operational Insights Strip */}
        <div className="grid grid-cols-3 gap-[12px]">
          <div className="border border-neutral-200 bg-neutral-50 p-[12px]">
            <p className="text-[9px] uppercase tracking-[0.12em] text-neutral-500 m-0">
              Cost Allocation
            </p>
            <div className="mt-[8px] h-[6px] w-full bg-neutral-200 overflow-hidden flex">
              {overview.linkedSharePercent > 0 && (
                <div
                  style={{ width: `${overview.linkedSharePercent}%` }}
                  className="h-full bg-neutral-800"
                />
              )}
              {overview.generalSharePercent > 0 && (
                <div
                  style={{ width: `${overview.generalSharePercent}%` }}
                  className="h-full bg-[#B45309]"
                />
              )}
            </div>
            <div className="mt-[8px] space-y-[3px] text-[10px]">
              <div className="flex items-center justify-between text-neutral-700">
                <span className="inline-flex items-center gap-[5px]">
                  <span className="inline-block w-[6px] h-[6px] bg-neutral-800" />
                  Shoot-linked ({overview.linkedSharePercent}%)
                </span>
                <span className="tabular-nums font-medium">
                  {formatMoney(overview.linkedExpenses, "IDR")}
                </span>
              </div>
              <div className="flex items-center justify-between text-neutral-700">
                <span className="inline-flex items-center gap-[5px]">
                  <span className="inline-block w-[6px] h-[6px] bg-[#B45309]" />
                  Overhead ({overview.generalSharePercent}%)
                </span>
                <span className="tabular-nums font-medium">
                  {formatMoney(overview.generalExpenses, "IDR")}
                </span>
              </div>
            </div>
          </div>

          <div className="border border-neutral-200 bg-neutral-50 p-[12px]">
            <p className="text-[9px] uppercase tracking-[0.12em] text-neutral-500 m-0">
              Top Expense Category
            </p>
            {overview.topCategory ? (
              <div className="mt-[8px]">
                <p className="text-[13px] font-medium text-neutral-900 m-0">
                  {overview.topCategory.label}
                </p>
                <p className="text-[12px] tabular-nums text-neutral-700 m-0 mt-[3px]">
                  {formatMoney(overview.topCategory.amount, "IDR")}
                </p>
                <p className="text-[10px] text-neutral-500 m-0 mt-[3px]">
                  {overview.topCategory.sharePercent}% of period expenses
                </p>
              </div>
            ) : (
              <p className="text-[11px] text-neutral-500 m-0 mt-[10px]">
                No expenses recorded
              </p>
            )}
          </div>

          <div className="border border-neutral-200 bg-neutral-50 p-[12px]">
            <p className="text-[9px] uppercase tracking-[0.12em] text-neutral-500 m-0">
              Highest Yield Shoot
            </p>
            {overview.bestShoot ? (
              <div className="mt-[8px]">
                <p className="text-[12px] font-medium text-neutral-900 m-0 truncate">
                  {overview.bestShoot.title}
                </p>
                <p className="text-[12px] tabular-nums text-[#15803D] font-medium m-0 mt-[3px]">
                  {formatMoney(overview.bestShoot.net, "IDR")}
                </p>
                <p className="text-[10px] text-neutral-500 m-0 mt-[3px]">
                  {overview.bestShoot.marginPercent !== null
                    ? `${Math.round(overview.bestShoot.marginPercent)}% net margin`
                    : "Shoot net profit"}
                </p>
              </div>
            ) : (
              <p className="text-[11px] text-neutral-500 m-0 mt-[10px]">
                No shoot-linked income
              </p>
            )}
          </div>
        </div>

        {/* 4. Visual Analytics Row */}
        <div className="grid grid-cols-2 gap-[16px]">
          <section className="border border-neutral-200 p-[16px] bg-white">
            <h2 className="text-[10px] uppercase tracking-[0.12em] text-neutral-500 m-0 mb-[10px]">
              Annual Cashflow Trend
            </h2>
            <MonthlyCashflowSvgChart overview={overview} />
          </section>

          <section className="border border-neutral-200 p-[16px] bg-white">
            <h2 className="text-[10px] uppercase tracking-[0.12em] text-neutral-500 m-0 mb-[12px]">
              Expenses by Category
            </h2>
            {topCategories.length === 0 ? (
              <div className="h-[140px] flex items-center justify-center text-[11px] text-neutral-400">
                No expenses recorded in this period.
              </div>
            ) : (
              <div className="space-y-[10px]">
                {topCategories.map((cat) => {
                  const pct = Math.max(
                    4,
                    Math.round((cat.amount / maxCategoryAmount) * 100)
                  );
                  return (
                    <div key={cat.category}>
                      <div className="flex items-center justify-between gap-[8px] text-[11px] mb-[4px]">
                        <span className="text-neutral-800 font-medium truncate">
                          {cat.label}
                        </span>
                        <span className="tabular-nums text-neutral-700 shrink-0">
                          {formatMoney(cat.amount, "IDR")}{" "}
                          <span className="text-neutral-400 text-[10px]">
                            ({cat.sharePercent}%)
                          </span>
                        </span>
                      </div>
                      <div className="h-[5px] w-full bg-neutral-100 overflow-hidden">
                        <div
                          style={{ width: `${pct}%` }}
                          className="h-full bg-[#B45309]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* 5. Bottom Snapshot: 12-Month Split Matrix (Annual) OR Top Shoots Summary (Monthly) */}
        {overview.isAnnual ? (
          <section className="border border-neutral-200 p-[16px] bg-white">
            <div className="flex items-center justify-between mb-[10px]">
              <h2 className="text-[10px] uppercase tracking-[0.12em] text-neutral-500 m-0">
                Monthly Performance Breakdown
              </h2>
              <span className="text-[10px] text-neutral-400">
                Values in IDR
              </span>
            </div>
            <div className="grid grid-cols-2 gap-[16px]">
              {[firstHalfMonths, secondHalfMonths].map((half, halfIdx) => (
                <table key={halfIdx} className="w-full text-[10px] border-collapse">
                  <thead>
                    <tr className="border-b border-neutral-200 text-neutral-500 uppercase tracking-[0.08em]">
                      <th className="text-left font-normal py-[5px]">Month</th>
                      <th className="text-right font-normal py-[5px]">Income</th>
                      <th className="text-right font-normal py-[5px]">Exp.</th>
                      <th className="text-right font-normal py-[5px]">Net</th>
                    </tr>
                  </thead>
                  <tbody>
                    {half.map((m) => (
                      <tr
                        key={m.month}
                        className="border-b border-neutral-100 last:border-b-0"
                      >
                        <td className="py-[5px] font-medium text-neutral-800">
                          {MONTH_SHORT[m.month - 1]}
                        </td>
                        <td className="py-[5px] text-right tabular-nums text-neutral-700">
                          {m.income > 0 ? formatCompactIdr(m.income) : "-"}
                        </td>
                        <td className="py-[5px] text-right tabular-nums text-neutral-600">
                          {m.expenses > 0 ? formatCompactIdr(m.expenses) : "-"}
                        </td>
                        <td
                          className={`py-[5px] text-right tabular-nums font-medium ${
                            m.net > 0
                              ? "text-[#15803D]"
                              : m.net < 0
                                ? "text-[#B45309]"
                                : "text-neutral-400"
                          }`}
                        >
                          {m.income > 0 || m.expenses > 0
                            ? formatCompactIdr(m.net)
                            : "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ))}
            </div>
          </section>
        ) : (
          <section className="border border-neutral-200 p-[16px] bg-white">
            <div className="flex items-center justify-between mb-[10px]">
              <h2 className="text-[10px] uppercase tracking-[0.12em] text-neutral-500 m-0">
                Top Shoots This Period
              </h2>
              <span className="text-[10px] text-neutral-400">
                Ranked by net margin
              </span>
            </div>
            {overview.topRollups.length === 0 ? (
              <p className="text-[11px] text-neutral-500 m-0 py-[12px]">
                No event-linked financial entries recorded in {overview.periodLabel}.
              </p>
            ) : (
              <table className="w-full text-[11px] border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 text-[9px] uppercase tracking-[0.08em] text-neutral-500">
                    <th className="text-left font-normal py-[6px]">Shoot / Event</th>
                    <th className="text-left font-normal py-[6px] w-[86px]">Date</th>
                    <th className="text-right font-normal py-[6px] w-[110px]">Income</th>
                    <th className="text-right font-normal py-[6px] w-[110px]">Expenses</th>
                    <th className="text-right font-normal py-[6px] w-[110px]">Net</th>
                    <th className="text-right font-normal py-[6px] w-[62px]">Margin</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.topRollups.map((row) => (
                    <tr
                      key={row.eventId}
                      className="border-b border-neutral-100 last:border-b-0"
                    >
                      <td className="py-[7px] pr-[10px] font-medium text-neutral-900 truncate max-w-[210px]">
                        {row.title}
                      </td>
                      <td className="py-[7px] text-neutral-500">
                        {formatDateDisplay(row.date)}
                      </td>
                      <td className="py-[7px] text-right tabular-nums text-neutral-800">
                        {row.income > 0 ? formatMoney(row.income, "IDR") : "-"}
                      </td>
                      <td className="py-[7px] text-right tabular-nums text-neutral-600">
                        {row.expenses > 0 ? formatMoney(row.expenses, "IDR") : "-"}
                      </td>
                      <td
                        className={`py-[7px] text-right tabular-nums font-medium ${
                          row.net >= 0 ? "text-[#15803D]" : "text-[#B45309]"
                        }`}
                      >
                        {formatMoney(row.net, "IDR")}
                      </td>
                      <td className="py-[7px] text-right tabular-nums text-neutral-600">
                        {row.marginPercent !== null
                          ? `${Math.round(row.marginPercent)}%`
                          : "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        )}
      </div>
    </>
  );
}

function ProfitabilityPageContent({
  page,
  reportTitle,
  periodLabel,
}: {
  page: Extract<FinanceReportPage, { kind: "profitability" }>;
  reportTitle: string;
  periodLabel: string;
}) {
  return (
    <>
      <RunningHeader reportTitle={reportTitle} periodLabel={periodLabel} />
      <div className="px-[36px] py-[24px] flex-1 flex flex-col">
        <div className="flex items-center justify-between mb-[14px]">
          <div>
            <p className="text-[10px] uppercase tracking-[0.14em] text-neutral-500 m-0">
              Performance Breakdown
            </p>
            <h2 className="text-[16px] font-light uppercase tracking-[0.04em] text-neutral-900 m-0 mt-[3px]">
              Shoot Profitability{page.isContinuation ? " (cont.)" : ""}
            </h2>
          </div>
          <span className="border border-neutral-200 bg-neutral-50 px-[10px] py-[4px] text-[10px] uppercase tracking-[0.1em] text-neutral-600 tabular-nums">
            {page.totalCount} {page.totalCount === 1 ? "Shoot" : "Shoots"}
          </span>
        </div>

        <div className="border border-neutral-200">
          <table className="w-full text-[11px] border-collapse">
            <thead>
              <tr className="bg-neutral-50 border-b border-neutral-200 text-[9px] uppercase tracking-[0.1em] text-neutral-500">
                <th className="text-left font-medium py-[9px] px-[12px]">Event</th>
                <th className="text-left font-medium py-[9px] px-[10px] w-[86px]">Date</th>
                <th className="text-right font-medium py-[9px] px-[10px] w-[112px]">Income</th>
                <th className="text-right font-medium py-[9px] px-[10px] w-[112px]">Expenses</th>
                <th className="text-right font-medium py-[9px] px-[10px] w-[112px]">Net</th>
                <th className="text-right font-medium py-[9px] px-[12px] w-[66px]">Margin</th>
              </tr>
            </thead>
            <tbody>
              {page.rows.map((row, idx) => (
                <tr
                  key={row.eventId}
                  className={`border-b border-neutral-100 last:border-b-0 ${
                    idx % 2 === 1 ? "bg-neutral-50" : "bg-white"
                  }`}
                >
                  <td className="py-[9px] px-[12px] text-neutral-900 font-medium break-words">
                    {row.title}
                  </td>
                  <td className="py-[9px] px-[10px] text-neutral-500 whitespace-nowrap">
                    {formatDateDisplay(row.date)}
                  </td>
                  <td className="py-[9px] px-[10px] text-right tabular-nums text-neutral-800 whitespace-nowrap">
                    {row.income > 0 ? formatMoney(row.income, "IDR") : "-"}
                  </td>
                  <td className="py-[9px] px-[10px] text-right tabular-nums text-neutral-600 whitespace-nowrap">
                    {row.expenses > 0 ? formatMoney(row.expenses, "IDR") : "-"}
                  </td>
                  <td
                    className={`py-[9px] px-[10px] text-right tabular-nums font-medium whitespace-nowrap ${
                      row.net >= 0 ? "text-[#15803D]" : "text-[#B45309]"
                    }`}
                  >
                    {formatMoney(row.net, "IDR")}
                  </td>
                  <td className="py-[9px] px-[12px] text-right tabular-nums text-neutral-700 whitespace-nowrap">
                    {row.marginPercent !== null
                      ? `${Math.round(row.marginPercent)}%`
                      : "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {page.isFinalChunk && (
          <div className="mt-[14px] bg-neutral-900 text-white px-[14px] py-[10px] flex items-center justify-between text-[11px]">
            <span className="uppercase tracking-[0.12em] text-[10px] text-neutral-300">
              Shoot-Linked Subtotal
            </span>
            <div className="flex items-center gap-[18px] tabular-nums">
              <span className="text-neutral-300">
                In: {formatMoney(page.totalIncome, "IDR")}
              </span>
              <span className="text-neutral-300">
                Out: {formatMoney(page.totalExpenses, "IDR")}
              </span>
              <span className="font-medium text-white">
                Net: {formatMoney(page.totalNet, "IDR")}
              </span>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

function IncomeLedgerPageContent({
  page,
  reportTitle,
  periodLabel,
}: {
  page: Extract<FinanceReportPage, { kind: "income" }>;
  reportTitle: string;
  periodLabel: string;
}) {
  return (
    <>
      <RunningHeader reportTitle={reportTitle} periodLabel={periodLabel} />
      <div className="px-[36px] py-[24px] flex-1 flex flex-col">
        <div className="flex items-center justify-between mb-[14px]">
          <div>
            <p className="text-[10px] uppercase tracking-[0.14em] text-neutral-500 m-0">
              Revenue Ledger
            </p>
            <h2 className="text-[16px] font-light uppercase tracking-[0.04em] text-neutral-900 m-0 mt-[3px]">
              Income Entries{page.isContinuation ? " (cont.)" : ""}
            </h2>
          </div>
          <span className="border border-neutral-200 bg-neutral-50 px-[10px] py-[4px] text-[10px] uppercase tracking-[0.1em] text-neutral-600 tabular-nums">
            {page.totalCount} {page.totalCount === 1 ? "Entry" : "Entries"}
          </span>
        </div>

        <div className="border border-neutral-200">
          <table className="w-full text-[11px] border-collapse">
            <thead>
              <tr className="bg-neutral-50 border-b border-neutral-200 text-[9px] uppercase tracking-[0.1em] text-neutral-500">
                <th className="text-left font-medium py-[9px] px-[12px] w-[86px]">
                  Date
                </th>
                <th className="text-left font-medium py-[9px] px-[10px] w-[140px]">
                  Client
                </th>
                <th className="text-left font-medium py-[9px] px-[10px]">
                  Description & Shoot
                </th>
                <th className="text-right font-medium py-[9px] px-[12px] w-[132px]">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              {page.rows.map((row, idx) => (
                <tr
                  key={row.id}
                  className={`border-b border-neutral-100 last:border-b-0 align-top ${
                    idx % 2 === 1 ? "bg-neutral-50" : "bg-white"
                  }`}
                >
                  <td className="py-[9px] px-[12px] text-neutral-500 whitespace-nowrap">
                    {formatDateDisplay(row.entryDate)}
                  </td>
                  <td className="py-[9px] px-[10px] text-neutral-900 font-medium break-words">
                    {row.clientName}
                  </td>
                  <td className="py-[9px] px-[10px] text-neutral-700 break-words">
                    <span className="block">{row.description}</span>
                    {row.linkedEvent !== "-" && (
                      <span className="block text-[10px] text-neutral-500 mt-[2px]">
                        Event: {row.linkedEvent}
                      </span>
                    )}
                  </td>
                  <td className="py-[9px] px-[12px] text-right tabular-nums whitespace-nowrap">
                    <span className="font-medium text-[#15803D]">
                      {formatMoney(row.amount, "IDR")}
                    </span>
                    {row.currency !== "IDR" && row.originalAmount !== null && (
                      <span className="block text-[9px] text-neutral-500 mt-[2px]">
                        {formatMoney(row.originalAmount, row.currency)}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {page.isFinalChunk && (
          <div className="mt-[14px] border border-neutral-200 border-l-[3px] border-l-[#15803D] bg-neutral-50 px-[14px] py-[10px] flex items-center justify-between text-[11px]">
            <span className="uppercase tracking-[0.12em] text-[10px] text-neutral-600 font-medium">
              Total Period Income
            </span>
            <span className="tabular-nums font-semibold text-[13px] text-[#15803D]">
              {formatMoney(page.totalAmount, "IDR")}
            </span>
          </div>
        )}
      </div>
    </>
  );
}

function ExpenseLedgerPageContent({
  page,
  reportTitle,
  periodLabel,
}: {
  page: Extract<FinanceReportPage, { kind: "expenses" }>;
  reportTitle: string;
  periodLabel: string;
}) {
  return (
    <>
      <RunningHeader reportTitle={reportTitle} periodLabel={periodLabel} />
      <div className="px-[36px] py-[24px] flex-1 flex flex-col">
        <div className="flex items-center justify-between mb-[14px]">
          <div>
            <p className="text-[10px] uppercase tracking-[0.14em] text-neutral-500 m-0">
              Cost & Overhead Ledger
            </p>
            <h2 className="text-[16px] font-light uppercase tracking-[0.04em] text-neutral-900 m-0 mt-[3px]">
              Expense Entries{page.isContinuation ? " (cont.)" : ""}
            </h2>
          </div>
          <span className="border border-neutral-200 bg-neutral-50 px-[10px] py-[4px] text-[10px] uppercase tracking-[0.1em] text-neutral-600 tabular-nums">
            {page.totalCount} {page.totalCount === 1 ? "Entry" : "Entries"}
          </span>
        </div>

        <div className="border border-neutral-200">
          <table className="w-full text-[11px] border-collapse">
            <thead>
              <tr className="bg-neutral-50 border-b border-neutral-200 text-[9px] uppercase tracking-[0.1em] text-neutral-500">
                <th className="text-left font-medium py-[9px] px-[12px] w-[86px]">
                  Date
                </th>
                <th className="text-left font-medium py-[9px] px-[10px] w-[118px]">
                  Category
                </th>
                <th className="text-left font-medium py-[9px] px-[10px]">
                  Description & Allocation
                </th>
                <th className="text-right font-medium py-[9px] px-[12px] w-[124px]">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              {page.rows.map((row, idx) => (
                <tr
                  key={row.id}
                  className={`border-b border-neutral-100 last:border-b-0 align-top ${
                    idx % 2 === 1 ? "bg-neutral-50" : "bg-white"
                  }`}
                >
                  <td className="py-[9px] px-[12px] text-neutral-500 whitespace-nowrap">
                    {formatDateDisplay(row.entryDate)}
                  </td>
                  <td className="py-[9px] px-[10px]">
                    <span className="inline-block border border-neutral-200 bg-white px-[6px] py-[2px] text-[9px] uppercase tracking-[0.06em] text-neutral-700 font-medium">
                      {row.categoryLabel}
                    </span>
                  </td>
                  <td className="py-[9px] px-[10px] text-neutral-800 break-words">
                    <span className="block font-medium">{row.description}</span>
                    <span className="block text-[10px] text-neutral-500 mt-[2px]">
                      {row.scope} · {row.linkedTarget}
                    </span>
                  </td>
                  <td className="py-[9px] px-[12px] text-right tabular-nums font-medium text-[#B45309] whitespace-nowrap">
                    {formatMoney(row.amount, row.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {page.isFinalChunk && (
          <div className="mt-[14px] border border-neutral-200 border-l-[3px] border-l-[#B45309] bg-neutral-50 px-[14px] py-[10px] flex items-center justify-between text-[11px]">
            <span className="uppercase tracking-[0.12em] text-[10px] text-neutral-600 font-medium">
              Total Period Expenses
            </span>
            <span className="tabular-nums font-semibold text-[13px] text-[#B45309]">
              {formatMoney(page.totalAmount, "IDR")}
            </span>
          </div>
        )}
      </div>
    </>
  );
}

export function FinanceReportPages({
  report,
  reportTitle,
  subtitleNote = "",
  scale = 1,
  registerPageRef,
}: {
  report: FinanceReportData;
  reportTitle: string;
  subtitleNote?: string;
  scale?: number;
  registerPageRef?: (index: number, el: HTMLDivElement | null) => void;
}) {
  const generatedLabel = `Generated ${format(new Date(), "d MMM yyyy")}`;

  return (
    <div className="flex flex-col gap-[16px]">
      {report.pages.map((page, index) => (
        <PageShell
          key={`${page.kind}-${page.pageNumber}`}
          pageNumber={page.pageNumber}
          totalPages={page.totalPages}
          generatedLabel={generatedLabel}
          scale={scale}
          pageRef={
            registerPageRef ? (el) => registerPageRef(index, el) : undefined
          }
        >
          {page.kind === "overview" ? (
            <OverviewPageContent
              overview={page.overview}
              reportTitle={reportTitle}
              subtitleNote={subtitleNote}
            />
          ) : page.kind === "profitability" ? (
            <ProfitabilityPageContent
              page={page}
              reportTitle={reportTitle}
              periodLabel={report.overview.periodLabel}
            />
          ) : page.kind === "income" ? (
            <IncomeLedgerPageContent
              page={page}
              reportTitle={reportTitle}
              periodLabel={report.overview.periodLabel}
            />
          ) : (
            <ExpenseLedgerPageContent
              page={page}
              reportTitle={reportTitle}
              periodLabel={report.overview.periodLabel}
            />
          )}
        </PageShell>
      ))}
    </div>
  );
}
