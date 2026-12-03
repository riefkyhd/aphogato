"use client";

import { ArrowLeft, Lock, LockOpen, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/Logo";
import {
  triggerCommandPalette,
  useRouteHeaderContext,
} from "@/components/layout/RouteHeaderContext";
import { usePrivacyLockContext } from "@/components/privacy/PrivacyLockProvider";
import { getMobileTopbarContext } from "@/lib/nav";

export function MobileTopBar() {
  const pathname = usePathname();
  const { meta } = useRouteHeaderContext();
  const context = getMobileTopbarContext(pathname, meta);
  const {
    pinEnabled,
    isLocked,
    settingsLoaded,
    requestUnlock,
    lockSession,
  } = usePrivacyLockContext();

  return (
    <header className="lg:hidden print:hidden sticky top-0 z-40 h-14 shrink-0 border-b border-border bg-bg-primary/95 backdrop-blur px-3 flex items-center justify-between gap-2">
      {/* Left: Logo on tabs OR Back button + Title on detail pages */}
      <div className="min-w-0 flex items-center gap-2">
        {context.isDetail && context.backHref ? (
          <Link
            href={context.backHref}
            aria-label={`Back to ${context.backHref.includes("settings") ? "Settings" : "Projects"}`}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[2px] text-text-secondary hover:text-text-primary transition-colors -ml-1"
          >
            <ArrowLeft className="h-5 w-5" strokeWidth={1.75} aria-hidden />
          </Link>
        ) : (
          <Link
            href="/dashboard"
            aria-label="Aphogato Home"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center"
          >
            <Logo size="sm" priority />
          </Link>
        )}
        <span className="text-[13px] font-medium uppercase tracking-[0.06em] text-text-primary truncate">
          {context.title}
        </span>
      </div>

      {/* Right: Search & Privacy Lock Quick Toggle */}
      <div className="flex items-center gap-1 shrink-0">
        {settingsLoaded && pinEnabled ? (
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
            className="inline-flex h-11 w-11 items-center justify-center rounded-[2px] text-text-secondary hover:text-text-primary transition-colors"
          >
            {isLocked ? (
              <Lock className="h-4 w-4 text-status-editing" aria-hidden />
            ) : (
              <LockOpen className="h-4 w-4 text-status-delivered" aria-hidden />
            )}
          </button>
        ) : null}

        <button
          type="button"
          onClick={triggerCommandPalette}
          aria-label="Search or run command"
          className="inline-flex h-11 w-11 items-center justify-center rounded-[2px] text-text-secondary hover:text-text-primary transition-colors"
        >
          <Search className="h-4 w-4" strokeWidth={1.75} aria-hidden />
        </button>
      </div>
    </header>
  );
}
