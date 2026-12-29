"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useUserPreferencesContext } from "@/components/preferences/UserPreferencesProvider";
import { matchProtectedPrivacyRoute } from "@/lib/privacy/protectedRoutes";
import {
  clearSessionUnlock,
  readSessionUnlock,
  writeSessionUnlock,
} from "@/lib/privacy/session";

type PrivacySettings = { pinEnabled: boolean };

export function usePrivacyLock(
  initialPinEnabled?: boolean,
  initialSessionUnlocked?: boolean,
  pathname?: string | null
) {
  const router = useRouter();
  const { preferences, loaded: prefsLoaded } = useUserPreferencesContext();
  const hasInitialPin = initialPinEnabled !== undefined;
  const hasInitialSession = initialSessionUnlocked !== undefined;

  const [pinEnabled, setPinEnabled] = useState(initialPinEnabled ?? false);
  const [settingsLoaded, setSettingsLoaded] = useState(hasInitialPin);
  const [sessionUnlocked, setSessionUnlocked] = useState(
    initialSessionUnlocked ?? false
  );
  const [moneyVisible, setMoneyVisible] = useState(false);
  const moneyVisibleHydrated = useRef(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [dismissedAutoModalPath, setDismissedAutoModalPath] = useState<
    string | null
  >(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const verifyingRef = useRef(false);
  const pendingActionRef = useRef<(() => void) | null>(null);
  const pathnameRef = useRef(pathname ?? null);
  pathnameRef.current = pathname ?? null;
  const modalOpenedPathRef = useRef<string | null>(null);
  const [pinModalTitle, setPinModalTitle] = useState("Enter PIN");
  const [pinModalDescription, setPinModalDescription] = useState(
    "Enter your privacy PIN to continue."
  );

  const refreshSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/settings/privacy");
      const json = (await res.json()) as PrivacySettings & { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to load privacy settings");
      setPinEnabled(Boolean(json.pinEnabled));
    } catch {
      setPinEnabled(false);
    } finally {
      setSettingsLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (hasInitialSession) {
      if (initialSessionUnlocked) {
        writeSessionUnlock();
      } else {
        clearSessionUnlock();
      }
    } else {
      setSessionUnlocked(readSessionUnlock());
    }
    if (!hasInitialPin) {
      void refreshSettings();
    }
  }, [hasInitialPin, hasInitialSession, initialSessionUnlocked, refreshSettings]);

  useEffect(() => {
    if (!prefsLoaded || moneyVisibleHydrated.current) return;
    moneyVisibleHydrated.current = true;
    setMoneyVisible(pinEnabled ? false : preferences.moneyVisibleByDefault);
  }, [prefsLoaded, preferences.moneyVisibleByDefault, pinEnabled]);

  useEffect(() => {
    if (!pinEnabled) return;
    const id = window.setInterval(() => {
      const valid = readSessionUnlock();
      setSessionUnlocked(valid);
      if (!valid) {
        setMoneyVisible(false);
      }
    }, 60_000);
    return () => window.clearInterval(id);
  }, [pinEnabled]);

  const isLocked = pinEnabled && !sessionUnlocked;

  const protectedRoute = useMemo(
    () => matchProtectedPrivacyRoute(pathname),
    [pathname]
  );

  // Immediately prompt with PinModal on auto-prompt routes (Quotations, Invoices)
  // on frame 0 — zero useEffect delay and zero intermediate locked card flash.
  const autoPromptOpen = Boolean(
    isLocked &&
      protectedRoute?.autoOpenModal &&
      dismissedAutoModalPath !== pathname
  );

  const effectivePinModalOpen = pinModalOpen || autoPromptOpen;
  const effectiveModalTitle =
    pinModalOpen || !autoPromptOpen
      ? pinModalTitle
      : protectedRoute?.unlockTitle ?? "Enter PIN";
  const effectiveModalDescription =
    pinModalOpen || !autoPromptOpen
      ? pinModalDescription
      : protectedRoute?.unlockDescription ??
        "Enter your privacy PIN to continue.";

  const closePinModal = useCallback(() => {
    if (verifyingRef.current) return;
    setPinModalOpen(false);
    setPinError(null);
    pendingActionRef.current = null;
    modalOpenedPathRef.current = null;
    if (pathnameRef.current) {
      setDismissedAutoModalPath(pathnameRef.current);
    }
  }, []);

  const verifyPin = useCallback(async (pin: string) => {
    verifyingRef.current = true;
    setVerifying(true);
    setPinError(null);
    try {
      const res = await fetch("/api/settings/privacy/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setPinError(json.error ?? "Incorrect PIN");
        return false;
      }
      writeSessionUnlock();
      setSessionUnlocked(true);
      setDismissedAutoModalPath(null);
      moneyVisibleHydrated.current = true;
      setMoneyVisible(false);
      setPinModalOpen(false);
      setPinError(null);
      modalOpenedPathRef.current = null;
      // Re-run active Server Component with the new signed HttpOnly cookie so
      // server-gated routes hydrate their real data cleanly.
      router.refresh();
      return true;
    } catch {
      setPinError("Failed to verify PIN");
      return false;
    } finally {
      verifyingRef.current = false;
      setVerifying(false);
    }
  }, [router]);

  const requestUnlock = useCallback(
    (opts?: { title?: string; description?: string }) => {
      setPinModalTitle(opts?.title ?? "Unlock finance");
      setPinModalDescription(
        opts?.description ??
          "Enter your privacy PIN to view finance and perform sensitive actions."
      );
      setPinError(null);
      pendingActionRef.current = null;
      modalOpenedPathRef.current = pathnameRef.current;
      setPinModalOpen(true);
    },
    []
  );

  const handlePinSubmit = useCallback(
    async (pin: string) => {
      const ok = await verifyPin(pin);
      if (ok && pendingActionRef.current) {
        const action = pendingActionRef.current;
        pendingActionRef.current = null;
        action();
      }
    },
    [verifyPin]
  );

  const guardSensitiveAction = useCallback(
    (
      action: () => void,
      opts?: { title?: string; description?: string }
    ) => {
      if (!pinEnabled || sessionUnlocked) {
        action();
        return;
      }
      setPinModalTitle(opts?.title ?? "Confirm with PIN");
      setPinModalDescription(
        opts?.description ?? "Enter your privacy PIN to continue with this action."
      );
      setPinError(null);
      pendingActionRef.current = action;
      modalOpenedPathRef.current = pathnameRef.current;
      setPinModalOpen(true);
    },
    [pinEnabled, sessionUnlocked]
  );

  useEffect(() => {
    const currentPath = pathname ?? null;
    if (dismissedAutoModalPath && dismissedAutoModalPath !== currentPath) {
      setDismissedAutoModalPath(null);
    }
    if (!pinModalOpen) return;
    if (modalOpenedPathRef.current !== currentPath) {
      verifyingRef.current = false;
      setVerifying(false);
      setPinModalOpen(false);
      setPinError(null);
      pendingActionRef.current = null;
      modalOpenedPathRef.current = null;
    }
  }, [pathname, pinModalOpen, dismissedAutoModalPath]);

  const toggleMoneyVisible = useCallback(() => {
    moneyVisibleHydrated.current = true;
    setMoneyVisible((prev) => !prev);
  }, []);

  const lockSession = useCallback(() => {
    clearSessionUnlock();
    setSessionUnlocked(false);
    setMoneyVisible(false);
    setDismissedAutoModalPath(null);
    void fetch("/api/settings/privacy/lock", {
      method: "POST",
      keepalive: true,
    }).catch(() => {
      // Ignore network error during navigation
    });
  }, []);

  const state = useMemo(
    () => ({
      pinEnabled,
      settingsLoaded,
      isLocked,
      sessionUnlocked,
      moneyVisible,
      pinModalOpen: effectivePinModalOpen,
      refreshSettings,
      requestUnlock,
      guardSensitiveAction,
      toggleMoneyVisible,
      lockSession,
    }),
    [
      pinEnabled,
      settingsLoaded,
      isLocked,
      sessionUnlocked,
      moneyVisible,
      effectivePinModalOpen,
      refreshSettings,
      requestUnlock,
      guardSensitiveAction,
      toggleMoneyVisible,
      lockSession,
    ]
  );

  return {
    state,
    modal: {
      open: effectivePinModalOpen,
      title: effectiveModalTitle,
      description: effectiveModalDescription,
      error: pinError,
      loading: verifying,
      onClose: closePinModal,
      onSubmit: handlePinSubmit,
    },
  };
}

export type PrivacyLockState = ReturnType<typeof usePrivacyLock>["state"];
