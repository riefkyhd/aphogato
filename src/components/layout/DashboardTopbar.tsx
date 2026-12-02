"use client";

import { ChevronRight, Lock, LockOpen, Plus, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment } from "react";
import {
  triggerCommandPalette,
  useRouteHeaderContext,
} from "@/components/layout/RouteHeaderContext";
import { usePrivacyLockContext } from "@/components/privacy/PrivacyLockProvider";
import { Tooltip } from "@/components/ui/Tooltip";
import { FEATURES } from "@/lib/features";
import { getDashboardBreadcrumbs } from "@/lib/nav";

export function DashboardTopbar() {
  const pathname = usePathname();
  const { meta } = useRouteHeaderContext();
  const breadcrumbs = getDashboardBreadcrumbs(pathname, meta);
  const {
    pinEnabled,
    isLocked,
    settingsLoaded,
    requestUnlock,
    lockSession,
  } = usePrivacyLockContext();

  return (
    <header className="hidden lg:flex print:hidden sticky top-0 z-40 h-14 shrink-0 items-center justify-between gap-4 border-b border-border bg-bg-primary/95 backdrop-blur px-6 xl:px-8">
      {/* Left: Dynamic Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="min-w-0 flex items-center gap-1.5 text-[12px]">
        {breadcrumbs.map((crumb, idx) => {
          const isLast = idx === breadcrumbs.length - 1;
          return (
            <Fragment key={`${crumb.label}-${idx}`}>
              {idx > 0 ? (
                <ChevronRight
                  className="h-3.5 w-3.5 text-text-muted shrink-0"
                  aria-hidden
                />
              ) : null}
              {crumb.href && !isLast ? (
                <Link
                  href={crumb.href}
                  className="text-text-muted hover:text-text-primary transition-colors truncate"
                >
                  {crumb.label}
                </Link>
              ) : (
                <span
                  aria-current={isLast ? "page" : undefined}
                  className={
                    isLast
                      ? "text-text-primary font-medium truncate max-w-[320px]"
                      : "text-text-muted truncate"
                  }
                >
                  {crumb.label}
                </span>
              )}
            </Fragment>
          );
        })}
      </nav>

      {/* Right: Search Trigger, Privacy Lock Toggle, Primary CTA */}
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={triggerCommandPalette}
          className="inline-flex h-9 items-center gap-2.5 border border-border bg-bg-secondary px-3 text-[12px] text-text-muted hover:text-text-primary hover:border-border-hover transition-colors rounded-[2px] min-w-[200px] justify-between"
          aria-label="Open search and command palette"
        >
          <span className="inline-flex items-center gap-2">
            <Search className="h-3.5 w-3.5" aria-hidden />
            <span>Search…</span>
          </span>
          <kbd className="text-[10px] uppercase tracking-label border border-border bg-bg-primary px-1.5 py-0.5 text-text-muted">
            ⌘K
          </kbd>
        </button>

        {settingsLoaded && pinEnabled ? (
          <Tooltip
            label={isLocked ? "Unlock privacy PIN" : "Lock session now"}
          >
            <button
              type="button"
              onClick={() => {
                if (isLocked) {
                  requestUnlock({
                    title: "Unlock studio privacy",
                    description:
                      "Enter your privacy PIN to view finance and protected amounts.",
                  });
                } else {
                  lockSession();
                }
              }}
              aria-label={isLocked ? "Unlock privacy PIN" : "Lock privacy session"}
              className="inline-flex h-9 items-center gap-1.5 border border-border bg-bg-secondary px-2.5 text-[11px] uppercase tracking-label text-text-secondary hover:text-text-primary hover:border-border-hover transition-colors rounded-[2px]"
            >
              {isLocked ? (
                <>
                  <Lock className="h-3.5 w-3.5 text-status-editing" aria-hidden />
                  <span>Locked</span>
                </>
              ) : (
                <>
                  <LockOpen className="h-3.5 w-3.5 text-status-delivered" aria-hidden />
                  <span>Unlocked</span>
                </>
              )}
            </button>
          </Tooltip>
        ) : null}

        {FEATURES.quotations ? (
          <Link
            href="/dashboard/quotations"
            className="btn-primary !h-9 !min-h-0 !px-3.5 !py-0 !text-[11px] inline-flex items-center gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden />
            <span>New Quote</span>
          </Link>
        ) : null}
      </div>
    </header>
  );
}
