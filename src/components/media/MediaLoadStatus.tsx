"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";

const MediaLoadReportContext = createContext<(() => void) | undefined>(
  undefined
);
const MediaLoadCountContext = createContext<number>(0);

export function MediaLoadStatusProvider({ children }: { children: ReactNode }) {
  const [failedCount, setFailedCount] = useState(0);

  const reportFailure = useCallback(() => {
    setFailedCount((count) => count + 1);
  }, []);

  return (
    <MediaLoadReportContext.Provider value={reportFailure}>
      <MediaLoadCountContext.Provider value={failedCount}>
        {children}
      </MediaLoadCountContext.Provider>
    </MediaLoadReportContext.Provider>
  );
}

export function useReportMediaLoadFailure(): (() => void) | undefined {
  return useContext(MediaLoadReportContext);
}

export function useMediaLoadFailedCount(): number {
  return useContext(MediaLoadCountContext);
}
