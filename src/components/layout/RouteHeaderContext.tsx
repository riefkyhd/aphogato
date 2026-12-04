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

const EMPTY_META: RouteHeaderMeta = {};
const NOOP_SET_META = () => {};
const FALLBACK_CONTEXT_VALUE: RouteHeaderContextValue = {
  meta: EMPTY_META,
  setMeta: NOOP_SET_META,
};

const RouteHeaderMetaContext = createContext<RouteHeaderMeta | null>(null);
const RouteHeaderSetterContext = createContext<
  ((next: RouteHeaderMeta) => void) | null
>(null);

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
  const [meta, setMetaState] = useState<RouteHeaderMeta>(EMPTY_META);

  const setMeta = useCallback((next: RouteHeaderMeta) => {
    setMetaState((prev) => {
      if (prev.title === next.title && prev.backHref === next.backHref) {
        return prev;
      }
      return next;
    });
  }, []);

  return (
    <RouteHeaderSetterContext.Provider value={setMeta}>
      <RouteHeaderMetaContext.Provider value={meta}>
        {children}
      </RouteHeaderMetaContext.Provider>
    </RouteHeaderSetterContext.Provider>
  );
}

export function useRouteHeaderContext(): RouteHeaderContextValue {
  const meta = useContext(RouteHeaderMetaContext);
  const setMeta = useContext(RouteHeaderSetterContext);
  return useMemo(() => {
    if (meta === null || setMeta === null) {
      return FALLBACK_CONTEXT_VALUE;
    }
    return { meta, setMeta };
  }, [meta, setMeta]);
}

/** Syncs dynamic detail-route title/backHref into topbar breadcrumbs and mobile header. */
export function useSyncRouteHeader(meta: RouteHeaderMeta) {
  const setMeta = useContext(RouteHeaderSetterContext) ?? NOOP_SET_META;
  const title = meta.title;
  const backHref = meta.backHref;

  useEffect(() => {
    setMeta({ title, backHref });
    return () => setMeta(EMPTY_META);
  }, [title, backHref, setMeta]);
}
