import {
  FINANCE_REPORT_PAGE_HEIGHT_PX,
  FINANCE_REPORT_PAGE_WIDTH_PX,
} from "@/lib/finance/reportPagination";

const CAPTURE_SCALE = 2;

async function waitForReportAssets(pages: HTMLElement[]): Promise<void> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const images = pages.flatMap((page) =>
    Array.from(page.querySelectorAll("img"))
  );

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
 * Renders an array of fixed 794x1123px offscreen report pages via html-to-image
 * into a multi-page ISO A4 PDF document.
 */
export async function exportFinanceReportPdf(
  pageElements: HTMLElement[],
  { year, month }: { year: number; month: number | null }
): Promise<void> {
  if (pageElements.length === 0) {
    throw new Error("No report pages ready for export");
  }

  await waitForReportAssets(pageElements);

  const { toPng } = await import("html-to-image");
  const { jsPDF } = await import("jspdf");

  const captureOptions = {
    cacheBust: true,
    width: FINANCE_REPORT_PAGE_WIDTH_PX,
    height: FINANCE_REPORT_PAGE_HEIGHT_PX,
    canvasWidth: FINANCE_REPORT_PAGE_WIDTH_PX,
    canvasHeight: FINANCE_REPORT_PAGE_HEIGHT_PX,
    pixelRatio: CAPTURE_SCALE,
    backgroundColor: "#ffffff",
  };

  // Safari/WebKit primer pass so logo images, SVGs, and styles paint cleanly
  try {
    await toPng(pageElements[0], captureOptions);
  } catch {
    // Ignore primer errors; the capture loop below surfaces any real error
  }

  const doc = new jsPDF({
    unit: "mm",
    format: "a4",
    orientation: "portrait",
  });

  const pageWidthMm = doc.internal.pageSize.getWidth();
  const pageHeightMm = doc.internal.pageSize.getHeight();

  for (let i = 0; i < pageElements.length; i += 1) {
    const imgData = await toPng(pageElements[i], captureOptions);
    if (i > 0) {
      doc.addPage("a4", "portrait");
    }
    doc.addImage(imgData, "PNG", 0, 0, pageWidthMm, pageHeightMm);
  }

  const suffix = month
    ? `${year}-${String(month).padStart(2, "0")}`
    : String(year);
  doc.save(`finance-report-${suffix}.pdf`);
}
