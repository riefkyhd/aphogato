"use client";

import { memo } from "react";
import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { format, parseISO } from "date-fns";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Circle,
  GripVertical,
  Loader2,
  Plus,
} from "lucide-react";
import Link from "next/link";
import { ShootTypeBadge } from "@/components/calendar/ShootTypeBadge";
import {
  PRODUCTION_STAGES,
  getJakartaTodayIso,
  getServiceCompletionSummary,
  getStageAgingInfo,
} from "@/lib/calendar/productionTimeline";
import type { PaymentStatus } from "@/lib/calendar/serviceTags";
import type { CalendarEvent, ProductionStage } from "@/lib/types";
import { cn } from "@/lib/utils";

function formatShortDate(iso: string): string {
  try {
    return format(parseISO(iso), "MMM d");
  } catch {
    return iso;
  }
}

const COMPACT_PAYMENT_META: Record<
  PaymentStatus,
  { label: string; dotClass: string; textClass: string }
> = {
  paid_in_full: {
    label: "Paid",
    dotClass: "bg-emerald-400",
    textClass: "text-emerald-300/90",
  },
  deposit_paid: {
    label: "DP Paid",
    dotClass: "bg-amber-400",
    textClass: "text-amber-300/90",
  },
  unpaid: {
    label: "Unpaid",
    dotClass: "bg-zinc-500",
    textClass: "text-text-muted",
  },
};

export const ProductionTicketCard = memo(function ProductionTicketCard({
  event,
  stage,
  enableDrag,
  isOverlay = false,
  isSyncing = false,
  onOpenDetail,
  onToggleService,
  onAssignService,
  onMoveStage,
}: {
  event: CalendarEvent;
  stage: ProductionStage;
  enableDrag: boolean;
  isOverlay?: boolean;
  isSyncing?: boolean;
  onOpenDetail: (event: CalendarEvent) => void;
  onToggleService: (
    event: CalendarEvent,
    serviceKey: string,
    nextDone: boolean
  ) => void;
  onAssignService: (event: CalendarEvent, serviceKey: string) => void;
  onMoveStage: (event: CalendarEvent, targetStage: ProductionStage) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: event.id,
      data: { eventId: event.id, stage },
      disabled: !enableDrag || isOverlay,
    });

  const style =
    !isOverlay && transform
      ? { transform: CSS.Translate.toString(transform) }
      : undefined;

  const summary = getServiceCompletionSummary(event);
  const aging = getStageAgingInfo(event);
  const todayIso = getJakartaTodayIso();
  const isToday = event.shoot_date === todayIso;
  const isPastScheduled =
    event.shoot_date < todayIso && (stage === "booked" || stage === "shooting");
  const isReadyToDeliver =
    summary.totalCount > 0 &&
    summary.allDone &&
    (stage === "editing" || stage === "review");

  const stageLabel =
    PRODUCTION_STAGES.find((s) => s.stage === stage)?.shortLabel ?? stage;

  const paymentKey: PaymentStatus =
    event.payment_status && event.payment_status in COMPACT_PAYMENT_META
      ? event.payment_status
      : "unpaid";
  const paymentMeta = COMPACT_PAYMENT_META[paymentKey];

  return (
    <article
      ref={isOverlay ? undefined : setNodeRef}
      style={style}
      data-testid={`timeline-card-${event.id}`}
      {...(enableDrag && !isOverlay ? attributes : {})}
      {...(enableDrag && !isOverlay ? listeners : {})}
      className={cn(
        "group relative rounded-[3px] border border-white/[0.08] bg-bg-secondary/95 p-3 space-y-2.5 transition-[opacity,border-color,background-color,box-shadow] duration-150",
        enableDrag &&
          !isOverlay &&
          "cursor-grab active:cursor-grabbing hover:border-white/[0.16] hover:bg-bg-secondary",
        isDragging && "opacity-35 border-dashed border-text-muted/60",
        isOverlay && "shadow-2xl border-text-primary/50 bg-bg-elevated",
        isSyncing && "border-white/[0.16]"
      )}
    >
      {/* Header + Title */}
      <button
        type="button"
        onClick={() => onOpenDetail(event)}
        className="w-full text-left focus:outline-none focus-visible:ring-1 focus-visible:ring-text-primary rounded-[2px] block"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            {enableDrag && !isOverlay ? (
              <GripVertical
                className="h-3 w-3 -ml-1 text-text-muted/40 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity shrink-0"
                aria-hidden
              />
            ) : null}
            <ShootTypeBadge
              shootType={event.shoot_type}
              className="text-[10px] gap-1.5 shrink-0"
            />
            <span className="text-text-muted/50 text-[10px]" aria-hidden>
              ·
            </span>
            <span
              className={cn(
                "text-[10px] uppercase tracking-label tabular-nums shrink-0",
                isToday
                  ? "text-amber-300 font-medium"
                  : isPastScheduled
                    ? "text-status-editing"
                    : "text-text-muted"
              )}
            >
              {isToday ? "Today" : formatShortDate(event.shoot_date)}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isSyncing ? (
              <span
                role="status"
                aria-label="Saving changes"
                title="Saving changes…"
                className="inline-flex items-center text-text-muted"
              >
                <Loader2 className="h-2.5 w-2.5 animate-spin" aria-hidden />
              </span>
            ) : null}
            {aging ? (
              <span
                title={aging.label}
                className={cn(
                  "text-[10px] tabular-nums shrink-0",
                  aging.isWarning
                    ? "text-amber-300 font-medium"
                    : "text-text-muted/80"
                )}
              >
                {aging.days}d
              </span>
            ) : null}
          </div>
        </div>

        <p className="mt-1.5 text-[13px] text-text-primary font-medium leading-snug line-clamp-2">
          {event.title}
        </p>
        {event.client_name ? (
          <p className="mt-0.5 text-[11px] text-text-muted truncate">
            {event.client_name}
          </p>
        ) : null}
      </button>

      {/* Per-service completion toggles */}
      <div className="flex flex-wrap items-center gap-1.5">
        {summary.totalCount > 0 ? (
          <>
            {summary.items.map((item) => (
              <button
                key={item.key}
                type="button"
                aria-pressed={item.done}
                aria-label={`${item.label} ${item.done ? "completed" : "pending"} for ${event.title}`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleService(event, item.key, !item.done);
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[26px] px-2.5 sm:px-2 py-1 sm:py-0.5 rounded-[2px] border text-[11px] sm:text-[10px] uppercase tracking-label transition-[colors,transform] active:scale-[0.97] cursor-pointer",
                  item.done
                    ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-300"
                    : "border-white/[0.09] bg-white/[0.02] text-text-secondary hover:border-white/[0.18] hover:text-text-primary"
                )}
              >
                <span>{item.label}</span>
                {item.done ? (
                  <Check className="h-3 w-3 shrink-0" aria-hidden />
                ) : (
                  <Circle className="h-2.5 w-2.5 shrink-0 opacity-50" aria-hidden />
                )}
              </button>
            ))}

            {!summary.allDone ? (
              <span className="ml-auto text-[10px] tabular-nums text-text-muted shrink-0">
                {summary.doneCount}/{summary.totalCount}
              </span>
            ) : null}
          </>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5 w-full">
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onAssignService(event, "photography");
              }}
              className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[24px] px-2 py-1 sm:py-0.5 rounded-[2px] border border-dashed border-white/[0.12] text-[10px] uppercase tracking-label text-text-muted hover:text-text-primary hover:border-white/[0.24] transition-[colors,transform] active:scale-[0.97] cursor-pointer"
            >
              <Plus className="h-3 w-3" aria-hidden />
              Photo
            </button>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onAssignService(event, "videography");
              }}
              className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[24px] px-2 py-1 sm:py-0.5 rounded-[2px] border border-dashed border-white/[0.12] text-[10px] uppercase tracking-label text-text-muted hover:text-text-primary hover:border-white/[0.24] transition-[colors,transform] active:scale-[0.97] cursor-pointer"
            >
              <Plus className="h-3 w-3" aria-hidden />
              Video
            </button>
          </div>
        )}
      </div>

      {/* Dedicated full-width Deliver CTA when all deliverables are ready */}
      {isReadyToDeliver ? (
        <div>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onMoveStage(event, "delivered");
            }}
            className="w-full inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[28px] px-2.5 py-1 rounded-[2px] border border-emerald-500/30 bg-emerald-500/10 text-[10px] uppercase tracking-[0.12em] font-medium text-emerald-300 hover:bg-emerald-500/20 hover:border-emerald-400/40 transition-[colors,transform] active:scale-[0.98] cursor-pointer"
          >
            <span>Deliver</span>
            <ArrowRight className="h-3 w-3 shrink-0" aria-hidden />
          </button>
        </div>
      ) : null}

      {/* Quiet single-line footer: Payment indicator + Workspace + ghost Stage selector */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 text-[10px] uppercase tracking-label truncate",
              paymentMeta.textClass
            )}
          >
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full shrink-0",
                paymentMeta.dotClass
              )}
              aria-hidden
            />
            <span className="truncate">{paymentMeta.label}</span>
          </span>

          {event.project_id ? (
            <Link
              href={`/dashboard/${event.project_id}`}
              aria-label="Open shoot workspace"
              title="Open shoot workspace"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:p-0.5 text-text-muted hover:text-text-primary transition-colors shrink-0"
            >
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
            </Link>
          ) : null}
        </div>

        <div className="relative inline-flex items-center shrink-0">
          <label className="sr-only" htmlFor={`move-stage-${event.id}`}>
            Move {event.title} from {stageLabel}
          </label>
          <select
            id={`move-stage-${event.id}`}
            value={stage}
            aria-label={`Stage for ${event.title}`}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => {
              const next = e.target.value as ProductionStage;
              if (next !== stage) {
                onMoveStage(event, next);
              }
            }}
            className="appearance-none cursor-pointer min-h-[44px] sm:min-h-[24px] h-9 sm:h-6 pl-2 pr-5 bg-transparent hover:bg-white/[0.05] text-[11px] sm:text-[10px] uppercase tracking-label text-text-muted hover:text-text-primary focus:outline-none focus-visible:ring-1 focus-visible:ring-text-primary rounded-[2px] transition-colors text-right"
          >
            {PRODUCTION_STAGES.map((col) => (
              <option
                key={col.stage}
                value={col.stage}
                className="bg-bg-elevated text-text-primary"
              >
                {col.shortLabel}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-1 h-3 w-3 text-text-muted"
            aria-hidden
          />
        </div>
      </div>
    </article>
  );
});
