import { expect, test } from "@playwright/test";
import { attachRuntimeGuards } from "./helpers";

test.describe("Desktop App Shell & Navigation (1440x900)", () => {
  test("sidebar groups render, collapse state persists across reload, and SalesSectionNav is hidden on desktop", async ({
    page,
  }) => {
    const guard = attachRuntimeGuards(page);

    await page.goto("/dashboard");
    const sidebar = page.locator('aside[aria-label="Dashboard navigation"]');
    await expect(sidebar).toBeVisible();

    // Grouped sections & pinned footer
    await expect(sidebar.getByText("Workspace", { exact: true })).toBeVisible();
    await expect(sidebar.getByText("Sales & Billing", { exact: true })).toBeVisible();
    await expect(sidebar.getByText("Finance", { exact: true }).first()).toBeVisible();
    await expect(sidebar.getByRole("link", { name: "Settings" })).toBeVisible();
    await expect(sidebar.getByRole("button", { name: /sign out/i })).toBeVisible();

    // Expanded width should be 240px
    const expandedBox = await sidebar.boundingBox();
    expect(expandedBox?.width).toBe(240);

    // Collapse to 64px
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await expect(
      page.getByRole("button", { name: "Expand sidebar" })
    ).toBeVisible();
    await expect
      .poll(async () => Math.round((await sidebar.boundingBox())?.width ?? 0))
      .toBe(64);

    // Reload and verify localStorage persistence
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Expand sidebar" })
    ).toBeVisible();
    const persistedBox = await sidebar.boundingBox();
    expect(Math.round(persistedBox?.width ?? 0)).toBe(64);

    // Expand back so state stays clean
    await page.getByRole("button", { name: "Expand sidebar" }).click();
    await expect
      .poll(async () => Math.round((await sidebar.boundingBox())?.width ?? 0))
      .toBe(240);

    // SalesSectionNav must stay hidden on desktop (lg:hidden)
    await page.goto("/dashboard/quotations");
    await expect(
      page.locator('nav[aria-label="Finance and sales section"]')
    ).toBeHidden();

    guard.assertClean();
    guard.dispose();
  });

  test("dynamic topbar breadcrumbs track all primary routes and CommandPalette works via button and shortcut", async ({
    page,
  }) => {
    const guard = attachRuntimeGuards(page);

    const routeBreadcrumbs: Array<{ path: string; expected: RegExp }> = [
      { path: "/dashboard", expected: /^Home$/ },
      { path: "/dashboard/galleries", expected: /Home.*Projects/ },
      { path: "/dashboard/calendar", expected: /Home.*Schedule/ },
      { path: "/dashboard/clients", expected: /Home.*Clients/ },
      { path: "/dashboard/quotations", expected: /Home.*Sales & Billing.*Quotations/ },
      { path: "/dashboard/invoices", expected: /Home.*Sales & Billing.*Invoices/ },
      { path: "/dashboard/pricing", expected: /Home.*Sales & Billing.*Pricing/ },
    ];

    const breadcrumbNav = page.locator('header nav[aria-label="Breadcrumb"]');

    for (const entry of routeBreadcrumbs) {
      await page.goto(entry.path);
      await expect(breadcrumbNav).toBeVisible();
      await expect(breadcrumbNav).toHaveText(entry.expected);
    }

    // Open CommandPalette via Topbar Search button
    await page
      .getByRole("button", { name: "Open search and command palette" })
      .click();
    const paletteDialog = page.locator('[aria-labelledby="command-palette-title"]');
    await expect(paletteDialog).toBeVisible();

    // Close via Escape
    await page.keyboard.press("Escape");
    await expect(paletteDialog).toBeHidden();

    // Open via keyboard shortcut (Meta+k or Control+k)
    const modifier = process.platform === "darwin" ? "Meta" : "Control";
    await page.keyboard.press(`${modifier}+k`);
    await expect(paletteDialog).toBeVisible();

    // Type query and navigate via quick action
    const paletteInput = page.locator("#command-palette-input");
    await paletteInput.fill("Open client book");
    await paletteDialog.getByRole("button", { name: /open client book/i }).click();
    await page.waitForURL(/\/dashboard\/clients$/);
    await expect(breadcrumbNav).toHaveText(/Home.*Clients/);

    guard.assertClean();
    guard.dispose();
  });

  test("legacy redirects resolve cleanly without infinite loops", async ({
    page,
  }) => {
    const guard = attachRuntimeGuards(page);

    await page.goto("/dashboard/new");
    await page.waitForURL(/\/dashboard\/galleries\/new$/);
    await expect(page.getByRole("heading", { name: /new project/i })).toBeVisible();
    await expect(page.locator("form")).toBeVisible();

    await page.goto("/dashboard/calendar?tab=clients");
    await page.waitForURL(/\/dashboard\/clients$/);
    await expect(page.getByRole("heading", { name: /client book/i })).toBeVisible();

    guard.assertClean();
    guard.dispose();
  });
});
