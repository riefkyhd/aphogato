import { expect, test } from "@playwright/test";
import { attachRuntimeGuards } from "./helpers";

test.describe("Mobile Widget API & Settings", () => {
  test("GET /api/widget/summary enforces Bearer auth and privacy response headers", async ({
    request,
  }) => {
    const noAuthRes = await request.get("/api/widget/summary");
    expect(noAuthRes.status()).toBe(401);
    expect(noAuthRes.headers()["cache-control"]).toContain("no-store");
    expect(noAuthRes.headers()["x-robots-tag"]).toBe("noindex, nofollow");

    const invalidBearerRes = await request.get("/api/widget/summary", {
      headers: { Authorization: "Bearer aph_wgt_invalid_token_example" },
    });
    expect(invalidBearerRes.status()).toBe(401);
    expect(invalidBearerRes.headers()["cache-control"]).toContain("no-store");
    expect(invalidBearerRes.headers()["x-robots-tag"]).toBe("noindex, nofollow");

    const queryTokenRes = await request.get("/api/widget/summary?token=abc");
    expect(queryTokenRes.status()).toBe(400);
    const queryJson = (await queryTokenRes.json()) as { error?: string };
    expect(queryJson.error).toContain("Authorization: Bearer");
    expect(queryTokenRes.headers()["cache-control"]).toContain("no-store");
    expect(queryTokenRes.headers()["x-robots-tag"]).toBe("noindex, nofollow");
  });

  test("Settings Mobile Widget panel renders cleanly without overflow and switches iOS/Android tabs", async ({
    page,
  }) => {
    const guard = attachRuntimeGuards(page);

    await page.goto("/dashboard/settings");
    await page.waitForLoadState("networkidle");

    const heading = page.getByRole("heading", {
      name: /Mobile Home Screen Widget/i,
    });
    await expect(heading).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth
    );
    expect(hasHorizontalOverflow).toBe(false);

    const iosTab = page.getByRole("tab", { name: /iOS \(Scriptable\)/i });
    const androidTab = page.getByRole("tab", { name: /Android \(KWGT\)/i });
    await expect(iosTab).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("button", { name: /Copy Script/i })).toBeVisible();

    await androidTab.click();
    await expect(androidTab).toHaveAttribute("aria-selected", "true");
    await expect(
      page.getByRole("button", { name: /Copy Endpoint/i })
    ).toBeVisible();

    await iosTab.click();
    await expect(iosTab).toHaveAttribute("aria-selected", "true");

    guard.assertClean();
    guard.dispose();
  });
});
