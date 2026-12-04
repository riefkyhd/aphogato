import { describe, expect, it } from "vitest";
import { extractTodayEvents } from "@/lib/calendar/todayEventsSync";
import { getTodayDateString } from "@/lib/calendar/todayEvents";
import type { CalendarEvent } from "@/lib/types";

function makeEvent(overrides: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id: "ev-1",
    title: "Wedding Shoot",
    client_name: "Salma",
    shoot_type: "wedding",
    location: "Jakarta",
    shoot_date: getTodayDateString(),
    shoot_time: "14:00",
    shoot_end_time: "18:00",
    status: "scheduled",
    notes: null,
    project_id: null,
    google_event_id: null,
    synced_at: null,
    created_at: "2026-12-04T00:00:00Z",
    ...overrides,
  };
}

describe("todayEventsSync", () => {
  it("extracts shoots matching today sorted by shoot_time", () => {
    const today = getTodayDateString();
    const list = [
      makeEvent({ id: "late", shoot_date: today, shoot_time: "15:00" }),
      makeEvent({ id: "other-day", shoot_date: "2099-01-01", shoot_time: "09:00" }),
      makeEvent({ id: "early", shoot_date: today, shoot_time: "09:00" }),
    ];

    expect(extractTodayEvents(list).map((e) => e.id)).toEqual(["early", "late"]);
  });
});
