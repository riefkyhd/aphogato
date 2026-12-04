import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/api/requireAuth";
import {
  deriveProductionStage,
  getEventServiceKeys,
  isProductionStage,
  mapStageToEventStatus,
  markAllServicesDone,
  normalizeServiceKey,
  normalizeServiceProgress,
  toggleServiceProgress,
} from "@/lib/calendar/productionTimeline";
import type { CalendarEvent } from "@/lib/types";

export const runtime = "nodejs";

function isMissingProductionColumn(error: {
  message?: string;
  code?: string;
} | null): boolean {
  if (!error) return false;
  return Boolean(
    error.message?.includes("production_stage") ||
      error.message?.includes("service_progress") ||
      error.message?.includes("stage_updated_at") ||
      error.message?.includes("schema cache") ||
      error.code === "PGRST204" ||
      error.code === "42703"
  );
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { supabase } = auth;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const hasStage = body.production_stage !== undefined;
  const hasToggle = body.toggle_service !== undefined;
  const hasProgressMap = body.service_progress !== undefined;
  const hasMarkAll = body.mark_all_services_done === true;
  const hasServices = body.services !== undefined;

  if (!hasStage && !hasToggle && !hasProgressMap && !hasMarkAll && !hasServices) {
    return NextResponse.json(
      { error: "No production update fields provided" },
      { status: 400 }
    );
  }

  if (hasStage && !isProductionStage(body.production_stage)) {
    return NextResponse.json(
      { error: "Invalid production_stage" },
      { status: 400 }
    );
  }

  let togglePayload: { service: string; done?: boolean } | null = null;
  if (hasToggle) {
    if (
      !body.toggle_service ||
      typeof body.toggle_service !== "object" ||
      Array.isArray(body.toggle_service)
    ) {
      return NextResponse.json(
        { error: "toggle_service must be an object" },
        { status: 400 }
      );
    }
    const rawToggle = body.toggle_service as Record<string, unknown>;
    const service =
      typeof rawToggle.service === "string"
        ? normalizeServiceKey(rawToggle.service)
        : "";
    if (!service) {
      return NextResponse.json(
        { error: "toggle_service.service is required" },
        { status: 400 }
      );
    }
    if (
      rawToggle.done !== undefined &&
      typeof rawToggle.done !== "boolean"
    ) {
      return NextResponse.json(
        { error: "toggle_service.done must be a boolean" },
        { status: 400 }
      );
    }
    togglePayload = {
      service,
      done: typeof rawToggle.done === "boolean" ? rawToggle.done : undefined,
    };
  }

  let nextServices: string[] | undefined;
  if (hasServices) {
    if (!Array.isArray(body.services)) {
      return NextResponse.json(
        { error: "services must be an array" },
        { status: 400 }
      );
    }
    nextServices = Array.from(
      new Set(
        body.services
          .map((s) => (typeof s === "string" ? normalizeServiceKey(s) : ""))
          .filter(Boolean)
      )
    );
  }

  const { data: existingRow, error: fetchError } = await supabase
    .from("events")
    .select("*")
    .eq("id", params.id)
    .single();

  if (fetchError || !existingRow) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }

  const existing = existingRow as CalendarEvent;
  const nowIso = new Date().toISOString();
  const updateData: Record<string, unknown> = {};

  if (nextServices !== undefined) {
    updateData.services = nextServices;
  }

  let nextProgress = normalizeServiceProgress(existing.service_progress);
  if (hasProgressMap) {
    nextProgress = normalizeServiceProgress(body.service_progress);
  }
  if (togglePayload) {
    nextProgress = toggleServiceProgress(
      nextProgress,
      togglePayload.service,
      togglePayload.done,
      nowIso
    );
  }
  if (hasMarkAll) {
    const activeKeys =
      nextServices ?? getEventServiceKeys({ services: existing.services });
    nextProgress = markAllServicesDone(nextProgress, activeKeys, nowIso);
  }
  if (hasProgressMap || hasToggle || hasMarkAll) {
    updateData.service_progress = nextProgress;
  }

  if (hasStage && isProductionStage(body.production_stage)) {
    const currentStage = deriveProductionStage(existing);
    updateData.production_stage = body.production_stage;
    if (body.production_stage !== currentStage || !existing.stage_updated_at) {
      updateData.stage_updated_at = nowIso;
    }
    if ((existing.status as string) !== "cancelled") {
      updateData.status = mapStageToEventStatus(body.production_stage);
    }
  }

  const { data, error } = await supabase
    .from("events")
    .update(updateData)
    .eq("id", params.id)
    .select("*")
    .single();

  if (error) {
    if (isMissingProductionColumn(error)) {
      return NextResponse.json(
        {
          error:
            "Production timeline migration 0032 is not applied yet. Run supabase/migrations/0032_event_production_timeline.sql.",
        },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }

  return NextResponse.json(data as CalendarEvent);
}
