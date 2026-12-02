"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export type RouteHeaderMeta = {
  title?: string;
  backHref?: string;
};

type RouteHeaderContextValue = {
  meta: RouteHeaderMeta;
  setMeta: (next: RouteHeaderMeta) => void;
};

const RouteHeaderContext = createContext<RouteHeaderContextValue | null>(null);

export const OPEN_COMMAND_PALETTE_EVENT = "aphogato:open-command-palette";
export const START_ROUTE_PROGRESS_EVENT = "aphogato:route-progress-start";

export function triggerCommandPalette() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(OPEN_COMMAND_PALETTE_EVENT));
}

export function startRouteProgress() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(START_ROUTE_PROGRESS_EVENT));
}

export function RouteHeaderProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [meta, setMetaState] = useState<RouteHeaderMeta>({});

  const setMeta = useCallback((next: RouteHeaderMeta) => {
    setMetaState(next);
  }, []);

  const value = useMemo(() => ({ meta, setMeta }), [meta, setMeta]);

  return (
    <RouteHeaderContext.Provider value={value}>
      {children}
    </RouteHeaderContext.Provider>
  );
}

export function useRouteHeaderContext(): RouteHeaderContextValue {
  const ctx = useContext(RouteHeaderContext);
  if (!ctx) {
    return { meta: {}, setMeta: () => {} };
  }
  return ctx;
}

/** Syncs dynamic detail-route title/backHref into topbar breadcrumbs and mobile header. */
export function useSyncRouteHeader(meta: RouteHeaderMeta) {
  const { setMeta } = useRouteHeaderContext();
  const title = meta.title;
  const backHref = meta.backHref;

  useEffect(() => {
    setMeta({ title, backHref });
    return () => setMeta({});
  }, [title, backHref, setMeta]);
}
