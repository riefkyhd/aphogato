import fs from "node:fs";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

function loadEnvFile(filePath: string) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadEnvFile(path.resolve(__dirname, ".env.local"));

export const AUTH_STORAGE_FILE = path.resolve(
  __dirname,
  "e2e/.auth/user.json"
);

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "setup",
      testMatch: /.*\.setup\.ts/,
    },
    {
      name: "desktop-chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
        storageState: AUTH_STORAGE_FILE,
      },
      dependencies: ["setup"],
      testMatch: /desktop-nav\.spec\.ts|privacy-and-print\.spec\.ts|production-timeline\.spec\.ts|quotation-whatsapp\.spec\.ts|widget-api\.spec\.ts/,
    },
    {
      name: "mobile-chromium",
      use: {
        ...devices["Pixel 5"],
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
        storageState: AUTH_STORAGE_FILE,
      },
      dependencies: ["setup"],
      testMatch: /mobile-nav\.spec\.ts|production-timeline\.spec\.ts|quotation-whatsapp\.spec\.ts|widget-api\.spec\.ts/,
    },
    {
      name: "mobile-webkit",
      use: {
        ...devices["iPhone 14"],
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
        storageState: AUTH_STORAGE_FILE,
      },
      dependencies: ["setup"],
      testMatch: /mobile-nav\.spec\.ts|production-timeline\.spec\.ts|quotation-whatsapp\.spec\.ts|widget-api\.spec\.ts/,
    },
  ],
  webServer: {
    command: "npm run start",
    url: "http://localhost:3000/login",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
