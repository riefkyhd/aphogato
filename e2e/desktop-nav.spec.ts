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

    // Every collapsed rail icon (including SVG inside Home, Finance, Settings, Sign out) must center symmetrically in the 64px rail
    const expandBox = await page
      .getByRole("button", { name: "Expand sidebar" })
      .boundingBox();
    expect(expandBox).not.toBeNull();
    const expectedCenterX = expandBox!.x + expandBox!.width / 2;

    const collapsedItems = sidebar.locator(
      ':is(a, button):not([aria-label="Expand sidebar"])'
    );
    const itemCount = await collapsedItems.count();
    expect(itemCount).toBeGreaterThanOrEqual(8);
    for (let i = 0; i < itemCount; i += 1) {
      const item = collapsedItems.nth(i);
      const itemBox = await item.boundingBox();
      const svgBox = await item.locator("svg").first().boundingBox();
      expect(itemBox?.width ?? 0).toBeGreaterThanOrEqual(40);
      expect(svgBox).not.toBeNull();
      const iconCenterX = svgBox!.x + svgBox!.width / 2;
      expect(Math.abs(iconCenterX - expectedCenterX)).toBeLessThanOrEqual(1.5);
    }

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
    const sidebarNav = page.locator('aside[aria-label="Dashboard navigation"]');

    for (const entry of routeBreadcrumbs) {
      await page.goto(entry.path);
      await expect(breadcrumbNav).toBeVisible();
      await expect(breadcrumbNav).toHaveText(entry.expected);
      await expect(
        sidebarNav.locator('a[aria-current="page"]')
      ).toHaveAttribute("href", entry.path);
    }

    // Open CommandPalette via Topbar Search button
    await page
      .getByRole("button", { name: "Open search and command palette" })
      .click();
    const paletteDialog = page.locator('[aria-labelledby="command-palette-title"]');
    await expect(paletteDialog).toBeVisible();
    await expect(paletteDialog.locator("#command-palette-title")).toBeAttached();
    await expect(page.locator("#command-palette-input")).toBeFocused();

    // Close via Escape
    await page.keyboard.press("Escape");
    await expect(paletteDialog).toBeHidden();

    // Open via keyboard shortcut (Meta+k or Control+k)
    const modifier = process.platform === "darwin" ? "Meta" : "Control";
    await page.keyboard.press(`${modifier}+k`);
    await expect(paletteDialog).toBeVisible();
    await expect(page.locator("#command-palette-input")).toBeFocused();

    // Type query and navigate via quick action cleanly via persistent shell (top progress bar mounted, no full-screen overlay)
    await expect(page.locator('[data-testid="top-route-progress"]')).toBeAttached();
    const paletteInput = page.locator("#command-palette-input");
    await paletteInput.fill("Open client book");
    await paletteDialog.getByRole("button", { name: /open client book/i }).click();
    await page.waitForURL(/\/dashboard\/clients$/);
    await expect(breadcrumbNav).toHaveText(/Home.*Clients/);
    await expect(
      page.locator('aside[aria-label="Dashboard navigation"]')
    ).toBeVisible();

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

  test("CommandPalette deep-links directly to searched quotation instead of stale localStorage session", async ({
    page,
  }, testInfo) => {
    const guard = attachRuntimeGuards(page);

    await page.goto("/dashboard");

    const quotations = await page.evaluate(async () => {
      const res = await fetch("/api/quotations");
      if (!res.ok) return [];
      return (await res.json()) as Array<{
        id: string;
        quote_number: string;
        client_name: string | null;
      }>;
    });

    if (quotations.length === 0) {
      testInfo.annotations.push({
        type: "note",
        description: "No saved quotations found in account; skipping search deep-link check.",
      });
      guard.assertClean();
      guard.dispose();
      return;
    }

    const target = quotations[0];
    const second = quotations.length > 1 ? quotations[1] : null;

    // Seed stale draft/session in localStorage (mimics previously viewed quote before searching)
    await page.evaluate((staleQuoteNo) => {
      localStorage.setItem(
        "aphogato-quotation-draft-v1",
        JSON.stringify({
          draft: {
            quoteNumber: staleQuoteNo,
            quoteDate: "2026-01-01",
            validUntil: "2026-01-15",
            clientName: "Stale Cached Client",
            clientPhone: "",
            clientSocial: "",
            projectTitle: "Stale Shoot",
            eventDate: "",
            eventLocation: "",
            eventDuration: "",
            lineItems: [{ id: "li-1", description: "Old", qty: 1, unitPrice: 100 }],
            deliverables: [{ id: "dl-1", description: "" }],
            notes: "",
            terms: "",
            paymentTerms: "split",
            services: ["photography"],
            currency: "IDR",
            exchangeRateToIdr: 1,
            exchangeRateDate: null,
          },
          savedId: secondOrNull(staleQuoteNo),
          revisionParentId: null,
          draftRevision: 0,
        })
      );
      function secondOrNull(_val: string) {
        return null;
      }
    }, "STALE-QUOTE-000");

    // Search via CommandPalette and navigate to target quotation
    await page
      .getByRole("button", { name: "Open search and command palette" })
      .click();
    const paletteDialog = page.locator('[aria-labelledby="command-palette-title"]');
    await expect(paletteDialog).toBeVisible();
    await page.locator("#command-palette-input").fill(target.quote_number);

    const quoteHit = paletteDialog
      .locator("button")
      .filter({ hasText: target.quote_number })
      .first();
    await expect(quoteHit).toBeVisible({ timeout: 10_000 });
    await quoteHit.click();

    await page.waitForURL(
      new RegExp(`/dashboard/quotations\\?id=${target.id}`)
    );

    const pinModal = page.locator(
      'div[role="dialog"][aria-labelledby="pin-modal-title"]'
    );
    const quoteGate = page.getByTestId("privacy-route-gate");
    if ((await pinModal.isVisible()) || (await quoteGate.isVisible())) {
      // Privacy PIN is active on the test account: sensitive quotation DOM must stay withheld
      await expect(page.locator("#quote-number")).toHaveCount(0);
      testInfo.annotations.push({
        type: "note",
        description:
          "Verified CommandPalette deep-link URL and confirmed Privacy PIN gate withholds quotation DOM while locked.",
      });
    } else {
      await expect(page.locator("#quote-number")).toHaveText(target.quote_number);

      // If a second saved quotation exists, search & jump from already-mounted Quotations page
      if (second && second.quote_number !== target.quote_number) {
        await page
          .getByRole("button", { name: "Open search and command palette" })
          .click();
        await expect(paletteDialog).toBeVisible();
        await page.locator("#command-palette-input").fill(second.quote_number);

        const secondHit = paletteDialog
          .locator("button")
          .filter({ hasText: second.quote_number })
          .first();
        await expect(secondHit).toBeVisible({ timeout: 10_000 });
        await secondHit.click();

        await page.waitForURL(
          new RegExp(`/dashboard/quotations\\?id=${second.id}`)
        );
        await expect(page.locator("#quote-number")).toHaveText(second.quote_number);
      }
    }

    await page.evaluate(() => {
      localStorage.removeItem("aphogato-quotation-draft-v1");
    });

    guard.assertClean();
    guard.dispose();
  });

  test("tablet (768x1024) maintains zero horizontal overflow across primary routes", async ({
    browser,
  }) => {
    const tabletCtx = await browser.newContext({
      viewport: { width: 768, height: 1024 },
      storageState: "e2e/.auth/user.json",
    });
    const page = await tabletCtx.newPage();
    const guard = attachRuntimeGuards(page);

    const routes = [
      "/dashboard",
      "/dashboard/galleries",
      "/dashboard/quotations",
      "/dashboard/invoices",
      "/dashboard/finance",
      "/dashboard/settings",
    ];

    for (const route of routes) {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      await expect(page.locator("main").first()).toBeVisible();
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(
        overflow.scrollWidth,
        `Tablet horizontal overflow on ${route}: scrollWidth=${overflow.scrollWidth} > innerWidth=${overflow.innerWidth}`
      ).toBeLessThanOrEqual(overflow.innerWidth);
    }

    guard.assertClean();
    guard.dispose();
    await tabletCtx.close();
  });
});
