import { describe, expect, it } from "vitest";
import {
  deriveProductionStage,
  filterTimelineEvents,
  getEventServiceKeys,
  getServiceCompletionSummary,
  getStageAgingInfo,
  groupEventsByStage,
  isDeliveredOlderThanDays,
  mapStageToEventStatus,
  markAllServicesDone,
  shouldConfirmIncompleteDelivery,
  sortStageEvents,
  toggleServiceProgress,
} from "@/lib/calendar/productionTimeline";
import type { CalendarEvent } from "@/lib/types";

function makeEvent(overrides: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id: "ev-1",
    title: "Filipe Wedding",
    client_name: "Filipe Duarte",
    shoot_type: "wedding",
    location: "Bali",
    shoot_date: "2026-12-10",
    shoot_time: "09:00",
    shoot_end_time: "17:00",
    status: "scheduled",
    notes: null,
    project_id: null,
    google_event_id: null,
    synced_at: null,
    created_at: "2026-12-01T00:00:00.000Z",
    services: ["photography", "videography"],
    payment_status: "deposit_paid",
    ...overrides,
  };
}

describe("productionTimeline", () => {
  it("derives production stages cleanly from status and shoot_date", () => {
    expect(
      deriveProductionStage(
        makeEvent({ status: "scheduled", shoot_date: "2026-12-20" }),
        "2026-12-04"
      )
    ).toBe("booked");
    expect(
      deriveProductionStage(
        makeEvent({ status: "scheduled", shoot_date: "2026-12-04" }),
        "2026-12-04"
      )
    ).toBe("shooting");
    expect(
      deriveProductionStage(
        makeEvent({ status: "shot", shoot_date: "2026-12-01" }),
        "2026-12-04"
      )
    ).toBe("editing");
    expect(
      deriveProductionStage(
        makeEvent({ status: "editing", shoot_date: "2026-12-01" }),
        "2026-12-04"
      )
    ).toBe("editing");
    expect(
      deriveProductionStage(
        makeEvent({ status: "delivered", shoot_date: "2026-11-20" }),
        "2026-12-04"
      )
    ).toBe("delivered");
    expect(
      deriveProductionStage(
        makeEvent({ production_stage: "review", status: "editing" }),
        "2026-12-04"
      )
    ).toBe("review");
  });

  it("maps timeline stage back to synced CalendarEvent status", () => {
    expect(mapStageToEventStatus("booked")).toBe("scheduled");
    expect(mapStageToEventStatus("shooting")).toBe("shot");
    expect(mapStageToEventStatus("editing")).toBe("editing");
    expect(mapStageToEventStatus("review")).toBe("editing");
    expect(mapStageToEventStatus("delivered")).toBe("delivered");
  });

  it("handles toggling and summary across Photo-only, Video-only, Photo + Video, and untagged events", () => {
    const initial = makeEvent({
      services: ["photography", "videography"],
      service_progress: { photography: { done: true, done_at: "2026-12-03T10:00:00Z" } },
    });

    const partial = getServiceCompletionSummary(initial);
    expect(partial.doneCount).toBe(1);
    expect(partial.totalCount).toBe(2);
    expect(partial.allDone).toBe(false);
    expect(partial.unfinishedLabels).toEqual(["Video"]);

    const nextProgress = toggleServiceProgress(
      initial.service_progress,
      "video",
      true,
      "2026-12-04T04:00:00Z"
    );
    const complete = getServiceCompletionSummary({
      services: initial.services,
      service_progress: nextProgress,
    });
    expect(complete.doneCount).toBe(2);
    expect(complete.allDone).toBe(true);
    expect(complete.unfinishedLabels).toEqual([]);

    const untagged = makeEvent({ services: [] });
    expect(getEventServiceKeys(untagged)).toEqual([]);
    const untaggedSummary = getServiceCompletionSummary(untagged);
    expect(untaggedSummary.totalCount).toBe(0);
    expect(untaggedSummary.allDone).toBe(true);
  });

  it("enforces incomplete-delivery guard only when tagged services are unfinished", () => {
    const partial = makeEvent({
      services: ["photography", "videography"],
      service_progress: { photography: { done: true } },
    });
    expect(shouldConfirmIncompleteDelivery(partial, "editing")).toEqual({
      needsConfirm: false,
      missingLabels: [],
    });
    expect(shouldConfirmIncompleteDelivery(partial, "delivered")).toEqual({
      needsConfirm: true,
      missingLabels: ["Video"],
    });

    const markedAll = markAllServicesDone(
      partial.service_progress,
      partial.services ?? [],
      "2026-12-04T04:00:00Z"
    );
    expect(
      shouldConfirmIncompleteDelivery(
        { services: partial.services, service_progress: markedAll },
        "delivered"
      )
    ).toEqual({
      needsConfirm: false,
      missingLabels: [],
    });

    const untagged = makeEvent({ services: [] });
    expect(shouldConfirmIncompleteDelivery(untagged, "delivered")).toEqual({
      needsConfirm: false,
      missingLabels: [],
    });
  });

  it("computes stage aging for Editing and Review with >7d warning", () => {
    const now = new Date("2026-12-10T12:00:00Z");
    const freshEdit = makeEvent({
      production_stage: "editing",
      stage_updated_at: "2026-12-06T00:00:00Z",
    });
    expect(getStageAgingInfo(freshEdit, now)).toEqual({
      days: 4,
      isWarning: false,
      label: "Editing · 4d",
    });

    const staleReview = makeEvent({
      production_stage: "review",
      stage_updated_at: "2026-12-01T00:00:00Z",
    });
    expect(getStageAgingInfo(staleReview, now)).toEqual({
      days: 9,
      isWarning: true,
      label: "Review · 9d",
    });

    const booked = makeEvent({ production_stage: "booked" });
    expect(getStageAgingInfo(booked, now)).toBeNull();
  });

  it("sorts active columns ascending by shoot_date and delivered descending by stage_updated_at", () => {
    const e1 = makeEvent({ id: "1", shoot_date: "2026-12-15", production_stage: "editing" });
    const e2 = makeEvent({ id: "2", shoot_date: "2026-11-28", production_stage: "editing" });
    expect(sortStageEvents([e1, e2], "editing").map((e) => e.id)).toEqual(["2", "1"]);

    const d1 = makeEvent({
      id: "d1",
      production_stage: "delivered",
      stage_updated_at: "2026-12-01T00:00:00Z",
    });
    const d2 = makeEvent({
      id: "d2",
      production_stage: "delivered",
      stage_updated_at: "2026-12-03T00:00:00Z",
    });
    expect(sortStageEvents([d1, d2], "delivered").map((e) => e.id)).toEqual(["d2", "d1"]);
  });

  it("filters cross-month shoots, unfinished Video filter, and >30d delivered visibility", () => {
    const now = new Date("2026-12-04T10:00:00Z");
    const lastMonthEditing = makeEvent({
      id: "last-month-edit",
      shoot_date: "2026-11-18",
      production_stage: "editing",
      services: ["photography", "videography"],
      service_progress: { photography: { done: true }, videography: { done: false } },
    });
    const photoDone = makeEvent({
      id: "photo-done",
      shoot_date: "2026-12-02",
      production_stage: "review",
      services: ["photography"],
      service_progress: { photography: { done: true } },
    });
    const oldDelivered = makeEvent({
      id: "old-delivered",
      shoot_date: "2026-10-01",
      production_stage: "delivered",
      stage_updated_at: "2026-10-15T00:00:00Z",
    });
    const oldShootRecentlyUpdated = makeEvent({
      id: "old-shoot-recent-update",
      shoot_date: "2026-06-13",
      production_stage: "delivered",
      stage_updated_at: "2026-12-03T00:00:00Z",
    });

    expect(isDeliveredOlderThanDays(oldDelivered, 30, now)).toBe(true);
    expect(isDeliveredOlderThanDays(oldShootRecentlyUpdated, 30, now)).toBe(true);

    const visibleDefault = filterTimelineEvents(
      [lastMonthEditing, photoDone, oldDelivered, oldShootRecentlyUpdated],
      { hideOldDelivered: true, now }
    );
    expect(visibleDefault.map((e) => e.id)).toEqual(["last-month-edit", "photo-done"]);

    const unfinishedVideo = filterTimelineEvents(
      [lastMonthEditing, photoDone, oldDelivered],
      { serviceFilter: "videography", pendingOnly: true, now }
    );
    expect(unfinishedVideo.map((e) => e.id)).toEqual(["last-month-edit"]);

    const grouped = groupEventsByStage(visibleDefault, now);
    expect(grouped.editing).toHaveLength(1);
    expect(grouped.review).toHaveLength(1);
  });
});
