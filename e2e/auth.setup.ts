import fs from "node:fs";
import path from "node:path";
import { expect, test as setup } from "@playwright/test";
import { AUTH_STORAGE_FILE } from "../playwright.config";

setup("authenticate test user and save storageState", async ({ page }) => {
  const email = process.env.E2E_EMAIL?.trim();
  const password = process.env.E2E_PASSWORD;

  if (!email || !password) {
    throw new Error(
      "Missing E2E_EMAIL or E2E_PASSWORD in environment / .env.local"
    );
  }

  fs.mkdirSync(path.dirname(AUTH_STORAGE_FILE), { recursive: true });

  await page.goto("/login");
  await expect(page.locator("#email")).toBeVisible();

  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();

  await page.waitForURL(/\/dashboard(\/|$)/, { timeout: 25_000 });
  await expect(
    page.locator(
      'aside[aria-label="Dashboard navigation"], nav[aria-label="Mobile bottom navigation"]'
    ).first()
  ).toBeVisible({ timeout: 15_000 });

  await page.context().storageState({ path: AUTH_STORAGE_FILE });
});
