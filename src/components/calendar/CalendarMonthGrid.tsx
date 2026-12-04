"use client";

import { memo, useMemo } from "react";
import {
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { SHOOT_TYPE_COLORS } from "@/lib/calendar/calendarHelpers";
import type { CalendarEvent } from "@/lib/types";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MAX_VISIBLE = 3;

export const CalendarMonthGrid = memo(function CalendarMonthGrid({
  events,
  currentMonth,
  onEventClick,
  onDayClick,
}: {
  events: CalendarEvent[];
  currentMonth: Date;
  onEventClick: (event: CalendarEvent) => void;
  onDayClick: (date: Date) => void;
}) {
  const days = useMemo(() => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    return eachDayOfInterval({
      start: startOfWeek(monthStart),
      end: endOfWeek(monthEnd),
    });
  }, [currentMonth]);

  const eventsByDateKey = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of events) {
      const key = ev.shoot_date.slice(0, 10);
      const list = map.get(key);
      if (list) {
        list.push(ev);
      } else {
        map.set(key, [ev]);
      }
    }
    return map;
  }, [events]);

  return (
    <div className="flex flex-col min-h-0 flex-1">
      <div className="grid grid-cols-7 border-b border-border">
        {WEEKDAYS.map((d) => (
          <div
            key={d}
            className="py-2 text-center text-[10px] uppercase tracking-label text-text-muted"
          >
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 flex-1 auto-rows-fr min-h-[280px] sm:min-h-[400px] lg:min-h-[480px]">
        {days.map((day) => {
          const dayKey = format(day, "yyyy-MM-dd");
          const dayEvents = eventsByDateKey.get(dayKey) ?? [];
          const inMonth = isSameMonth(day, currentMonth);
          const today = isToday(day);
          const visible = dayEvents.slice(0, MAX_VISIBLE);
          const overflow = dayEvents.length - MAX_VISIBLE;

          return (
            <div
              key={dayKey}
              role="button"
              tabIndex={0}
              aria-label={format(day, "MMMM d, yyyy")}
              onClick={() => onDayClick(day)}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onDayClick(day);
                }
              }}
              className={cn(
                "flex cursor-pointer flex-col items-stretch text-left min-h-[56px] sm:min-h-[80px] lg:min-h-[100px] p-0.5 sm:p-1 border border-border bg-bg-secondary transition-colors hover:bg-bg-elevated focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-text-primary",
                !inMonth && "opacity-40",
                today &&
                  "bg-bg-elevated border-text-primary ring-1 ring-inset ring-text-primary/40"
              )}
            >
              <div className="flex items-center justify-center sm:justify-start mb-1 px-0.5 min-h-[22px]">
                <span
                  className={cn(
                    "inline-flex items-center justify-center text-[11px] leading-none",
                    today
                      ? "h-[22px] min-w-[22px] rounded-full bg-text-primary text-bg-primary font-medium"
                      : "text-text-muted"
                  )}
                  aria-current={today ? "date" : undefined}
                >
                  {format(day, "d")}
                </span>
              </div>
              <div className="flex flex-col gap-0.5 flex-1 min-h-0 overflow-hidden">
                {visible.map((ev) => {
                  const hasVideo = ev.services?.includes("videography");
                  const hasPhoto = ev.services?.includes("photography") ?? true;
                  const serviceLabel = hasPhoto && hasVideo ? "P+V" : hasVideo ? "VID" : "PHOTO";
                  const isPaid = ev.payment_status === "paid_in_full";
                  const isDp = ev.payment_status === "deposit_paid";

                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEventClick(ev);
                      }}
                      className="truncate rounded-sm px-1 py-0.5 text-[10px] text-white text-left hover:opacity-90 flex items-center justify-between gap-1"
                      style={{
                        background:
                          SHOOT_TYPE_COLORS[ev.shoot_type] ??
                          SHOOT_TYPE_COLORS.other,
                      }}
                      title={`${ev.title} (${serviceLabel} · ${ev.payment_status || "unpaid"})`}
                    >
                      <span className="truncate">{ev.title}</span>
                      <span className="shrink-0 text-[8px] font-mono opacity-80 uppercase tracking-tighter">
                        {serviceLabel}
                        {isPaid ? " ✓" : isDp ? " •" : ""}
                      </span>
                    </button>
                  );
                })}
                {overflow > 0 && (
                  <span className="text-[9px] text-text-muted px-0.5">
                    +{overflow} more
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});
