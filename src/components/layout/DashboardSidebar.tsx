"use client";

import { Bell, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/Logo";
import { NavItemIcon } from "@/components/layout/NavIcons";
import { PrivacyFinanceLink } from "@/components/privacy/PrivacyFinanceLink";
import { SignOutButton } from "@/components/SignOutButton";
import { Tooltip } from "@/components/ui/Tooltip";
import { FEATURES } from "@/lib/features";
import { navIsActive } from "@/lib/nav";
import { getSidebarNavGroups } from "@/lib/navConfig";
import { cn } from "@/lib/utils";

export const SIDEBAR_COLLAPSED_STORAGE_KEY = "aphogato-sidebar-collapsed";
export const SIDEBAR_EXPANDED_WIDTH = 240;
export const SIDEBAR_COLLAPSED_WIDTH = 64;

export function DashboardSidebar({
  collapsed,
  animateTransition,
  onToggleCollapse,
  shootsToday = 0,
}: {
  collapsed: boolean;
  animateTransition: boolean;
  onToggleCollapse: () => void;
  shootsToday?: number;
}) {
  const pathname = usePathname();
  const groups = getSidebarNavGroups();
  const settingsActive = navIsActive(pathname, "/dashboard/settings");

  const itemBaseClass = (active: boolean) =>
    cn(
      "group relative flex w-full items-center h-9 rounded-[2px] text-[12px] tracking-[0.02em] transition-all active:scale-[0.98]",
      collapsed ? "justify-center px-0" : "gap-2.5 px-2.5",
      active
        ? "bg-bg-elevated text-text-primary font-medium"
        : "text-text-secondary hover:text-text-primary hover:bg-bg-elevated/50"
    );

  const activeBar = (
    <span
      className="absolute left-0 top-1.5 bottom-1.5 w-[2px] bg-text-primary"
      aria-hidden
    />
  );

  const wrapTooltip = (label: string, node: React.ReactNode) => {
    if (!collapsed) return node;
    return (
      <Tooltip label={label} side="right" className="w-full">
        {node}
      </Tooltip>
    );
  };

  return (
    <aside
      aria-label="Dashboard navigation"
      style={{
        width: collapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_EXPANDED_WIDTH,
      }}
      className={cn(
        "hidden lg:flex lg:flex-col shrink-0 sticky top-0 h-dvh border-r border-border bg-bg-primary select-none print:hidden z-40",
        animateTransition && "transition-[width] duration-150 ease-out"
      )}
    >
      {/* Brand + Collapse Toggle */}
      <div
        className={cn(
          "h-14 flex items-center border-b border-border shrink-0",
          collapsed ? "justify-center px-2" : "justify-between px-4"
        )}
      >
        {!collapsed ? (
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2.5 min-w-0"
          >
            <Logo size="sm" priority />
            <span className="text-[11px] uppercase tracking-[0.18em] font-medium text-text-primary truncate">
              Aphogato
            </span>
          </Link>
        ) : null}

        <Tooltip
          label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[2px] text-text-muted hover:text-text-primary hover:bg-bg-elevated/60 transition-colors"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" strokeWidth={1.75} aria-hidden />
            ) : (
              <PanelLeftClose className="h-4 w-4" strokeWidth={1.75} aria-hidden />
            )}
          </button>
        </Tooltip>
      </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
        {groups.map((group, groupIdx) => (
          <div key={group.id}>
            {!collapsed ? (
              <p className="px-2.5 mb-1.5 text-[10px] uppercase tracking-[0.12em] text-text-muted">
                {group.label}
              </p>
            ) : groupIdx > 0 ? (
              <div className="mx-2 mb-2 border-t border-border/70" />
            ) : null}

            <ul className="space-y-0.5">
              {group.items.map((item) => {
                if (item.id === "finance") {
                  const financeActive = navIsActive(pathname, item.href);
                  const linkNode = (
                    <PrivacyFinanceLink
                      label={item.label}
                      collapsed={collapsed}
                      icon={<NavItemIcon id="finance" />}
                      className={cn(
                        itemBaseClass(financeActive),
                        "w-full"
                      )}
                    />
                  );
                  return (
                    <li key={item.id} className="relative">
                      {financeActive && !collapsed ? activeBar : null}
                      {wrapTooltip(item.label, linkNode)}
                    </li>
                  );
                }

                const active = navIsActive(pathname, item.href);
                const showBell =
                  item.showCalendarBell &&
                  FEATURES.todayShootsReminder &&
                  shootsToday > 0;

                const linkNode = (
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    aria-label={
                      showBell
                        ? `${item.label}, ${shootsToday} shoot${shootsToday === 1 ? "" : "s"} today`
                        : item.label
                    }
                    className={itemBaseClass(active)}
                  >
                    {active && !collapsed ? activeBar : null}
                    <NavItemIcon id={item.id} />
                    {!collapsed ? (
                      <span className="truncate flex-1">{item.label}</span>
                    ) : null}
                    {showBell ? (
                      <span
                        className={cn(
                          "inline-flex items-center text-status-editing",
                          collapsed &&
                            "absolute right-1.5 top-1.5"
                        )}
                      >
                        <Bell className="h-3 w-3" aria-hidden />
                        <span className="sr-only">
                          {shootsToday} shoot{shootsToday === 1 ? "" : "s"} today
                        </span>
                      </span>
                    ) : null}
                  </Link>
                );

                return (
                  <li key={item.id}>
                    {wrapTooltip(item.label, linkNode)}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Pinned Footer: Settings & Sign Out */}
      <div className="border-t border-border p-2.5 space-y-1 shrink-0">
        {FEATURES.settings ? (
          <div>
            {wrapTooltip(
              "Settings",
              <Link
                href="/dashboard/settings"
                aria-current={settingsActive ? "page" : undefined}
                aria-label="Settings"
                className={itemBaseClass(settingsActive)}
              >
                {settingsActive && !collapsed ? activeBar : null}
                <NavItemIcon id="settings" />
                {!collapsed ? <span className="truncate">Settings</span> : null}
              </Link>
            )}
          </div>
        ) : null}

        <div>
          {wrapTooltip(
            "Sign out",
            <SignOutButton
              collapsed={collapsed}
              showIcon
              className={cn(
                "w-full h-9 rounded-[2px] text-[12px] tracking-[0.02em] normal-case",
                collapsed ? "justify-center px-0" : "px-2.5"
              )}
            />
          )}
        </div>
      </div>
    </aside>
  );
}
