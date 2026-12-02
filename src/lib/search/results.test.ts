import { describe, expect, it } from "vitest";
import { buildSearchResults } from "@/lib/search/results";

describe("buildSearchResults", () => {
  it("attaches item-specific deep-link URLs for projects, clients, quotations, and events", () => {
    const results = buildSearchResults({
      projects: [
        {
          id: "proj-1",
          name: "Wedding Story",
          client_name: "Filipe Duarte",
          status: "editing",
        },
      ],
      clients: [
        {
          id: "client-1",
          name: "Filipe Duarte",
          phone: "+628123",
        },
      ],
      quotations: [
        {
          id: "quote-filipe",
          quote_number: "MH-202612-0009",
          client_name: "Filipe Duarte",
          project_title: "Elopement",
        },
      ],
      events: [
        {
          id: "event-1",
          title: "Filipe Shoot",
          shoot_date: "2026-12-20",
          client_name: "Filipe Duarte",
        },
      ],
    });

    expect(results).toEqual([
      {
        id: "project:proj-1",
        type: "project",
        title: "Wedding Story",
        subtitle: "Filipe Duarte · editing",
        href: "/dashboard/proj-1",
      },
      {
        id: "client:client-1",
        type: "client",
        title: "Filipe Duarte",
        subtitle: "+628123",
        href: "/dashboard/clients?id=client-1",
      },
      {
        id: "quotation:quote-filipe",
        type: "quotation",
        title: "MH-202612-0009",
        subtitle: "Filipe Duarte · Elopement",
        href: "/dashboard/quotations?id=quote-filipe",
      },
      {
        id: "event:event-1",
        type: "event",
        title: "Filipe Shoot",
        subtitle: "2026-12-20 · Filipe Duarte",
        href: "/dashboard/calendar?event=event-1",
      },
    ]);
  });
});
