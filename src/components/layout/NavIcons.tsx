"use client";

import {
  Calendar,
  FileText,
  Images,
  LayoutDashboard,
  MoreHorizontal,
  Receipt,
  Settings,
  Tag,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { MobilePrimaryTabId } from "@/lib/nav";
import type { NavItemId } from "@/lib/navConfig";
import { cn } from "@/lib/utils";

const NAV_ICON_MAP: Record<NavItemId, LucideIcon> = {
  home: LayoutDashboard,
  projects: Images,
  calendar: Calendar,
  clients: Users,
  quotations: FileText,
  invoices: Receipt,
  pricing: Tag,
  finance: Wallet,
  settings: Settings,
};

const MOBILE_TAB_ICON_MAP: Record<MobilePrimaryTabId, LucideIcon> = {
  home: LayoutDashboard,
  quotes: FileText,
  schedule: Calendar,
  projects: Images,
  more: MoreHorizontal,
};

export function NavItemIcon({
  id,
  className,
}: {
  id: NavItemId;
  className?: string;
}) {
  const Icon = NAV_ICON_MAP[id] ?? LayoutDashboard;
  return (
    <Icon
      className={cn("h-4 w-4 shrink-0", className)}
      strokeWidth={1.75}
      aria-hidden
    />
  );
}

export function MobileTabIcon({
  id,
  className,
}: {
  id: MobilePrimaryTabId;
  className?: string;
}) {
  const Icon = MOBILE_TAB_ICON_MAP[id] ?? LayoutDashboard;
  return (
    <Icon
      className={cn("h-5 w-5 shrink-0", className)}
      strokeWidth={1.75}
      aria-hidden
    />
  );
}
