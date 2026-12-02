"use client";

import { Lock } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { usePrivacyLockContext } from "@/components/privacy/PrivacyLockProvider";
import { FEATURES } from "@/lib/features";
import { financeIsActive } from "@/lib/nav";
import { cn } from "@/lib/utils";

export function PrivacyFinanceLink({
  label = "Finance",
  icon,
  collapsed = false,
  className,
  onClick,
  onActiveTap,
}: {
  label?: string;
  icon?: React.ReactNode;
  collapsed?: boolean;
  className?: string;
  onClick?: () => void;
  onActiveTap?: () => void;
}) {
  const pathname = usePathname();
  const href = "/dashboard/finance";
  const { pinEnabled, isLocked, settingsLoaded } = usePrivacyLockContext();

  if (!FEATURES.finance) return null;

  const active = financeIsActive(pathname);
  const showLocked = settingsLoaded && pinEnabled && isLocked;

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      aria-label={showLocked ? `${label} (locked)` : label}
      className={cn(
        "relative flex items-center gap-2.5 text-[12px] tracking-[0.02em] transition-colors",
        active
          ? "text-text-primary"
          : "text-text-secondary hover:text-text-primary",
        className
      )}
      onClick={() => {
        onClick?.();
        if (financeIsActive(pathname)) onActiveTap?.();
      }}
    >
      {icon ? (
        <span className="shrink-0 inline-flex items-center justify-center">
          {icon}
        </span>
      ) : null}
      {!collapsed ? <span className="truncate flex-1">{label}</span> : null}
      {showLocked ? (
        <Lock
          className={cn(
            "h-3.5 w-3.5 shrink-0 opacity-70",
            collapsed && "absolute right-1.5 top-1.5 h-2.5 w-2.5"
          )}
          aria-hidden
        />
      ) : null}
      {showLocked ? <span className="sr-only">(locked)</span> : null}
    </Link>
  );
}
