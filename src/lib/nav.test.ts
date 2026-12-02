import { describe, expect, it } from "vitest";
import {
  calendarIsActive,
  clientsIsActive,
  financeIsActive,
  galleriesIsActive,
  getDashboardBreadcrumbs,
  getMobileTopbarContext,
  homeIsActive,
  invoicesIsActive,
  mobileTabIsActive,
  navIsActive,
  pricingIsActive,
  projectsIsActive,
  quotationsIsActive,
  quotesIsActive,
  settingsIsActive,
} from "@/lib/nav";

describe("nav active-route helpers", () => {
  it("homeIsActive only matches exactly /dashboard", () => {
    expect(homeIsActive("/dashboard")).toBe(true);
    expect(homeIsActive("/dashboard/galleries")).toBe(false);
    expect(homeIsActive("/dashboard/finance")).toBe(false);
  });

  it("galleriesIsActive / projectsIsActive match project routes and detail UUIDs", () => {
    expect(projectsIsActive("/dashboard")).toBe(false);
    expect(projectsIsActive("/dashboard/galleries")).toBe(true);
    expect(projectsIsActive("/dashboard/galleries/board")).toBe(true);
    expect(projectsIsActive("/dashboard/galleries/new")).toBe(true);
    expect(projectsIsActive("/dashboard/board")).toBe(true);
    expect(
      projectsIsActive("/dashboard/12345678-1234-1234-1234-1234567890ab")
    ).toBe(true);
    expect(galleriesIsActive("/dashboard/finance")).toBe(false);
  });

  it("calendarIsActive and clientsIsActive match their own subtrees", () => {
    expect(calendarIsActive("/dashboard/calendar")).toBe(true);
    expect(calendarIsActive("/dashboard/calendar/events")).toBe(true);
    expect(calendarIsActive("/dashboard/clients")).toBe(false);

    expect(clientsIsActive("/dashboard/clients")).toBe(true);
    expect(clientsIsActive("/dashboard/clients/123")).toBe(true);
    expect(clientsIsActive("/dashboard/calendar")).toBe(false);
  });

  it("sales and finance routes stay distinct in sidebar matching", () => {
    expect(quotationsIsActive("/dashboard/quotations")).toBe(true);
    expect(quotationsIsActive("/dashboard/invoices")).toBe(false);

    expect(invoicesIsActive("/dashboard/invoices")).toBe(true);
    expect(invoicesIsActive("/dashboard/quotations")).toBe(false);

    expect(pricingIsActive("/dashboard/pricing")).toBe(true);
    expect(pricingIsActive("/dashboard/pricing/abc")).toBe(true);

    expect(quotesIsActive("/dashboard/quotations")).toBe(true);
    expect(quotesIsActive("/dashboard/invoices")).toBe(true);
    expect(quotesIsActive("/dashboard/pricing")).toBe(true);

    expect(financeIsActive("/dashboard/finance")).toBe(true);
    expect(financeIsActive("/dashboard/finance/breakdown")).toBe(true);
    expect(financeIsActive("/dashboard/quotations")).toBe(false);
    expect(financeIsActive("/dashboard/finances")).toBe(false);
  });

  it("settingsIsActive matches settings routes", () => {
    expect(settingsIsActive("/dashboard/settings")).toBe(true);
    expect(settingsIsActive("/dashboard/settings/domain-verification")).toBe(true);
    expect(settingsIsActive("/dashboard/finance")).toBe(false);
  });

  it("navIsActive delegates per route accurately", () => {
    expect(navIsActive("/dashboard", "/dashboard")).toBe(true);
    expect(navIsActive("/dashboard/galleries", "/dashboard")).toBe(false);
    expect(navIsActive("/dashboard/galleries", "/dashboard/galleries")).toBe(true);
    expect(
      navIsActive(
        "/dashboard/12345678-1234-1234-1234-1234567890ab",
        "/dashboard/galleries"
      )
    ).toBe(true);
    expect(navIsActive("/dashboard/calendar", "/dashboard/calendar")).toBe(true);
    expect(navIsActive("/dashboard/clients", "/dashboard/clients")).toBe(true);
    expect(navIsActive("/dashboard/finance", "/dashboard/finance")).toBe(true);
    expect(navIsActive("/dashboard/quotations", "/dashboard/finance")).toBe(false);
    expect(navIsActive("/dashboard/settings", "/dashboard/settings")).toBe(true);
  });

  it("mobileTabIsActive resolves primary tabs and highlights More for drawer items", () => {
    expect(mobileTabIsActive("/dashboard", "home")).toBe(true);
    expect(mobileTabIsActive("/dashboard/quotations", "quotes")).toBe(true);
    expect(mobileTabIsActive("/dashboard/calendar", "schedule")).toBe(true);
    expect(mobileTabIsActive("/dashboard/galleries", "projects")).toBe(true);
    expect(
      mobileTabIsActive(
        "/dashboard/12345678-1234-1234-1234-1234567890ab",
        "projects"
      )
    ).toBe(true);

    expect(mobileTabIsActive("/dashboard/invoices", "more")).toBe(true);
    expect(mobileTabIsActive("/dashboard/pricing", "more")).toBe(true);
    expect(mobileTabIsActive("/dashboard/clients", "more")).toBe(true);
    expect(mobileTabIsActive("/dashboard/finance", "more")).toBe(true);
    expect(mobileTabIsActive("/dashboard/settings", "more")).toBe(true);
    expect(
      mobileTabIsActive("/dashboard/settings/domain-verification", "more")
    ).toBe(true);
    expect(mobileTabIsActive("/dashboard/quotations", "more")).toBe(false);
  });

  it("getDashboardBreadcrumbs builds structured segments for nested and sales routes", () => {
    expect(getDashboardBreadcrumbs("/dashboard")).toEqual([{ label: "Home" }]);

    expect(
      getDashboardBreadcrumbs(
        "/dashboard/12345678-1234-1234-1234-1234567890ab",
        { title: "Andrew & Katherine" }
      )
    ).toEqual([
      { label: "Home", href: "/dashboard" },
      { label: "Projects", href: "/dashboard/galleries" },
      { label: "Andrew & Katherine" },
    ]);

    expect(getDashboardBreadcrumbs("/dashboard/quotations")).toEqual([
      { label: "Home", href: "/dashboard" },
      { label: "Sales & Billing" },
      { label: "Quotations" },
    ]);

    expect(
      getDashboardBreadcrumbs("/dashboard/settings/domain-verification")
    ).toEqual([
      { label: "Home", href: "/dashboard" },
      { label: "Settings", href: "/dashboard/settings" },
      { label: "Domain Verification" },
    ]);
  });

  it("getMobileTopbarContext returns detail back links vs top-level titles", () => {
    expect(getMobileTopbarContext("/dashboard")).toEqual({
      isDetail: false,
      title: "Home",
    });

    expect(
      getMobileTopbarContext(
        "/dashboard/12345678-1234-1234-1234-1234567890ab",
        { title: "Hyrox Jakarta" }
      )
    ).toEqual({
      isDetail: true,
      title: "Hyrox Jakarta",
      backHref: "/dashboard/galleries",
    });

    expect(
      getMobileTopbarContext("/dashboard/settings/domain-verification")
    ).toEqual({
      isDetail: true,
      title: "Domain Verification",
      backHref: "/dashboard/settings",
    });
  });
});
