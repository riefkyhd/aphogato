import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/api/requireAuth";
import { buildSearchResults } from "@/lib/search/results";

export const dynamic = "force-dynamic";

export type SearchResult = {
  id: string;
  type: "project" | "client" | "quotation" | "event";
  title: string;
  subtitle?: string | null;
  href: string;
};

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  if (q.length < 1) {
    return NextResponse.json<SearchResult[]>([]);
  }

  const pattern = `%${q.replace(/[%_]/g, (m) => `\\${m}`)}%`;
  const supabase = auth.supabase;

  try {
    const [projectsRes, clientsRes, quotationsRes, eventsRes] =
      await Promise.all([
        supabase
          .from("projects")
          .select("id, name, client_name, status")
          .or(`name.ilike.${pattern},client_name.ilike.${pattern}`)
          .order("created_at", { ascending: false })
          .limit(5),
        supabase
          .from("clients")
          .select("id, name, phone")
          .ilike("name", pattern)
          .order("created_at", { ascending: false })
          .limit(5),
        supabase
          .from("quotations")
          .select("id, quote_number, client_name, project_title")
          .or(
            `quote_number.ilike.${pattern},client_name.ilike.${pattern},project_title.ilike.${pattern}`
          )
          .order("created_at", { ascending: false })
          .limit(5),
        supabase
          .from("events")
          .select("id, title, shoot_date, client_name")
          .or(`title.ilike.${pattern},client_name.ilike.${pattern}`)
          .order("shoot_date", { ascending: false })
          .limit(5),
      ]);

    const results = buildSearchResults({
      projects: projectsRes.data as Array<{
        id: string;
        name: string;
        client_name: string | null;
        status: string;
      }> | null,
      clients: clientsRes.data as Array<{
        id: string;
        name: string;
        phone: string | null;
      }> | null,
      quotations: quotationsRes.data as Array<{
        id: string;
        quote_number: string;
        client_name: string | null;
        project_title: string | null;
      }> | null,
      events: eventsRes.data as Array<{
        id: string;
        title: string;
        shoot_date: string;
        client_name: string | null;
      }> | null,
    });

    return NextResponse.json(results);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Search failed" },
      { status: 500 }
    );
  }
}
