import { notFound } from "next/navigation";
import { FEATURES } from "@/lib/features";
import { createServerSupabase } from "@/lib/supabase/server";
import { ProjectDetailClient } from "./ProjectDetailClient";
import { normalizeProject } from "@/lib/normalizeProject";
import { fetchAllProjectPhotos } from "@/lib/photos/fetchProjectPhotos";
import { normalizeQuotation } from "@/lib/quotations/db";
import { normalizeExpense, normalizeIncome } from "@/lib/finance/normalize";
import type {
  CalendarEvent,
  DeliverableItem,
  ExpenseEntry,
  IncomeEntry,
  Project,
} from "@/lib/types";
import type { SavedQuotation } from "@/lib/quotations/db";

export const dynamic = "force-dynamic";

async function resolveProjectQuotation(
  supabase: ReturnType<typeof createServerSupabase>,
  projectQuoteId: string | null | undefined,
  clientName: string | null | undefined
): Promise<SavedQuotation | null> {
  if (projectQuoteId) {
    const { data: q } = await supabase
      .from("quotations")
      .select("*")
      .eq("id", projectQuoteId)
      .maybeSingle();

    if (q) {
      const rootId = q.parent_id ?? q.id;
      const { data: latestRev } = await supabase
        .from("quotations")
        .select("*")
        .or(`id.eq.${rootId},parent_id.eq.${rootId}`)
        .order("revision", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      return normalizeQuotation(
        (latestRev ?? q) as Record<string, unknown>
      );
    }
  }

  if (clientName) {
    const { data: q } = await supabase
      .from("quotations")
      .select("*")
      .eq("client_name", clientName)
      .order("quote_date", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (q) return normalizeQuotation(q as Record<string, unknown>);
  }

  return null;
}

export default async function ProjectDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const supabase = createServerSupabase();

  // Wave 1: run all project-id keyed queries in parallel
  const [projectRes, photos, eventRes, deliverablesRes] = await Promise.all([
    supabase.from("projects").select("*").eq("id", params.id).maybeSingle(),
    fetchAllProjectPhotos(supabase, params.id),
    supabase
      .from("events")
      .select("*")
      .eq("project_id", params.id)
      .maybeSingle(),
    FEATURES.deliverables
      ? supabase
          .from("deliverable_items")
          .select("*")
          .eq("project_id", params.id)
          .order("sort_order", { ascending: true })
          .order("created_at", { ascending: true })
      : Promise.resolve({ data: [] }),
  ]);

  const project = projectRes.data;
  if (!project) notFound();

  const linkedEvent = (eventRes.data as CalendarEvent | null) ?? null;
  const initialDeliverables = (deliverablesRes.data ?? []) as DeliverableItem[];
  const projectQuoteId = (project as { quotation_id?: string | null }).quotation_id;

  let expenseFilter = `project_id.eq.${params.id}`;
  if (linkedEvent?.id) {
    expenseFilter += `,event_id.eq.${linkedEvent.id}`;
  }

  // Wave 2: resolve linked quotation, income, and expenses in parallel
  const [linkedQuotation, incomeRes, expRes] = await Promise.all([
    resolveProjectQuotation(supabase, projectQuoteId, project.client_name),
    linkedEvent?.id
      ? supabase
          .from("income_entries")
          .select("*")
          .eq("event_id", linkedEvent.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("expense_entries")
      .select("*")
      .or(expenseFilter)
      .order("entry_date", { ascending: false }),
  ]);

  const linkedIncome: IncomeEntry | null = incomeRes.data
    ? normalizeIncome(incomeRes.data)
    : null;
  const linkedExpenses: ExpenseEntry[] = (expRes.data ?? []).map((row) =>
    normalizeExpense(row)
  );

  return FEATURES.projectDetail ? (
    <ProjectDetailClient
      project={normalizeProject(project as Project)}
      initialPhotos={photos}
      initialEvent={linkedEvent}
      initialQuotation={linkedQuotation}
      initialIncome={linkedIncome}
      initialExpenses={linkedExpenses}
      initialDeliverables={initialDeliverables}
    />
  ) : null;
}
