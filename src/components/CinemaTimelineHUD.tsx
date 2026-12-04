import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Film } from 'lucide-react';
import { WHISPER_ACTS, formatSmpteTimecode } from '../data/whisperActs';
import { scrollToProgressCinematic } from '../utils/cinematicScroll';

export interface CinemaTimelineHUDProps {
  scrollProgress: number;
  activeSection: string;
  isReducedMotion?: boolean;
  cameraFovDeg?: number;
  onSelectChapter: (sectionId: string) => void;
  onScrubStart?: () => void;
  onScrubProgress?: (nextProgress: number) => void;
}

const SCRUB_DRAG_THRESHOLD_PX = 4;

export const CinemaTimelineHUD: React.FC<CinemaTimelineHUDProps> = ({
  scrollProgress,
  activeSection,
  isReducedMotion = false,
  cameraFovDeg,
  onSelectChapter,
  onScrubStart,
  onScrubProgress,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);
  const activeDragPointerIdRef = useRef<number | null>(null);
  const pendingButtonDragRef = useRef<{
    pointerId: number;
    startX: number;
  } | null>(null);
  const suppressNextButtonClickRef = useRef(false);
  const suppressResetTimerRef = useRef<number | null>(null);
  const windowDragCleanupRef = useRef<(() => void) | null>(null);
  const keyboardRatioRef = useRef<number | null>(null);
  const lastKeyboardSeekRef = useRef<number | null>(null);
  const [hoverRatio, setHoverRatio] = useState<number | null>(null);
  const [isTrackFocused, setIsTrackFocused] = useState(false);
  const [keyboardRatio, setKeyboardRatio] = useState<number | null>(null);

  const currentAct =
    WHISPER_ACTS.find((act) => act.sectionId === activeSection) ?? WHISPER_ACTS[0]!;
  const clampedProgress = Math.min(1, Math.max(0, scrollProgress));
  const timecode = formatSmpteTimecode(clampedProgress);

  useEffect(() => {
    if (
      lastKeyboardSeekRef.current !== null &&
      Math.abs(clampedProgress - lastKeyboardSeekRef.current) < 0.005
    ) {
      return;
    }
    keyboardRatioRef.current = null;
    lastKeyboardSeekRef.current = null;
    setKeyboardRatio(null);
  }, [clampedProgress]);

  const seekRatio = useCallback(
    (ratio: number, smooth: boolean = false) => {
      const clamped = Math.min(1, Math.max(0, ratio));
      onScrubStart?.();
      if (onScrubProgress) {
        onScrubProgress(clamped);
      } else {
        scrollToProgressCinematic(clamped, {
          smooth,
          reducedMotion: isReducedMotion,
        });
      }
    },
    [onScrubStart, onScrubProgress, isReducedMotion]
  );

  const seekFromClientX = useCallback(
    (clientX: number, smooth: boolean = false) => {
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;
      seekRatio((clientX - rect.left) / rect.width, smooth);
    },
    [seekRatio]
  );

  const handleTrackKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      const baseRatio = keyboardRatioRef.current ?? clampedProgress;
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        e.preventDefault();
        const nextRatio = Math.min(1, baseRatio + 0.05);
        keyboardRatioRef.current = nextRatio;
        lastKeyboardSeekRef.current = nextRatio;
        setHoverRatio(null);
        setKeyboardRatio(nextRatio);
        seekRatio(nextRatio, false);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        e.preventDefault();
        const nextRatio = Math.max(0, baseRatio - 0.05);
        keyboardRatioRef.current = nextRatio;
        lastKeyboardSeekRef.current = nextRatio;
        setHoverRatio(null);
        setKeyboardRatio(nextRatio);
        seekRatio(nextRatio, false);
      } else if (e.key === 'Home') {
        e.preventDefault();
        keyboardRatioRef.current = 0;
        lastKeyboardSeekRef.current = 0;
        setHoverRatio(null);
        setKeyboardRatio(0);
        seekRatio(0, true);
      } else if (e.key === 'End') {
        e.preventDefault();
        keyboardRatioRef.current = 1;
        lastKeyboardSeekRef.current = 1;
        setHoverRatio(null);
        setKeyboardRatio(1);
        seekRatio(1, true);
      }
    },
    [clampedProgress, seekRatio]
  );

  const updateHoverFromClientX = useCallback((clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width > 0) {
      setHoverRatio(Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)));
    }
  }, []);

  const clearKeyboardSeekState = useCallback(() => {
    keyboardRatioRef.current = null;
    lastKeyboardSeekRef.current = null;
    setKeyboardRatio(null);
  }, []);

  const scheduleClickSuppressionReset = useCallback(() => {
    if (typeof window === 'undefined') {
      suppressNextButtonClickRef.current = false;
      return;
    }
    if (suppressResetTimerRef.current !== null) {
      window.clearTimeout(suppressResetTimerRef.current);
    }
    suppressResetTimerRef.current = window.setTimeout(() => {
      suppressNextButtonClickRef.current = false;
      suppressResetTimerRef.current = null;
    }, 0);
  }, []);

  const detachWindowDragListeners = useCallback(() => {
    windowDragCleanupRef.current?.();
    windowDragCleanupRef.current = null;
  }, []);

  const isPointInsideTrack = useCallback((clientX: number, clientY: number): boolean => {
    const el = trackRef.current;
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    return (
      clientX >= rect.left &&
      clientX <= rect.right &&
      clientY >= rect.top &&
      clientY <= rect.bottom
    );
  }, []);

  const attachWindowDragListeners = useCallback(() => {
    if (typeof window === 'undefined' || windowDragCleanupRef.current) return;

    const onWindowPointerMove = (ev: PointerEvent) => {
      const pending = pendingButtonDragRef.current;
      if (pending) {
        if (ev.pointerId !== pending.pointerId) return;
        if (Math.abs(ev.clientX - pending.startX) > SCRUB_DRAG_THRESHOLD_PX) {
          pendingButtonDragRef.current = null;
          isDraggingRef.current = true;
          activeDragPointerIdRef.current = ev.pointerId;
          suppressNextButtonClickRef.current = true;
          clearKeyboardSeekState();
          try {
            trackRef.current?.setPointerCapture?.(ev.pointerId);
          } catch {
            // Ignore NotFoundError for synthetic or already-ended pointer IDs
          }
          updateHoverFromClientX(ev.clientX);
          seekFromClientX(ev.clientX, false);
        }
        return;
      }
      if (!isDraggingRef.current) return;
      if (activeDragPointerIdRef.current !== null && ev.pointerId !== activeDragPointerIdRef.current) {
        return;
      }
      updateHoverFromClientX(ev.clientX);
      seekFromClientX(ev.clientX, false);
    };

    const onWindowPointerEnd = (ev: PointerEvent) => {
      const matchesPending = pendingButtonDragRef.current?.pointerId === ev.pointerId;
      const matchesActive = activeDragPointerIdRef.current === ev.pointerId;
      if (!matchesPending && !matchesActive) return;

      if (matchesPending) {
        pendingButtonDragRef.current = null;
      }
      if (matchesActive && isDraggingRef.current) {
        isDraggingRef.current = false;
        activeDragPointerIdRef.current = null;
        try {
          if (trackRef.current?.hasPointerCapture?.(ev.pointerId)) {
            trackRef.current.releasePointerCapture?.(ev.pointerId);
          }
        } catch {
          // Ignore NotFoundError if capture was already released
        }
        if (ev.type === 'pointercancel' || !isPointInsideTrack(ev.clientX, ev.clientY)) {
          setHoverRatio(null);
        }
        if (suppressNextButtonClickRef.current) {
          scheduleClickSuppressionReset();
        }
      }
      if (!pendingButtonDragRef.current && activeDragPointerIdRef.current === null) {
        detachWindowDragListeners();
      }
    };

    window.addEventListener('pointermove', onWindowPointerMove);
    window.addEventListener('pointerup', onWindowPointerEnd);
    window.addEventListener('pointercancel', onWindowPointerEnd);
    windowDragCleanupRef.current = () => {
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerEnd);
      window.removeEventListener('pointercancel', onWindowPointerEnd);
    };
  }, [
    clearKeyboardSeekState,
    detachWindowDragListeners,
    isPointInsideTrack,
    scheduleClickSuppressionReset,
    seekFromClientX,
    updateHoverFromClientX,
  ]);

  useEffect(() => {
    return () => {
      detachWindowDragListeners();
      if (suppressResetTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(suppressResetTimerRef.current);
        suppressResetTimerRef.current = null;
      }
    };
  }, [detachWindowDragListeners]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button > 0) return;
      pendingButtonDragRef.current = null;
      if (suppressResetTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(suppressResetTimerRef.current);
        suppressResetTimerRef.current = null;
      }
      suppressNextButtonClickRef.current = false;
      isDraggingRef.current = true;
      activeDragPointerIdRef.current = e.pointerId;
      clearKeyboardSeekState();
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignore NotFoundError for synthetic or already-ended pointer IDs
      }
      attachWindowDragListeners();
      updateHoverFromClientX(e.clientX);
      seekFromClientX(e.clientX, true);
    },
    [attachWindowDragListeners, clearKeyboardSeekState, seekFromClientX, updateHoverFromClientX]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isDraggingRef.current && !pendingButtonDragRef.current) {
        updateHoverFromClientX(e.clientX);
        return;
      }
      if (isDraggingRef.current && (!windowDragCleanupRef.current || !e.nativeEvent.bubbles)) {
        updateHoverFromClientX(e.clientX);
        seekFromClientX(e.clientX, false);
      }
    },
    [seekFromClientX, updateHoverFromClientX]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (
        activeDragPointerIdRef.current !== null &&
        e.pointerId !== activeDragPointerIdRef.current
      ) {
        return;
      }
      pendingButtonDragRef.current = null;
      isDraggingRef.current = false;
      activeDragPointerIdRef.current = null;
      try {
        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
          e.currentTarget.releasePointerCapture?.(e.pointerId);
        }
      } catch {
        // Ignore NotFoundError if capture was already released
      }
      if (e.type === 'pointercancel' || !isPointInsideTrack(e.clientX, e.clientY)) {
        setHoverRatio(null);
      }
      if (suppressNextButtonClickRef.current) {
        scheduleClickSuppressionReset();
      }
      detachWindowDragListeners();
    },
    [detachWindowDragListeners, isPointInsideTrack, scheduleClickSuppressionReset]
  );

  const handlePointerLeave = useCallback(() => {
    if (!isDraggingRef.current && !pendingButtonDragRef.current) {
      setHoverRatio(null);
    }
  }, []);

  const previewRatio = hoverRatio ?? keyboardRatio ?? (isTrackFocused ? clampedProgress : null);
  const previewAct =
    previewRatio !== null
      ? (WHISPER_ACTS[Math.min(WHISPER_ACTS.length - 1, Math.max(0, Math.round(previewRatio * 5)))] ??
        currentAct)
      : null;

  const fovLabel =
    typeof cameraFovDeg === 'number' && Number.isFinite(cameraFovDeg)
      ? `FOV ${Math.round(cameraFovDeg)}° • WEBGL2`
      : 'FOV 46MM • WEBGL2';

  return (
    <>
      {/* Delicate 2.39:1 Anamorphic Camera Viewfinder Corner Brackets & Telemetry */}
      <div
        aria-hidden="true"
        data-peek-hide
        className="hidden sm:block fixed inset-4 z-20 pointer-events-none select-none"
      >
        <div
          className={`absolute top-0 left-0 w-4 h-4 border-t border-l ${isReducedMotion ? 'transition-none' : 'transition-colors duration-500'}`}
          style={{ borderColor: `${currentAct.accentColor}40` }}
        />
        <span className="hidden min-[1440px]:inline absolute top-1 left-5 font-mono text-[8px] tracking-[0.22em] text-white/30 uppercase">
          REC ● 2.39:1
        </span>
        <div
          className={`absolute top-0 right-0 w-4 h-4 border-t border-r ${isReducedMotion ? 'transition-none' : 'transition-colors duration-500'}`}
          style={{ borderColor: `${currentAct.accentColor}40` }}
        />
        <span className="hidden min-[1440px]:inline absolute top-1 right-5 font-mono text-[8px] tracking-[0.22em] text-white/30 uppercase">
          {fovLabel}
        </span>
        <div
          className={`absolute bottom-0 left-0 w-4 h-4 border-b border-l ${isReducedMotion ? 'transition-none' : 'transition-colors duration-500'}`}
          style={{ borderColor: `${currentAct.accentColor}40` }}
        />
        <div
          className={`absolute bottom-0 right-0 w-4 h-4 border-b border-r ${isReducedMotion ? 'transition-none' : 'transition-colors duration-500'}`}
          style={{ borderColor: `${currentAct.accentColor}40` }}
        />
      </div>

      {/* Ultra-Slim Integrated SMPTE Timecode & Scrubbable 6-Chapter Ribbon */}
      <section
        aria-label="Director's Cut 6-Chapter Cinema Timeline"
        data-testid="cinema-timeline-hud"
        data-peek-hide
        className="fixed top-[calc(66px+env(safe-area-inset-top))] inset-x-0 z-30 flex justify-center pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pointer-events-none select-none"
      >
        <div className="pointer-events-auto w-full max-w-xl rounded-full bg-[#0a0908]/78 backdrop-blur-xl border border-white/12 px-2.5 sm:px-3 py-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_8px_24px_rgba(0,0,0,0.6)] flex items-center gap-2 sm:gap-3">
          {/* Left Micro-Slate */}
          <div className="flex items-center gap-1.5 text-[10px] font-mono tracking-wider shrink-0">
            <span
              className="inline-block w-1.5 h-1.5 rounded-full shrink-0"
              style={{ backgroundColor: currentAct.accentColor }}
              aria-hidden="true"
            />
            <Film className="w-3 h-3 text-neutral-400 shrink-0 hidden sm:inline" aria-hidden="true" />
            <span className="text-white font-semibold">{currentAct.sceneSlate} / 06</span>
            <span className="sr-only">{currentAct.stageName}</span>
          </div>

          {/* Center Integrated Scrub Track & Tick Dots (Touch & Pointer Scrubbable) */}
          <div className="relative flex flex-1 items-center h-4 touch-none">
            {/* Hover & Keyboard-Focus Timecode & Chapter Preview Slate Tooltip (anchored cleanly below the pill) */}
            {previewRatio !== null && previewAct && (
              <div
                aria-hidden="true"
                data-testid="cinema-hover-preview"
                className="pointer-events-none absolute top-[calc(100%+8px)] sm:top-[calc(100%+10px)] z-40 -translate-x-1/2 px-2 py-0.5 rounded bg-[#07090f]/95 border border-white/15 text-[9px] font-mono text-[#F4F0EA] whitespace-nowrap shadow-lg"
                style={{ left: `${Math.min(92, Math.max(8, previewRatio * 100))}%` }}
              >
                <span style={{ color: previewAct.accentColor }}>{previewAct.sceneSlate}</span>
                <span className="text-neutral-400 mx-1">·</span>
                <span className="text-[#F4F0EA]">{previewAct.shortCutLabel}</span>
                <span className="text-neutral-500 mx-1">•</span>
                <span>{formatSmpteTimecode(previewRatio)}</span>
              </div>
            )}

            <div
              ref={trackRef}
              role="slider"
              aria-label="Scrub cinema timeline reel"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(clampedProgress * 100)}
              aria-valuetext={`${currentAct.sceneSlate} — ${currentAct.stageName} (${timecode})`}
              tabIndex={0}
              data-testid="cinema-timeline-track"
              onFocus={() => setIsTrackFocused(true)}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setIsTrackFocused(false);
                  keyboardRatioRef.current = null;
                  lastKeyboardSeekRef.current = null;
                  setKeyboardRatio(null);
                }
              }}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerLeave}
              onPointerCancel={handlePointerUp}
              onKeyDown={handleTrackKeyDown}
              className="group relative flex items-center w-full min-h-[28px] cursor-ew-resize touch-none focus-visible:outline-none"
            >
              <div className="relative h-1.5 w-full rounded-full bg-white/12 overflow-visible flex items-center pointer-events-none group-focus-visible:ring-2 group-focus-visible:ring-[#F4F0EA]/80">
                {/* Subtle film perforation ticks */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 opacity-25 rounded-full overflow-hidden"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(90deg, rgba(255,255,255,0.4) 0px, rgba(255,255,255,0.4) 1px, transparent 1px, transparent 12px)',
                  }}
                />

                {/* Active reel progress fill */}
                <div
                  aria-hidden="true"
                  className={`h-full rounded-l-full ${isReducedMotion ? 'transition-none' : 'transition-[width] duration-75'}`}
                  style={{
                    width: `${clampedProgress * 100}%`,
                    background: `linear-gradient(90deg, rgba(255,255,255,0.22), ${currentAct.accentColor})`,
                  }}
                />

                {/* Hover ghost reticle line */}
                {hoverRatio !== null && (
                  <div
                    aria-hidden="true"
                    className="absolute top-0 bottom-0 w-px bg-white/45 pointer-events-none"
                    style={{ left: `${hoverRatio * 100}%` }}
                  />
                )}

                {/* Playhead needle & tactile diamond reticle */}
                <div
                  aria-hidden="true"
                  className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-white shadow-[0_0_10px_rgba(255,255,255,0.95)] pointer-events-none z-20"
                  style={{ left: `calc(${clampedProgress * 100}% - 1px)` }}
                >
                  <span
                    className="block w-1.5 h-1.5 rotate-45 -translate-x-[2px] -translate-y-0.5 rounded-[1px]"
                    style={{
                      backgroundColor: '#ffffff',
                      boxShadow: `0 0 8px ${currentAct.accentColor}`,
                    }}
                  />
                </div>
              </div>
            </div>

            {/* 6 Sleek Chapter Tick Dots with Non-Overlapping 20x44px (<360px) / 24x44px / 44x44px sm+ Accessible Touch Hitboxes */}
            {WHISPER_ACTS.map((act) => {
              const isActive = act.sectionId === currentAct.sectionId;
              const pct = (act.actIndex / 5) * 100;
              return (
                <button
                  key={act.sectionId}
                  type="button"
                  data-testid={`timeline-chapter-${act.sectionId}`}
                  title={`0${act.actIndex + 1} ${act.shortCutLabel}`}
                  aria-label={`Jump to Act 0${act.actIndex + 1} ${act.shortCutLabel}`}
                  onPointerDown={(e) => {
                    if (e.button > 0) return;
                    if (suppressResetTimerRef.current !== null && typeof window !== 'undefined') {
                      window.clearTimeout(suppressResetTimerRef.current);
                      suppressResetTimerRef.current = null;
                    }
                    suppressNextButtonClickRef.current = false;
                    pendingButtonDragRef.current = {
                      pointerId: e.pointerId,
                      startX: e.clientX,
                    };
                    attachWindowDragListeners();
                  }}
                  onPointerMove={(e) => {
                    if (!isDraggingRef.current && !pendingButtonDragRef.current) {
                      updateHoverFromClientX(e.clientX);
                    }
                  }}
                  onClick={(e) => {
                    if (suppressNextButtonClickRef.current) {
                      e.preventDefault();
                      e.stopPropagation();
                      suppressNextButtonClickRef.current = false;
                      if (suppressResetTimerRef.current !== null && typeof window !== 'undefined') {
                        window.clearTimeout(suppressResetTimerRef.current);
                        suppressResetTimerRef.current = null;
                      }
                      return;
                    }
                    onSelectChapter(act.sectionId);
                  }}
                  style={{ left: `${pct}%` }}
                  className="group absolute top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 w-5 min-[360px]:w-6 h-11 sm:w-11 sm:h-11 flex items-center justify-center rounded-full cursor-pointer touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4F0EA]/80"
                >
                  <span
                    aria-hidden="true"
                    style={{
                      backgroundColor: isActive ? act.accentColor : 'rgba(22, 24, 32, 0.92)',
                      borderColor: isActive ? '#ffffff' : 'rgba(255, 255, 255, 0.35)',
                    }}
                    className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full border transition-transform ${
                      isActive
                        ? 'scale-125 shadow-[0_0_8px_rgba(255,255,255,0.65)]'
                        : 'group-hover:scale-125 group-hover:border-white/80'
                    }`}
                  />
                  <span className="sr-only">
                    0{act.actIndex + 1} {act.shortCutLabel}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right Micro-Timecode */}
          <span
            data-testid="cinema-smpte-timecode"
            className="px-1.5 py-0.5 rounded-full bg-black/45 border border-white/10 text-[10px] font-mono text-[#F4F0EA] font-medium tabular-nums shrink-0"
          >
            {timecode}
          </span>
        </div>
      </section>
    </>
  );
};
