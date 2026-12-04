"use client";

import { memo } from "react";
import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { format, parseISO } from "date-fns";
import { ArrowRight, ArrowUpRight, Check, Circle, Plus } from "lucide-react";
import Link from "next/link";
import { PaymentStatusBadge } from "@/components/common/PaymentStatusBadge";
import { ShootTypeBadge } from "@/components/calendar/ShootTypeBadge";
import {
  PRODUCTION_STAGES,
  getJakartaTodayIso,
  getServiceCompletionSummary,
  getStageAgingInfo,
} from "@/lib/calendar/productionTimeline";
import type { CalendarEvent, ProductionStage } from "@/lib/types";
import { cn } from "@/lib/utils";

function formatShortDate(iso: string): string {
  try {
    return format(parseISO(iso), "MMM d");
  } catch {
    return iso;
  }
}

export const ProductionTicketCard = memo(function ProductionTicketCard({
  event,
  stage,
  enableDrag,
  isOverlay = false,
  isUpdating = false,
  onOpenDetail,
  onToggleService,
  onAssignService,
  onMoveStage,
}: {
  event: CalendarEvent;
  stage: ProductionStage;
  enableDrag: boolean;
  isOverlay?: boolean;
  isUpdating?: boolean;
  onOpenDetail: (event: CalendarEvent) => void;
  onToggleService: (event: CalendarEvent, serviceKey: string, nextDone: boolean) => void;
  onAssignService: (event: CalendarEvent, serviceKey: string) => void;
  onMoveStage: (event: CalendarEvent, targetStage: ProductionStage) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: event.id,
      data: { eventId: event.id, stage },
      disabled: !enableDrag || isOverlay || isUpdating,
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

  return (
    <article
      ref={isOverlay ? undefined : setNodeRef}
      style={style}
      data-testid={`timeline-card-${event.id}`}
      {...(enableDrag && !isOverlay ? attributes : {})}
      {...(enableDrag && !isOverlay ? listeners : {})}
      className={cn(
        "relative border border-border bg-bg-secondary p-2.5 space-y-2 transition-[opacity,border-color,box-shadow] duration-150",
        enableDrag &&
          !isOverlay &&
          !isUpdating &&
          "cursor-grab active:cursor-grabbing hover:border-border-hover",
        isDragging && "opacity-35 border-dashed border-text-muted/60",
        isOverlay && "shadow-2xl border-text-primary/60 bg-bg-elevated",
        isUpdating && "opacity-75"
      )}
    >
      <button
        type="button"
        onClick={() => onOpenDetail(event)}
        className="w-full text-left focus:outline-none focus-visible:ring-1 focus-visible:ring-text-primary rounded-[2px] block"
      >
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <ShootTypeBadge
              shootType={event.shoot_type}
              className="text-[10px] gap-1.5 shrink-0"
            />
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

          {aging ? (
            <span
              title={aging.label}
              className={cn(
                "text-[10px] uppercase tracking-label tabular-nums px-1 py-0.5 border shrink-0 leading-none",
                aging.isWarning
                  ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                  : "border-border text-text-muted"
              )}
            >
              {aging.days}d
            </span>
          ) : null}
        </div>

        <p className="mt-1 text-[13px] text-text-primary font-normal leading-snug line-clamp-2">
          {event.title}
        </p>
        {event.client_name ? (
          <p className="mt-0.5 text-[11px] text-text-muted truncate">
            {event.client_name}
          </p>
        ) : null}
      </button>

      {/* Per-service completion pills or quick-tag chips */}
      <div
        className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-border/60"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        {summary.totalCount > 0 ? (
          <>
            {summary.items.map((item) => (
              <button
                key={item.key}
                type="button"
                aria-pressed={item.done}
                aria-label={`${item.label} ${item.done ? "completed" : "pending"} for ${event.title}`}
                disabled={isUpdating}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleService(event, item.key, !item.done);
                }}
                className={cn(
                  "inline-flex items-center gap-1 min-h-[44px] sm:min-h-[26px] px-2.5 sm:px-2 py-1 sm:py-0.5 rounded-[2px] border text-[11px] sm:text-[10px] uppercase tracking-label transition-all active:scale-[0.97]",
                  item.done
                    ? "border-status-delivered/50 bg-status-delivered/15 text-status-delivered"
                    : "border-border bg-bg-primary/50 text-text-secondary hover:border-border-hover hover:text-text-primary"
                )}
              >
                <span>{item.label}</span>
                {item.done ? (
                  <Check className="h-3 w-3 shrink-0" aria-hidden />
                ) : (
                  <Circle className="h-2.5 w-2.5 shrink-0 opacity-60" aria-hidden />
                )}
              </button>
            ))}

            <span
              className={cn(
                "ml-auto text-[10px] uppercase tracking-label tabular-nums shrink-0",
                summary.allDone ? "text-status-delivered" : "text-text-muted"
              )}
            >
              {summary.doneCount}/{summary.totalCount}
            </span>
          </>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5 w-full">
            <span className="text-[10px] uppercase tracking-label text-text-muted">
              Tag:
            </span>
            <button
              type="button"
              disabled={isUpdating}
              onClick={(e) => {
                e.stopPropagation();
                onAssignService(event, "photography");
              }}
              className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[24px] px-2 py-1 sm:py-0.5 border border-dashed border-border text-[10px] uppercase tracking-label text-text-secondary hover:text-text-primary hover:border-border-hover transition-colors"
            >
              <Plus className="h-3 w-3" aria-hidden />
              Photo
            </button>
            <button
              type="button"
              disabled={isUpdating}
              onClick={(e) => {
                e.stopPropagation();
                onAssignService(event, "videography");
              }}
              className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[24px] px-2 py-1 sm:py-0.5 border border-dashed border-border text-[10px] uppercase tracking-label text-text-secondary hover:text-text-primary hover:border-border-hover transition-colors"
            >
              <Plus className="h-3 w-3" aria-hidden />
              Video
            </button>
          </div>
        )}
      </div>

      {/* Auto-ready 1-tap Deliver CTA + Payment, Workspace, and Stage Move */}
      <div
        className="flex flex-wrap items-center justify-between gap-1.5 pt-1.5 border-t border-border/60"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <PaymentStatusBadge status={event.payment_status} size="xs" />
          {event.project_id ? (
            <Link
              href={`/dashboard/${event.project_id}`}
              aria-label="Open shoot workspace"
              title="Open shoot workspace"
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:p-1 text-text-secondary hover:text-text-primary transition-colors"
            >
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
            </Link>
          ) : null}
        </div>

        <div className="flex items-center gap-1 ml-auto">
          {isReadyToDeliver ? (
            <button
              type="button"
              disabled={isUpdating}
              onClick={(e) => {
                e.stopPropagation();
                onMoveStage(event, "delivered");
              }}
              className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[24px] px-2 sm:px-1.5 py-1 sm:py-0.5 rounded-[2px] border border-status-delivered/50 bg-status-delivered/15 text-[10px] uppercase tracking-label text-status-delivered hover:bg-status-delivered/25 transition-colors active:scale-[0.97]"
            >
              <span>Deliver</span>
              <ArrowRight className="h-2.5 w-2.5 shrink-0" aria-hidden />
            </button>
          ) : null}

          <label className="sr-only" htmlFor={`move-stage-${event.id}`}>
            Move {event.title} from {stageLabel}
          </label>
          <select
            id={`move-stage-${event.id}`}
            value={stage}
            disabled={isUpdating}
            aria-label={`Stage for ${event.title}`}
            onChange={(e) => {
              const next = e.target.value as ProductionStage;
              if (next !== stage) {
                onMoveStage(event, next);
              }
            }}
            className="min-h-[44px] sm:min-h-[24px] h-9 sm:h-6 px-1.5 bg-bg-primary border border-border text-[11px] sm:text-[10px] uppercase tracking-label text-text-secondary hover:text-text-primary hover:border-border-hover focus:outline-none focus:border-accent rounded-[2px] max-w-[86px]"
          >
            {PRODUCTION_STAGES.map((col) => (
              <option key={col.stage} value={col.stage}>
                {col.shortLabel}
              </option>
            ))}
          </select>
        </div>
      </div>
    </article>
  );
});
