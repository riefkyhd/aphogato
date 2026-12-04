"use client";

import dynamic from "next/dynamic";
import { Bell } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useState } from "react";
import { MobileTabIcon } from "@/components/layout/NavIcons";
import { FEATURES } from "@/lib/features";
import { mobileTabIsActive } from "@/lib/nav";
import { getMobilePrimaryTabs } from "@/lib/navConfig";
import { cn } from "@/lib/utils";

const MobileMoreSheet = dynamic(
  () =>
    import("@/components/layout/MobileMoreSheet").then(
      (m) => m.MobileMoreSheet
    ),
  { ssr: false }
);

export function MobileBottomNav({
  shootsToday = 0,
}: {
  shootsToday?: number;
}) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const tabs = getMobilePrimaryTabs();

  const closeMore = useCallback(() => setMoreOpen(false), []);

  return (
    <>
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden print:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border bg-bg-primary/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
      >
        <div
          className="grid h-14 items-stretch"
          style={{
            gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))`,
          }}
        >
          {tabs.map((tab) => {
            const active =
              tab.id === "more"
                ? moreOpen || mobileTabIsActive(pathname, "more")
                : mobileTabIsActive(pathname, tab.id);

            const showBell =
              tab.showCalendarBell &&
              FEATURES.todayShootsReminder &&
              shootsToday > 0;

            const cellClass = cn(
              "relative flex flex-col items-center justify-center gap-1 min-h-[44px] min-w-[44px] px-1 transition-all active:scale-[0.95] select-none",
              active
                ? "text-text-primary"
                : "text-text-muted hover:text-text-secondary"
            );

            const activeIndicator = active ? (
              <span
                className="absolute top-0 left-3 right-3 h-[2px] bg-text-primary"
                aria-hidden
              />
            ) : null;

            const content = (
              <>
                {activeIndicator}
                <span className="relative inline-flex items-center justify-center">
                  <MobileTabIcon id={tab.id} />
                  {showBell ? (
                    <span
                      className="absolute -top-1 -right-2 inline-flex items-center text-status-editing"
                      aria-hidden
                    >
                      <Bell className="h-2.5 w-2.5" />
                    </span>
                  ) : null}
                </span>
                <span className="text-[10px] uppercase tracking-[0.06em] leading-none font-medium truncate max-w-full">
                  {tab.label}
                </span>
              </>
            );

            if (tab.id === "more" || !tab.href) {
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMoreOpen((v) => !v)}
                  aria-expanded={moreOpen}
                  aria-label="More navigation options"
                  className={cellClass}
                >
                  {content}
                </button>
              );
            }

            return (
              <Link
                key={tab.id}
                href={tab.href}
                onClick={closeMore}
                aria-current={active ? "page" : undefined}
                aria-label={
                  showBell
                    ? `${tab.label}, ${shootsToday} shoot${shootsToday === 1 ? "" : "s"} today`
                    : tab.label
                }
                className={cellClass}
              >
                {content}
              </Link>
            );
          })}
        </div>
      </nav>

      {moreOpen ? <MobileMoreSheet open={moreOpen} onClose={closeMore} /> : null}
    </>
  );
}
