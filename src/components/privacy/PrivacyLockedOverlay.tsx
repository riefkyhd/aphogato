"use client";

import { Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { startRouteProgress } from "@/components/layout/RouteHeaderContext";
import { usePrivacyLockContext } from "@/components/privacy/PrivacyLockProvider";
import { Button } from "@/components/ui/Button";
import { FormActions } from "@/components/ui/FormActions";

/**
 * Shared workspace-scoped overlay bounds so both the locked card and PinModal
 * stay centered inside the content pane without obstructing navigation chrome.
 */
export const WORKSPACE_LOCK_OVERLAY_CLASS =
  "fixed inset-x-0 top-14 bottom-[calc(var(--mobile-nav-height,3.5rem)+env(safe-area-inset-bottom))] lg:bottom-0 lg:left-[var(--dashboard-sidebar-width-desktop,240px)] flex items-center justify-center p-6 pt-6 pb-6";

export function PrivacyLockedOverlay({
  titleId,
  title,
  description,
  unlockTitle,
  unlockDescription,
}: {
  titleId: string;
  title: string;
  description: string;
  unlockTitle: string;
  unlockDescription: string;
}) {
  const router = useRouter();
  const { isLocked, pinModalOpen, requestUnlock } = usePrivacyLockContext();

  // Hide this card while PinModal is open so two modals never stack on screen.
  if (!isLocked || pinModalOpen) return null;

  return (
    <div
      className={`${WORKSPACE_LOCK_OVERLAY_CLASS} z-[35]`}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        className="absolute inset-0 bg-bg-primary/80 backdrop-blur-sm"
        aria-hidden
      />
      <div className="relative max-w-sm w-full border border-border bg-bg-elevated p-5 sm:p-6 text-center shadow-lg">
        <Lock className="h-8 w-8 mx-auto text-text-muted mb-4" aria-hidden />
        <h2
          id={titleId}
          className="text-lg font-light tracking-[0.05em] uppercase"
        >
          {title}
        </h2>
        <p className="mt-2 text-[13px] text-text-secondary">{description}</p>
        <FormActions className="mt-5 flex-col sm:flex-row sm:[&_button]:flex-1">
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={() => {
              startRouteProgress();
              router.push("/dashboard");
            }}
          >
            Back to Home
          </Button>
          <Button
            type="button"
            className="w-full"
            onClick={() =>
              requestUnlock({
                title: unlockTitle,
                description: unlockDescription,
              })
            }
          >
            Enter PIN
          </Button>
        </FormActions>
      </div>
    </div>
  );
}
