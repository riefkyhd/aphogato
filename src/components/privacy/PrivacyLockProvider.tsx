"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext } from "react";
import { PinModal } from "@/components/privacy/PinModal";
import {
  usePrivacyLock,
  type PrivacyLockState,
} from "@/hooks/usePrivacyLock";

const PrivacyLockContext = createContext<PrivacyLockState | null>(null);

export function PrivacyLockProvider({
  children,
  initialPinEnabled,
  initialSessionUnlocked,
}: {
  children: React.ReactNode;
  initialPinEnabled?: boolean;
  initialSessionUnlocked?: boolean;
}) {
  const pathname = usePathname();
  const { state, modal } = usePrivacyLock(
    initialPinEnabled,
    initialSessionUnlocked,
    pathname
  );

  return (
    <PrivacyLockContext.Provider value={state}>
      {children}
      {modal.open ? (
        <PinModal
          open={modal.open}
          title={modal.title}
          description={modal.description}
          error={modal.error}
          loading={modal.loading}
          onClose={modal.onClose}
          onSubmit={modal.onSubmit}
        />
      ) : null}
    </PrivacyLockContext.Provider>
  );
}

export function usePrivacyLockContext(): PrivacyLockState {
  const ctx = useContext(PrivacyLockContext);
  if (!ctx) {
    throw new Error("usePrivacyLockContext must be used within PrivacyLockProvider");
  }
  return ctx;
}
