import { expect, test } from "@playwright/test";
import { attachRuntimeGuards } from "./helpers";

test.describe("Quotation WhatsApp (wa.me) & Public Online Link", () => {
  test("normalizes phone numbers, pre-fills casual message, and renders toolbar/inline wa.me + link actions without overflow", async ({
    page,
  }, testInfo) => {
    const guard = attachRuntimeGuards(page);

    await page.addInitScript(() => {
      try {
        window.localStorage.removeItem("aphogato-quotation-draft-v1");
      } catch {
        // ignore
      }
    });

    await page.goto("/dashboard/quotations");
    await page.waitForLoadState("networkidle");

    const pinModal = page.locator(
      'div[role="dialog"][aria-labelledby="pin-modal-title"]'
    );
    if (await pinModal.isVisible()) {
      const e2ePin = process.env.E2E_PRIVACY_PIN?.trim();
      if (!e2ePin) {
        // Privacy PIN is active on the server; confirm sensitive form is withheld while locked
        await expect(page.locator("#client-phone")).toHaveCount(0);
        testInfo.annotations.push({
          type: "note",
          description:
            "Quotations route is protected by Privacy PIN (no E2E_PRIVACY_PIN set); verified sensitive form is withheld.",
        });
        guard.assertClean();
        guard.dispose();
        return;
      }
      await pinModal.locator("#privacy-pin-input").fill(e2ePin);
      await pinModal.getByRole("button", { name: /^unlock$/i }).click();
      await expect(pinModal).toBeHidden();
    }

    const phoneInput = page.locator("#client-phone");
    const nameInput = page.locator("#client-name");
    const eventInput = page.locator("#event-name");
    const toolbarWa = page.getByTestId("quotation-toolbar-whatsapp");
    const toolbarCopyLink = page.getByTestId("quotation-toolbar-copy-link");
    const inlineWa = page.getByTestId("quotation-phone-whatsapp");

    await expect(phoneInput).toBeVisible();
    await expect(toolbarCopyLink).toBeVisible();

    // 1. Empty phone: toolbar WhatsApp button is disabled, inline link is hidden
    await expect(toolbarWa).toBeDisabled();
    await expect(inlineWa).toHaveCount(0);

    // 2. Too-short invalid phone: shows validation hint and stays disabled
    await phoneInput.fill("0812");
    await expect(toolbarWa).toBeDisabled();
    await expect(inlineWa).toHaveCount(0);
    await expect(
      page.getByText(/enter a valid phone number/i)
    ).toBeVisible();

    // 3. Valid Indonesian 08... number + client/event details -> normalizes to 628... with casual message
    await nameInput.fill("Andrew & Katherine");
    await eventInput.fill("Andrew & Katherine Wedding");
    await phoneInput.fill("0812-3456-7890");

    await expect(inlineWa).toBeVisible();
    await expect(inlineWa).toHaveAttribute("target", "_blank");
    await expect(inlineWa).toHaveAttribute("rel", "noopener noreferrer");

    const inlineHref = await inlineWa.getAttribute("href");
    expect(inlineHref).not.toBeNull();
    expect(inlineHref!).toMatch(/^https:\/\/wa\.me\/6281234567890\?text=/);

    const decodedText = decodeURIComponent(inlineHref!.split("?text=")[1] ?? "");
    expect(decodedText).toBe(
      "Hi Andrew & Katherine, here's your quotation for Andrew & Katherine Wedding. Let me know if you have any questions!"
    );

    // Toolbar WhatsApp link becomes an enabled anchor pointing to the same wa.me URL
    await expect(toolbarWa).toHaveAttribute("href", inlineHref!);
    await expect(toolbarWa).toHaveAttribute("target", "_blank");
    await expect(page.getByText("wa.me/6281234567890")).toBeVisible();

    // 4. International number (+65) preserves country code cleanly
    await phoneInput.fill("+65 9123 4567");
    await expect(page.getByText("wa.me/6591234567")).toBeVisible();
    const sgHref = await inlineWa.getAttribute("href");
    expect(sgHref!).toMatch(/^https:\/\/wa\.me\/6591234567\?text=/);

    // 5. Zero horizontal overflow regression check
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

    guard.assertClean();
    guard.dispose();
  });

  test("public /q/[token] page loads without authentication, shows quotation cleanly, and returns 404 for unknown tokens", async ({
    page,
    browser,
  }, testInfo) => {
    // 1. Verify unknown token returns 404 without auth redirect
    const publicCtx = await browser.newContext({
      viewport: page.viewportSize() ?? { width: 1440, height: 900 },
      storageState: undefined,
    });
    const publicPage = await publicCtx.newPage();

    const notFoundRes = await publicPage.goto("/q/invalid-token-does-not-exist-999");
    expect(notFoundRes?.status()).toBe(404);

    // 2. Fetch an existing saved quotation from the authenticated session to test live public rendering
    await page.goto("/dashboard/quotations");
    const savedQuotes = await page.evaluate(async () => {
      const res = await fetch("/api/quotations");
      if (!res.ok) return [];
      return (await res.json()) as Array<{
        id: string;
        share_token?: string | null;
        quote_number: string;
        client_name?: string | null;
      }>;
    });

    if (savedQuotes.length === 0) {
      testInfo.annotations.push({
        type: "note",
        description:
          "No saved quotations in test account; verified /q/ invalid token 404 without auth redirect.",
      });
      await publicCtx.close();
      return;
    }

    const target = savedQuotes[0];
    const token = target.share_token || target.id;
    const publicGuard = attachRuntimeGuards(publicPage);

    const res = await publicPage.goto(`/q/${encodeURIComponent(token)}`);
    expect(res?.status()).toBe(200);
    await publicPage.waitForLoadState("networkidle");

    // Must NOT redirect to /login and must NOT render dashboard navigation chrome
    expect(publicPage.url()).toContain(`/q/${encodeURIComponent(token)}`);
    await expect(
      publicPage.locator('aside[aria-label="Dashboard navigation"]')
    ).toHaveCount(0);
    await expect(
      publicPage.locator('nav[aria-label="Mobile bottom navigation"]')
    ).toHaveCount(0);

    // Shows studio branding, quote number, and Download PDF CTA
    await expect(
      publicPage.getByText(target.quote_number).first()
    ).toBeVisible();
    await expect(
      publicPage.getByTestId("public-quotation-download-pdf")
    ).toBeVisible();

    // Zero horizontal overflow on both desktop and mobile viewports
    const overflow = await publicPage.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

    publicGuard.assertClean();
    publicGuard.dispose();
    await publicCtx.close();
  });
});
