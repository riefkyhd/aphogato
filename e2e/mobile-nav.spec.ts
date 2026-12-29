import { expect, test } from "@playwright/test";
import { attachRuntimeGuards } from "./helpers";

const MOBILE_ROUTES = [
  "/dashboard",
  "/dashboard/galleries",
  "/dashboard/calendar",
  "/dashboard/quotations",
  "/dashboard/invoices",
  "/dashboard/finance",
  "/dashboard/settings",
];

test.describe("Mobile App Shell, Touch Ergonomics & Flush Alignment (390x844)", () => {
  test("zero horizontal overflow across all primary mobile routes", async ({
    page,
  }) => {
    const guard = attachRuntimeGuards(page);

    for (const route of MOBILE_ROUTES) {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      await expect(page.locator("main").first()).toBeVisible();
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(
        overflow.scrollWidth,
        `Horizontal overflow detected on ${route}: scrollWidth=${overflow.scrollWidth} > innerWidth=${overflow.innerWidth}`
      ).toBeLessThanOrEqual(overflow.innerWidth);
    }

    guard.assertClean();
    guard.dispose();
  });

  test("bottom nav geometry, More drawer auto-close, and mobile SalesSectionNav", async ({
    page,
  }) => {
    const guard = attachRuntimeGuards(page);

    await page.goto("/dashboard");
    const bottomNav = page.locator('nav[aria-label="Mobile bottom navigation"]');
    await expect(bottomNav).toBeVisible();
    await expect(
      bottomNav.locator('a[aria-current="page"]')
    ).toHaveAttribute("href", "/dashboard");

    const innerGrid = bottomNav.locator("> div").first();
    const gridBox = await innerGrid.boundingBox();
    // Root html font-size is 14px in globals.css, so h-14 (3.5rem) === --mobile-nav-height === 49px
    const expectedNavPx = await page.evaluate(() => {
      const probe = document.createElement("div");
      probe.style.height = "var(--mobile-nav-height)";
      document.body.appendChild(probe);
      const px = probe.getBoundingClientRect().height;
      probe.remove();
      return px;
    });
    expect(gridBox?.height ?? 0).toBeGreaterThanOrEqual(48);
    expect(Math.abs((gridBox?.height ?? 0) - expectedNavPx)).toBeLessThanOrEqual(1);

    const tabs = bottomNav.locator("a, button");
    expect(await tabs.count()).toBe(5);
    for (let i = 0; i < 5; i += 1) {
      const box = await tabs.nth(i).boundingBox();
      expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    }

    // Tap More, assert sheet opens, tap Clients, assert sheet auto-closes
    await bottomNav.getByRole("button", { name: "More navigation options" }).tap();
    const moreSheet = page.locator(
      'div[role="dialog"][aria-labelledby="mobile-more-sheet-title"]'
    );
    await expect(moreSheet).toBeVisible();

    await moreSheet.getByRole("link", { name: "Clients" }).tap();
    await page.waitForURL(/\/dashboard\/clients$/);
    await expect(moreSheet).toBeHidden();
    await expect(page.getByRole("heading", { name: /client book/i })).toBeVisible();
    await page.waitForLoadState("networkidle");

    // SalesSectionNav is visible and horizontally scrollable without overflowing document
    await page.goto("/dashboard/pricing");
    await page.waitForLoadState("networkidle");
    const salesNav = page.locator('nav[aria-label="Finance and sales section"]');
    await expect(salesNav).toBeVisible();
    const widths = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(widths.scrollWidth).toBeLessThanOrEqual(widths.innerWidth);

    guard.assertClean();
    guard.dispose();
  });

  test("quotations and invoices mobile sticky bars sit flush above MobileBottomNav", async ({
    page,
  }, testInfo) => {
    const guard = attachRuntimeGuards(page);

    const privacyRes = await page.request.get("/api/settings/privacy");
    const privacyJson = (await privacyRes.json()) as { pinEnabled?: boolean };

    // On /dashboard/quotations, if Privacy PIN isn't actively locking the page, the sticky bar renders
    await page.goto("/dashboard/quotations");
    await page.waitForLoadState("networkidle");
    const bottomNav = page.locator('nav[aria-label="Mobile bottom navigation"]');
    await expect(bottomNav).toBeVisible();

    const quotationLockDialog = page.locator(
      'div[role="dialog"][aria-labelledby="quotation-lock-title"], div[role="dialog"][aria-labelledby="pin-modal-title"]'
    );
    if (
      privacyJson.pinEnabled ||
      (await quotationLockDialog.first().isVisible()) ||
      (await page.getByTestId("privacy-route-gate").isVisible())
    ) {
      testInfo.annotations.push({
        type: "note",
        description: "Quotation page is locked by Privacy PIN; skipped sticky bar rect until PIN unlock.",
      });
    } else {
      const quoteStickyBar = page
        .locator("button[aria-label='Export PDF']")
        .locator("xpath=ancestor::div[contains(@class,'sticky')]");
      await expect(quoteStickyBar).toBeVisible();

      const quoteRect = await quoteStickyBar.boundingBox();
      const navRect = await bottomNav.boundingBox();
      expect(quoteRect).not.toBeNull();
      expect(navRect).not.toBeNull();
      if (quoteRect && navRect) {
        const gap = navRect.y - (quoteRect.y + quoteRect.height);
        expect(Math.abs(gap)).toBeLessThanOrEqual(2);
      }
    }

    // Check /dashboard/invoices if unlocked and at least one saved quotation exists
    await page.goto("/dashboard/invoices");
    const invoiceLockDialog = page.locator(
      'div[role="dialog"][aria-labelledby="invoice-lock-title"]'
    );
    if (!privacyJson.pinEnabled && !(await invoiceLockDialog.isVisible())) {
      const firstQuoteButton = page
        .locator("section ul.divide-y li button")
        .first();
      if ((await firstQuoteButton.count()) > 0) {
        await firstQuoteButton.tap();
        const invoiceStickyBar = page
          .locator("button[aria-label='Export invoice PDF']")
          .locator("xpath=ancestor::div[contains(@class,'sticky')]");
        await expect(invoiceStickyBar).toBeVisible();

        const invRect = await invoiceStickyBar.boundingBox();
        const navRect = await bottomNav.boundingBox();
        if (invRect && navRect) {
          const gap = navRect.y - (invRect.y + invRect.height);
          expect(Math.abs(gap)).toBeLessThanOrEqual(2);
        }
      }
    }

    guard.assertClean();
    guard.dispose();
  });

  test("project detail route switches MobileTopBar to back button + shoot title", async ({
    page,
  }, testInfo) => {
    const guard = attachRuntimeGuards(page);

    await page.goto("/dashboard/galleries");
    await page.waitForLoadState("networkidle");
    const projectLinks = page.locator('main a[href^="/dashboard/"]').filter({
      hasNot: page.locator('a[href="/dashboard/galleries/new"]'),
    });

    // Find a link matching /dashboard/<uuid>
    const count = await projectLinks.count();
    let projectHref: string | null = null;
    for (let i = 0; i < count; i += 1) {
      const href = await projectLinks.nth(i).getAttribute("href");
      if (href && /^\/dashboard\/[0-9a-f-]{36}$/i.test(href)) {
        projectHref = href;
        break;
      }
    }

    if (!projectHref) {
      testInfo.annotations.push({
        type: "note",
        description: "No existing project UUID found on /dashboard/galleries; skipping detail header tap check.",
      });
      guard.assertClean();
      guard.dispose();
      return;
    }

    await page.goto(projectHref);
    await page.waitForLoadState("networkidle");
    const mobileHeader = page.locator("header.lg\\:hidden");
    await expect(mobileHeader).toBeVisible();

    const backLink = mobileHeader.locator('a[aria-label^="Back to"]');
    await expect(backLink).toBeVisible();
    await expect(mobileHeader.locator("span")).not.toHaveText("");

    await backLink.tap();
    await page.waitForURL(/\/dashboard\/galleries$/);
    await page.waitForLoadState("networkidle");

    guard.assertClean();
    guard.dispose();
  });
});
