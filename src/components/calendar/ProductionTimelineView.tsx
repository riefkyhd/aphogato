"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { CalendarDays, Loader2, Search, X } from "lucide-react";
import { memo, useDeferredValue, useEffect, useMemo, useState } from "react";
import { ProductionTicketCard } from "@/components/calendar/ProductionTicketCard";
import { Button } from "@/components/ui/Button";
import {
  PRODUCTION_STAGES,
  deriveProductionStage,
  filterTimelineEvents,
  groupEventsByStage,
  shouldConfirmIncompleteDelivery,
  type TimelineServiceFilter,
} from "@/lib/calendar/productionTimeline";
import type { CalendarEvent, ProductionStage } from "@/lib/types";
import { cn } from "@/lib/utils";

const DroppableStageColumn = memo(function DroppableStageColumn({
  stage,
  label,
  hint,
  accentClass,
  events,
  enableDrag,
  isDragActive,
  isOriginStage,
  willConfirmIncomplete,
  syncingIds,
  onOpenDetail,
  onToggleService,
  onAssignService,
  onMoveStage,
}: {
  stage: ProductionStage;
  label: string;
  hint: string;
  accentClass: string;
  events: CalendarEvent[];
  enableDrag: boolean;
  isDragActive: boolean;
  isOriginStage: boolean;
  willConfirmIncomplete: boolean;
  syncingIds: ReadonlySet<string>;
  onOpenDetail: (event: CalendarEvent) => void;
  onToggleService: (event: CalendarEvent, serviceKey: string, nextDone: boolean) => void;
  onAssignService: (event: CalendarEvent, serviceKey: string) => void;
  onMoveStage: (event: CalendarEvent, targetStage: ProductionStage) => void;
}) {
  const { isOver, setNodeRef } = useDroppable({
    id: stage,
    disabled: !enableDrag,
  });

  const isTargetHover = isOver && isDragActive && !isOriginStage;
  const isAvailableTarget = isDragActive && !isOriginStage && !isOver;

  return (
    <section
      ref={setNodeRef}
      data-testid={`timeline-col-${stage}`}
      aria-label={`${label} column`}
      className={cn(
        "flex min-w-0 flex-col rounded-[3px] border border-white/[0.07] bg-white/[0.015] transition-[border-color,background-color] duration-150",
        isAvailableTarget && "border-dashed border-white/[0.16]",
        isTargetHover &&
          (willConfirmIncomplete
            ? "border-amber-400/60 bg-amber-500/[0.06]"
            : "border-text-primary/70 bg-bg-elevated/50")
      )}
    >
      <header
        title={hint}
        className="shrink-0 border-b border-white/[0.07] px-3 py-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[11px] uppercase tracking-[0.12em] text-text-primary font-medium truncate">
            {label}
          </h2>
          <span
            className={cn(
              "text-[11px] tabular-nums shrink-0 leading-none",
              accentClass,
              "border-0 px-0 py-0"
            )}
          >
            {events.length}
          </span>
        </div>
      </header>

      <ul className="relative flex-1 p-2 space-y-2 min-h-[6rem]">
        {isTargetHover ? (
          <li
            aria-hidden
            className={cn(
              "rounded-[3px] border border-dashed px-2.5 py-2 text-center text-[10px] uppercase tracking-label transition-colors",
              willConfirmIncomplete
                ? "border-amber-400/60 bg-amber-500/10 text-amber-300"
                : "border-text-primary/50 bg-white/[0.04] text-text-primary"
            )}
          >
            {willConfirmIncomplete
              ? "Drop to confirm & deliver"
              : `Move to ${label}`}
          </li>
        ) : null}
        {events.length === 0 && !isTargetHover ? (
          <li className="px-2 py-5 text-center text-[10px] text-text-muted">
            Drop a shoot here
          </li>
        ) : (
          events.map((event) => (
            <li key={event.id}>
              <ProductionTicketCard
                event={event}
                stage={stage}
                enableDrag={enableDrag}
                isSyncing={syncingIds.has(event.id)}
                onOpenDetail={onOpenDetail}
                onToggleService={onToggleService}
                onAssignService={onAssignService}
                onMoveStage={onMoveStage}
              />
            </li>
          ))
        )}
      </ul>
    </section>
  );
});

const FILTER_OPTIONS: ReadonlyArray<{
  id: string;
  label: string;
  service: TimelineServiceFilter;
  pendingOnly: boolean;
}> = [
  { id: "all", label: "All", service: "all", pendingOnly: false },
  { id: "photo", label: "Photo", service: "photography", pendingOnly: false },
  { id: "video", label: "Video", service: "videography", pendingOnly: false },
  {
    id: "pending",
    label: "Pending Deliverables",
    service: "all",
    pendingOnly: true,
  },
];

export function ProductionTimelineView({
  events,
  syncingIds,
  onOpenDetail,
  onCreateEvent,
  onToggleService,
  onAssignService,
  onMoveStage,
}: {
  events: CalendarEvent[];
  syncingIds: ReadonlySet<string>;
  onOpenDetail: (event: CalendarEvent) => void;
  onCreateEvent: () => void;
  onToggleService: (event: CalendarEvent, serviceKey: string, nextDone: boolean) => void;
  onAssignService: (event: CalendarEvent, serviceKey: string) => void;
  onMoveStage: (event: CalendarEvent, targetStage: ProductionStage) => void;
}) {
  const [serviceFilter, setServiceFilter] =
    useState<TimelineServiceFilter>("all");
  const [pendingOnly, setPendingOnly] = useState(false);
  const [hideOldDelivered, setHideOldDelivered] = useState(true);
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [mobileStage, setMobileStage] = useState<ProductionStage>("editing");
  const [isDesktop, setIsDesktop] = useState(false);
  const [activeDragId, setActiveDragId] = useState<string | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(KeyboardSensor)
  );

  const filteredEvents = useMemo(
    () =>
      filterTimelineEvents(events, {
        serviceFilter,
        pendingOnly,
        hideOldDelivered,
        query: deferredQuery,
      }),
    [events, serviceFilter, pendingOnly, hideOldDelivered, deferredQuery]
  );

  const grouped = useMemo(
    () => groupEventsByStage(filteredEvents),
    [filteredEvents]
  );

  useEffect(() => {
    if (grouped[mobileStage].length > 0) return;
    const firstNonEmpty = PRODUCTION_STAGES.find(
      (s) => grouped[s.stage].length > 0
    );
    if (firstNonEmpty) {
      setMobileStage(firstNonEmpty.stage);
    }
  }, [grouped, mobileStage]);

  const activeDragEvent = useMemo(
    () =>
      activeDragId
        ? events.find((e) => e.id === activeDragId) ?? null
        : null,
    [activeDragId, events]
  );

  const activeDragStage = useMemo(
    () => (activeDragEvent ? deriveProductionStage(activeDragEvent) : null),
    [activeDragEvent]
  );

  const activeDragHasUnfinishedServices = useMemo(
    () =>
      activeDragEvent
        ? shouldConfirmIncompleteDelivery(activeDragEvent, "delivered")
            .needsConfirm
        : false,
    [activeDragEvent]
  );

  function handleDragStart(e: DragStartEvent) {
    setActiveDragId(String(e.active.id));
  }

  function handleDragEnd(e: DragEndEvent) {
    setActiveDragId(null);
    if (!e.over) return;
    const eventId = String(e.active.id);
    const targetStage = String(e.over.id) as ProductionStage;
    const event = events.find((item) => item.id === eventId);
    if (!event) return;
    const currentStage = deriveProductionStage(event);
    if (targetStage === currentStage) return;
    onMoveStage(event, targetStage);
  }

  const activeFilterId = pendingOnly
    ? "pending"
    : serviceFilter === "photography"
      ? "photo"
      : serviceFilter === "videography"
        ? "video"
        : "all";

  if (events.length === 0) {
    return (
      <div className="border border-dashed border-border p-10 text-center">
        <CalendarDays
          className="h-8 w-8 mx-auto text-text-muted mb-3"
          aria-hidden
        />
        <p className="text-[14px] text-text-primary">No shoots on schedule yet</p>
        <p className="mt-2 text-[13px] text-text-secondary max-w-md mx-auto leading-relaxed">
          Add any shoot to your Calendar and it appears here automatically to track Photo and Video delivery.
        </p>
        <Button type="button" onClick={onCreateEvent} className="mt-5">
          New event
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_OPTIONS.map((opt) => {
            const active = activeFilterId === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setServiceFilter(opt.service);
                  setPendingOnly(opt.pendingOnly);
                }}
                className={cn(
                  "min-h-[44px] sm:min-h-[30px] px-3 sm:px-2.5 py-1 border text-[11px] sm:text-[10px] uppercase tracking-label transition-colors rounded-[2px]",
                  active
                    ? "border-text-primary bg-text-primary text-bg-primary font-medium"
                    : "border-border bg-bg-secondary text-text-secondary hover:text-text-primary hover:border-border-hover"
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          {syncingIds.size > 0 ? (
            <span
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-label text-text-muted shrink-0"
            >
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
              Saving…
            </span>
          ) : null}
          <div className="relative min-w-0 sm:w-52">
            <Search
              className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-text-muted pointer-events-none"
              aria-hidden
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search client or shoot..."
              aria-label="Search timeline shoots"
              className="w-full h-11 sm:h-8 pl-8 pr-8 text-[13px] sm:text-[12px] bg-bg-secondary border border-border text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent rounded-[2px]"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 h-8 w-8 inline-flex items-center justify-center text-text-muted hover:text-text-primary"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            ) : null}
          </div>

          <label className="inline-flex items-center gap-2 min-h-[44px] sm:min-h-0 text-[11px] sm:text-[10px] uppercase tracking-label text-text-secondary cursor-pointer shrink-0 select-none">
            <input
              type="checkbox"
              checked={hideOldDelivered}
              onChange={(e) => setHideOldDelivered(e.target.checked)}
              className="accent-text-primary"
            />
            Hide delivered &gt;30d
          </label>
        </div>
      </div>

      {/* Mobile Stage Tabs + Stacked Cards (< 768px, NO dnd-kit listeners) */}
      {!isDesktop ? (
        <div className="md:hidden space-y-3">
        <div
          role="tablist"
          aria-label="Production stages"
          className="-mx-4 px-4 flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-border pb-2"
        >
          {PRODUCTION_STAGES.map((col) => {
            const active = mobileStage === col.stage;
            const count = grouped[col.stage].length;
            return (
              <button
                key={col.stage}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMobileStage(col.stage)}
                className={cn(
                  "inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 border text-[11px] uppercase tracking-label whitespace-nowrap shrink-0 transition-colors rounded-[2px]",
                  active
                    ? "border-text-primary bg-bg-elevated text-text-primary font-medium"
                    : "border-border bg-bg-secondary text-text-muted hover:text-text-primary"
                )}
              >
                <span>{col.shortLabel}</span>
                <span className="tabular-nums opacity-80">({count})</span>
              </button>
            );
          })}
        </div>

        {grouped[mobileStage].length === 0 ? (
          <div className="border border-dashed border-border p-8 text-center">
            <p className="text-[13px] text-text-muted">
              No shoots in{" "}
              {PRODUCTION_STAGES.find((s) => s.stage === mobileStage)?.label}
              {query || serviceFilter !== "all" || pendingOnly
                ? " matching active filters."
                : "."}
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {grouped[mobileStage].map((event) => (
              <li key={event.id}>
                <ProductionTicketCard
                  event={event}
                  stage={mobileStage}
                  enableDrag={false}
                  isSyncing={syncingIds.has(event.id)}
                  onOpenDetail={onOpenDetail}
                  onToggleService={onToggleService}
                  onAssignService={onAssignService}
                  onMoveStage={onMoveStage}
                />
              </li>
            ))}
          </ul>
        )}
        </div>
      ) : null}

      {/* Desktop 5-Column Kanban Board (>= 768px) */}
      <div className="hidden md:block">
        {isDesktop ? (
          <DndContext
            sensors={sensors}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onDragCancel={() => setActiveDragId(null)}
          >
            <div data-testid="timeline-board-scroll" className="overflow-x-auto pb-2">
              <div className="grid grid-cols-5 gap-2 xl:gap-2.5 min-w-[760px] lg:min-w-0 items-start">
                {PRODUCTION_STAGES.map((col) => (
                  <DroppableStageColumn
                    key={col.stage}
                    stage={col.stage}
                    label={col.shortLabel}
                    hint={col.hint}
                    accentClass={col.accentClass}
                    events={grouped[col.stage]}
                    enableDrag
                    isDragActive={activeDragId !== null}
                    isOriginStage={activeDragStage === col.stage}
                    willConfirmIncomplete={
                      col.stage === "delivered" &&
                      activeDragHasUnfinishedServices
                    }
                    syncingIds={syncingIds}
                    onOpenDetail={onOpenDetail}
                    onToggleService={onToggleService}
                    onAssignService={onAssignService}
                    onMoveStage={onMoveStage}
                  />
                ))}
              </div>
            </div>
            <DragOverlay>
              {activeDragEvent ? (
                <div className="w-[216px] rotate-[-1deg]">
                  <ProductionTicketCard
                    event={activeDragEvent}
                    stage={deriveProductionStage(activeDragEvent)}
                    enableDrag={false}
                    isOverlay
                    onOpenDetail={() => {}}
                    onToggleService={() => {}}
                    onAssignService={() => {}}
                    onMoveStage={() => {}}
                  />
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>
        ) : null}
      </div>
    </div>
  );
}
