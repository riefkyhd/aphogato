import { expect, test } from "@playwright/test";
import { attachRuntimeGuards } from "./helpers";

test.describe("Quotation WhatsApp (wa.me) Direct Messaging", () => {
  test("normalizes phone numbers, pre-fills quotation message, and renders toolbar/inline wa.me actions without overflow", async ({
    page,
  }) => {
    const guard = attachRuntimeGuards(page);

    // Ensure privacy PIN overlay does not block the quotation form during this UI test
    await page.route("**/api/settings/privacy", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ pinEnabled: false }),
      });
    });

    await page.addInitScript(() => {
      try {
        window.localStorage.removeItem("aphogato-quotation-draft-v1");
      } catch {
        // ignore
      }
    });

    await page.goto("/dashboard/quotations");
    await page.waitForLoadState("networkidle");

    const phoneInput = page.locator("#client-phone");
    const nameInput = page.locator("#client-name");
    const eventInput = page.locator("#event-name");
    const toolbarWa = page.getByTestId("quotation-toolbar-whatsapp");
    const inlineWa = page.getByTestId("quotation-phone-whatsapp");

    await expect(phoneInput).toBeVisible();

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

    // 3. Valid Indonesian 08... number + client/event details -> normalizes to 628... with pre-filled text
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
    expect(decodedText).toContain("Hi Andrew & Katherine,");
    expect(decodedText).toContain("Muhammad Hadid Photography");
    expect(decodedText).toContain("for Andrew & Katherine Wedding");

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
});
