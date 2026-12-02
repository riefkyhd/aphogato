import {
  QUOTATION_PAGE_WIDTH_MM,
  QUOTATION_PAGE_WIDTH_PX,
} from "@/lib/quotations/quotationPage";

const CAPTURE_SCALE = 2;

async function waitForCaptureAssets(root: HTMLElement): Promise<void> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const images = Array.from(root.querySelectorAll("img"));
  await Promise.all(
    images.map(async (img) => {
      if (!img.complete || img.naturalWidth === 0) {
        await new Promise<void>((resolve) => {
          img.addEventListener("load", () => resolve(), { once: true });
          img.addEventListener("error", () => resolve(), { once: true });
        });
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
