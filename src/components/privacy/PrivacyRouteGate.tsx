"use client";

import { usePathname } from "next/navigation";
import { usePrivacyLockContext } from "@/components/privacy/PrivacyLockProvider";
import { PrivacyLockedOverlay } from "@/components/privacy/PrivacyLockedOverlay";
import { useBodyScrollLock } from "@/lib/hooks/useBodyScrollLock";
import { matchProtectedPrivacyRoute } from "@/lib/privacy/protectedRoutes";

/**
 * Top-level route gate mounted inside DashboardChrome above `{children}`.
 *
 * When a PIN-protected route (/dashboard/finance, /dashboard/quotations,
 * /dashboard/invoices) is locked, this gate completely withholds `{children}`
 * (including route `loading.tsx` skeletons and sensitive DOM) and renders an
 * opaque workspace shield + lock overlay / PinModal on the very first paint.
 */
export function PrivacyRouteGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isLocked } = usePrivacyLockContext();
  const protectedRoute = matchProtectedPrivacyRoute(pathname);
  const blocked = Boolean(isLocked && protectedRoute);

  useBodyScrollLock(blocked);

  if (blocked && protectedRoute) {
    return (
      <main
        className="flex-1 min-h-[calc(100dvh-3.5rem)] bg-bg-primary"
        data-testid="privacy-route-gate"
      >
        <PrivacyLockedOverlay
          titleId={protectedRoute.titleId}
          title={protectedRoute.title}
          description={protectedRoute.description}
          unlockTitle={protectedRoute.unlockTitle}
          unlockDescription={protectedRoute.unlockDescription}
        />
      </main>
    );
  }

  return <>{children}</>;
}
