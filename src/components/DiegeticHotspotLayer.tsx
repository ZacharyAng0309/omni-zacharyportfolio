import React, { useEffect, useRef, useState } from 'react';
import { SceneController, type ProjectedHotspot } from '../graphics/SceneController';
import { WHISPER_ACTS } from '../data/whisperActs';
import { getInspectionSheetBounds } from '../utils/inspectionSheetBounds';

interface HudRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

const toHudRect = (el: Element | null): HudRect | null => {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return {
    left: r.left,
    right: r.right,
    top: r.top,
    bottom: r.bottom,
    width: r.width,
    height: r.height,
  };
};

const hudRectEqual = (a: HudRect | null, b: HudRect | null): boolean => {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    Math.abs(a.left - b.left) < 0.5 &&
    Math.abs(a.right - b.right) < 0.5 &&
    Math.abs(a.top - b.top) < 0.5 &&
    Math.abs(a.bottom - b.bottom) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5
  );
};

export interface DiegeticHotspotLayerProps {
  activeSection: string;
  activeSubTargetId: string | null;
  isSheetOpen?: boolean;
  isReducedMotion?: boolean;
  controller: SceneController | null;
  onSelectSubTarget: (actIndex: number, subTargetId: string) => void;
}

const computeLabelPlacement = (
  xPercent: number,
  viewportWidth: number,
  isSheetOpen: boolean,
  isPortrait: boolean,
  sheetLeftPx: number
): { openLeft: boolean; sheetAwareMaxWidthPx: number } => {
  const safeXPercent = Number.isFinite(xPercent) ? xPercent : 50;
  const safeViewportWidth =
    Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : 0;
  const safeSheetLeftPx = Number.isFinite(sheetLeftPx) ? sheetLeftPx : safeViewportWidth;

  const pinCenterPx = (safeXPercent / 100) * safeViewportWidth;
  const rightEdgePx = isSheetOpen && !isPortrait ? safeSheetLeftPx : safeViewportWidth - 8;
  const leftEdgePx = safeViewportWidth < 640 ? 8 : 0;
  const rightAvailablePx = Math.max(0, rightEdgePx - (pinCenterPx + 18));
  const leftAvailablePx = Math.max(0, pinCenterPx - 18 - leftEdgePx);

  const openLeft =
    isSheetOpen && !isPortrait
      ? rightAvailablePx < 260 && leftAvailablePx >= rightAvailablePx
      : safeViewportWidth < 640
        ? safeXPercent > 48
        : safeViewportWidth < 768
          ? safeXPercent > 50
          : safeXPercent > 62;

  const availablePx = openLeft ? leftAvailablePx : rightAvailablePx;
  const sheetAwareMaxWidthPx =
    isSheetOpen && !isPortrait
      ? Math.min(260, Math.max(0, Math.floor(availablePx - 6)))
      : safeViewportWidth < 280
        ? Math.max(0, Math.min(240, Math.floor(availablePx - 4)))
        : safeViewportWidth < 640
          ? Math.min(240, Math.max(110, Math.floor(availablePx - 4)))
          : 260;

  return { openLeft, sheetAwareMaxWidthPx };
};

const FALLBACK_SCREEN_POSITIONS: ReadonlyArray<{ x: number; y: number }> = [
  { x: 34, y: 42 },
  { x: 52, y: 32 },
  { x: 64, y: 50 },
  { x: 74, y: 42 },
];

export const DiegeticHotspotLayer: React.FC<DiegeticHotspotLayerProps> = ({
  activeSection,
  activeSubTargetId,
  isSheetOpen = false,
  isReducedMotion = false,
  controller,
  onSelectSubTarget,
}) => {
  const currentAct =
    WHISPER_ACTS.find((a) => a.sectionId === activeSection) ?? WHISPER_ACTS[0]!;

  const [hotspots, setHotspots] = useState<ProjectedHotspot[]>(() => {
    const targets = SceneController.DIORAMA_SUB_TARGETS.filter(
      (t) => t.actIndex === currentAct.actIndex
    );
    return targets.map((t, idx) => {
      const pos = FALLBACK_SCREEN_POSITIONS[idx % FALLBACK_SCREEN_POSITIONS.length]!;
      return {
        id: t.id,
        actIndex: t.actIndex,
        label: t.label,
        badge: t.badge,
        accentColor: t.accentColor,
        xPercent: pos.x,
        yPercent: pos.y,
        visible: true,
      };
    });
  });

  const [viewport, setViewport] = useState<{ width: number; height: number }>(() =>
    typeof window !== 'undefined'
      ? { width: window.innerWidth, height: window.innerHeight }
      : { width: 1280, height: 800 }
  );

  const [hudBounds, setHudBounds] = useState<{
    whisper: HudRect | null;
    dock: HudRect | null;
    timeline: HudRect | null;
  }>({ whisper: null, dock: null, timeline: null });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    let rafId: number | null = null;
    const syncHudBounds = () => {
      const nextWhisper = toHudRect(document.querySelector('[data-testid="whisper-stage-hud"]'));
      const nextDock = toHudRect(document.querySelector('[data-testid="spatial-stage-control-dock"]'));
      const nextTimeline = toHudRect(document.querySelector('[data-testid="cinema-timeline-hud"]'));
      setHudBounds((prev) => {
        if (
          hudRectEqual(prev.whisper, nextWhisper) &&
          hudRectEqual(prev.dock, nextDock) &&
          hudRectEqual(prev.timeline, nextTimeline)
        ) {
          return prev;
        }
        return { whisper: nextWhisper, dock: nextDock, timeline: nextTimeline };
      });
    };

    syncHudBounds();
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      rafId = window.requestAnimationFrame(syncHudBounds);
    }

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver === 'function') {
      observer = new ResizeObserver(() => {
        syncHudBounds();
      });
      const whisperEl = document.querySelector('[data-testid="whisper-stage-hud"]');
      const dockEl = document.querySelector('[data-testid="spatial-stage-control-dock"]');
      const timelineEl = document.querySelector('[data-testid="cinema-timeline-hud"]');
      if (whisperEl) observer.observe(whisperEl);
      if (dockEl) observer.observe(dockEl);
      if (timelineEl) observer.observe(timelineEl);
    }

    return () => {
      if (rafId !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(rafId);
      }
      observer?.disconnect();
    };
  }, [activeSection, activeSubTargetId, isSheetOpen, viewport.width, viewport.height]);

  const lastHotspotsRef = useRef<ProjectedHotspot[]>(hotspots);

  useEffect(() => {
    let rafId: number | null = null;
    let isCancelled = false;

    const commitIfChanged = (next: ProjectedHotspot[]) => {
      const prev = lastHotspotsRef.current;
      const unchanged =
        prev.length === next.length &&
        next.every((item, i) => {
          const p = prev[i];
          return (
            p !== undefined &&
            p.id === item.id &&
            p.actIndex === item.actIndex &&
            p.visible === item.visible &&
            Math.abs(p.xPercent - item.xPercent) < 0.05 &&
            Math.abs(p.yPercent - item.yPercent) < 0.05
          );
        });
      if (!unchanged) {
        lastHotspotsRef.current = next;
        setHotspots(next);
      }
    };

    const updatePositions = () => {
      if (isCancelled) return;
      if (controller) {
        const projected = controller.getProjectedHotspots(currentAct.actIndex);
        if (projected.length > 0) {
          commitIfChanged(projected);
        }
      } else {
        const targets = SceneController.DIORAMA_SUB_TARGETS.filter(
          (t) => t.actIndex === currentAct.actIndex
        );
        commitIfChanged(
          targets.map((t, idx) => {
            const pos = FALLBACK_SCREEN_POSITIONS[idx % FALLBACK_SCREEN_POSITIONS.length]!;
            return {
              id: t.id,
              actIndex: t.actIndex,
              label: t.label,
              badge: t.badge,
              accentColor: t.accentColor,
              xPercent: pos.x,
              yPercent: pos.y,
              visible: true,
            };
          })
        );
      }
      rafId = window.requestAnimationFrame(updatePositions);
    };

    updatePositions();
    return () => {
      isCancelled = true;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [controller, currentAct.actIndex]);

  const cam = controller?.getCamera?.();
  const isPortrait =
    typeof cam?.aspect === 'number'
      ? cam.aspect < 1.0
      : viewport.width < viewport.height || viewport.width < 640;
  const { sheetLeftPx, sheetLeftPct } = getInspectionSheetBounds(viewport.width);
  const sheetCullBufferPct = Math.max(3, (24 / Math.max(viewport.width, 1)) * 100);
  const isWhisperVisible = !(isSheetOpen && viewport.width < 1024);

  const placedPins: Array<{ xPx: number; yPx: number }> = [];
  const preparedHotspots = hotspots.flatMap((hotspot, idx) => {
    if (!hotspot.visible) return [];
    const safeOrigX = Number.isFinite(hotspot.xPercent) ? hotspot.xPercent : 50;
    const safeOrigY = Number.isFinite(hotspot.yPercent) ? hotspot.yPercent : 40;
    if (
      isSheetOpen &&
      viewport.width > 0 &&
      (isPortrait ||
        (Number.isFinite(hotspot.xPercent) &&
          hotspot.xPercent > sheetLeftPct - sheetCullBufferPct))
    ) {
      return [];
    }

    const isSelected = activeSubTargetId === hotspot.id;
    const pinNum = `0${idx + 1}`;
    const pinCenterPx = (safeOrigX / 100) * viewport.width;
    let { openLeft, sheetAwareMaxWidthPx } = computeLabelPlacement(
      hotspot.xPercent,
      viewport.width,
      isSheetOpen,
      isPortrait,
      sheetLeftPx
    );

    const timelineBottomPx =
      hudBounds.timeline && hudBounds.timeline.height > 0 ? hudBounds.timeline.bottom : 0;
    const minYPercent = Math.max(
      14,
      viewport.height > 0 && timelineBottomPx > 0
        ? ((timelineBottomPx + 22 + 8) / viewport.height) * 100
        : 14
    );
    const minYpx = (minYPercent / 100) * viewport.height;
    const clampedY = Math.max(minYPercent, safeOrigY);
    const baseSafeY = isPortrait
      ? Math.min(clampedY, 54)
      : safeOrigX < 44
        ? Math.min(clampedY, 62)
        : Math.min(clampedY, 74);

    let safeYPercent = baseSafeY;
    let finalXPercent = safeOrigX;

    if (viewport.width > 0 && viewport.height > 0) {
      const origMaxCenterYPx = (baseSafeY / 100) * viewport.height;
      const whisperRect = hudBounds.whisper;
      const dockRect = hudBounds.dock;
      const getMaxCenterYPxForX = (candX: number): number => {
        let limitY = origMaxCenterYPx;
        const candXPercent = (candX / viewport.width) * 100;
        const { openLeft: candOpenLeft, sheetAwareMaxWidthPx: candLabelMaxPx } =
          computeLabelPlacement(candXPercent, viewport.width, isSheetOpen, isPortrait, sheetLeftPx);
        const checkLabel = isSheetOpen || isSelected;
        const effLeft =
          checkLabel && candOpenLeft ? candX - 18 - candLabelMaxPx : candX - 22;
        const effRight =
          checkLabel && !candOpenLeft ? candX + 18 + candLabelMaxPx : candX + 22;
        if (isWhisperVisible && whisperRect && whisperRect.width > 0 && whisperRect.height > 0) {
          const overlapsPin =
            candX + 22 > whisperRect.left - 8 && candX - 22 < whisperRect.right + 8;
          const overlapsLabel =
            checkLabel && effRight > whisperRect.left - 8 && effLeft < whisperRect.right + 8;
          if (overlapsPin || overlapsLabel) {
            limitY = Math.min(limitY, whisperRect.top - 22 - 8);
          }
        }
        if (dockRect && dockRect.width > 0 && dockRect.height > 0) {
          const overlapsDockPin =
            candX + 22 > dockRect.left - 8 && candX - 22 < dockRect.right + 8;
          const overlapsDockLabel =
            checkLabel && effRight > dockRect.left - 8 && effLeft < dockRect.right + 8;
          if (overlapsDockPin || overlapsDockLabel) {
            limitY = Math.min(limitY, dockRect.top - 22 - 8);
          }
        }
        return Math.max(minYpx, limitY);
      };

      let xPx = pinCenterPx;
      let currentMaxYpx = getMaxCenterYPxForX(xPx);
      let yPx = currentMaxYpx;
      let didAdjust = Math.abs(yPx - origMaxCenterYPx) > 0.01;
      const stepYpx = 48;
      const maxRightPx = isSheetOpen && !isPortrait ? sheetLeftPx - 24 : viewport.width * 0.82;
      const minLeftPx = 0.16 * viewport.width;
      let shiftDir: 1 | -1 = xPx + 48 < maxRightPx ? 1 : -1;
      let flippedShiftDir = false;
      const hasCollision = (cx: number, cy: number) =>
        placedPins.some((prev) => Math.hypot(cx - prev.xPx, cy - prev.yPx) < 46);

      for (let attempt = 0; attempt < 16; attempt++) {
        if (!hasCollision(xPx, yPx)) break;
        didAdjust = true;
        if (yPx - stepYpx >= minYpx) {
          yPx -= stepYpx;
        } else if (yPx + stepYpx <= currentMaxYpx && !hasCollision(xPx, yPx + stepYpx)) {
          yPx += stepYpx;
        } else {
          let nextX = xPx;
          if (shiftDir === 1) {
            if (xPx + 48 <= maxRightPx) {
              nextX = xPx + 48;
            } else if (!flippedShiftDir && pinCenterPx - 48 >= minLeftPx) {
              flippedShiftDir = true;
              shiftDir = -1;
              nextX = pinCenterPx - 48;
            }
          } else {
            if (xPx - 48 >= minLeftPx) {
              nextX = xPx - 48;
            } else if (!flippedShiftDir && pinCenterPx + 48 <= maxRightPx) {
              flippedShiftDir = true;
              shiftDir = 1;
              nextX = pinCenterPx + 48;
            }
          }
          nextX = Math.max(minLeftPx, Math.min(nextX, maxRightPx));
          if (Math.abs(nextX - xPx) < 0.01) break;
          xPx = nextX;
          currentMaxYpx = getMaxCenterYPxForX(xPx);
          yPx = Math.min(yPx, currentMaxYpx);
        }
      }
      if (didAdjust) {
        finalXPercent = (xPx / viewport.width) * 100;
        if (Math.abs(xPx - pinCenterPx) > 0.01) {
          const recomputed = computeLabelPlacement(
            finalXPercent,
            viewport.width,
            isSheetOpen,
            isPortrait,
            sheetLeftPx
          );
          openLeft = recomputed.openLeft;
          sheetAwareMaxWidthPx = recomputed.sheetAwareMaxWidthPx;
        }
        safeYPercent = yPx <= minYpx + 0.01 ? minYPercent : Math.max(minYPercent, (yPx / viewport.height) * 100);
      }
      placedPins.push({ xPx, yPx });
    }

    return [
      {
        hotspot,
        pinNum,
        isSelected,
        openLeft,
        sheetAwareMaxWidthPx,
        finalXPercent,
        safeYPercent,
      },
    ];
  });

  return (
    <div
      role="region"
      aria-label="Diegetic 3D Spatial Target Reticles"
      data-testid="diegetic-hotspot-layer"
      data-peek-hide
      className="fixed inset-0 z-20 pointer-events-none overflow-hidden select-none"
    >
      {preparedHotspots.map(
        ({
          hotspot,
          pinNum,
          isSelected,
          openLeft,
          sheetAwareMaxWidthPx,
          finalXPercent,
          safeYPercent,
        }) => (
          <button
            key={hotspot.id}
            type="button"
            data-testid={`diegetic-hotspot-${hotspot.id}`}
            data-cursor={hotspot.badge}
            aria-label={`Inspect 3D Prop: ${hotspot.label}`}
            onClick={() => onSelectSubTarget(hotspot.actIndex, hotspot.id)}
            style={{
              left: `${finalXPercent}%`,
              top: `${safeYPercent}%`,
              transform: 'translate(-50%, -50%)',
            }}
            className="pointer-events-auto absolute group w-11 h-11 flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4F0EA] focus-visible:ring-offset-2 focus-visible:ring-offset-black/80 cursor-pointer"
          >
            {/* Minimal Architectural Numbered Pin Marker with Magnetic Halo & AR Reticle Ticks */}
            <span className="relative flex items-center justify-center w-6 h-6">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 w-[1px] h-1 opacity-70"
                style={{ backgroundColor: hotspot.accentColor }}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-1 left-1/2 -translate-x-1/2 w-[1px] h-1 opacity-70"
                style={{ backgroundColor: hotspot.accentColor }}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -left-1 top-1/2 -translate-y-1/2 w-1 h-[1px] opacity-70"
                style={{ backgroundColor: hotspot.accentColor }}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-1 top-1/2 -translate-y-1/2 w-1 h-[1px] opacity-70"
                style={{ backgroundColor: hotspot.accentColor }}
              />
              {!isSelected && !isReducedMotion && (
                <span
                  aria-hidden="true"
                  className="hotspot-pulse-ring absolute inset-0 rounded-full border pointer-events-none"
                  style={{ borderColor: `${hotspot.accentColor}99` }}
                />
              )}
              <span
                className={`relative flex items-center justify-center w-6 h-6 rounded-full text-[10px] font-mono ${isReducedMotion ? 'transition-none' : 'transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]'} backdrop-blur-md border ${
                  isSelected
                    ? 'bg-[#F4F0EA] text-[#14110f] font-semibold border-[#F4F0EA] shadow-[0_0_16px_rgba(244,240,234,0.45)] scale-110'
                    : 'bg-[#14110f]/75 text-[#F4F0EA]/90 group-hover:border-[#F4F0EA] group-hover:scale-105'
                }`}
                style={isSelected ? undefined : { borderColor: `${hotspot.accentColor}8c` }}
              >
                {pinNum}
              </span>
            </span>

            {/* Hover & Keyboard-Focus Expandable Spatial Tag Anchored Off the Fixed Reticle Center */}
            <span
              className={`pointer-events-none absolute top-1/2 -translate-y-1/2 ${
                openLeft ? 'right-[calc(50%+18px)]' : 'left-[calc(50%+18px)]'
              } inline-flex items-center gap-1.5 rounded-2xl sm:rounded-full text-[11px] font-medium font-mono backdrop-blur-md shadow-[0_4px_16px_rgba(0,0,0,0.85)] ${isReducedMotion ? 'transition-none' : 'transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]'} overflow-hidden whitespace-normal sm:whitespace-nowrap text-left leading-tight ${
                isSelected
                  ? 'max-w-[var(--hotspot-label-max,240px)] sm:max-w-[var(--hotspot-label-max,260px)] max-h-24 opacity-100 px-2.5 py-1 sm:py-0.5 bg-[#0c0a09]/92 text-[#F4F0EA] border'
                  : 'max-w-0 max-h-0 opacity-0 px-0 py-0 border-0 group-hover:max-w-[var(--hotspot-label-max,240px)] sm:group-hover:max-w-[var(--hotspot-label-max,260px)] group-hover:max-h-24 group-hover:opacity-100 group-hover:px-2.5 group-hover:py-1 sm:group-hover:py-0.5 group-hover:bg-[#0c0a09]/92 group-hover:text-[#F4F0EA] group-hover:border group-hover:border-white/20 group-focus-visible:max-w-[var(--hotspot-label-max,240px)] sm:group-focus-visible:max-w-[var(--hotspot-label-max,260px)] group-focus-visible:max-h-24 group-focus-visible:opacity-100 group-focus-visible:px-2.5 group-focus-visible:py-1 sm:group-focus-visible:py-0.5 group-focus-visible:bg-[#0c0a09]/92 group-focus-visible:text-[#F4F0EA] group-focus-visible:border group-focus-visible:border-white/20'
              }`}
              style={
                {
                  ...(isSelected ? { borderColor: `${hotspot.accentColor}99` } : {}),
                  '--hotspot-label-max': `${sheetAwareMaxWidthPx}px`,
                } as React.CSSProperties
              }
            >
              <span
                className="hidden sm:inline text-[9px] font-semibold uppercase tracking-wider shrink-0"
                style={{ color: hotspot.accentColor }}
              >
                {hotspot.badge}
              </span>
              <span className="min-w-0 sm:truncate">{hotspot.label}</span>
            </span>
          </button>
        )
      )}
    </div>
  );
};
