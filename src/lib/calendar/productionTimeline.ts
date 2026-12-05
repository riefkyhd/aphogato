import { SERVICE_TAG_LABELS } from "@/lib/calendar/serviceTags";
import type {
  CalendarEvent,
  EventStatus,
  ProductionStage,
  ServiceProgressMap,
} from "@/lib/types";

export const PRODUCTION_STAGES: ReadonlyArray<{
  stage: ProductionStage;
  label: string;
  shortLabel: string;
  hint: string;
  accentClass: string;
}> = [
  {
    stage: "booked",
    label: "Booked",
    shortLabel: "Booked",
    hint: "Upcoming scheduled shoots.",
    accentClass: "text-text-secondary border-border",
  },
  {
    stage: "shooting",
    label: "Shooting",
    shortLabel: "Shooting",
    hint: "Shoot day or active capture.",
    accentClass: "text-amber-400 border-amber-500/40",
  },
  {
    stage: "editing",
    label: "Editing",
    shortLabel: "Editing",
    hint: "Culling, retouching, and video edits.",
    accentClass: "text-status-editing border-status-editing/40",
  },
  {
    stage: "review",
    label: "Review / Partial",
    shortLabel: "Review",
    hint: "Client review, revisions, or partial delivery.",
    accentClass: "text-sky-400 border-sky-500/40",
  },
  {
    stage: "delivered",
    label: "Delivered",
    shortLabel: "Delivered",
    hint: "All booked deliverables sent.",
    accentClass: "text-status-delivered border-status-delivered/40",
  },
] as const;

export const PRODUCTION_STAGE_VALUES: readonly ProductionStage[] =
  PRODUCTION_STAGES.map((s) => s.stage);

export function isProductionStage(value: unknown): value is ProductionStage {
  return (
    typeof value === "string" &&
    (PRODUCTION_STAGE_VALUES as readonly string[]).includes(value)
  );
}

/** Map timeline stage back to CalendarEvent.status for consistent status dots. */
export function mapStageToEventStatus(stage: ProductionStage): EventStatus {
  switch (stage) {
    case "booked":
      return "scheduled";
    case "shooting":
      return "shot";
    case "editing":
    case "review":
      return "editing";
    case "delivered":
      return "delivered";
  }
}

const JAKARTA_DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function getJakartaTodayIso(now: Date = new Date()): string {
  return JAKARTA_DATE_FORMATTER.format(now);
}

/**
 * Resolve production stage from explicit column or smart fallback from legacy status + shoot_date.
 */
export function deriveProductionStage(
  event: Pick<CalendarEvent, "production_stage" | "status" | "shoot_date">,
  todayIso: string = getJakartaTodayIso()
): ProductionStage {
  if (isProductionStage(event.production_stage)) {
    return event.production_stage;
  }

  switch (event.status) {
    case "delivered":
      return "delivered";
    case "editing":
      return "editing";
    case "shot":
      return event.shoot_date >= todayIso ? "shooting" : "editing";
    case "scheduled":
    default:
      return event.shoot_date === todayIso ? "shooting" : "booked";
  }
}

export function normalizeServiceKey(tag: string): string {
  const cleaned = tag.trim().toLowerCase();
  if (cleaned === "photo") return "photography";
  if (cleaned === "video") return "videography";
  return cleaned;
}

export function getServiceLabel(key: string): string {
  const normalized = normalizeServiceKey(key);
  if (SERVICE_TAG_LABELS[normalized]) {
    return SERVICE_TAG_LABELS[normalized];
  }
  return normalized
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");
}

/**
 * Returns active normalized service keys on the event.
 * Keeps `[]` intact when an event is explicitly untagged or missing tags so it can be quick-tagged.
 */
export function getEventServiceKeys(
  event: Pick<CalendarEvent, "services">
): string[] {
  if (!Array.isArray(event.services)) return [];
  const cleaned = event.services
    .map((s) => (typeof s === "string" ? normalizeServiceKey(s) : ""))
    .filter(Boolean);
  return Array.from(new Set(cleaned));
}

export function normalizeServiceProgress(raw: unknown): ServiceProgressMap {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  const result: ServiceProgressMap = {};
  for (const [rawKey, entry] of Object.entries(
    raw as Record<string, unknown>
  )) {
    const key = normalizeServiceKey(rawKey);
    if (!key || !entry || typeof entry !== "object" || Array.isArray(entry)) {
      continue;
    }
    const obj = entry as Record<string, unknown>;
    const done = Boolean(obj.done);
    const doneAt =
      typeof obj.done_at === "string" && obj.done_at.trim()
        ? obj.done_at
        : null;
    result[key] = {
      done,
      ...(done && doneAt ? { done_at: doneAt } : {}),
    };
  }
  return result;
}

export interface ServiceCompletionItem {
  key: string;
  label: string;
  done: boolean;
  doneAt: string | null;
}

export interface ServiceCompletionSummary {
  items: ServiceCompletionItem[];
  doneCount: number;
  totalCount: number;
  allDone: boolean;
  unfinishedLabels: string[];
}

export function getServiceCompletionSummary(
  event: Pick<CalendarEvent, "services" | "service_progress">
): ServiceCompletionSummary {
  const keys = getEventServiceKeys(event);
  const progress = normalizeServiceProgress(event.service_progress);
  const items: ServiceCompletionItem[] = keys.map((key) => {
    const entry = progress[key];
    const done = Boolean(entry?.done);
    return {
      key,
      label: getServiceLabel(key),
      done,
      doneAt: done ? entry?.done_at ?? null : null,
    };
  });
  const doneCount = items.filter((item) => item.done).length;
  const totalCount = items.length;
  const unfinishedLabels = items
    .filter((item) => !item.done)
    .map((item) => item.label);

  return {
    items,
    doneCount,
    totalCount,
    allDone: totalCount === 0 || doneCount === totalCount,
    unfinishedLabels,
  };
}

export function toggleServiceProgress(
  current: ServiceProgressMap | unknown,
  serviceKey: string,
  done?: boolean,
  nowIso: string = new Date().toISOString()
): ServiceProgressMap {
  const normalizedKey = normalizeServiceKey(serviceKey);
  const map = normalizeServiceProgress(current);
  if (!normalizedKey) return map;

  const nextDone =
    typeof done === "boolean" ? done : !Boolean(map[normalizedKey]?.done);
  return {
    ...map,
    [normalizedKey]: nextDone
      ? { done: true, done_at: nowIso }
      : { done: false },
  };
}

export function markAllServicesDone(
  current: ServiceProgressMap | unknown,
  serviceKeys: string[],
  nowIso: string = new Date().toISOString()
): ServiceProgressMap {
  const map = normalizeServiceProgress(current);
  for (const rawKey of serviceKeys) {
    const key = normalizeServiceKey(rawKey);
    if (!key) continue;
    if (!map[key]?.done) {
      map[key] = { done: true, done_at: nowIso };
    }
  }
  return map;
}

export function shouldConfirmIncompleteDelivery(
  event: Pick<CalendarEvent, "services" | "service_progress">,
  targetStage: ProductionStage
): { needsConfirm: boolean; missingLabels: string[] } {
  if (targetStage !== "delivered") {
    return { needsConfirm: false, missingLabels: [] };
  }
  const summary = getServiceCompletionSummary(event);
  if (summary.totalCount === 0 || summary.allDone) {
    return { needsConfirm: false, missingLabels: [] };
  }
  return {
    needsConfirm: true,
    missingLabels: summary.unfinishedLabels,
  };
}

const MS_PER_DAY = 86_400_000;

function parseTimestampMs(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const parsed = Date.parse(iso);
  return Number.isNaN(parsed) ? null : parsed;
}

export function getStageAgingInfo(
  event: Pick<
    CalendarEvent,
    "production_stage" | "status" | "shoot_date" | "stage_updated_at" | "created_at"
  >,
  now: Date = new Date()
): { days: number; isWarning: boolean; label: string } | null {
  const stage = deriveProductionStage(event, getJakartaTodayIso(now));
  if (stage !== "editing" && stage !== "review") return null;

  const refMs =
    parseTimestampMs(event.stage_updated_at) ??
    parseTimestampMs(event.shoot_date ? `${event.shoot_date}T00:00:00Z` : null) ??
    parseTimestampMs(event.created_at);
  if (refMs === null) return null;

  const days = Math.max(0, Math.floor((now.getTime() - refMs) / MS_PER_DAY));
  const stageLabel = stage === "editing" ? "Editing" : "Review";
  return {
    days,
    isWarning: days > 7,
    label: `${stageLabel} · ${days}d`,
  };
}

export function isDeliveredOlderThanDays(
  event: Pick<
    CalendarEvent,
    "production_stage" | "status" | "shoot_date" | "stage_updated_at" | "created_at"
  >,
  days: number = 30,
  now: Date = new Date()
): boolean {
  const stage = deriveProductionStage(event, getJakartaTodayIso(now));
  if (stage !== "delivered") return false;

  const refMs =
    parseTimestampMs(event.shoot_date ? `${event.shoot_date}T00:00:00+07:00` : null) ??
    parseTimestampMs(event.stage_updated_at) ??
    parseTimestampMs(event.created_at);
  if (refMs === null) return false;

  const elapsedDays = (now.getTime() - refMs) / MS_PER_DAY;
  return elapsedDays > days;
}

export function sortStageEvents(
  events: CalendarEvent[],
  stage: ProductionStage
): CalendarEvent[] {
  const copy = [...events];
  if (stage === "delivered") {
    return copy.sort((a, b) => {
      const aMs =
        parseTimestampMs(a.stage_updated_at) ??
        parseTimestampMs(`${a.shoot_date}T00:00:00Z`) ??
        parseTimestampMs(a.created_at) ??
        0;
      const bMs =
        parseTimestampMs(b.stage_updated_at) ??
        parseTimestampMs(`${b.shoot_date}T00:00:00Z`) ??
        parseTimestampMs(b.created_at) ??
        0;
      if (bMs !== aMs) return bMs - aMs;
      return b.shoot_date.localeCompare(a.shoot_date);
    });
  }

  return copy.sort((a, b) => {
    const byDate = a.shoot_date.localeCompare(b.shoot_date);
    if (byDate !== 0) return byDate;
    const byTime = (a.shoot_time ?? "").localeCompare(b.shoot_time ?? "");
    if (byTime !== 0) return byTime;
    return a.title.localeCompare(b.title);
  });
}

export type TimelineServiceFilter = "all" | "photography" | "videography";

export function filterTimelineEvents(
  events: CalendarEvent[],
  options: {
    serviceFilter?: TimelineServiceFilter;
    pendingOnly?: boolean;
    hideOldDelivered?: boolean;
    query?: string;
    now?: Date;
  } = {}
): CalendarEvent[] {
  const {
    serviceFilter = "all",
    pendingOnly = false,
    hideOldDelivered = true,
    query = "",
    now = new Date(),
  } = options;
  const q = query.trim().toLowerCase();
  const todayIso = getJakartaTodayIso(now);

  return events.filter((event) => {
    // Defensively ignore cancelled events if status contains "cancelled"
    if ((event.status as string) === "cancelled") {
      return false;
    }

    const stage = deriveProductionStage(event, todayIso);
    if (hideOldDelivered && isDeliveredOlderThanDays(event, 30, now)) {
      return false;
    }

    const services = getEventServiceKeys(event);
    const summary = getServiceCompletionSummary(event);

    if (serviceFilter !== "all") {
      if (!services.includes(serviceFilter)) {
        return false;
      }
      if (pendingOnly) {
        const entry = summary.items.find((item) => item.key === serviceFilter);
        if (!entry || entry.done || stage === "delivered") {
          return false;
        }
      }
    } else if (pendingOnly) {
      if (stage === "delivered" || summary.totalCount === 0 || summary.allDone) {
        return false;
      }
    }

    if (q) {
      const haystack = [event.title, event.client_name, event.location]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) {
        return false;
      }
    }

    return true;
  });
}

export function groupEventsByStage(
  events: CalendarEvent[],
  now: Date = new Date()
): Record<ProductionStage, CalendarEvent[]> {
  const todayIso = getJakartaTodayIso(now);
  const grouped: Record<ProductionStage, CalendarEvent[]> = {
    booked: [],
    shooting: [],
    editing: [],
    review: [],
    delivered: [],
  };

  for (const event of events) {
    const stage = deriveProductionStage(event, todayIso);
    grouped[stage].push(event);
  }

  for (const stage of PRODUCTION_STAGE_VALUES) {
    grouped[stage] = sortStageEvents(grouped[stage], stage);
  }

  return grouped;
}
