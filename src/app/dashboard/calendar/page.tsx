import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CalendarClient } from "@/app/dashboard/calendar/CalendarClient";
import { FeatureDisabled } from "@/components/FeatureDisabled";
import { isGoogleOAuthConfigured } from "@/lib/calendar/googleOAuthConfig";
import { isGoogleCalendarConnected } from "@/lib/calendar/googleSettings";
import { FEATURES } from "@/lib/features";
import { createServerSupabase } from "@/lib/supabase/server";
import type { CalendarEvent } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function CalendarPage({
  searchParams,
}: {
  searchParams?: { tab?: string };
}) {
  if (searchParams?.tab === "clients") {
    redirect("/dashboard/clients");
  }

  if (!FEATURES.calendar) {
    return <FeatureDisabled label="Schedule" />;
  }

  const supabase = createServerSupabase();

  const [eventsRes, projectsRes, isGoogleConnected, isOAuthConfigured] =
    await Promise.all([
      supabase
        .from("events")
        .select("*")
        .order("shoot_date", { ascending: true }),
      supabase
        .from("projects")
        .select("id, name, client_name")
        .order("name", { ascending: true }),
      isGoogleCalendarConnected(),
      Promise.resolve(isGoogleOAuthConfigured()),
    ]);

  const initialEvents = (eventsRes.data ?? []) as CalendarEvent[];
  const projects = projectsRes.data ?? [];

  return (
    <Suspense fallback={null}>
      <CalendarClient
        initialEvents={initialEvents}
        projects={projects}
        isGoogleConnected={isGoogleConnected}
        isOAuthConfigured={isOAuthConfigured}
      />
    </Suspense>
  );
}
