import { expect, type Page } from "@playwright/test";

const HYDRATION_PATTERNS = [
  /Hydration failed/i,
  /Text content does not match server-rendered HTML/i,
  /There was an error while hydrating/i,
  /Minified React error #(418|423|425)/i,
  /did not match\. Server:/i,
];

export type RuntimeGuardHandle = {
  assertClean: () => void;
  dispose: () => void;
};

/**
 * Captures uncaught runtime exceptions, React hydration mismatches, and same-origin
 * 5xx API failures during an E2E test without mutating application state.
 */
export function attachRuntimeGuards(page: Page): RuntimeGuardHandle {
  const issues: string[] = [];
  let pendingVercel404s = 0;

  const onPageError = (err: Error) => {
    issues.push(`pageerror: ${err.message}`);
  };

  const onConsole = (msg: {
    type: () => string;
    text: () => string;
    location?: () => { url?: string };
  }) => {
    const text = msg.text();
    const locUrl = msg.location?.().url ?? "";

    if (HYDRATION_PATTERNS.some((pattern) => pattern.test(text))) {
      issues.push(`hydration: ${text}`);
      return;
    }

    if (msg.type() !== "error" || text.includes("favicon")) {
      return;
    }

    // @vercel/analytics injects /_vercel/insights/script.js in production builds,
    // which only exists on Vercel hosting and returns 404 on localhost `next start`.
    if (
      /_vercel\/(insights|speed-insights)/i.test(text) ||
      /_vercel\/(insights|speed-insights)/i.test(locUrl)
    ) {
      return;
    }

    if (
      /status of 404/i.test(text) &&
      pendingVercel404s > 0
    ) {
      pendingVercel404s -= 1;
      return;
    }

    // Ignore expected 401/403 network logs (e.g. unauthenticated or external media auth checks)
    if (!/status of 40[13]/i.test(text)) {
      issues.push(`console.error: ${text}`);
    }
  };

  const onResponse = (res: { status: () => number; url: () => string }) => {
    const status = res.status();
    const url = res.url();
    if (!url.startsWith("http://localhost:3000")) return;

    if (status === 404 && /\/_vercel\/(insights|speed-insights)/i.test(url)) {
      pendingVercel404s += 1;
      return;
    }

    if (status === 404) {
      issues.push(`404 response: ${url}`);
    } else if (status >= 500) {
      issues.push(`5xx response (${status}): ${url}`);
    }
  };

  page.on("pageerror", onPageError);
  page.on("console", onConsole);
  page.on("response", onResponse);

  return {
    assertClean: () => {
      expect(
        issues,
        `Unexpected browser/runtime errors:\n${issues.join("\n")}`
      ).toEqual([]);
    },
    dispose: () => {
      page.off("pageerror", onPageError);
      page.off("console", onConsole);
      page.off("response", onResponse);
    },
  };
}
