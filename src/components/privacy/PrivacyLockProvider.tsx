"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { createContext, useContext } from "react";
import {
  usePrivacyLock,
  type PrivacyLockState,
} from "@/hooks/usePrivacyLock";

const PinModal = dynamic(
  () => import("@/components/privacy/PinModal").then((m) => m.PinModal),
  { ssr: false }
);

const PrivacyLockContext = createContext<PrivacyLockState | null>(null);

export function PrivacyLockProvider({
  children,
  initialPinEnabled,
}: {
  children: React.ReactNode;
  initialPinEnabled?: boolean;
}) {
  const pathname = usePathname();
  const { state, modal } = usePrivacyLock(initialPinEnabled, pathname);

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
