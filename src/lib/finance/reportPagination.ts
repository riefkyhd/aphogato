import {
  bestMarginShoot,
  buildFinanceBreakdown,
  topExpenseCategory,
  worstMarginShoot,
} from "@/lib/finance/breakdown";
import {
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_LABELS,
  type ExpenseCategory,
} from "@/lib/finance/constants";
import {
  formatExpensePrimary,
  formatExpenseSecondary,
  isGeneralExpense,
} from "@/lib/finance/linkLabels";
import { buildFinanceSummary, filterEntriesByMonth } from "@/lib/finance/summary";
import type {
  EventFinanceRollup,
  ExpenseEntry,
  FinanceBreakdown,
  FinanceMonthSummary,
  IncomeEntry,
} from "@/lib/types";

export const FINANCE_REPORT_PAGE_WIDTH_PX = 794;
export const FINANCE_REPORT_PAGE_HEIGHT_PX = 1123;

type EventRef = {
  id: string;
  title: string;
  shoot_date: string;
};

type ProjectRef = {
  id: string;
  name: string;
};

export interface FinanceReportSections {
  includeOverview: boolean;
  includeProfitability: boolean;
  includeIncomeLedger: boolean;
  includeExpenseLedger: boolean;
}

export interface FinanceReportCategoryRow {
  category: ExpenseCategory;
  label: string;
  amount: number;
  sharePercent: number;
}

export interface FinanceReportOverviewData {
  periodLabel: string;
  scopeLabel: string;
  periodIncome: number;
  periodExpenses: number;
  periodNet: number;
  marginPercent: number | null;
  incomeCount: number;
  expenseCount: number;
  linkedExpenses: number;
  generalExpenses: number;
  linkedSharePercent: number;
  generalSharePercent: number;
  topCategory: FinanceReportCategoryRow | null;
  bestShoot: EventFinanceRollup | null;
  worstShoot: EventFinanceRollup | null;
  categoryRows: FinanceReportCategoryRow[];
  months: FinanceMonthSummary[];
  activeMonth: number | null;
  topRollups: EventFinanceRollup[];
  isAnnual: boolean;
}

export interface FinanceReportIncomeRow {
  id: string;
  entryDate: string;
  clientName: string;
  description: string;
  linkedEvent: string;
  amount: number;
  currency: string;
  originalAmount: number | null;
}

export interface FinanceReportExpenseRow {
  id: string;
  entryDate: string;
  categoryLabel: string;
  description: string;
  scope: "General" | "Shoot";
  linkedTarget: string;
  amount: number;
  currency: string;
}

export type FinanceReportPage =
  | {
      kind: "overview";
      pageNumber: number;
      totalPages: number;
      overview: FinanceReportOverviewData;
    }
  | {
      kind: "profitability";
      pageNumber: number;
      totalPages: number;
      isContinuation: boolean;
      isFinalChunk: boolean;
      rows: EventFinanceRollup[];
      totalIncome: number;
      totalExpenses: number;
      totalNet: number;
      totalCount: number;
    }
  | {
      kind: "income";
      pageNumber: number;
      totalPages: number;
      isContinuation: boolean;
      isFinalChunk: boolean;
      rows: FinanceReportIncomeRow[];
      totalAmount: number;
      totalCount: number;
    }
  | {
      kind: "expenses";
      pageNumber: number;
      totalPages: number;
      isContinuation: boolean;
      isFinalChunk: boolean;
      rows: FinanceReportExpenseRow[];
      totalAmount: number;
      totalCount: number;
    };

export interface FinanceReportData {
  overview: FinanceReportOverviewData;
  pages: FinanceReportPage[];
}

const LEDGER_BODY_BUDGET_PX = 760;
const BASE_LEDGER_ROW_PX = 38;
const EXTRA_LINE_PX = 16;

function estimateWrappedLines(text: string, charsPerLine: number): number {
  const trimmed = text.trim();
  if (!trimmed) return 1;
  return Math.max(1, Math.ceil(trimmed.length / charsPerLine));
}

function paginateByEstimatedHeight<T>(
  rows: T[],
  estimateHeight: (row: T) => number,
  budgetPx = LEDGER_BODY_BUDGET_PX
): T[][] {
  if (rows.length === 0) return [];
  const pages: T[][] = [];
  let current: T[] = [];
  let usedPx = 0;

  for (const row of rows) {
    const h = estimateHeight(row);
    if (current.length > 0 && usedPx + h > budgetPx) {
      pages.push(current);
      current = [row];
      usedPx = h;
    } else {
      current.push(row);
      usedPx += h;
    }
  }

  if (current.length > 0) {
    pages.push(current);
  }
  return pages;
}

export function buildFinanceReportData({
  year,
  month,
  periodLabel,
  income,
  expenses,
  events,
  projects,
  selectedEventId,
  sections,
}: {
  year: number;
  month: number | null;
  periodLabel: string;
  income: IncomeEntry[];
  expenses: ExpenseEntry[];
  events: EventRef[];
  projects: ProjectRef[];
  selectedEventId?: string;
  sections: FinanceReportSections;
}): FinanceReportData {
  const eventById = new Map(events.map((e) => [e.id, e]));
  const projectById = new Map(projects.map((p) => [p.id, p]));

  const scopedIncome = selectedEventId
    ? income.filter((row) => row.event_id === selectedEventId)
    : income;
  const scopedExpenses = selectedEventId
    ? expenses.filter((row) => row.event_id === selectedEventId)
    : expenses;

  const yearSummary = buildFinanceSummary(year, scopedIncome, scopedExpenses);
  const breakdown: FinanceBreakdown = buildFinanceBreakdown(
    year,
    month,
    scopedIncome,
    scopedExpenses,
    events
  );

  const yearPrefix = `${year}-`;
  const periodIncomeRows = (
    month
      ? filterEntriesByMonth(scopedIncome, year, month)
      : scopedIncome.filter((row) => row.entry_date.startsWith(yearPrefix))
  )
    .slice()
    .sort((a, b) => b.entry_date.localeCompare(a.entry_date));

  const periodExpenseRows = (
    month
      ? filterEntriesByMonth(scopedExpenses, year, month)
      : scopedExpenses.filter((row) => row.entry_date.startsWith(yearPrefix))
  )
    .slice()
    .sort((a, b) => b.entry_date.localeCompare(a.entry_date));

  const periodIncome = month
    ? (yearSummary.months[month - 1]?.income ?? 0)
    : yearSummary.totalIncome;
  const periodExpenses = month
    ? (yearSummary.months[month - 1]?.expenses ?? 0)
    : yearSummary.totalExpenses;
  const periodNet = periodIncome - periodExpenses;
  const marginPercent =
    periodIncome > 0 ? (periodNet / periodIncome) * 100 : null;

  const totalExpenseMix = breakdown.linkedExpenses + breakdown.generalExpenses;
  const linkedSharePercent =
    totalExpenseMix > 0
      ? Math.round((breakdown.linkedExpenses / totalExpenseMix) * 100)
      : 0;
  const generalSharePercent =
    totalExpenseMix > 0 ? 100 - linkedSharePercent : 0;

  const categoryRows: FinanceReportCategoryRow[] = EXPENSE_CATEGORIES.map(
    (category) => {
      const amount = breakdown.byCategory[category] ?? 0;
      return {
        category,
        label: EXPENSE_CATEGORY_LABELS[category],
        amount,
        sharePercent:
          periodExpenses > 0 ? Math.round((amount / periodExpenses) * 100) : 0,
      };
    }
  )
    .filter((row) => row.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const topCat = topExpenseCategory(breakdown);
  const topCategoryRow = topCat
    ? (categoryRows.find((r) => r.category === topCat.category) ?? null)
    : null;

  const selectedEvent = selectedEventId
    ? eventById.get(selectedEventId)
    : undefined;
  const scopeLabel = selectedEvent
    ? `Filtered Shoot: ${selectedEvent.title}`
    : month
      ? "Monthly Statement"
      : "Annual Statement";

  const overview: FinanceReportOverviewData = {
    periodLabel,
    scopeLabel,
    periodIncome,
    periodExpenses,
    periodNet,
    marginPercent,
    incomeCount: periodIncomeRows.length,
    expenseCount: periodExpenseRows.length,
    linkedExpenses: breakdown.linkedExpenses,
    generalExpenses: breakdown.generalExpenses,
    linkedSharePercent,
    generalSharePercent,
    topCategory: topCategoryRow,
    bestShoot: bestMarginShoot(breakdown.eventRollups),
    worstShoot: worstMarginShoot(breakdown.eventRollups),
    categoryRows,
    months: yearSummary.months,
    activeMonth: month,
    topRollups: breakdown.eventRollups.slice(0, 5),
    isAnnual: month === null,
  };

  type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
    ? Omit<T, K>
    : never;

  const rawPages: Array<
    DistributiveOmit<FinanceReportPage, "pageNumber" | "totalPages">
  > = [];

  if (sections.includeOverview) {
    rawPages.push({
      kind: "overview",
      overview,
    });
  }

  if (sections.includeProfitability && breakdown.eventRollups.length > 0) {
    const chunks = paginateByEstimatedHeight(
      breakdown.eventRollups,
      (row) => {
        const lines = estimateWrappedLines(row.title, 34);
        return BASE_LEDGER_ROW_PX + (lines - 1) * EXTRA_LINE_PX;
      }
    );
    const rollupIncome = breakdown.eventRollups.reduce((s, r) => s + r.income, 0);
    const rollupExpenses = breakdown.eventRollups.reduce(
      (s, r) => s + r.expenses,
      0
    );
    const rollupNet = rollupIncome - rollupExpenses;

    chunks.forEach((chunk, idx) => {
      rawPages.push({
        kind: "profitability",
        isContinuation: idx > 0,
        isFinalChunk: idx === chunks.length - 1,
        rows: chunk,
        totalIncome: rollupIncome,
        totalExpenses: rollupExpenses,
        totalNet: rollupNet,
        totalCount: breakdown.eventRollups.length,
      });
    });
  }

  if (sections.includeIncomeLedger && periodIncomeRows.length > 0) {
    const formattedIncome: FinanceReportIncomeRow[] = periodIncomeRows.map(
      (row) => ({
        id: row.id,
        entryDate: row.entry_date,
        clientName: row.client_name?.trim() || "-",
        description: row.description?.trim() || "Client payment",
        linkedEvent: row.event_id
          ? (eventById.get(row.event_id)?.title ?? "Calendar event")
          : "-",
        amount: Number(row.amount),
        currency: row.currency || "IDR",
        originalAmount:
          row.original_amount != null ? Number(row.original_amount) : null,
      })
    );

    const chunks = paginateByEstimatedHeight(formattedIncome, (row) => {
      const descLines = Math.max(
        estimateWrappedLines(row.description, 30),
        estimateWrappedLines(row.linkedEvent, 24)
      );
      return BASE_LEDGER_ROW_PX + (descLines - 1) * EXTRA_LINE_PX;
    });

    chunks.forEach((chunk, idx) => {
      rawPages.push({
        kind: "income",
        isContinuation: idx > 0,
        isFinalChunk: idx === chunks.length - 1,
        rows: chunk,
        totalAmount: periodIncome,
        totalCount: formattedIncome.length,
      });
    });
  }

  if (sections.includeExpenseLedger && periodExpenseRows.length > 0) {
    const formattedExpenses: FinanceReportExpenseRow[] = periodExpenseRows.map(
      (row) => ({
        id: row.id,
        entryDate: row.entry_date,
        categoryLabel:
          EXPENSE_CATEGORY_LABELS[row.category as ExpenseCategory] ??
          row.category,
        description: formatExpensePrimary(row),
        scope: isGeneralExpense(row) ? "General" : "Shoot",
        linkedTarget: formatExpenseSecondary(row, eventById, projectById),
        amount: Number(row.amount),
        currency: row.currency || "IDR",
      })
    );

    const chunks = paginateByEstimatedHeight(formattedExpenses, (row) => {
      const descLines = Math.max(
        estimateWrappedLines(row.description, 28),
        estimateWrappedLines(row.linkedTarget, 24)
      );
      return BASE_LEDGER_ROW_PX + (descLines - 1) * EXTRA_LINE_PX;
    });

    chunks.forEach((chunk, idx) => {
      rawPages.push({
        kind: "expenses",
        isContinuation: idx > 0,
        isFinalChunk: idx === chunks.length - 1,
        rows: chunk,
        totalAmount: periodExpenses,
        totalCount: formattedExpenses.length,
      });
    });
  }

  // Always include at least the overview page so user never gets an empty PDF
  if (rawPages.length === 0) {
    rawPages.push({
      kind: "overview",
      overview,
    });
  }

  const totalPages = rawPages.length;
  const pages = rawPages.map((page, idx) => ({
    ...page,
    pageNumber: idx + 1,
    totalPages,
  })) as FinanceReportPage[];

  return { overview, pages };
}
