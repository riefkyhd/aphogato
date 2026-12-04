import { NextResponse } from "next/server";
import {
  parseEventInsertBody,
} from "@/lib/calendar/eventValidation";
import { requireAuth } from "@/lib/api/requireAuth";
import { ensureClientByName } from "@/lib/clients/ensureClientByName";
import type { CalendarEvent } from "@/lib/types";

export const runtime = "nodejs";

export async function GET() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { supabase } = auth;

  const { data, error } = await supabase
    .from("events")
    .select("*")
    .order("shoot_date", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json((data ?? []) as CalendarEvent[]);
}

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { supabase } = auth;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = parseEventInsertBody(body);
  if (parsed.error || !parsed.data) {
    return NextResponse.json({ error: parsed.error ?? "Invalid body" }, {
      status: 400,
    });
  }

  try {
    await ensureClientByName(supabase, parsed.data.client_name);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to save client to book",
      },
      { status: 500 }
    );
  }

  let { data, error } = await supabase
    .from("events")
    .insert(parsed.data)
    .select("*")
    .single();

  if (
    error &&
    (error.message?.includes("services") ||
      error.message?.includes("payment_status") ||
      error.message?.includes("production_stage") ||
      error.message?.includes("service_progress") ||
      error.message?.includes("stage_updated_at") ||
      error.message?.includes("schema cache") ||
      error.code === "PGRST204" ||
      error.code === "42703")
  ) {
    const fallbackData = { ...parsed.data };
    delete (fallbackData as Record<string, unknown>).services;
    delete (fallbackData as Record<string, unknown>).payment_status;
    delete (fallbackData as Record<string, unknown>).production_stage;
    delete (fallbackData as Record<string, unknown>).service_progress;
    delete (fallbackData as Record<string, unknown>).stage_updated_at;

    const retry = await supabase
      .from("events")
      .insert(fallbackData)
      .select("*")
      .single();

    data = retry.data;
    error = retry.error;
  }

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message ?? "Failed to create event" },
      { status: 500 }
    );
  }

  return NextResponse.json(data as CalendarEvent);
}
