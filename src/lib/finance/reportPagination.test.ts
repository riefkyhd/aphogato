import { describe, expect, it } from "vitest";
import { buildFinanceReportData } from "@/lib/finance/reportPagination";
import type { ExpenseEntry, IncomeEntry } from "@/lib/types";

const EVENTS = [
  { id: "ev-1", title: "Hyrox Jakarta", shoot_date: "2026-12-05" },
  { id: "ev-2", title: "Kiki & Andi Wedding", shoot_date: "2026-12-12" },
];

const PROJECTS = [{ id: "proj-1", name: "Wedding Album" }];

function makeIncome(idx: number, overrides: Partial<IncomeEntry> = {}): IncomeEntry {
  return {
    id: `inc-${idx}`,
    event_id: idx % 2 === 0 ? "ev-1" : "ev-2",
    entry_date: `2026-12-${String((idx % 28) + 1).padStart(2, "0")}`,
    amount: 5_000_000,
    currency: "IDR",
    client_name: `Client ${idx}`,
    description: `Package payment ${idx}`,
    notes: null,
    created_at: "2026-12-01T00:00:00Z",
    ...overrides,
  };
}

function makeExpense(idx: number, overrides: Partial<ExpenseEntry> = {}): ExpenseEntry {
  return {
    id: `exp-${idx}`,
    event_id: idx % 3 === 0 ? null : "ev-1",
    project_id: null,
    entry_date: `2026-12-${String((idx % 28) + 1).padStart(2, "0")}`,
    amount: 500_000,
    currency: "IDR",
    category: idx % 2 === 0 ? "transportation" : "assistant",
    description: `Cost item ${idx}`,
    notes: null,
    created_at: "2026-12-01T00:00:00Z",
    ...overrides,
  };
}

describe("buildFinanceReportData", () => {
  it("computes overview metrics, insights, and paginates large ledgers cleanly", () => {
    const income = Array.from({ length: 24 }, (_, i) => makeIncome(i + 1));
    const expenses = Array.from({ length: 26 }, (_, i) => makeExpense(i + 1));

    const report = buildFinanceReportData({
      year: 2026,
      month: 12,
      periodLabel: "December 2026",
      income,
      expenses,
      events: EVENTS,
      projects: PROJECTS,
      sections: {
        includeOverview: true,
        includeProfitability: true,
        includeIncomeLedger: true,
        includeExpenseLedger: true,
      },
    });

    expect(report.overview.periodIncome).toBe(120_000_000);
    expect(report.overview.periodExpenses).toBe(13_000_000);
    expect(report.overview.periodNet).toBe(107_000_000);
    expect(report.overview.incomeCount).toBe(24);
    expect(report.overview.expenseCount).toBe(26);
    expect(report.overview.bestShoot?.eventId).toBe("ev-2");

    // Overview + Profitability + 2 Income ledger pages + 2 Expense ledger pages
    expect(report.pages.length).toBeGreaterThanOrEqual(5);
    expect(report.pages[0]?.kind).toBe("overview");

    const incomePages = report.pages.filter((p) => p.kind === "income");
    expect(incomePages.length).toBe(2);
    expect(incomePages[0]).toMatchObject({ isContinuation: false, isFinalChunk: false });
    expect(incomePages[1]).toMatchObject({ isContinuation: true, isFinalChunk: true });
    expect(
      incomePages.reduce((sum, page) => sum + page.rows.length, 0)
    ).toBe(24);

    // Sequential page numbering across all pages
    report.pages.forEach((page, i) => {
      expect(page.pageNumber).toBe(i + 1);
      expect(page.totalPages).toBe(report.pages.length);
    });
  });

  it("scopes totals and rows when filtered to a specific shoot event", () => {
    const income = [
      makeIncome(1, { event_id: "ev-1", amount: 10_000_000 }),
      makeIncome(2, { event_id: "ev-2", amount: 25_000_000 }),
    ];
    const expenses = [
      makeExpense(1, { event_id: "ev-1", amount: 2_000_000 }),
      makeExpense(2, { event_id: null, amount: 1_000_000 }),
    ];

    const report = buildFinanceReportData({
      year: 2026,
      month: 12,
      periodLabel: "December 2026",
      income,
      expenses,
      events: EVENTS,
      projects: PROJECTS,
      selectedEventId: "ev-1",
      sections: {
        includeOverview: true,
        includeProfitability: true,
        includeIncomeLedger: true,
        includeExpenseLedger: true,
      },
    });

    expect(report.overview.scopeLabel).toBe("Filtered Shoot: Hyrox Jakarta");
    expect(report.overview.periodIncome).toBe(10_000_000);
    expect(report.overview.periodExpenses).toBe(2_000_000);
    expect(report.overview.periodNet).toBe(8_000_000);
    expect(report.overview.incomeCount).toBe(1);
    expect(report.overview.expenseCount).toBe(1);
  });

  it("falls back to overview page when all sections are disabled", () => {
    const report = buildFinanceReportData({
      year: 2026,
      month: null,
      periodLabel: "2026",
      income: [],
      expenses: [],
      events: [],
      projects: [],
      sections: {
        includeOverview: false,
        includeProfitability: false,
        includeIncomeLedger: false,
        includeExpenseLedger: false,
      },
    });

    expect(report.pages).toHaveLength(1);
    expect(report.pages[0]?.kind).toBe("overview");
  });
});
