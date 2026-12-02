import { FEATURES } from "@/lib/features";
import type { MobilePrimaryTabId } from "@/lib/nav";

export type NavItemId =
  | "home"
  | "projects"
  | "calendar"
  | "clients"
  | "quotations"
  | "invoices"
  | "pricing"
  | "finance"
  | "settings";

export type NavItemConfig = {
  id: NavItemId;
  label: string;
  href: string;
  showCalendarBell?: boolean;
};

export type SidebarNavGroup = {
  id: string;
  label: string;
  items: NavItemConfig[];
};

export type MobilePrimaryTabConfig = {
  id: MobilePrimaryTabId;
  label: string;
  href?: string;
  showCalendarBell?: boolean;
};

export function getSidebarNavGroups(): SidebarNavGroup[] {
  const workspaceItems: NavItemConfig[] = [
    { id: "home", label: "Home", href: "/dashboard" },
    ...(FEATURES.projectsGrid || FEATURES.projectPipeline
      ? [{ id: "projects" as const, label: "Projects", href: "/dashboard/galleries" }]
      : []),
    ...(FEATURES.calendar
      ? [
          {
            id: "calendar" as const,
            label: "Schedule",
            href: "/dashboard/calendar",
            showCalendarBell: true,
          },
        ]
      : []),
    ...(FEATURES.clients
      ? [{ id: "clients" as const, label: "Clients", href: "/dashboard/clients" }]
      : []),
  ];

  const salesItems: NavItemConfig[] = [
    ...(FEATURES.quotations
      ? [
          {
            id: "quotations" as const,
            label: "Quotations",
            href: "/dashboard/quotations",
          },
        ]
      : []),
    ...(FEATURES.invoices
      ? [
          {
            id: "invoices" as const,
            label: "Invoices",
            href: "/dashboard/invoices",
          },
        ]
      : []),
    ...(FEATURES.pricing
      ? [
          {
            id: "pricing" as const,
            label: "Pricing",
            href: "/dashboard/pricing",
          },
        ]
      : []),
  ];

  const financeItems: NavItemConfig[] = FEATURES.finance
    ? [{ id: "finance", label: "Finance", href: "/dashboard/finance" }]
    : [];

  return [
    { id: "workspace", label: "Workspace", items: workspaceItems },
    { id: "sales", label: "Sales & Billing", items: salesItems },
    { id: "finance", label: "Finance", items: financeItems },
  ].filter((group) => group.items.length > 0);
}

export function getMobilePrimaryTabs(): MobilePrimaryTabConfig[] {
  const tabs: MobilePrimaryTabConfig[] = [
    { id: "home", label: "Home", href: "/dashboard" },
    ...(FEATURES.quotations
      ? [{ id: "quotes" as const, label: "Quotes", href: "/dashboard/quotations" }]
      : []),
    ...(FEATURES.calendar
      ? [
          {
            id: "schedule" as const,
            label: "Schedule",
            href: "/dashboard/calendar",
            showCalendarBell: true,
          },
        ]
      : []),
    ...(FEATURES.projectsGrid || FEATURES.projectPipeline
      ? [{ id: "projects" as const, label: "Projects", href: "/dashboard/galleries" }]
      : []),
    { id: "more", label: "More" },
  ];

  return tabs;
}

export function getMobileMoreItems(): NavItemConfig[] {
  const items: NavItemConfig[] = [
    ...(FEATURES.invoices
      ? [{ id: "invoices" as const, label: "Invoices", href: "/dashboard/invoices" }]
      : []),
    ...(FEATURES.pricing
      ? [{ id: "pricing" as const, label: "Pricing", href: "/dashboard/pricing" }]
      : []),
    ...(FEATURES.clients
      ? [{ id: "clients" as const, label: "Clients", href: "/dashboard/clients" }]
      : []),
    ...(FEATURES.finance
      ? [{ id: "finance" as const, label: "Finance", href: "/dashboard/finance" }]
      : []),
    ...(FEATURES.settings
      ? [{ id: "settings" as const, label: "Settings", href: "/dashboard/settings" }]
      : []),
  ];

  return items;
}

/** Legacy helper preserved for compatibility. */
export function getDashboardNavItems(): NavItemConfig[] {
  return [
    ...getSidebarNavGroups().flatMap((group) => group.items),
    ...(FEATURES.settings
      ? [{ id: "settings" as const, label: "Settings", href: "/dashboard/settings" }]
      : []),
  ];
}

export const PORTFOLIO_URL = "https://muhammad-hadid.com";
