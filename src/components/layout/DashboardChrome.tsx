"use client";

import dynamic from "next/dynamic";
import type { CSSProperties } from "react";
import { Suspense, useCallback, useEffect, useState } from "react";
import { DashboardTodayReminder } from "@/app/dashboard/DashboardTodayReminder";
import {
  DashboardSidebar,
  SIDEBAR_COLLAPSED_STORAGE_KEY,
  SIDEBAR_COLLAPSED_WIDTH,
  SIDEBAR_EXPANDED_WIDTH,
} from "@/components/layout/DashboardSidebar";
import { DashboardTopbar } from "@/components/layout/DashboardTopbar";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { MobileTopBar } from "@/components/layout/MobileTopBar";
import {
  OPEN_COMMAND_PALETTE_EVENT,
  RouteHeaderProvider,
} from "@/components/layout/RouteHeaderContext";
import { TopRouteProgressBar } from "@/components/layout/TopRouteProgressBar";
import { OfflineBanner } from "@/components/OfflineBanner";
import { PrivacyRouteGate } from "@/components/privacy/PrivacyRouteGate";
import { subscribeTodayEvents } from "@/lib/calendar/todayEventsSync";
import { FEATURES } from "@/lib/features";
import type { CalendarEvent } from "@/lib/types";

const CommandPalette = dynamic(
  () => import("@/components/CommandPalette").then((m) => m.CommandPalette),
  { ssr: false }
);

/** Responsive App Shell (Sidebar + Topbar on desktop, TopBar + BottomNav on mobile). */
export function DashboardChrome({
  children,
  initialTodayEvents = [],
}: {
  children: React.ReactNode;
  initialTodayEvents?: CalendarEvent[];
}) {
  const [todayEvents, setTodayEvents] =
    useState<CalendarEvent[]>(initialTodayEvents);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [animateSidebar, setAnimateSidebar] = useState(false);
  const [paletteRequested, setPaletteRequested] = useState(false);

  useEffect(() => {
    setTodayEvents(initialTodayEvents);
  }, [initialTodayEvents]);

  useEffect(() => {
    if (!FEATURES.todayShootsReminder) return;
    return subscribeTodayEvents(setTodayEvents);
  }, []);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY);
      if (stored === "true") {
        setSidebarCollapsed(true);
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  useEffect(() => {
    if (paletteRequested) return;
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteRequested(true);
      }
    }
    function onOpenEvent() {
      setPaletteRequested(true);
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_COMMAND_PALETTE_EVENT, onOpenEvent);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_COMMAND_PALETTE_EVENT, onOpenEvent);
    };
  }, [paletteRequested]);

  const toggleSidebar = useCallback(() => {
    setAnimateSidebar(true);
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  }, []);

  const shootsToday = FEATURES.todayShootsReminder ? todayEvents.length : 0;
  const sidebarWidthPx = sidebarCollapsed
    ? SIDEBAR_COLLAPSED_WIDTH
    : SIDEBAR_EXPANDED_WIDTH;

  useEffect(() => {
    document.documentElement.style.setProperty(
      "--dashboard-sidebar-width-desktop",
      `${sidebarWidthPx}px`
    );
    return () => {
      document.documentElement.style.removeProperty(
        "--dashboard-sidebar-width-desktop"
      );
    };
  }, [sidebarWidthPx]);

  return (
    <RouteHeaderProvider>
      <Suspense fallback={null}>
        <TopRouteProgressBar />
      </Suspense>
      <div
        className="flex min-h-dvh bg-bg-primary text-text-primary"
        style={
          {
            "--dashboard-sidebar-width-desktop": `${sidebarWidthPx}px`,
          } as CSSProperties
        }
      >
        <DashboardSidebar
          collapsed={sidebarCollapsed}
          animateTransition={animateSidebar}
          onToggleCollapse={toggleSidebar}
          shootsToday={shootsToday}
        />

        <div className="flex-1 min-w-0 flex flex-col min-h-dvh">
          <DashboardTopbar />
          <MobileTopBar />
          {FEATURES.todayShootsReminder ? (
            <DashboardTodayReminder initialEvents={todayEvents} />
          ) : null}
          <div className="flex-1 min-w-0 flex flex-col">
            <PrivacyRouteGate>{children}</PrivacyRouteGate>
          </div>
        </div>
      </div>

      <MobileBottomNav shootsToday={shootsToday} />
      {paletteRequested ? <CommandPalette defaultOpen /> : null}
      <OfflineBanner />
    </RouteHeaderProvider>
  );
}
