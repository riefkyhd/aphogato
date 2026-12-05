"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useUserPreferencesContext } from "@/components/preferences/UserPreferencesProvider";
import {
  clearSessionUnlock,
  readSessionUnlock,
  writeSessionUnlock,
} from "@/lib/privacy/session";

type PrivacySettings = { pinEnabled: boolean };

export function usePrivacyLock(
  initialPinEnabled?: boolean,
  pathname?: string | null
) {
  const { preferences, loaded: prefsLoaded, updatePreferences } =
    useUserPreferencesContext();
  const hasInitialPin = initialPinEnabled !== undefined;
  const [pinEnabled, setPinEnabled] = useState(initialPinEnabled ?? false);
  const [settingsLoaded, setSettingsLoaded] = useState(hasInitialPin);
  const [sessionUnlocked, setSessionUnlocked] = useState(false);
  const [moneyVisible, setMoneyVisible] = useState(false);
  const moneyVisibleHydrated = useRef(false);
  const moneyVisibleSaveId = useRef(0);
  const [pinModalOpen, setPinModalOpen] = useState(false);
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
    setSessionUnlocked(readSessionUnlock());
    if (!hasInitialPin) {
      void refreshSettings();
    }
  }, [hasInitialPin, refreshSettings]);

  useEffect(() => {
    if (!prefsLoaded || moneyVisibleHydrated.current) return;
    moneyVisibleHydrated.current = true;
    setMoneyVisible(preferences.moneyVisibleByDefault);
  }, [prefsLoaded, preferences.moneyVisibleByDefault]);

  useEffect(() => {
    if (!pinEnabled) return;
    const id = window.setInterval(() => {
      const valid = readSessionUnlock();
      setSessionUnlocked(valid);
    }, 60_000);
    return () => window.clearInterval(id);
  }, [pinEnabled]);

  const isLocked = pinEnabled && !sessionUnlocked;

  const closePinModal = useCallback(() => {
    if (verifyingRef.current) return;
    setPinModalOpen(false);
    setPinError(null);
    pendingActionRef.current = null;
    modalOpenedPathRef.current = null;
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
      setPinModalOpen(false);
      setPinError(null);
      modalOpenedPathRef.current = null;
      return true;
    } catch {
      setPinError("Failed to verify PIN");
      return false;
    } finally {
      verifyingRef.current = false;
      setVerifying(false);
    }
  }, []);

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
    if (!pinModalOpen) return;
    const currentPath = pathname ?? null;
    if (modalOpenedPathRef.current !== currentPath) {
      verifyingRef.current = false;
      setVerifying(false);
      setPinModalOpen(false);
      setPinError(null);
      pendingActionRef.current = null;
      modalOpenedPathRef.current = null;
    }
  }, [pathname, pinModalOpen]);

  const toggleMoneyVisible = useCallback(() => {
    moneyVisibleHydrated.current = true;
    setMoneyVisible((prev) => {
      const next = !prev;
      const saveId = ++moneyVisibleSaveId.current;
      void updatePreferences({ moneyVisibleByDefault: next }).catch(() => {
        if (saveId === moneyVisibleSaveId.current) {
          setMoneyVisible(prev);
        }
      });
      return next;
    });
  }, [updatePreferences]);

  const lockSession = useCallback(() => {
    clearSessionUnlock();
    setSessionUnlocked(false);
  }, []);

  const state = useMemo(
    () => ({
      pinEnabled,
      settingsLoaded,
      isLocked,
      sessionUnlocked,
      moneyVisible,
      pinModalOpen,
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
      pinModalOpen,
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
      open: pinModalOpen,
      title: pinModalTitle,
      description: pinModalDescription,
      error: pinError,
      loading: verifying,
      onClose: closePinModal,
      onSubmit: handlePinSubmit,
    },
  };
}

export type PrivacyLockState = ReturnType<typeof usePrivacyLock>["state"];
