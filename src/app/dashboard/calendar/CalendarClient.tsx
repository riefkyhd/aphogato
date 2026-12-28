"use client";

import {
  addMonths,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  subMonths,
} from "date-fns";
import dynamic from "next/dynamic";
import { Camera, ChevronLeft, ChevronRight, Download, FileSpreadsheet, Info } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useUserPreferencesContext } from "@/components/preferences/UserPreferencesProvider";
import { toast } from "sonner";
import { FEATURES } from "@/lib/features";
import { DashboardMain } from "@/components/layout/DashboardShell";
import { CalendarMonthGrid } from "@/components/calendar/CalendarMonthGrid";
import { ConnectGoogleCalendarButton } from "@/components/calendar/ConnectGoogleCalendarButton";
import { usePrivacyLockContext } from "@/components/privacy/PrivacyLockProvider";
import type { CalendarProject } from "@/components/calendar/EventDetailPanel";
import { emitTodayEventsFromList } from "@/lib/calendar/todayEventsSync";
import {
  PAYMENT_STATUS_LABELS,
  type PaymentStatus,
} from "@/lib/calendar/serviceTags";
import {
  PRODUCTION_STAGES,
  deriveProductionStage,
  getEventServiceKeys,
  getServiceCompletionSummary,
  mapStageToEventStatus,
  markAllServicesDone,
  shouldConfirmIncompleteDelivery,
  toggleServiceProgress,
} from "@/lib/calendar/productionTimeline";
import { createKeyedMutationQueue } from "@/lib/calendar/productionMutationQueue";
import type { EventFormPrefill } from "@/components/calendar/EventFormModal";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Skeleton } from "@/components/loading/Skeleton";
import {
  PageToolbarActions,
  toolbarButtonClass,
} from "@/components/ui/PageToolbarActions";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Tooltip } from "@/components/ui/Tooltip";
import type { FinanceEventOption } from "@/lib/finance/financeOptions";

const CalendarListView = dynamic(
  () =>
    import("@/components/calendar/CalendarListView").then(
      (m) => m.CalendarListView
    ),
  {
    ssr: false,
    loading: () => (
      <div className="space-y-2 py-2" aria-busy="true">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
    ),
  }
);

const ProductionTimelineView = dynamic(
  () =>
    import("@/components/calendar/ProductionTimelineView").then(
      (m) => m.ProductionTimelineView
    ),
  {
    ssr: false,
    loading: () => (
      <div className="space-y-3" aria-busy="true" aria-label="Loading production timeline">
        <div className="flex gap-2">
          <Skeleton className="h-8 w-16" />
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-8 w-20" />
        </div>
        <div className="hidden md:grid md:grid-cols-5 gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-64 w-full" />
          ))}
        </div>
        <div className="md:hidden space-y-2">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    ),
  }
);

const EventDetailPanel = dynamic(
  () =>
    import("@/components/calendar/EventDetailPanel").then(
      (m) => m.EventDetailPanel
    ),
  { ssr: false }
);

const EventFormModal = dynamic(
  () =>
    import("@/components/calendar/EventFormModal").then(
      (m) => m.EventFormModal
    ),
  { ssr: false }
);

const DeleteEventDialog = dynamic(
  () =>
    import("@/components/calendar/DeleteEventDialog").then(
      (m) => m.DeleteEventDialog
    ),
  { ssr: false }
);

const ExportSocialModal = dynamic(
  () =>
    import("@/components/calendar/ExportSocialModal").then(
      (m) => m.ExportSocialModal
    ),
  { ssr: false }
);
import { parseMoneyInput } from "@/lib/finance/formatMoney";
import { normalizeExpense, normalizeIncome } from "@/lib/finance/normalize";
import type {
  CalendarEvent,
  ExpenseEntry,
  IncomeEntry,
  ProductionStage,
} from "@/lib/types";
import { cn } from "@/lib/utils";

type ViewMode = "month" | "list" | "timeline";

export function CalendarClient({
  initialEvents,
  projects,
  isGoogleConnected,
  isOAuthConfigured,
}: {
  initialEvents: CalendarEvent[];
  projects: CalendarProject[];
  isGoogleConnected: boolean;
  isOAuthConfigured: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { guardSensitiveAction } = usePrivacyLockContext();
  const { preferences, loaded: prefsLoaded } = useUserPreferencesContext();
  const [events, setEvents] = useState<CalendarEvent[]>(initialEvents);
  const eventsRef = useRef<CalendarEvent[]>(initialEvents);
  eventsRef.current = events;
  const didMountEventsRef = useRef(false);

  useEffect(() => {
    setEvents(initialEvents);
  }, [initialEvents]);

  useEffect(() => {
    if (!didMountEventsRef.current) {
      didMountEventsRef.current = true;
      return;
    }
    emitTodayEventsFromList(events);
  }, [events]);

  const [incomeByEventId, setIncomeByEventId] = useState<
    Record<string, IncomeEntry>
  >({});
  const [panelExpenses, setPanelExpenses] = useState<ExpenseEntry[]>([]);
  const [panelFinanceLoading, setPanelFinanceLoading] = useState(false);
  const queryViewParam = searchParams.get("view");
  const initialParamView: ViewMode | null =
    queryViewParam === "timeline" ||
    queryViewParam === "list" ||
    queryViewParam === "month"
      ? queryViewParam
      : null;

  const [view, setView] = useState<ViewMode>(initialParamView ?? "month");
  const [viewInitialized, setViewInitialized] = useState(
    Boolean(initialParamView)
  );
  const [currentMonth, setCurrentMonth] = useState(() => new Date());

  useEffect(() => {
    if (initialParamView) {
      setView(initialParamView);
      setViewInitialized(true);
    }
  }, [initialParamView]);

  useEffect(() => {
    if (!initialParamView && prefsLoaded && !viewInitialized) {
      setView(preferences.defaultCalendarView);
      setViewInitialized(true);
    }
  }, [
    initialParamView,
    prefsLoaded,
    preferences.defaultCalendarView,
    viewInitialized,
  ]);
  const [panelEvent, setPanelEvent] = useState<CalendarEvent | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [formInitialDate, setFormInitialDate] = useState<Date | null>(null);
  const [formPrefill, setFormPrefill] = useState<EventFormPrefill | null>(null);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [socialModalOpen, setSocialModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const productionQueueRef = useRef(createKeyedMutationQueue());
  const confirmedEventMapRef = useRef<Map<string, CalendarEvent>>(new Map());
  const syncDelayTimersRef = useRef<
    Map<string, ReturnType<typeof setTimeout>>
  >(new Map());
  const [syncingEventIds, setSyncingEventIds] = useState<Set<string>>(
    () => new Set()
  );
  const [pendingDeliveryEvent, setPendingDeliveryEvent] =
    useState<CalendarEvent | null>(null);
  const [confirmingDelivery, setConfirmingDelivery] = useState(false);

  useEffect(() => {
    const timers = syncDelayTimersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const panelOpen = Boolean(panelEvent);
  const [hasOpenedPanel, setHasOpenedPanel] = useState(false);

  useEffect(() => {
    if (panelOpen) {
      setHasOpenedPanel(true);
    }
  }, [panelOpen]);
  const viewingTodayMonth = isSameMonth(currentMonth, new Date());
  const unsyncedCount = useMemo(
    () => events.filter((e) => !e.google_event_id).length,
    [events]
  );

  const isMonthScoped = view === "month" || view === "list";

  const exportEvents = useMemo(() => {
    if (!isMonthScoped) return events;
    return events.filter((e) =>
      isSameMonth(parseISO(e.shoot_date), currentMonth)
    );
  }, [events, isMonthScoped, currentMonth]);

  const handleExportExcel = useCallback(async () => {
    if (exportEvents.length === 0) {
      toast.error("No events to export for this view");
      return;
    }
    setExportingExcel(true);
    try {
      const { exportCalendarExcel } = await import(
        "@/lib/calendar/exportCalendarExcel"
      );
      await exportCalendarExcel(exportEvents, {
        title: isMonthScoped
          ? `Shoot Schedule • ${format(currentMonth, "MMMM yyyy")}`
          : "Shoot Schedule • All Events",
        filename: isMonthScoped
          ? `shoot-schedule-${format(currentMonth, "yyyy-MM")}.xlsx`
          : `shoot-schedule-all-${format(new Date(), "yyyy-MM-dd")}.xlsx`,
      });
      toast.success("Excel schedule downloaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Excel export failed");
    } finally {
      setExportingExcel(false);
    }
  }, [exportEvents, isMonthScoped, currentMonth]);

  const panelFinanceRequestId = useRef(0);

  const loadPanelFinance = useCallback(async (eventId: string) => {
    const requestId = ++panelFinanceRequestId.current;
    setPanelFinanceLoading(true);
    setPanelExpenses([]);
    try {
      const [incomeRes, expensesRes] = await Promise.all([
        fetch(`/api/finance/income?event_id=${encodeURIComponent(eventId)}`),
        fetch(`/api/finance/expenses?event_id=${encodeURIComponent(eventId)}`),
      ]);
      if (requestId !== panelFinanceRequestId.current) return;

      const incomeJson = (await incomeRes.json()) as IncomeEntry[];
      const expensesJson = (await expensesRes.json()) as ExpenseEntry[];
      if (incomeRes.ok && Array.isArray(incomeJson) && incomeJson[0]) {
        setIncomeByEventId((prev) => ({
          ...prev,
          [eventId]: normalizeIncome(incomeJson[0]),
        }));
      }
      if (expensesRes.ok && Array.isArray(expensesJson)) {
        setPanelExpenses(expensesJson.map((row) => normalizeExpense(row)));
      }
    } catch {
      if (requestId === panelFinanceRequestId.current) {
        setPanelExpenses([]);
      }
    } finally {
      if (requestId === panelFinanceRequestId.current) {
        setPanelFinanceLoading(false);
      }
    }
  }, []);

  const openEvent = useCallback((ev: CalendarEvent) => {
    setPanelEvent(ev);
  }, []);

  useEffect(() => {
    if (panelEvent) {
      void loadPanelFinance(panelEvent.id);
    } else {
      setPanelExpenses([]);
    }
  }, [panelEvent, loadPanelFinance]);

  const closePanel = useCallback(() => {
    setPanelEvent(null);
  }, []);

  const openNewEvent = useCallback((date?: Date) => {
    setEditingEvent(null);
    setFormPrefill(null);
    setFormInitialDate(date ?? null);
    setModalOpen(true);
  }, []);

  useEffect(() => {
    if (searchParams.get("new") !== "1") return;

    const duration = searchParams.get("duration")?.trim();
    const noteParts = [
      searchParams.get("notes")?.trim(),
      duration ? `Duration: ${duration}` : "",
    ].filter(Boolean);

    setEditingEvent(null);
    setFormInitialDate(null);
    setFormPrefill({
      title: searchParams.get("title")?.trim() ?? "",
      clientName: searchParams.get("client")?.trim() ?? "",
      shootDate: searchParams.get("date")?.trim() ?? "",
      location: searchParams.get("location")?.trim() ?? "",
      notes: noteParts.join("\n"),
    });
    setModalOpen(true);
    router.replace("/dashboard/calendar", { scroll: false });
  }, [router, searchParams]);

  useEffect(() => {
    if (searchParams.get("new") === "1") return;
    const queryEventId =
      searchParams.get("event")?.trim() || searchParams.get("id")?.trim();
    if (!queryEventId) return;

    const match = events.find((ev) => ev.id === queryEventId);
    if (!match) return;

    try {
      const parsed = parseISO(match.shoot_date);
      if (!Number.isNaN(parsed.getTime())) {
        setCurrentMonth(startOfMonth(parsed));
      }
    } catch {
      // Ignore malformed dates and keep active month
    }
    openEvent(match);
    router.replace("/dashboard/calendar", { scroll: false });
  }, [events, openEvent, router, searchParams]);

  const openEditEvent = useCallback(() => {
    if (!panelEvent) return;
    setFormPrefill(null);
    setEditingEvent(panelEvent);
    setFormInitialDate(null);
    setModalOpen(true);
  }, [panelEvent]);

  const saveEventIncome = useCallback(
    async (
      eventId: string,
      incomeRaw: unknown,
      shootDate: string,
      clientName: string | null
    ) => {
      const raw =
        typeof incomeRaw === "string" ? incomeRaw.trim() : "";
      if (!raw) return;
      const amount = parseMoneyInput(raw);
      if (amount === null) {
        toast.error("Invalid income amount");
        throw new Error("invalid income");
      }
      const res = await fetch("/api/finance/income", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event_id: eventId,
          amount,
          entry_date: shootDate,
          client_name: clientName,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error ?? "Failed to save income");
        throw new Error("income save failed");
      }
      const entry = json as IncomeEntry;
      setIncomeByEventId((prev) => ({ ...prev, [eventId]: entry }));
    },
    []
  );

  const handleSave = useCallback(
    async (payload: Record<string, unknown>) => {
      const { income_amount: incomeRaw, ...eventPayload } = payload;
      setSaving(true);
      try {
        if (editingEvent) {
          const res = await fetch(`/api/calendar/events/${editingEvent.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(eventPayload),
          });
          const json = await res.json();
          if (!res.ok) {
            toast.error(json.error ?? "Failed to update event");
            return;
          }
          const updated = json as CalendarEvent;
          setEvents((prev) =>
            prev.map((e) => (e.id === updated.id ? updated : e))
          );
          setPanelEvent((p) => (p?.id === updated.id ? updated : p));
          await saveEventIncome(
            updated.id,
            incomeRaw,
            updated.shoot_date,
            updated.client_name
          );
          toast.success("Event updated");
        } else {
          const res = await fetch("/api/calendar/events", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(eventPayload),
          });
          const json = await res.json();
          if (!res.ok) {
            toast.error(json.error ?? "Failed to create event");
            return;
          }
          const created = json as CalendarEvent;
          setEvents((prev) =>
            [...prev, created].sort((a, b) =>
              a.shoot_date.localeCompare(b.shoot_date)
            )
          );
          await saveEventIncome(
            created.id,
            incomeRaw,
            created.shoot_date,
            created.client_name
          );
          toast.success("Event created");
        }
        setModalOpen(false);
        setEditingEvent(null);
      } catch (err) {
        if (
          err instanceof Error &&
          (err.message === "invalid income" || err.message === "income save failed")
        ) {
          return;
        }
        toast.error(
          err instanceof Error ? err.message : "Failed to save event"
        );
      } finally {
        setSaving(false);
      }
    },
    [editingEvent, saveEventIncome]
  );

  const financeEvents: FinanceEventOption[] = useMemo(
    () =>
      events.map((e) => ({
        id: e.id,
        title: e.title,
        shoot_date: e.shoot_date,
        client_name: e.client_name,
        project_id: e.project_id,
      })),
    [events]
  );

  const refreshExpenses = useCallback(async () => {
    if (!panelEvent) return;
    try {
      const res = await fetch(
        `/api/finance/expenses?event_id=${encodeURIComponent(panelEvent.id)}`
      );
      const json = await res.json();
      if (!res.ok || !Array.isArray(json)) return;
      setPanelExpenses(json.map((row: ExpenseEntry) => normalizeExpense(row)));
    } catch {
      // ignore
    }
  }, [panelEvent]);

  const handlePaymentStatusChange = useCallback(
    async (nextStatus: PaymentStatus) => {
      if (!panelEvent) return;
      try {
        const res = await fetch(`/api/calendar/events/${panelEvent.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ payment_status: nextStatus }),
        });
        const json = await res.json();
        if (!res.ok) {
          toast.error(json.error ?? "Failed to update payment status");
          return;
        }
        const updated = json as CalendarEvent;
        setEvents((prev) =>
          prev.map((e) => (e.id === updated.id ? updated : e))
        );
        setPanelEvent(updated);
        toast.success(`Payment marked as ${PAYMENT_STATUS_LABELS[nextStatus]}`);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Network error");
      }
    },
    [panelEvent]
  );

  const scheduleSyncIndicator = useCallback((eventId: string) => {
    if (syncDelayTimersRef.current.has(eventId)) return;
    const timer = setTimeout(() => {
      syncDelayTimersRef.current.delete(eventId);
      if (productionQueueRef.current.getPendingCount(eventId) > 0) {
        setSyncingEventIds((prev) => {
          if (prev.has(eventId)) return prev;
          const next = new Set(prev);
          next.add(eventId);
          return next;
        });
      }
    }, 250);
    syncDelayTimersRef.current.set(eventId, timer);
  }, []);

  const clearSyncIndicator = useCallback((eventId: string) => {
    const timer = syncDelayTimersRef.current.get(eventId);
    if (timer) {
      clearTimeout(timer);
      syncDelayTimersRef.current.delete(eventId);
    }
    setSyncingEventIds((prev) => {
      if (!prev.has(eventId)) return prev;
      const next = new Set(prev);
      next.delete(eventId);
      return next;
    });
  }, []);

  const executeProductionPatch = useCallback(
    (
      targetEvent: CalendarEvent,
      patch: {
        production_stage?: ProductionStage;
        toggle_service?: { service: string; done: boolean };
        mark_all_services_done?: boolean;
        services?: string[];
      },
      options?: { isUndo?: boolean }
    ): Promise<void> => {
      const currentEvent =
        eventsRef.current.find((e) => e.id === targetEvent.id) ?? targetEvent;
      const eventId = currentEvent.id;

      if (productionQueueRef.current.getPendingCount(eventId) === 0) {
        confirmedEventMapRef.current.set(eventId, currentEvent);
      }

      const previousStage = deriveProductionStage(currentEvent);
      const nowIso = new Date().toISOString();

      let nextServices = currentEvent.services;
      if (patch.services !== undefined) {
        nextServices = patch.services;
      }

      let nextProgress = currentEvent.service_progress ?? {};
      if (patch.toggle_service) {
        nextProgress = toggleServiceProgress(
          nextProgress,
          patch.toggle_service.service,
          patch.toggle_service.done,
          nowIso
        );
      }
      if (patch.mark_all_services_done) {
        nextProgress = markAllServicesDone(
          nextProgress,
          getEventServiceKeys({ services: nextServices }),
          nowIso
        );
      }

      const nextStage = patch.production_stage;
      const optimistic: CalendarEvent = {
        ...currentEvent,
        services: nextServices,
        service_progress: nextProgress,
        ...(nextStage
          ? {
              production_stage: nextStage,
              stage_updated_at: nowIso,
              status:
                (currentEvent.status as string) === "cancelled"
                  ? currentEvent.status
                  : mapStageToEventStatus(nextStage),
            }
          : {}),
      };

      const nextList = eventsRef.current.map((e) =>
        e.id === eventId ? optimistic : e
      );
      eventsRef.current = nextList;
      setEvents(nextList);
      setPanelEvent((p) => (p?.id === eventId ? optimistic : p));

      if (patch.production_stage && !options?.isUndo) {
        const label =
          PRODUCTION_STAGES.find((s) => s.stage === patch.production_stage)
            ?.shortLabel ?? patch.production_stage;
        toast(`Moved to ${label}`, {
          action: {
            label: "Undo",
            onClick: () => {
              void executeProductionPatch(
                optimistic,
                { production_stage: previousStage },
                { isUndo: true }
              );
            },
          },
        });
      } else if (patch.toggle_service?.done) {
        const summary = getServiceCompletionSummary(optimistic);
        const stage = deriveProductionStage(optimistic);
        if (
          summary.totalCount > 0 &&
          summary.allDone &&
          (stage === "editing" || stage === "review")
        ) {
          toast.success("All deliverables complete", {
            action: {
              label: "Deliver",
              onClick: () => {
                void executeProductionPatch(optimistic, {
                  production_stage: "delivered",
                });
              },
            },
          });
        }
      } else if (patch.services) {
        toast.success("Service tags updated");
      }

      scheduleSyncIndicator(eventId);

      return productionQueueRef.current.enqueue<CalendarEvent>(
        eventId,
        async () => {
          const res = await fetch(
            `/api/calendar/events/${eventId}/production`,
            {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(patch),
            }
          );
          const json = await res.json();
          if (!res.ok) {
            throw new Error(json.error ?? "Failed to update production state");
          }
          return json as CalendarEvent;
        },
        {
          onSuccess: (updated, isQueueDrained) => {
            confirmedEventMapRef.current.set(updated.id, updated);
            if (isQueueDrained) {
              clearSyncIndicator(updated.id);
              const reconciled = eventsRef.current.map((e) =>
                e.id === updated.id ? updated : e
              );
              eventsRef.current = reconciled;
              setEvents(reconciled);
              setPanelEvent((p) => (p?.id === updated.id ? updated : p));
            }
          },
          onError: (err, isQueueDrained) => {
            const fallback =
              confirmedEventMapRef.current.get(eventId) ?? currentEvent;
            if (isQueueDrained) {
              clearSyncIndicator(eventId);
              const reverted = eventsRef.current.map((e) =>
                e.id === eventId ? fallback : e
              );
              eventsRef.current = reverted;
              setEvents(reverted);
              setPanelEvent((p) => (p?.id === eventId ? fallback : p));
            }
            toast.error(
              err instanceof Error
                ? err.message
                : "Failed to update production state",
              {
                action: {
                  label: "Retry",
                  onClick: () => {
                    void executeProductionPatch(fallback, patch);
                  },
                },
              }
            );
          },
        }
      );
    },
    [clearSyncIndicator, scheduleSyncIndicator]
  );

  const handleToggleService = useCallback(
    (targetEvent: CalendarEvent, serviceKey: string, nextDone: boolean) => {
      void executeProductionPatch(targetEvent, {
        toggle_service: { service: serviceKey, done: nextDone },
      });
    },
    [executeProductionPatch]
  );

  const handleAssignService = useCallback(
    (targetEvent: CalendarEvent, serviceKey: string) => {
      const existing = getEventServiceKeys(targetEvent);
      const next = Array.from(new Set([...existing, serviceKey]));
      void executeProductionPatch(targetEvent, { services: next });
    },
    [executeProductionPatch]
  );

  const handleMoveProductionStage = useCallback(
    (targetEvent: CalendarEvent, targetStage: ProductionStage) => {
      const check = shouldConfirmIncompleteDelivery(targetEvent, targetStage);
      if (check.needsConfirm) {
        setPendingDeliveryEvent(targetEvent);
        return;
      }
      void executeProductionPatch(targetEvent, {
        production_stage: targetStage,
      });
    },
    [executeProductionPatch]
  );

  const confirmIncompleteDelivery = useCallback(async () => {
    if (!pendingDeliveryEvent) return;
    setConfirmingDelivery(true);
    try {
      await executeProductionPatch(pendingDeliveryEvent, {
        production_stage: "delivered",
        mark_all_services_done: true,
      });
      setPendingDeliveryEvent(null);
    } finally {
      setConfirmingDelivery(false);
    }
  }, [executeProductionPatch, pendingDeliveryEvent]);

  const panelIncome = panelEvent
    ? incomeByEventId[panelEvent.id] ?? null
    : null;
  const editIncomeAmount = editingEvent
    ? incomeByEventId[editingEvent.id]?.amount != null
      ? String(incomeByEventId[editingEvent.id]!.amount)
      : ""
    : "";

  const requestDelete = useCallback(() => {
    if (!panelEvent) return;
    setDeleteDialogOpen(true);
  }, [panelEvent]);

  const executeDelete = useCallback(async () => {
    if (!panelEvent) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/calendar/events/${panelEvent.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error ?? "Failed to delete event");
        return;
      }
      setEvents((prev) => prev.filter((e) => e.id !== panelEvent.id));
      setDeleteDialogOpen(false);
      closePanel();
      toast.success("Event deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete");
    } finally {
      setDeleting(false);
    }
  }, [panelEvent, closePanel]);

  const confirmDelete = useCallback(() => {
    guardSensitiveAction(() => void executeDelete(), {
      title: "Delete event",
      description: "Enter your privacy PIN to delete this calendar event.",
    });
  }, [guardSensitiveAction, executeDelete]);

  const handleGlobalSync = useCallback(async () => {
    if (!isGoogleConnected) {
      toast.error("Connect Google Calendar first");
      return;
    }
    setSyncing(true);
    try {
      const res = await fetch("/api/calendar/sync-all", { method: "POST" });
      const json = (await res.json()) as {
        error?: string;
        synced?: number;
        errors?: string[];
        events?: CalendarEvent[];
      };
      if (!res.ok) {
        toast.error(json.error ?? "Sync failed");
        return;
      }
      if (Array.isArray(json.events)) {
        setEvents(json.events as CalendarEvent[]);
        setPanelEvent((p) => {
          if (!p) return p;
          const next = (json.events as CalendarEvent[]).find(
            (e) => e.id === p.id
          );
          return next ?? p;
        });
      }
      const synced = json.synced ?? 0;
      const errors = (json.errors ?? []) as string[];
      if (errors.length > 0) {
        toast.warning(
          `Synced ${synced} event${synced === 1 ? "" : "s"}. ${errors.length} failed: ${errors[0]}`
        );
      } else if (synced > 0) {
        toast.success(
          `Synced ${synced} event${synced === 1 ? "" : "s"} to Google Calendar`
        );
      } else {
        toast.message("All events are already up to date on Google");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Sync failed");
    } finally {
      setSyncing(false);
    }
  }, [isGoogleConnected]);

  return (
    <DashboardMain className="min-h-[calc(100dvh-8.5rem)] lg:min-h-[calc(100dvh-3.5rem)] flex flex-col">
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 sm:gap-4 mb-4 sm:mb-6">
        <h1 className="text-xl sm:text-2xl font-light tracking-[0.05em] uppercase">
          Calendar
        </h1>
        <PageToolbarActions>
          <Tooltip
            label="Export social media schedule graphic (Story & Feed)"
            className={toolbarButtonClass}
          >
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="w-full"
              aria-label="Export social media schedule graphic"
              onClick={() => setSocialModalOpen(true)}
            >
              <Camera className="h-3.5 w-3.5 shrink-0" aria-hidden />
              Social Image
            </Button>
          </Tooltip>
          <Tooltip
            label="Export beautified Excel schedule (.xlsx)"
            className={toolbarButtonClass}
          >
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="w-full"
              loading={exportingExcel}
              disabled={exportingExcel}
              aria-label="Export beautified Excel schedule"
              onClick={() => void handleExportExcel()}
            >
              <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" aria-hidden />
              {exportingExcel ? "Exporting…" : "Excel"}
            </Button>
          </Tooltip>
          <Tooltip label="Export schedule as PDF" className={toolbarButtonClass}>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="w-full"
              loading={exporting}
              disabled={exporting}
              aria-label="Export schedule as PDF"
              onClick={() => {
              if (exportEvents.length === 0) {
                toast.error("No events to export for this view");
                return;
              }
              setExporting(true);
              void import("@/lib/calendar/exportCalendarListPdf")
                .then(({ exportCalendarListPdf }) =>
                  exportCalendarListPdf(exportEvents, {
                    title: isMonthScoped
                      ? `Shoot schedule • ${format(currentMonth, "MMMM yyyy")}`
                      : "Shoot schedule • all events",
                    filename: isMonthScoped
                      ? `shoot-schedule-${format(currentMonth, "yyyy-MM")}.pdf`
                      : undefined,
                  })
                )
                .then(() => toast.success("Schedule PDF downloaded"))
                .catch((err) =>
                  toast.error(
                    err instanceof Error ? err.message : "Export failed"
                  )
                )
                .finally(() => setExporting(false));
              }}
            >
              {!exporting && <Download className="h-3.5 w-3.5 shrink-0" aria-hidden />}
              {exporting ? "Exporting…" : "PDF"}
            </Button>
          </Tooltip>
          {FEATURES.googleCalendarSync ? (
            isGoogleConnected ? (
            <Tooltip
              label="Sync all events to Google Calendar"
              className={toolbarButtonClass}
            >
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={syncing}
                className="w-full"
                aria-label="Sync all events to Google Calendar"
                onClick={handleGlobalSync}
              >
                {syncing
                  ? "Syncing…"
                  : `Sync all${unsyncedCount > 0 ? ` (${unsyncedCount})` : ""}`}
              </Button>
            </Tooltip>
          ) : (
            <Tooltip label="Connect Google Calendar" className={toolbarButtonClass}>
              <ConnectGoogleCalendarButton
                isOAuthConfigured={isOAuthConfigured}
                fullWidth
              />
            </Tooltip>
          )
          ) : null}
          <Tooltip label="Create new calendar event" className={toolbarButtonClass}>
            <Button
              type="button"
              size="sm"
              onClick={() => openNewEvent()}
              className="w-full"
              aria-label="Create new calendar event"
            >
              New event
            </Button>
          </Tooltip>
        </PageToolbarActions>
      </div>

      {view !== "timeline" ? (
        <div className="mb-4 rounded-sm border border-border bg-bg-secondary px-3 py-2.5 sm:px-4">
          <div className="flex gap-2 text-[12px] text-text-secondary leading-relaxed">
            <Info className="h-4 w-4 shrink-0 text-text-muted mt-0.5" aria-hidden />
            <p>
              <span className="text-text-primary font-medium">Export PDF</span>{" "}
              saves the list view as a printable schedule (
              {isMonthScoped ? "current month" : "all events"}).{" "}
              {isGoogleConnected ? (
                <>
                  <span className="text-text-primary font-medium">Sync all</span>{" "}
                  pushes shoots to Google Calendar for phone reminders.
                </>
              ) : (
                <>
                  Use Connect Google to sync shoots to your phone calendar.
                </>
              )}
            </p>
          </div>
        </div>
      ) : null}

      <div
        className={cn(
          "flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 border-b border-border",
          view === "timeline"
            ? "sm:justify-end mb-3 pb-3"
            : "justify-between mb-4 pb-4"
        )}
      >
        {view !== "timeline" ? (
          <div className="flex items-center justify-center sm:justify-start gap-2">
            <Tooltip label="Previous month">
              <button
                type="button"
                onClick={() => setCurrentMonth((m) => subMonths(m, 1))}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-text-muted hover:text-text-primary transition-colors"
                aria-label="Previous month"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            </Tooltip>
            <span className="text-[12px] sm:text-[13px] uppercase tracking-label text-text-primary min-w-0 sm:min-w-[140px] text-center px-1">
              {format(currentMonth, "MMMM yyyy")}
            </span>
            <Tooltip label="Next month">
              <button
                type="button"
                onClick={() => setCurrentMonth((m) => addMonths(m, 1))}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-text-muted hover:text-text-primary transition-colors"
                aria-label="Next month"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </Tooltip>
            <Tooltip label="Jump to current month">
              <button
                type="button"
                onClick={() => setCurrentMonth(startOfMonth(new Date()))}
                disabled={viewingTodayMonth}
                className={cn(
                  "ml-1 px-2.5 py-1 text-[11px] uppercase tracking-label border border-border transition-colors",
                  viewingTodayMonth
                    ? "text-text-muted opacity-50 cursor-default"
                    : "text-text-secondary hover:text-text-primary hover:bg-bg-elevated"
                )}
                aria-label="Go to today"
              >
                Today
              </button>
            </Tooltip>
          </div>
        ) : null}
        <SegmentedControl<ViewMode>
          value={view}
          options={[
            { value: "month", label: "Month" },
            { value: "list", label: "List" },
            { value: "timeline", label: "Timeline" },
          ]}
          onChange={setView}
          aria-label="Calendar view"
          className="w-full sm:w-auto"
        />
      </div>

      <div className="flex flex-1 min-h-0 relative">
        <div className="flex-1 min-w-0 overflow-auto">
          {view === "month" ? (
            <CalendarMonthGrid
              events={events}
              currentMonth={currentMonth}
              onEventClick={openEvent}
              onDayClick={(date) => openNewEvent(date)}
            />
          ) : view === "list" ? (
            <CalendarListView
              events={events}
              currentMonth={currentMonth}
              onEventClick={openEvent}
              onCreateEvent={() => openNewEvent()}
            />
          ) : (
            <ProductionTimelineView
              events={events}
              syncingIds={syncingEventIds}
              onOpenDetail={openEvent}
              onCreateEvent={() => openNewEvent()}
              onToggleService={handleToggleService}
              onAssignService={handleAssignService}
              onMoveStage={handleMoveProductionStage}
            />
          )}
        </div>
        {hasOpenedPanel ? (
          <EventDetailPanel
            event={panelEvent}
            projects={projects}
            isGoogleConnected={isGoogleConnected}
            isOAuthConfigured={isOAuthConfigured}
            income={panelIncome}
            eventExpenses={panelExpenses}
            financeLoading={panelFinanceLoading}
            financeEvents={financeEvents}
            financeProjects={projects}
            onExpensesChanged={() => void refreshExpenses()}
            onPaymentStatusChange={handlePaymentStatusChange}
            productionSyncing={Boolean(
              panelEvent && syncingEventIds.has(panelEvent.id)
            )}
            onMoveStage={handleMoveProductionStage}
            onToggleService={handleToggleService}
            onAssignService={handleAssignService}
            open={panelOpen}
            onEdit={openEditEvent}
            onDelete={requestDelete}
            onClose={closePanel}
          />
        ) : null}
      </div>

      <ConfirmDialog
        open={pendingDeliveryEvent !== null}
        title="Unfinished deliverables"
        description={
          pendingDeliveryEvent
            ? (() => {
                const { missingLabels } = shouldConfirmIncompleteDelivery(
                  pendingDeliveryEvent,
                  "delivered"
                );
                const list = missingLabels.join(", ");
                const verb = missingLabels.length === 1 ? "is" : "are";
                return `${list} ${verb} still unchecked. Mark all services as done and move to Delivered?`;
              })()
            : ""
        }
        confirmLabel={
          confirmingDelivery ? "Delivering…" : "Mark All Done & Deliver"
        }
        confirming={confirmingDelivery}
        onClose={() => {
          if (!confirmingDelivery) setPendingDeliveryEvent(null);
        }}
        onConfirm={() => void confirmIncompleteDelivery()}
      />

      {modalOpen ? (
        <EventFormModal
          open={modalOpen}
          initialDate={formInitialDate}
          event={editingEvent}
          projects={projects}
          initialIncomeAmount={editIncomeAmount}
          prefill={formPrefill}
          saving={saving}
          onSave={handleSave}
          onClose={() => {
            if (!saving) {
              setModalOpen(false);
              setEditingEvent(null);
              setFormPrefill(null);
            }
          }}
        />
      ) : null}

      {deleteDialogOpen ? (
        <DeleteEventDialog
          open={deleteDialogOpen}
          title={panelEvent?.title ?? ""}
          wasSynced={Boolean(panelEvent?.google_event_id)}
          isGoogleConnected={isGoogleConnected}
          deleting={deleting}
          onClose={() => !deleting && setDeleteDialogOpen(false)}
          onConfirm={confirmDelete}
        />
      ) : null}

      {socialModalOpen ? (
        <ExportSocialModal
          open={socialModalOpen}
          onClose={() => setSocialModalOpen(false)}
          events={events}
          defaultMonth={currentMonth}
        />
      ) : null}
    </DashboardMain>
  );
}
