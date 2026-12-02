"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { START_ROUTE_PROGRESS_EVENT } from "@/components/layout/RouteHeaderContext";
import { cn } from "@/lib/utils";

const SAFETY_TIMEOUT_MS = 10_000;

/**
 * Slim 2px top-edge navigation progress indicator.
 * Stays mounted inside the shell, respects e.defaultPrevented, and never blocks input.
 */
export function TopRouteProgressBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}${searchParams?.toString() ? `?${searchParams.toString()}` : ""}`;

  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);

  const activeRef = useRef(false);
  const trickleRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const hideRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastRouteKeyRef = useRef(routeKey);

  const clearTimers = useCallback(() => {
    if (trickleRef.current) {
      clearInterval(trickleRef.current);
      trickleRef.current = null;
    }
    if (hideRef.current) {
      clearTimeout(hideRef.current);
      hideRef.current = null;
    }
    if (safetyRef.current) {
      clearTimeout(safetyRef.current);
      safetyRef.current = null;
    }
  }, []);

  const complete = useCallback(() => {
    if (!activeRef.current) return;
    activeRef.current = false;
    clearTimers();
    setProgress(100);
    hideRef.current = setTimeout(() => {
      setVisible(false);
      setProgress(0);
    }, 200);
  }, [clearTimers]);

  const start = useCallback(() => {
    clearTimers();
    activeRef.current = true;
    setVisible(true);
    setProgress(18);

    // Gradually advance toward 88% without ever claiming completion early.
    trickleRef.current = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 88) return prev;
        const step = prev < 50 ? 12 : prev < 75 ? 5 : 2;
        return Math.min(88, prev + step);
      });
    }, 180);

    safetyRef.current = setTimeout(() => {
      complete();
    }, SAFETY_TIMEOUT_MS);
  }, [clearTimers, complete]);

  useEffect(() => {
    if (lastRouteKeyRef.current !== routeKey) {
      lastRouteKeyRef.current = routeKey;
      complete();
    }
  }, [routeKey, complete]);

  useEffect(() => {
    const onManualStart = () => start();

    const onDocumentClick = (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      if (event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }

      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (anchor.hasAttribute("download")) return;
      if (anchor.target && anchor.target !== "_self") return;

      const rawHref = anchor.getAttribute("href");
      if (!rawHref || rawHref.startsWith("#")) return;

      let parsed: URL;
      try {
        parsed = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }

      if (parsed.origin !== window.location.origin) return;
      if (!parsed.pathname.startsWith("/dashboard")) return;

      const nextKey = `${parsed.pathname}${parsed.search}`;
      if (nextKey === lastRouteKeyRef.current) return;

      start();
    };

    window.addEventListener(START_ROUTE_PROGRESS_EVENT, onManualStart);
    document.addEventListener("click", onDocumentClick, false);

    return () => {
      window.removeEventListener(START_ROUTE_PROGRESS_EVENT, onManualStart);
      document.removeEventListener("click", onDocumentClick, false);
      clearTimers();
    };
  }, [start, clearTimers]);

  return (
    <div
      aria-hidden={!visible}
      data-testid="top-route-progress"
      data-active={visible ? "true" : "false"}
      className={cn(
        "fixed top-0 left-0 right-0 z-[60] h-[2px] pointer-events-none print:hidden transition-opacity duration-150",
        visible ? "opacity-100" : "opacity-0"
      )}
    >
      <div
        className="h-full bg-text-primary shadow-[0_0_8px_rgba(244,244,245,0.45)] transition-[width] duration-150 ease-out"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}
