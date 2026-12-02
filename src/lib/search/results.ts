import type { SearchResult } from "@/app/api/search/route";

type ProjectSearchRow = {
  id: string;
  name: string;
  client_name: string | null;
  status: string;
};

type ClientSearchRow = {
  id: string;
  name: string;
  phone: string | null;
};

type QuotationSearchRow = {
  id: string;
  quote_number: string;
  client_name: string | null;
  project_title: string | null;
};

type EventSearchRow = {
  id: string;
  title: string;
  shoot_date: string;
  client_name: string | null;
};

export function buildSearchResults({
  projects = [],
  clients = [],
  quotations = [],
  events = [],
}: {
  projects?: ProjectSearchRow[] | null;
  clients?: ClientSearchRow[] | null;
  quotations?: QuotationSearchRow[] | null;
  events?: EventSearchRow[] | null;
}): SearchResult[] {
  const results: SearchResult[] = [];

  for (const row of projects ?? []) {
    results.push({
      id: `project:${row.id}`,
      type: "project",
      title: row.name,
      subtitle: [row.client_name, row.status].filter(Boolean).join(" · "),
      href: `/dashboard/${encodeURIComponent(row.id)}`,
    });
  }

  for (const row of clients ?? []) {
    results.push({
      id: `client:${row.id}`,
      type: "client",
      title: row.name,
      subtitle: row.phone,
      href: `/dashboard/clients?id=${encodeURIComponent(row.id)}`,
    });
  }

  for (const row of quotations ?? []) {
    results.push({
      id: `quotation:${row.id}`,
      type: "quotation",
      title: row.quote_number,
      subtitle:
        [row.client_name, row.project_title].filter(Boolean).join(" · ") || null,
      href: `/dashboard/quotations?id=${encodeURIComponent(row.id)}`,
    });
  }

  for (const row of events ?? []) {
    results.push({
      id: `event:${row.id}`,
      type: "event",
      title: row.title,
      subtitle: [row.shoot_date, row.client_name].filter(Boolean).join(" · "),
      href: `/dashboard/calendar?event=${encodeURIComponent(row.id)}`,
    });
  }

  return results;
}
