import { getTodayDateString } from "@/lib/calendar/todayEvents";
import type { CalendarEvent } from "@/lib/types";

export const TODAY_EVENTS_UPDATED_EVENT = "aphogato:today-events-updated";

export function extractTodayEvents(allEvents: CalendarEvent[]): CalendarEvent[] {
  const today = getTodayDateString();
  return allEvents
    .filter((ev) => ev.shoot_date === today)
    .sort((a, b) => (a.shoot_time ?? "").localeCompare(b.shoot_time ?? ""));
}

export function emitTodayEventsFromList(allEvents: CalendarEvent[]): void {
  if (typeof window === "undefined") return;
  const todayEvents = extractTodayEvents(allEvents);
  window.dispatchEvent(
    new CustomEvent<CalendarEvent[]>(TODAY_EVENTS_UPDATED_EVENT, {
      detail: todayEvents,
    })
  );
}

export function subscribeTodayEvents(
  listener: (events: CalendarEvent[]) => void
): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = (event: Event) => {
    const custom = event as CustomEvent<CalendarEvent[]>;
    if (Array.isArray(custom.detail)) {
      listener(custom.detail);
    }
  };
  window.addEventListener(TODAY_EVENTS_UPDATED_EVENT, handler);
  return () => window.removeEventListener(TODAY_EVENTS_UPDATED_EVENT, handler);
}
