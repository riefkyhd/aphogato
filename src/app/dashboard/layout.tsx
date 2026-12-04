import { redirect } from "next/navigation";
import { DashboardChrome } from "@/components/layout/DashboardChrome";
import { UserPreferencesProvider } from "@/components/preferences/UserPreferencesProvider";
import { PrivacyLockProvider } from "@/components/privacy/PrivacyLockProvider";
import { loadTodayEvents } from "@/lib/calendar/loadTodayEvents";
import { loadDashboardBootstrap } from "@/lib/dashboard/loadDashboardBootstrap";
import { FEATURES } from "@/lib/features";
import { isPrivacyPinEnabled } from "@/lib/privacy/settings";
import { createServerSupabase } from "@/lib/supabase/server";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = createServerSupabase();
  const pinEnabledPromise = isPrivacyPinEnabled();
  const todayEventsPromise = FEATURES.todayShootsReminder
    ? loadTodayEvents(supabase)
    : Promise.resolve([]);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const bootstrap = await loadDashboardBootstrap(supabase, user.id, {
    pinEnabledPromise,
    todayEventsPromise,
  });

  return (
    <UserPreferencesProvider initialPreferences={bootstrap.preferences}>
      <PrivacyLockProvider initialPinEnabled={bootstrap.pinEnabled}>
        <DashboardChrome initialTodayEvents={bootstrap.todayEvents}>
          {children}
        </DashboardChrome>
      </PrivacyLockProvider>
    </UserPreferencesProvider>
  );
}
