"use client";

import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { format, parseISO } from "date-fns";
import { ArrowRight, ArrowUpRight, Camera, Check, Circle, Plus, Video } from "lucide-react";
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

export function ProductionTicketCard({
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
        "relative border border-border bg-bg-secondary p-3.5 space-y-3 transition-[opacity,border-color,box-shadow] duration-150",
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <ShootTypeBadge shootType={event.shoot_type} />
            <span
              className={cn(
                "text-[10px] uppercase tracking-label tabular-nums px-1.5 py-0.5 border",
                isToday
                  ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                  : isPastScheduled
                    ? "border-status-editing/40 bg-status-editing/10 text-status-editing"
                    : "border-border text-text-muted"
              )}
            >
              {isToday ? "Today" : formatShortDate(event.shoot_date)}
            </span>
          </div>

          {aging ? (
            <span
              className={cn(
                "text-[10px] uppercase tracking-label tabular-nums px-1.5 py-0.5 border shrink-0",
                aging.isWarning
                  ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                  : "border-border text-text-muted"
              )}
            >
              {aging.label}
            </span>
          ) : null}
        </div>

        <p className="mt-2 text-[14px] text-text-primary font-normal leading-snug line-clamp-2">
          {event.title}
        </p>
        {event.client_name ? (
          <p className="mt-0.5 text-[12px] text-text-secondary truncate">
            {event.client_name}
          </p>
        ) : null}
      </button>

      {/* Per-service completion pills or quick-tag chips */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/70"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        {summary.totalCount > 0 ? (
          <>
            <div className="flex flex-wrap items-center gap-1.5">
              {summary.items.map((item) => {
                const isVideo = item.key === "videography";
                return (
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
                      "inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[30px] px-3 sm:px-2.5 py-1 rounded-[2px] border text-[11px] uppercase tracking-label transition-all active:scale-[0.97]",
                      item.done
                        ? "border-status-delivered/50 bg-status-delivered/15 text-status-delivered"
                        : "border-border bg-bg-primary/50 text-text-secondary hover:border-border-hover hover:text-text-primary"
                    )}
                  >
                    {isVideo ? (
                      <Video className="h-3 w-3 shrink-0" aria-hidden />
                    ) : (
                      <Camera className="h-3 w-3 shrink-0" aria-hidden />
                    )}
                    <span>{item.label}</span>
                    {item.done ? (
                      <Check className="h-3 w-3 shrink-0" aria-hidden />
                    ) : (
                      <Circle className="h-2.5 w-2.5 shrink-0 opacity-60" aria-hidden />
                    )}
                  </button>
                );
              })}
            </div>

            <span
              className={cn(
                "text-[10px] uppercase tracking-label tabular-nums shrink-0",
                summary.allDone ? "text-status-delivered" : "text-text-muted"
              )}
            >
              {summary.allDone
                ? `${summary.doneCount}/${summary.totalCount} ready`
                : `${summary.doneCount}/${summary.totalCount} done`}
            </span>
          </>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5 w-full">
            <span className="text-[10px] uppercase tracking-label text-text-muted mr-1">
              Tag:
            </span>
            <button
              type="button"
              disabled={isUpdating}
              onClick={(e) => {
                e.stopPropagation();
                onAssignService(event, "photography");
              }}
              className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[28px] px-2.5 py-1 border border-dashed border-border text-[11px] uppercase tracking-label text-text-secondary hover:text-text-primary hover:border-border-hover transition-colors"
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
              className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[28px] px-2.5 py-1 border border-dashed border-border text-[11px] uppercase tracking-label text-text-secondary hover:text-text-primary hover:border-border-hover transition-colors"
            >
              <Plus className="h-3 w-3" aria-hidden />
              Video
            </button>
          </div>
        )}
      </div>

      {/* Auto-ready 1-tap Deliver CTA + Payment, Workspace, and Stage Move */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/70"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <PaymentStatusBadge status={event.payment_status} size="xs" />
          {event.project_id ? (
            <Link
              href={`/dashboard/${event.project_id}`}
              className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-0 px-1 text-[10px] uppercase tracking-label text-text-secondary hover:text-text-primary transition-colors"
            >
              <span>Workspace</span>
              <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden />
            </Link>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5 ml-auto">
          {isReadyToDeliver ? (
            <button
              type="button"
              disabled={isUpdating}
              onClick={(e) => {
                e.stopPropagation();
                onMoveStage(event, "delivered");
              }}
              className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[30px] px-3 sm:px-2.5 py-1 rounded-[2px] border border-status-delivered/50 bg-status-delivered/15 text-[11px] uppercase tracking-label text-status-delivered hover:bg-status-delivered/25 transition-colors active:scale-[0.97]"
            >
              <span>Deliver</span>
              <ArrowRight className="h-3 w-3 shrink-0" aria-hidden />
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
            className="min-h-[44px] sm:min-h-[30px] h-9 sm:h-7 px-2 bg-bg-primary border border-border text-[11px] uppercase tracking-label text-text-secondary hover:text-text-primary hover:border-border-hover focus:outline-none focus:border-accent rounded-[2px]"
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
}
