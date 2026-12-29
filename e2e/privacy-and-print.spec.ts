import { expect, test } from "@playwright/test";
import { attachRuntimeGuards } from "./helpers";

test.describe("Privacy Lock, Print Media & Route Isolation", () => {
  test("privacy lock masks amounts and keeps Sidebar and MobileBottomNav unobstructed", async ({
    page,
    browser,
  }, testInfo) => {
    const guard = attachRuntimeGuards(page);

    await page.goto("/dashboard");
    const lockBtn = page.getByRole("button", {
      name: /lock privacy session|unlock privacy pin/i,
    });

    if ((await lockBtn.count()) === 0) {
      testInfo.annotations.push({
        type: "note",
        description:
          "Privacy PIN is disabled on this test account; lock toggle is conditionally hidden by design.",
      });
      guard.assertClean();
      guard.dispose();
      return;
    }

    // Lock if currently unlocked
    const label = (await lockBtn.getAttribute("aria-label")) ?? "";
    if (/lock privacy session/i.test(label)) {
      await lockBtn.click();
    }

    await expect(page.getByText("••••••").first()).toBeVisible();

    // Desktop Finance lock overlay should NOT cover DashboardSidebar
    // AND sensitive Finance DOM must NOT be mounted while locked (zero flash / zero DOM leak)
    await page.goto("/dashboard/finance");
    const lockOverlay = page.locator(
      'div[role="dialog"][aria-labelledby="finance-lock-title"]'
    );
    await expect(lockOverlay).toBeVisible();
    await expect(page.getByRole("heading", { name: /^finance$/i })).toHaveCount(0);

    const sidebar = page.locator('aside[aria-label="Dashboard navigation"]');
    const sidebarBox = await sidebar.boundingBox();
    const overlayBox = await lockOverlay.boundingBox();
    const lockCardBox = await lockOverlay.locator("> div").nth(1).boundingBox();
    expect(sidebarBox).not.toBeNull();
    expect(overlayBox).not.toBeNull();
    expect(lockCardBox).not.toBeNull();
    if (sidebarBox && overlayBox) {
      expect(overlayBox.x).toBeGreaterThanOrEqual(
        Math.round(sidebarBox.x + sidebarBox.width) - 1
      );
    }

    // Desktop Enter PIN swaps the lock card for PinModal cleanly (zero double modals, exact same X center)
    await lockOverlay.getByRole("button", { name: "Enter PIN" }).click();
    await expect(lockOverlay).toHaveCount(0);
    const desktopPinDialog = page
      .locator('div[role="dialog"][aria-labelledby="pin-modal-title"]')
      .filter({ hasText: /unlock finance/i });
    await expect(desktopPinDialog).toBeVisible();
    const desktopPinCardBox = await desktopPinDialog.locator("> div").first().boundingBox();
    if (lockCardBox && desktopPinCardBox) {
      const lockCenterX = lockCardBox.x + lockCardBox.width / 2;
      const pinCenterX = desktopPinCardBox.x + desktopPinCardBox.width / 2;
      expect(Math.abs(pinCenterX - lockCenterX)).toBeLessThanOrEqual(2);
    }

    // Quotations auto-opens PinModal with zero underlying duplicate quotation-lock card
    // AND sensitive Quotation DOM (#client-phone / Quotation heading) must NOT exist while locked
    await page.goto("/dashboard/quotations");
    await expect(
      page.locator('div[role="dialog"][aria-labelledby="quotation-lock-title"]')
    ).toHaveCount(0);
    await expect(
      page
        .locator('div[role="dialog"][aria-labelledby="pin-modal-title"]')
        .filter({ hasText: /unlock quotations/i })
    ).toBeVisible();
    await expect(page.locator("#client-phone")).toHaveCount(0);

    // Navigating via sidebar to another route closes the previous page's PinModal
    await sidebar.getByRole("link", { name: /schedule|calendar/i }).click();
    await page.waitForURL(/\/dashboard\/calendar$/);
    await expect(
      page.locator('div[role="dialog"][aria-labelledby="pin-modal-title"]')
    ).toHaveCount(0);

    // Mobile More -> Finance opens PinModal/lock cleanly above MobileBottomNav
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      storageState: "e2e/.auth/user.json",
    });
    const mobilePage = await mobileCtx.newPage();
    const mobileGuard = attachRuntimeGuards(mobilePage);

    await mobilePage.goto("/dashboard");
    const bottomNav = mobilePage.locator(
      'nav[aria-label="Mobile bottom navigation"]'
    );
    await bottomNav
      .getByRole("button", { name: "More navigation options" })
      .tap();
    const moreSheet = mobilePage.locator(
      'div[role="dialog"][aria-labelledby="mobile-more-sheet-title"]'
    );
    await expect(moreSheet).toBeVisible();

    await moreSheet.getByRole("link", { name: /finance/i }).tap();
    await mobilePage.waitForURL(/\/dashboard\/finance$/);
    await expect(moreSheet).toBeHidden();

    const mobileLockOverlay = mobilePage.locator(
      'div[role="dialog"][aria-labelledby="finance-lock-title"]'
    );
    await expect(mobileLockOverlay).toBeVisible();

    const mNavRect = await bottomNav.boundingBox();
    const mLockRect = await mobileLockOverlay.boundingBox();
    if (mNavRect && mLockRect) {
      expect(mLockRect.y + mLockRect.height).toBeLessThanOrEqual(
        mNavRect.y + 2
      );
    }

    await mobileLockOverlay.getByRole("button", { name: "Enter PIN" }).tap();
    await expect(mobileLockOverlay).toHaveCount(0);
    const pinModal = mobilePage
      .locator('div[role="dialog"][aria-labelledby="pin-modal-title"]')
      .filter({ hasText: /unlock finance/i });
    await expect(pinModal).toBeVisible();

    const pinInput = pinModal.locator("#privacy-pin-input");
    await expect(pinInput).toBeFocused();
    await mobilePage.evaluate(() => {
      const input = document.getElementById("privacy-pin-input");
      (window as unknown as { __pinBlurCount?: number }).__pinBlurCount = 0;
      input?.addEventListener("blur", () => {
        (window as unknown as { __pinBlurCount?: number }).__pinBlurCount =
          ((window as unknown as { __pinBlurCount?: number }).__pinBlurCount ?? 0) + 1;
      });
    });

    await pinInput.pressSequentially("1234", { delay: 40 });
    await expect(pinInput).toHaveValue("1234");
    await expect(pinInput).toBeFocused();
    const blurCount = await mobilePage.evaluate(
      () => (window as unknown as { __pinBlurCount?: number }).__pinBlurCount ?? 0
    );
    expect(blurCount).toBe(0);

    mobileGuard.assertClean();
    mobileGuard.dispose();
    await mobileCtx.close();

    guard.assertClean();
    guard.dispose();
  });

  test("print media hides all navigation chrome on quotations and invoices", async ({
    page,
  }) => {
    const guard = attachRuntimeGuards(page);

    for (const route of ["/dashboard/quotations", "/dashboard/invoices"]) {
      await page.goto(route);
      await page.emulateMedia({ media: "print" });

      const navDisplayStates = await page.evaluate(() => {
        const selectors = [
          'aside[aria-label="Dashboard navigation"]',
          "header.lg\\:flex",
          "header.lg\\:hidden",
          'nav[aria-label="Mobile bottom navigation"]',
          'div[role="status"]',
        ];
        return selectors.map((selector) => {
          const el = document.querySelector(selector);
          if (!el) return { selector, present: false, display: "none" };
          return {
            selector,
            present: true,
            display: window.getComputedStyle(el).display,
          };
        });
      });

      for (const item of navDisplayStates) {
        if (item.present) {
          expect(
            item.display,
            `${item.selector} must have display:none in print media on ${route}`
          ).toBe("none");
        }
      }

      await page.emulateMedia({ media: "screen" });
    }

    guard.assertClean();
    guard.dispose();
  });

  test("unauthenticated /login page renders zero dashboard navigation chrome", async ({
    browser,
  }) => {
    const unauthContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      storageState: { cookies: [], origins: [] },
    });
    const page = await unauthContext.newPage();
    const guard = attachRuntimeGuards(page);

    await page.goto("/login");
    await expect(page.locator("#email")).toBeVisible();

    await expect(
      page.locator('aside[aria-label="Dashboard navigation"]')
    ).toHaveCount(0);
    await expect(
      page.locator('nav[aria-label="Mobile bottom navigation"]')
    ).toHaveCount(0);
    await expect(
      page.locator('nav[aria-label="Breadcrumb"]')
    ).toHaveCount(0);

    guard.assertClean();
    guard.dispose();
    await unauthContext.close();
  });
});
