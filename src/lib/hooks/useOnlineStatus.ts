"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const OFFLINE_DEBOUNCE_MS = 1500;
const PROBE_TIMEOUT_MS = 4000;
const RECOVERY_POLL_MS = 10_000;

/**
 * Verify actual reachability against a lightweight same-origin static endpoint
 * so spurious browser `offline` events or stale `navigator.onLine` values do
 * not trigger false-positive offline banners.
 */
export async function probeConnectivity(
  fetchImpl: typeof fetch = fetch,
  timeoutMs: number = PROBE_TIMEOUT_MS,
  externalSignal?: AbortSignal
): Promise<boolean> {
  if (externalSignal?.aborted) return false;

  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener("abort", onExternalAbort, { once: true });

  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    await fetchImpl("/manifest.webmanifest", {
      method: "HEAD",
      cache: "no-store",
      signal: controller.signal,
    });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener("abort", onExternalAbort);
  }
}

/**
 * Client-side online/offline hook. Falls back to `true` during SSR and
 * verifies browser offline signals with a debounced HTTP probe before reporting
 * offline state, then auto-recovers on focus, visibility, or periodic probe.
 */
export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(true);
  const mountedRef = useRef(true);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const probeSeqRef = useRef(0);
  const activeControllerRef = useRef<AbortController | null>(null);

  const clearPendingDebounce = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

  const runProbe = useCallback(async () => {
    const seq = ++probeSeqRef.current;
    activeControllerRef.current?.abort();
    const controller = new AbortController();
    activeControllerRef.current = controller;

    const reachable = await probeConnectivity(
      fetch,
      PROBE_TIMEOUT_MS,
      controller.signal
    );

    if (!mountedRef.current || seq !== probeSeqRef.current) {
      return;
    }

    if (activeControllerRef.current === controller) {
      activeControllerRef.current = null;
    }

    setOnline(reachable);
  }, []);

  useEffect(() => {
    mountedRef.current = true;

    if (!navigator.onLine) {
      void runProbe();
    }

    const onOnline = () => {
      clearPendingDebounce();
      probeSeqRef.current += 1;
      activeControllerRef.current?.abort();
      activeControllerRef.current = null;
      setOnline(true);
    };

    const onOffline = () => {
      clearPendingDebounce();
      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null;
        void runProbe();
      }, OFFLINE_DEBOUNCE_MS);
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    return () => {
      mountedRef.current = false;
      clearPendingDebounce();
      probeSeqRef.current += 1;
      activeControllerRef.current?.abort();
      activeControllerRef.current = null;
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [clearPendingDebounce, runProbe]);

  useEffect(() => {
    if (online) return;

    const handleResume = () => {
      if (document.visibilityState === "visible") {
        void runProbe();
      }
    };

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void runProbe();
      }
    }, RECOVERY_POLL_MS);

    window.addEventListener("focus", handleResume);
    document.addEventListener("visibilitychange", handleResume);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", handleResume);
      document.removeEventListener("visibilitychange", handleResume);
    };
  }, [online, runProbe]);

  return online;
}
