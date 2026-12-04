import { loadTodayEvents } from "@/lib/calendar/loadTodayEvents";
import { FEATURES } from "@/lib/features";
import { getUserPreferences } from "@/lib/preferences/userPreferences";
import type { UserPreferences } from "@/lib/preferences/types";
import { isPrivacyPinEnabled } from "@/lib/privacy/settings";
import type { CalendarEvent } from "@/lib/types";
import type { SupabaseClient } from "@supabase/supabase-js";

export type DashboardBootstrap = {
  preferences: UserPreferences;
  pinEnabled: boolean;
  todayEvents: CalendarEvent[];
};

export async function loadDashboardBootstrap(
  supabase: SupabaseClient,
  userId: string,
  prestarted?: {
    pinEnabledPromise?: Promise<boolean>;
    todayEventsPromise?: Promise<CalendarEvent[]>;
  }
): Promise<DashboardBootstrap> {
  const [preferences, pinEnabled, todayEvents] = await Promise.all([
    getUserPreferences(supabase, userId),
    prestarted?.pinEnabledPromise ?? isPrivacyPinEnabled(),
    prestarted?.todayEventsPromise ??
      (FEATURES.todayShootsReminder
        ? loadTodayEvents(supabase)
        : Promise.resolve([])),
  ]);
  return { preferences, pinEnabled, todayEvents };
}
