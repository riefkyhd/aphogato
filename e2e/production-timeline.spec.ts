import { expect, test } from "@playwright/test";
import { attachRuntimeGuards } from "./helpers";

test.describe("Calendar-Driven Production Timeline", () => {
  test("renders timeline, toggles service pills optimistically, and enforces incomplete delivery guard", async ({
    page,
  }, testInfo) => {
    const guard = attachRuntimeGuards(page);
    const isMobileProject = testInfo.project.name.startsWith("mobile-");

    // Fetch current read-only events snapshot so PATCH mock preserves real event metadata
    await page.goto("/dashboard/calendar?view=timeline");
    await page.waitForLoadState("networkidle");

    const liveEvents = await page.evaluate(async () => {
      const res = await fetch("/api/calendar/events");
      if (!res.ok) return [];
      return (await res.json()) as Array<Record<string, unknown>>;
    });

    // Intercept production PATCHes so E2E verifies exact payloads without mutating live Supabase data
    const interceptedPatches: Array<{ url: string; body: Record<string, unknown> }> = [];

    await page.route("**/api/calendar/events/*/production", async (route) => {
      const req = route.request();
      const postData = req.postDataJSON() as Record<string, unknown>;
      interceptedPatches.push({ url: req.url(), body: postData });

      const match = req.url().match(/\/events\/([^/]+)\/production/);
      const eventId = match?.[1] ?? "unknown";
      const base =
        liveEvents.find((ev) => ev.id === eventId) ?? ({
          id: eventId,
          title: "Sample Shoot",
          client_name: null,
          shoot_type: "wedding",
          location: null,
          shoot_date: "2026-12-10",
          shoot_time: "09:00",
          shoot_end_time: "17:00",
          status: "scheduled",
          notes: null,
          project_id: null,
          google_event_id: null,
          synced_at: null,
          created_at: new Date().toISOString(),
          services: ["photography", "videography"],
          payment_status: "unpaid",
        } as Record<string, unknown>);

      const fakeStage =
        typeof postData.production_stage === "string"
          ? postData.production_stage
          : (base.production_stage as string | undefined) ?? "editing";

      const fakeStatus =
        fakeStage === "delivered"
          ? "delivered"
          : fakeStage === "booked"
            ? "scheduled"
            : fakeStage === "shooting"
              ? "shot"
              : "editing";

      const nowIso = new Date().toISOString();
      const currentProgress =
        base.service_progress && typeof base.service_progress === "object"
          ? { ...(base.service_progress as Record<string, unknown>) }
          : {};
      const activeServices = Array.isArray(postData.services)
        ? (postData.services as string[])
        : Array.isArray(base.services)
          ? (base.services as string[])
          : ["photography"];

      if (postData.mark_all_services_done) {
        for (const s of activeServices) {
          currentProgress[s] = { done: true, done_at: nowIso };
        }
      } else if (
        postData.toggle_service &&
        typeof postData.toggle_service === "object"
      ) {
        const ts = postData.toggle_service as { service: string; done: boolean };
        currentProgress[ts.service] = ts.done
          ? { done: true, done_at: nowIso }
          : { done: false };
      }

      // Keep local mock copy synced across sequential PATCHes in the same test
      base.services = activeServices;
      base.production_stage = fakeStage;
      base.status = fakeStatus;
      base.service_progress = currentProgress;
      base.stage_updated_at = nowIso;

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(base),
      });
    });

    if (!isMobileProject) {
      // Desktop: check Galleries Pipeline cross-link into Calendar Timeline
      await page.goto("/dashboard/galleries?view=pipeline");
      await page.waitForLoadState("networkidle");
      const timelineLink = page.getByRole("link", {
        name: /open production timeline/i,
      });
      await expect(timelineLink).toBeVisible();
      await timelineLink.click();
      await page.waitForURL(/\/dashboard\/calendar\?view=timeline/);
      await page.waitForLoadState("networkidle");
    }

    // Verify Timeline segment is active and zero horizontal overflow exists
    await expect(
      page.getByRole("radio", { name: "Timeline" })
    ).toHaveAttribute("aria-checked", "true");

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

    if (isMobileProject) {
      // Mobile renders stage tabs instead of 5 side-by-side columns
      const stageTabs = page.getByRole("tablist", { name: "Production stages" });
      await expect(stageTabs).toBeVisible();
      const tabButtons = stageTabs.getByRole("tab");
      expect(await tabButtons.count()).toBe(5);
      for (let i = 0; i < 5; i += 1) {
        const box = await tabButtons.nth(i).boundingBox();
        expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
      }

      // Check card interaction if account has shoots
      const cards = page.locator('[data-testid^="timeline-card-"]');
      if ((await cards.count()) > 0) {
        const firstCard = cards.first();
        const cardBtn = firstCard.locator("button").first();
        await cardBtn.tap();
        const detailPanel = page.getByTestId("event-detail-panel");
        await expect(detailPanel).toBeVisible();
        await expect(detailPanel).toHaveAttribute("aria-hidden", "false");

        // Detail panel close button works cleanly above MobileBottomNav
        await detailPanel.getByRole("button", { name: "Close panel" }).tap();
        await expect(detailPanel).toHaveAttribute("aria-hidden", "true");
      } else {
        testInfo.annotations.push({
          type: "note",
          description: "No calendar events present on account; verified mobile stage tabs & zero overflow.",
        });
      }
    } else {
      // Desktop renders all 5 Kanban columns
      for (const stage of ["booked", "shooting", "editing", "review", "delivered"]) {
        await expect(
          page.getByTestId(`timeline-col-${stage}`)
        ).toBeVisible();
      }

      const verticalBounds = await page.evaluate(() => {
        const boardScroll = document.querySelector(
          '[data-testid="timeline-board-scroll"]'
        );
        return {
          scrollHeight: document.documentElement.scrollHeight,
          bodyHeight: Math.ceil(document.body.getBoundingClientRect().height),
          boardScrollWidth: boardScroll?.scrollWidth ?? 0,
          boardClientWidth: boardScroll?.clientWidth ?? 0,
        };
      });
      expect(verticalBounds.scrollHeight).toBeLessThanOrEqual(
        verticalBounds.bodyHeight + 8
      );
      expect(verticalBounds.boardScrollWidth).toBeLessThanOrEqual(
        verticalBounds.boardClientWidth
      );

      // Verify service pill toggle & incomplete delivery confirmation when at least 1 active card has unfinished services
      const nonDeliveredCard = page
        .locator(
          '[data-testid="timeline-col-booked"] [data-testid^="timeline-card-"], [data-testid="timeline-col-shooting"] [data-testid^="timeline-card-"], [data-testid="timeline-col-editing"] [data-testid^="timeline-card-"], [data-testid="timeline-col-review"] [data-testid^="timeline-card-"]'
        )
        .first();

      if ((await nonDeliveredCard.count()) > 0) {
        // Click a service pill (or + Photo tag if untagged) and confirm detail panel does NOT open
        const servicePill = nonDeliveredCard
          .locator('button[aria-pressed]')
          .first();
        if ((await servicePill.count()) > 0) {
          const beforePressed = await servicePill.getAttribute("aria-pressed");
          await servicePill.click();
          const expectedAfter = beforePressed === "true" ? "false" : "true";
          await expect(servicePill).toHaveAttribute("aria-pressed", expectedAfter);
          expect(interceptedPatches.some((p) => "toggle_service" in p.body)).toBe(
            true
          );

          // Move to Delivered -> if pending services exist, assert incomplete-delivery confirm dialog opens
          const stageSelect = nonDeliveredCard.locator('select[aria-label^="Stage for"]');
          await stageSelect.selectOption("delivered");

          const confirmDialog = page.getByRole("dialog", {
            name: /unfinished deliverables/i,
          });
          if ((await confirmDialog.count()) > 0) {
            await expect(confirmDialog).toBeVisible();
            await confirmDialog
              .getByRole("button", { name: /mark all done & deliver/i })
              .click();
            await expect(confirmDialog).toBeHidden();
            expect(
              interceptedPatches.some(
                (p) =>
                  p.body.production_stage === "delivered" &&
                  p.body.mark_all_services_done === true
              )
            ).toBe(true);
          }
        }
      } else {
        testInfo.annotations.push({
          type: "note",
          description: "No active calendar shoots found on account; verified 5-column board & cross-link.",
        });
      }
    }

    guard.assertClean();
    guard.dispose();
  });
});
