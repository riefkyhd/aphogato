import "server-only";

import { cache } from "react";
import { getTodayDateString } from "@/lib/calendar/todayEvents";
import type { CalendarEvent } from "@/lib/types";
import type { SupabaseClient } from "@supabase/supabase-js";

const TODAY_EVENT_COLUMNS =
  "id, title, client_name, shoot_type, location, shoot_date, shoot_time, shoot_end_time, status, project_id, created_at";

export const loadTodayEvents = cache(async function loadTodayEvents(
  supabase: SupabaseClient
): Promise<CalendarEvent[]> {
  const today = getTodayDateString();
  const { data, error } = await supabase
    .from("events")
    .select(TODAY_EVENT_COLUMNS)
    .eq("shoot_date", today)
    .order("shoot_time", { ascending: true });

  if (error || !data) return [];
  return data as CalendarEvent[];
});
