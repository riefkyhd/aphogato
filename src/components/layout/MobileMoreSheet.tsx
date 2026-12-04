"use client";

import { ChevronRight, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { NavItemIcon } from "@/components/layout/NavIcons";
import { PrivacyFinanceLink } from "@/components/privacy/PrivacyFinanceLink";
import { SignOutButton } from "@/components/SignOutButton";
import { useBodyScrollLock } from "@/lib/hooks/useBodyScrollLock";
import { useFocusTrap } from "@/lib/hooks/useFocusTrap";
import { navIsActive } from "@/lib/nav";
import { getMobileMoreItems } from "@/lib/navConfig";
import { cn } from "@/lib/utils";

export function MobileMoreSheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const initialPathnameRef = useRef(pathname);
  const items = getMobileMoreItems();
  const panelRef = useRef<HTMLDivElement>(null);

  useBodyScrollLock(open);
  useFocusTrap(panelRef, open, onClose);

  // Auto-close whenever navigation completes (skip initial mount)
  useEffect(() => {
    if (pathname === initialPathnameRef.current) return;
    initialPathnameRef.current = pathname;
    onClose();
  }, [pathname, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 lg:hidden print:hidden flex flex-col justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mobile-more-sheet-title"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close navigation menu"
        onClick={onClose}
        className="absolute inset-0 bg-black/75 backdrop-blur-[2px]"
      />

      {/* Drawer Panel */}
      <div
        ref={panelRef}
        className="relative z-10 w-full max-h-[90dvh] overflow-y-auto border-t border-border bg-bg-elevated shadow-2xl pb-[calc(env(safe-area-inset-bottom)+1rem)]"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-border bg-bg-secondary">
          <h2
            id="mobile-more-sheet-title"
            className="text-[11px] uppercase tracking-label text-text-muted font-medium"
          >
            Workspace & Tools
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="inline-flex h-11 w-11 items-center justify-center text-text-muted hover:text-text-primary transition-colors -mr-2"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <nav aria-label="Additional navigation" className="divide-y divide-border/70">
          {items.map((item) => {
            const active = navIsActive(pathname, item.href);

            if (item.id === "finance") {
              return (
                <div key={item.id}>
                  <PrivacyFinanceLink
                    label={item.label}
                    icon={<NavItemIcon id="finance" />}
                    onClick={onClose}
                    onActiveTap={onClose}
                    className={cn(
                      "w-full gap-3 min-h-[52px] px-5 py-3 text-[13px] uppercase tracking-label",
                      active && "bg-bg-primary/60 text-text-primary font-medium"
                    )}
                  />
                </div>
              );
            }

            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={onClose}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center justify-between gap-3 min-h-[52px] px-5 py-3 text-[13px] uppercase tracking-label transition-colors",
                  active
                    ? "bg-bg-primary/60 text-text-primary font-medium"
                    : "text-text-secondary hover:text-text-primary"
                )}
              >
                <span className="inline-flex items-center gap-3">
                  <NavItemIcon id={item.id} />
                  <span>{item.label}</span>
                </span>
                <ChevronRight
                  className="h-4 w-4 text-text-muted shrink-0"
                  aria-hidden
                />
              </Link>
            );
          })}

          <div className="px-5 py-2">
            <SignOutButton
              showIcon
              onClick={onClose}
              className="w-full min-h-[48px] justify-start gap-3 text-[13px]"
            />
          </div>
        </nav>
      </div>
    </div>
  );
}
