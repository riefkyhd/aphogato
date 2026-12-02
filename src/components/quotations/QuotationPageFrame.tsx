"use client";

import { useEffect, useRef, useState } from "react";
import { QUOTATION_PAGE_WIDTH_PX } from "@/lib/quotations/quotationPage";
import { cn } from "@/lib/utils";

/**
 * Displays a fixed-width A4 (794px) document preview, proportionally scaled
 * to fit narrower viewports or split panes so on-screen layout always matches
 * the 1:1 exported PDF without reflowing text or collapsing columns.
 */
export function QuotationPageFrame({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [contentHeight, setContentHeight] = useState<number | null>(null);

  useEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;

    const updateMetrics = () => {
      const availableWidth = outer.clientWidth;
      if (availableWidth > 0) {
        setScale(Math.min(1, availableWidth / QUOTATION_PAGE_WIDTH_PX));
      }
      const nextHeight = inner.offsetHeight;
      if (nextHeight > 0) {
        setContentHeight(nextHeight);
      }
    };

    updateMetrics();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateMetrics);
    observer.observe(outer);
    observer.observe(inner);

    return () => observer.disconnect();
  }, []);

  const scaledHeight =
    scale < 1 && contentHeight !== null
      ? Math.ceil(contentHeight * scale)
      : undefined;

  return (
    <div
      ref={outerRef}
      className={cn("mx-auto w-full overflow-hidden shadow-sm", className)}
      style={{
        maxWidth: `${QUOTATION_PAGE_WIDTH_PX}px`,
        height: scaledHeight !== undefined ? `${scaledHeight}px` : undefined,
      }}
    >
      <div
        ref={innerRef}
        style={{
          width: `${QUOTATION_PAGE_WIDTH_PX}px`,
          transform: scale < 1 ? `scale(${scale})` : undefined,
          transformOrigin: "top left",
        }}
      >
        {children}
      </div>
    </div>
  );
}
