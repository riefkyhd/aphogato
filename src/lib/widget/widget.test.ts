import { describe, expect, it } from "vitest";
import { buildWidgetSummary, type WidgetEventRow } from "@/lib/widget/buildSummary";
import { buildScriptableWidgetCode } from "@/lib/widget/templates";
import {
  extractBearerToken,
  generateWidgetToken,
  hashWidgetToken,
  isValidWidgetTokenFormat,
  verifyWidgetTokenHash,
  WIDGET_TOKEN_PREFIX,
} from "@/lib/widget/token";

function makeEvent(overrides: Partial<WidgetEventRow> = {}): WidgetEventRow {
  return {
    id: "evt-1",
    title: "Studio Portrait",
    client_name: "Alice",
    shoot_type: "portrait",
    location: "Jakarta",
    shoot_date: "2026-12-07",
    shoot_time: "09:00",
    shoot_end_time: "12:00",
    status: "scheduled",
    production_stage: null,
    services: ["photography"],
    service_progress: {},
    stage_updated_at: null,
    project_id: null,
    created_at: "2026-12-01T00:00:00Z",
    ...overrides,
  };
}

describe("widget token helpers", () => {
  it("generates unique prefixed tokens and hashes them with SHA-256", () => {
    const a = generateWidgetToken();
    const b = generateWidgetToken();

    expect(a.plaintext.startsWith(WIDGET_TOKEN_PREFIX)).toBe(true);
    expect(a.plaintext).toHaveLength(WIDGET_TOKEN_PREFIX.length + 64);
    expect(a.prefix).toBe(a.plaintext.slice(0, 12));
    expect(a.hash).toBe(hashWidgetToken(a.plaintext));
    expect(a.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(isValidWidgetTokenFormat(a.plaintext)).toBe(true);
    expect(a.plaintext).not.toBe(b.plaintext);
    expect(a.hash).not.toBe(b.hash);
  });

  it("verifies token hashes in constant time without throwing on mismatched lengths", () => {
    const generated = generateWidgetToken();
    const wrong = generateWidgetToken();

    expect(verifyWidgetTokenHash(generated.hash, generated.hash)).toBe(true);
    expect(verifyWidgetTokenHash(generated.hash, wrong.hash)).toBe(false);
    expect(verifyWidgetTokenHash("short", generated.hash)).toBe(false);
    expect(verifyWidgetTokenHash("", generated.hash)).toBe(false);
  });

  it("extracts Bearer tokens strictly from Authorization header and rejects query params or other schemes", () => {
    const validReq = new Request("https://aphogato.app/api/widget/summary", {
      headers: { Authorization: "Bearer aph_wgt_123456" },
    });
    const lowercaseScheme = new Request(
      "https://aphogato.app/api/widget/summary?token=query_secret",
      {
        headers: { authorization: "bearer   aph_wgt_abcdef  " },
      }
    );
    const queryOnly = new Request(
      "https://aphogato.app/api/widget/summary?token=aph_wgt_123456"
    );
    const basicAuth = new Request("https://aphogato.app/api/widget/summary", {
      headers: { Authorization: "Basic dXNlcjpwYXNz" },
    });
    const whitespaceToken = new Request(
      "https://aphogato.app/api/widget/summary",
      {
        headers: { Authorization: "Bearer token with spaces" },
      }
    );

    expect(extractBearerToken(validReq)).toBe("aph_wgt_123456");
    expect(extractBearerToken(lowercaseScheme)).toBe("aph_wgt_abcdef");
    expect(extractBearerToken(queryOnly)).toBeNull();
    expect(extractBearerToken(basicAuth)).toBeNull();
    expect(extractBearerToken(whitespaceToken)).toBeNull();
  });
});

describe("buildWidgetSummary", () => {
  it("uses Asia/Jakarta timezone boundaries, builds today_shoots, and caps editing_queue to top 5 oldest", () => {
    // 2026-12-06T18:00:00Z is 2026-12-07 01:00 WIB (Asia/Jakarta)
    const now = new Date("2026-12-06T18:00:00Z");

    const events: WidgetEventRow[] = [
      makeEvent({
        id: "cancelled-today",
        title: "Cancelled Shoot",
        shoot_date: "2026-12-07",
        status: "cancelled" as WidgetEventRow["status"],
      }),
      makeEvent({
        id: "today-2",
        title: "Afternoon Wedding",
        shoot_date: "2026-12-07",
        shoot_time: "14:00",
        production_stage: "shooting",
        project_id: "proj-today",
      }),
      makeEvent({
        id: "today-1",
        title: "Morning Run",
        shoot_date: "2026-12-07",
        shoot_time: "06:30",
        production_stage: "shooting",
      }),
      makeEvent({
        id: "edit-1",
        title: "Oldest Edit",
        shoot_date: "2026-11-20",
        production_stage: "editing",
        stage_updated_at: "2026-11-25T00:00:00Z",
        services: ["photography", "videography"],
        service_progress: { photography: { done: true }, videography: { done: false } },
        project_id: "proj-edit-1",
      }),
      makeEvent({
        id: "edit-2",
        title: "Second Edit",
        shoot_date: "2026-11-22",
        production_stage: "review",
        stage_updated_at: "2026-12-04T00:00:00Z",
        services: ["photography"],
        service_progress: { photography: { done: false } },
      }),
      makeEvent({
        id: "edit-3",
        title: "Third Edit",
        shoot_date: "2026-11-24",
        production_stage: "editing",
      }),
      makeEvent({
        id: "edit-4",
        title: "Fourth Edit",
        shoot_date: "2026-11-26",
        production_stage: "editing",
      }),
      makeEvent({
        id: "edit-5",
        title: "Fifth Edit",
        shoot_date: "2026-11-28",
        production_stage: "editing",
      }),
      makeEvent({
        id: "edit-6",
        title: "Sixth Edit Should Drop",
        shoot_date: "2026-11-30",
        production_stage: "editing",
        service_progress: { photography: { done: true } },
      }),
      makeEvent({
        id: "delivered-old",
        title: "Finished Shoot",
        shoot_date: "2026-11-10",
        production_stage: "delivered",
      }),
    ];

    const summary = buildWidgetSummary(
      events,
      "https://studio.aphogato.com/",
      now
    );

    expect(summary.timezone).toBe("Asia/Jakarta");
    expect(summary.today_iso).toBe("2026-12-07");
    expect(summary.counts).toEqual({
      today: 2,
      booked: 0,
      shooting: 2,
      editing: 5,
      review: 1,
      pending_deliverables: 7,
    });
    expect(summary.today_shoots.map((s) => s.id)).toEqual(["today-1", "today-2"]);
    expect(summary.today_shoots[1].url).toBe(
      "https://studio.aphogato.com/dashboard/proj-today"
    );
    expect(summary.today_shoots[0].url).toBe(
      "https://studio.aphogato.com/dashboard/calendar?view=timeline"
    );
    expect(summary.next_shoot).toBeNull();
    expect(summary.editing_queue).toHaveLength(5);
    expect(summary.editing_queue.map((i) => i.id)).toEqual([
      "edit-1",
      "edit-2",
      "edit-3",
      "edit-4",
      "edit-5",
    ]);
    expect(summary.editing_queue[0]).toMatchObject({
      aging_days: 11,
      is_overdue: true,
      unfinished_labels: ["Video"],
      url: "https://studio.aphogato.com/dashboard/proj-edit-1",
    });
    expect(summary.links.new_quote).toBe(
      "https://studio.aphogato.com/dashboard/quotations"
    );
  });

  it("populates next_shoot countdown labels when nothing is scheduled today and leaks zero financial keys", () => {
    const now = new Date("2026-12-07T03:00:00Z"); // 10:00 WIB on Dec 7
    const summaryTomorrow = buildWidgetSummary(
      [
        makeEvent({
          id: "tmrw",
          title: "Tomorrow Shoot",
          shoot_date: "2026-12-08",
          production_stage: "booked",
        }),
      ],
      "https://aphogato.app",
      now
    );
    expect(summaryTomorrow.next_shoot?.countdown_label).toBe("Tomorrow");
    expect(summaryTomorrow.next_shoot?.days_until).toBe(1);

    const summaryLater = buildWidgetSummary(
      [
        makeEvent({
          id: "later",
          title: "Weekend Event",
          shoot_date: "2026-12-10",
          production_stage: "booked",
        }),
      ],
      "https://aphogato.app",
      now
    );
    expect(summaryLater.next_shoot?.countdown_label).toBe("In 3d");
    expect(summaryLater.next_shoot?.days_until).toBe(3);

    const serialized = JSON.stringify(summaryLater);
    expect(serialized).not.toMatch(
      /payment_status|revenue|income|expense|total_price|dp_amount|balance|subtotal|tax_amount/i
    );
  });
});

describe("buildScriptableWidgetCode", () => {
  it("generates resilient Scriptable template without trailing slashes or embedded secrets", () => {
    const code = buildScriptableWidgetCode("https://studio.aphogato.com///");

    expect(code).toContain('const BASE_URL = "https://studio.aphogato.com";');
    expect(code).toContain('req.timeoutInterval = 10;');
    expect(code).toContain(
      'widget.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);'
    );
    expect(code).toContain("Keychain.get(KEYCHAIN_KEY)");
    expect(code).toContain("FileManager.local()");
    expect(code).toContain("Token expired — open Scriptable to update");
    expect(code).toContain('family === "small"');
    expect(code).toContain('family === "medium"');
    expect(code).not.toMatch(/aph_wgt_[0-9a-f]{16,}/);
  });
});
