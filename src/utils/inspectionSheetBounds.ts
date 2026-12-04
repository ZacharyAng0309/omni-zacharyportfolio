export interface InspectionSheetBounds {
  sheetWidthPx: number;
  sheetRightMarginPx: number;
  sheetLeftPx: number;
  sheetLeftPct: number;
}

/**
 * Computes SlideOverInspectionSheet horizontal bounds matching its responsive Tailwind classes:
 * `right-3 w-[calc(100vw-1.5rem)] sm:right-6 sm:w-[380px] md:w-[420px] lg:w-[440px] xl:w-[500px]`.
 */
export function getInspectionSheetBounds(viewportWidth: number): InspectionSheetBounds {
  const safeW = Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : 1;
  const sheetWidthPx =
    safeW >= 1280
      ? 500
      : safeW >= 1024
        ? 440
        : safeW >= 768
          ? 420
          : safeW >= 640
            ? 380
            : Math.min(576, Math.max(0, safeW - 24));
  const sheetRightMarginPx = safeW >= 640 ? 24 : 12;
  const sheetLeftPx = Math.max(0, safeW - sheetWidthPx - sheetRightMarginPx);
  const sheetLeftPct = (sheetLeftPx / safeW) * 100;
  return { sheetWidthPx, sheetRightMarginPx, sheetLeftPx, sheetLeftPct };
}
