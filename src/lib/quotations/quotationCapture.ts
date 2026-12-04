import type { RefObject } from "react";
import {
  QUOTATION_PAGE_WIDTH_MM,
  QUOTATION_PAGE_WIDTH_PX,
} from "@/lib/quotations/quotationPage";

const CAPTURE_SCALE = 2;
const IMAGE_LOAD_TIMEOUT_MS = 4000;

function nextAnimationFrame(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => resolve());
  });
}

/**
 * Waits for a lazily mounted offscreen preview ref to attach in the DOM,
 * then waits for fonts and every embedded `<img>` (`MH_logo.png`, etc.) to decode.
 */
export async function waitForOffscreenPreviewMount(
  ref: RefObject<HTMLElement | null>
): Promise<HTMLElement | null> {
  for (let attempt = 0; attempt < 16; attempt += 1) {
    if (ref.current) {
      await waitForCaptureAssets(ref.current);
      return ref.current;
    }
    await nextAnimationFrame();
  }
  return ref.current;
}

export async function waitForCaptureAssets(root: HTMLElement): Promise<void> {
  await nextAnimationFrame();
  await nextAnimationFrame();

  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const images = Array.from(root.querySelectorAll("img"));
  await Promise.all(
    images.map(async (img) => {
      if (!img.complete || img.naturalWidth === 0) {
        await Promise.race([
          new Promise<void>((resolve) => {
            img.addEventListener("load", () => resolve(), { once: true });
            img.addEventListener("error", () => resolve(), { once: true });
          }),
          new Promise<void>((resolve) => {
            setTimeout(resolve, IMAGE_LOAD_TIMEOUT_MS);
          }),
        ]);
      }
      if (typeof img.decode === "function") {
        await img.decode().catch(() => {});
      }
    })
  );
}

/**
 * Captures an untransformed 794px offscreen document node via html-to-image
 * (SVG foreignObject) so exports match the browser render 1:1 regardless of
 * viewport width, aspect ratio, or browser zoom.
 */
export async function renderQuotationCanvas(
  element: HTMLElement
): Promise<HTMLCanvasElement> {
  await waitForCaptureAssets(element);

  const { toCanvas } = await import("html-to-image");

  const width = QUOTATION_PAGE_WIDTH_PX;
  const height = Math.max(1, element.scrollHeight || element.offsetHeight);

  const exportOptions = {
    cacheBust: true,
    width,
    height,
    canvasWidth: width,
    canvasHeight: height,
    pixelRatio: CAPTURE_SCALE,
    backgroundColor: "#ffffff",
  };

  // Safari/WebKit primer pass so images, SVG icons, and styles are fully painted
  try {
    await toCanvas(element, exportOptions);
  } catch {
    // Ignore primer errors; the actual render below throws if capture fails
  }

  return toCanvas(element, exportOptions);
}

export function canvasSizeToMm(canvas: HTMLCanvasElement): {
  widthMm: number;
  heightMm: number;
} {
  const pxToMm =
    QUOTATION_PAGE_WIDTH_MM / (QUOTATION_PAGE_WIDTH_PX * CAPTURE_SCALE);

  return {
    widthMm: canvas.width * pxToMm,
    heightMm: canvas.height * pxToMm,
  };
}

export { CAPTURE_SCALE };
