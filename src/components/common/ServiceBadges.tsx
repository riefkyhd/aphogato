"use client";

import { Camera, Video } from "lucide-react";
import {
  SERVICE_TAG_LABELS,
  normalizeServices,
} from "@/lib/calendar/serviceTags";
import { cn } from "@/lib/utils";

export function ServiceBadges({
  services,
  className,
  showIcons = true,
  size = "sm",
  variant = "dark",
}: {
  services?: string[] | null;
  className?: string;
  showIcons?: boolean;
  size?: "xs" | "sm" | "md";
  variant?: "dark" | "light";
}) {
  const normalized = normalizeServices(services);
  const isLight = variant === "light";

  const sizeClasses = isLight
    ? {
        xs: "text-[9px] px-[6px] py-[2px] gap-[4px] leading-none",
        sm: "text-[10px] px-[8px] py-[2px] gap-[6px] leading-none",
        md: "text-[11px] px-[10px] py-[4px] gap-[6px] leading-none",
      }[size]
    : {
        xs: "text-[9px] px-1.5 py-0.5 gap-1",
        sm: "text-[10px] px-2 py-0.5 gap-1.5",
        md: "text-[11px] px-2.5 py-1 gap-1.5",
      }[size];

  const iconSizes = isLight
    ? {
        xs: "h-[10px] w-[10px]",
        sm: "h-[12px] w-[12px]",
        md: "h-[14px] w-[14px]",
      }[size]
    : {
        xs: "h-2.5 w-2.5",
        sm: "h-3 w-3",
        md: "h-3.5 w-3.5",
      }[size];

  return (
    <div
      className={cn(
        "inline-flex flex-wrap items-center",
        isLight ? "gap-[6px]" : "gap-1.5",
        className
      )}
    >
      {normalized.map((tag) => {
        const label =
          SERVICE_TAG_LABELS[tag] || tag.charAt(0).toUpperCase() + tag.slice(1);
        const isPhoto = tag === "photography";
        const isVideo = tag === "videography";

        return (
          <span
            key={tag}
            className={cn(
              "inline-flex items-center font-medium uppercase tracking-[0.1em] select-none",
              isLight
                ? "rounded-[2px] border border-neutral-300 bg-neutral-100 text-neutral-800"
                : "rounded-sm border border-border bg-bg-surface/60 text-text-secondary",
              sizeClasses
            )}
          >
            {showIcons &&
              (isPhoto ? (
                <Camera
                  className={cn(
                    "shrink-0",
                    isLight ? "text-neutral-600" : "text-text-muted",
                    iconSizes
                  )}
                  aria-hidden
                />
              ) : isVideo ? (
                <Video
                  className={cn(
                    "shrink-0",
                    isLight ? "text-neutral-600" : "text-text-muted",
                    iconSizes
                  )}
                  aria-hidden
                />
              ) : null)}
            <span>{label}</span>
          </span>
        );
      })}
    </div>
  );
}
