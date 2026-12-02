"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FEATURES } from "@/lib/features";
import { cn } from "@/lib/utils";

const TABS = [
  {
    label: "Overview & Ledger",
    href: "/dashboard/finance",
    enabled: () => FEATURES.finance,
    exact: true,
  },
  {
    label: "Quotations",
    href: "/dashboard/quotations",
    enabled: () => FEATURES.quotations,
    exact: false,
  },
  {
    label: "Invoices",
    href: "/dashboard/invoices",
    enabled: () => FEATURES.invoices,
    exact: false,
  },
  {
    label: "Price List",
    href: "/dashboard/pricing",
    enabled: () => FEATURES.pricing,
    exact: false,
  },
] as const;

export function SalesSectionNav({ className }: { className?: string }) {
  const pathname = usePathname();
  const visible = TABS.filter((tab) => tab.enabled());

  if (visible.length <= 1) return null;

  return (
    <nav
      className={cn(
        "lg:hidden -mx-4 px-4 sm:-mx-6 sm:px-6 flex items-center gap-5 border-b border-border overflow-x-auto no-scrollbar",
        className
      )}
      aria-label="Finance and sales section"
    >
      {visible.map((tab) => {
        const active = tab.exact
          ? pathname === tab.href
          : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex items-center min-h-[44px] py-2.5 text-[11px] uppercase tracking-label whitespace-nowrap border-b-2 -mb-px transition-all active:scale-[0.98] shrink-0",
              active
                ? "border-text-primary text-text-primary font-medium"
                : "border-transparent text-text-muted hover:text-text-primary"
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
