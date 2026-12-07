import {
  deriveProductionStage,
  getJakartaTodayIso,
  getServiceCompletionSummary,
  getStageAgingInfo,
} from "@/lib/calendar/productionTimeline";
import type { CalendarEvent, ProductionStage, ShootType } from "@/lib/types";

export const WIDGET_TIMEZONE = "Asia/Jakarta" as const;

export type WidgetEventRow = Pick<
  CalendarEvent,
  | "id"
  | "title"
  | "client_name"
  | "shoot_type"
  | "location"
  | "shoot_date"
  | "shoot_time"
  | "shoot_end_time"
  | "status"
  | "production_stage"
  | "services"
  | "service_progress"
  | "stage_updated_at"
  | "project_id"
  | "created_at"
>;

export const WIDGET_EVENTS_SELECT =
  "id, title, client_name, shoot_type, location, shoot_date, shoot_time, shoot_end_time, status, production_stage, services, service_progress, stage_updated_at, project_id, created_at";

export interface WidgetTodayShoot {
  id: string;
  title: string;
  client_name: string | null;
  shoot_time: string | null;
  location: string | null;
  shoot_type: ShootType;
  production_stage: ProductionStage;
  url: string;
}

export interface WidgetNextShoot {
  id: string;
  title: string;
  client_name: string | null;
  shoot_date: string;
  shoot_time: string | null;
  location: string | null;
  shoot_type: ShootType;
  production_stage: ProductionStage;
  days_until: number;
  countdown_label: string;
  url: string;
}

export interface WidgetEditingQueueItem {
  id: string;
  title: string;
  client_name: string | null;
  shoot_date: string;
  production_stage: ProductionStage;
  aging_days: number;
  is_overdue: boolean;
  services: Array<{ key: string; label: string; done: boolean }>;
  unfinished_labels: string[];
  url: string;
}

export interface WidgetSummaryPayload {
  generated_at: string;
  timezone: typeof WIDGET_TIMEZONE;
  today_iso: string;
  counts: {
    today: number;
    booked: number;
    shooting: number;
    editing: number;
    review: number;
    pending_deliverables: number;
  };
  today_shoots: WidgetTodayShoot[];
  next_shoot: WidgetNextShoot | null;
  editing_queue: WidgetEditingQueueItem[];
  links: {
    home: string;
    new_quote: string;
    timeline: string;
    schedule: string;
    projects: string;
  };
}

const MS_PER_DAY = 86_400_000;

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, "");
}

function diffIsoDays(targetIso: string, todayIso: string): number {
  const targetMs = Date.parse(`${targetIso}T00:00:00Z`);
  const todayMs = Date.parse(`${todayIso}T00:00:00Z`);
  if (Number.isNaN(targetMs) || Number.isNaN(todayMs)) return 0;
  return Math.max(0, Math.round((targetMs - todayMs) / MS_PER_DAY));
}

function formatCountdownLabel(daysUntil: number): string {
  if (daysUntil <= 0) return "Today";
  if (daysUntil === 1) return "Tomorrow";
  return `In ${daysUntil}d`;
}

function buildEventUrl(
  event: Pick<WidgetEventRow, "project_id">,
  cleanBaseUrl: string
): string {
  return event.project_id
    ? `${cleanBaseUrl}/dashboard/${event.project_id}`
    : `${cleanBaseUrl}/dashboard/calendar?view=timeline`;
}

/**
 * Pure summary builder for mobile widgets (WIB / Asia/Jakarta).
 * Contains strictly shoot schedule & post-production progress — zero financial fields.
 */
export function buildWidgetSummary(
  events: WidgetEventRow[],
  baseUrl: string,
  now: Date = new Date()
): WidgetSummaryPayload {
  const cleanBase = normalizeBaseUrl(baseUrl);
  const todayIso = getJakartaTodayIso(now);

  const counts = {
    today: 0,
    booked: 0,
    shooting: 0,
    editing: 0,
    review: 0,
    pending_deliverables: 0,
  };

  const todayRows: Array<{ event: WidgetEventRow; stage: ProductionStage }> = [];
  const upcomingRows: Array<{ event: WidgetEventRow; stage: ProductionStage }> = [];
  const editingRows: Array<{
    event: WidgetEventRow;
    stage: ProductionStage;
    agingDays: number;
    isOverdue: boolean;
    summary: ReturnType<typeof getServiceCompletionSummary>;
  }> = [];

  for (const event of events) {
    if ((event.status as string) === "cancelled") {
      continue;
    }

    const stage = deriveProductionStage(event, todayIso);
    const serviceSummary = getServiceCompletionSummary(event);

    if (stage !== "delivered") {
      counts[stage] += 1;
    }

    if (
      stage !== "delivered" &&
      serviceSummary.totalCount > 0 &&
      !serviceSummary.allDone
    ) {
      counts.pending_deliverables += 1;
    }

    if (event.shoot_date === todayIso) {
      counts.today += 1;
      todayRows.push({ event, stage });
    } else if (event.shoot_date > todayIso && stage !== "delivered") {
      upcomingRows.push({ event, stage });
    }

    if (stage === "editing" || stage === "review") {
      const aging = getStageAgingInfo(event, now);
      editingRows.push({
        event,
        stage,
        agingDays: aging?.days ?? 0,
        isOverdue: Boolean(aging?.isWarning),
        summary: serviceSummary,
      });
    }
  }

  todayRows.sort((a, b) => {
    const byTime = (a.event.shoot_time ?? "").localeCompare(
      b.event.shoot_time ?? ""
    );
    if (byTime !== 0) return byTime;
    return a.event.title.localeCompare(b.event.title);
  });

  upcomingRows.sort((a, b) => {
    const byDate = a.event.shoot_date.localeCompare(b.event.shoot_date);
    if (byDate !== 0) return byDate;
    const byTime = (a.event.shoot_time ?? "").localeCompare(
      b.event.shoot_time ?? ""
    );
    if (byTime !== 0) return byTime;
    return a.event.title.localeCompare(b.event.title);
  });

  editingRows.sort((a, b) => {
    const byDate = a.event.shoot_date.localeCompare(b.event.shoot_date);
    if (byDate !== 0) return byDate;
    return a.event.title.localeCompare(b.event.title);
  });

  const todayShoots: WidgetTodayShoot[] = todayRows.map(({ event, stage }) => ({
    id: event.id,
    title: event.title,
    client_name: event.client_name ?? null,
    shoot_time: event.shoot_time ?? null,
    location: event.location ?? null,
    shoot_type: event.shoot_type,
    production_stage: stage,
    url: buildEventUrl(event, cleanBase),
  }));

  let nextShoot: WidgetNextShoot | null = null;
  if (todayRows.length === 0 && upcomingRows.length > 0) {
    const first = upcomingRows[0];
    const daysUntil = diffIsoDays(first.event.shoot_date, todayIso);
    nextShoot = {
      id: first.event.id,
      title: first.event.title,
      client_name: first.event.client_name ?? null,
      shoot_date: first.event.shoot_date,
      shoot_time: first.event.shoot_time ?? null,
      location: first.event.location ?? null,
      shoot_type: first.event.shoot_type,
      production_stage: first.stage,
      days_until: daysUntil,
      countdown_label: formatCountdownLabel(daysUntil),
      url: buildEventUrl(first.event, cleanBase),
    };
  }

  const editingQueue: WidgetEditingQueueItem[] = editingRows
    .slice(0, 5)
    .map(({ event, stage, agingDays, isOverdue, summary }) => ({
      id: event.id,
      title: event.title,
      client_name: event.client_name ?? null,
      shoot_date: event.shoot_date,
      production_stage: stage,
      aging_days: agingDays,
      is_overdue: isOverdue,
      services: summary.items.map((item) => ({
        key: item.key,
        label: item.label,
        done: item.done,
      })),
      unfinished_labels: summary.unfinishedLabels,
      url: buildEventUrl(event, cleanBase),
    }));

  return {
    generated_at: now.toISOString(),
    timezone: WIDGET_TIMEZONE,
    today_iso: todayIso,
    counts,
    today_shoots: todayShoots,
    next_shoot: nextShoot,
    editing_queue: editingQueue,
    links: {
      home: `${cleanBase}/dashboard`,
      new_quote: `${cleanBase}/dashboard/quotations`,
      timeline: `${cleanBase}/dashboard/calendar?view=timeline`,
      schedule: `${cleanBase}/dashboard/calendar`,
      projects: `${cleanBase}/dashboard/galleries`,
    },
  };
}
