import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Eye, X } from 'lucide-react';
import { SceneController } from '../graphics/SceneController';
import { getCorridorTransitState } from '../graphics/core/stationProgress';
import { WHISPER_ACTS } from '../data/whisperActs';

export type CompanionActionState = 'idle' | 'intro' | 'usher' | 'present' | 'walk' | 'greet';

const COMPANION_STATE_META = {
  idle: { shortLabel: 'Idle', fullLabel: 'Composed Idle' },
  intro: { shortLabel: 'Intro', fullLabel: 'Keynote Welcome' },
  usher: { shortLabel: 'Usher', fullLabel: 'Guiding Stage' },
  present: { shortLabel: 'Present', fullLabel: 'Presenting Core' },
  walk: { shortLabel: 'Walk', fullLabel: 'Skybridge Transit' },
  greet: { shortLabel: 'Greet', fullLabel: 'Warm Greeting' },
} as const satisfies Record<CompanionActionState, { shortLabel: string; fullLabel: string }>;

export interface WhisperStageHUDProps {
  activeSection: string;
  scrollProgress?: number;
  activeSubTargetId: string | null;
  isSheetOpen: boolean;
  isReducedMotion?: boolean;
  companionActionState?: CompanionActionState;
  onSelectSubTarget: (actIndex: number, subTargetId: string) => void;
  onToggleSheet: (actIndex: number) => void;
  onClearFocus: () => void;
}

export const WhisperStageHUD: React.FC<WhisperStageHUDProps> = ({
  activeSection,
  scrollProgress = 0,
  activeSubTargetId,
  isSheetOpen,
  isReducedMotion = false,
  companionActionState = 'idle',
  onSelectSubTarget,
  onToggleSheet,
  onClearFocus,
}) => {
  const currentAct =
    WHISPER_ACTS.find((a) => a.sectionId === activeSection) ?? WHISPER_ACTS[0]!;

  const clampedScroll = Math.min(1, Math.max(0, scrollProgress));
  const { isInCorridor, destActIndex } = getCorridorTransitState(clampedScroll);
  const corridorDestAct = isInCorridor
    ? (WHISPER_ACTS[destActIndex] ?? currentAct)
    : currentAct;

  const subTargets = SceneController.DIORAMA_SUB_TARGETS.filter(
    (item) => item.actIndex === currentAct.actIndex
  );

  const [isCompactViewport, setIsCompactViewport] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < 1024;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncViewport = () => {
      setIsCompactViewport(window.innerWidth < 1024);
    };
    syncViewport();
    window.addEventListener('resize', syncViewport);
    const mql =
      typeof window.matchMedia === 'function' ? window.matchMedia('(max-width: 1023px)') : null;
    const handleMediaChange = (e: MediaQueryListEvent) => {
      setIsCompactViewport(e.matches || window.innerWidth < 1024);
    };
    mql?.addEventListener?.('change', handleMediaChange);
    return () => {
      window.removeEventListener('resize', syncViewport);
      mql?.removeEventListener?.('change', handleMediaChange);
    };
  }, []);

  const isHiddenOnCompact = isSheetOpen && isCompactViewport;
  const isArrivingAtCurrent = isInCorridor && currentAct.actIndex === corridorDestAct.actIndex;
  const interactivePointerClass = isSheetOpen
    ? 'max-lg:pointer-events-none lg:pointer-events-auto'
    : 'pointer-events-auto';

  return (
    <aside
      id="whisper-narrative"
      tabIndex={-1}
      aria-label="Active 3D Scene Whisper Narrative & Sub-Target Controls"
      aria-hidden={isHiddenOnCompact || undefined}
      inert={isHiddenOnCompact}
      data-testid="whisper-stage-hud"
      data-peek-hide
      className={`fixed bottom-[calc(76px+env(safe-area-inset-bottom))] left-[max(0.875rem,env(safe-area-inset-left))] right-[max(0.875rem,env(safe-area-inset-right))] sm:right-auto sm:bottom-[calc(92px+env(safe-area-inset-bottom))] lg:bottom-[max(2rem,env(safe-area-inset-bottom))] sm:left-[max(2.5rem,env(safe-area-inset-left))] z-30 max-w-none sm:max-w-lg ${
        isSheetOpen ? 'lg:max-w-md xl:max-w-lg' : 'xl:max-w-[560px]'
      } pointer-events-none select-none ${isReducedMotion ? 'transition-none' : 'transition-opacity duration-300'} ${
        isSheetOpen
          ? 'max-lg:opacity-0 max-lg:pointer-events-none max-lg:invisible'
          : isInCorridor
            ? 'opacity-82'
            : 'opacity-100'
      }`}
    >
      {/* Unboxed Feathered Radial Atmospheric Vignette Scrim (closest-side at 50% 50% guarantees 0 alpha at all 4 box edges) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -bottom-20 -right-32 -top-24 -z-10"
        style={{
          background:
            'radial-gradient(closest-side at 50% 50%, rgba(5, 6, 9, 0.92) 0%, rgba(5, 6, 9, 0.72) 52%, rgba(5, 6, 9, 0.34) 80%, rgba(5, 6, 9, 0) 100%)',
        }}
      />
      <div
        className={`pointer-events-none pl-3.5 sm:pl-5 border-l ${isReducedMotion ? 'transition-none' : 'transition-colors duration-500'} flex flex-col gap-1 sm:gap-2.5 drop-shadow-[0_2px_16px_rgba(0,0,0,0.95)] [text-shadow:0_1px_8px_rgba(0,0,0,0.95)]`}
        style={{ borderColor: `${currentAct.accentColor}66` }}
      >
        {/* Staggered Editorial Reveal Keyed by Active Act (Peach Worlds Cubic-Bezier Choreography) */}
        <div key={currentAct.sectionId} className="flex flex-col">
          {/* Top Row: High-Contrast Frosted Eyebrow Capsule + Companion State + Active Camera Focus Reset */}
          <div
            className={`${isReducedMotion ? '' : 'cinema-reveal '}flex flex-nowrap sm:flex-wrap items-center gap-1.5 sm:gap-2 overflow-x-auto sm:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-sm:py-1.5 max-sm:-my-1.5 max-sm:scroll-fade-x max-sm:pr-8`}
          >
            <div className="shrink-0 inline-flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 py-0.5 rounded-full bg-[#07080c]/84 backdrop-blur-md border border-white/14 shadow-[0_2px_10px_rgba(0,0,0,0.65)]">
              <span
                className={`text-[11px] font-mono uppercase tracking-[0.16em] font-semibold ${isReducedMotion ? 'transition-none' : 'transition-colors duration-500'}`}
                style={{ color: currentAct.accentColor }}
              >
                {currentAct.actBadge}
              </span>
              <span className="text-[10px] font-mono text-[#E6E0D6] hidden sm:inline max-w-[180px] xl:max-w-[240px] truncate">
                — {currentAct.stageName}
              </span>
            </div>
            <span
              data-testid="whisper-companion-state"
              data-companion-state={companionActionState}
              aria-label={`Companion state: ${COMPANION_STATE_META[companionActionState].fullLabel}`}
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#07080c]/88 backdrop-blur-md border border-white/16 text-[9px] font-mono uppercase tracking-[0.14em] text-[#F4F0EA] shadow-[0_2px_10px_rgba(0,0,0,0.65)] shrink-0"
            >
              <span
                aria-hidden="true"
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${!isReducedMotion && companionActionState !== 'idle' ? 'animate-pulse' : ''}`}
                style={{ backgroundColor: currentAct.accentColor }}
              />
              <span className="hidden sm:inline text-[#D6D0C4]/85">Guide ·</span>
              <span>{COMPANION_STATE_META[companionActionState].shortLabel}</span>
            </span>
            <span
              aria-hidden={!isInCorridor}
              className={`rounded-full bg-[#07080c]/84 text-[9px] font-mono uppercase tracking-widest text-[#F4F0EA]/90 overflow-hidden whitespace-nowrap ${isReducedMotion ? 'transition-none' : 'transition-all duration-300'} ${
                isInCorridor
                  ? 'max-w-[120px] opacity-100 px-2 py-0.5 border border-white/15'
                  : 'max-w-0 max-h-0 opacity-0 px-0 py-0 border-0 pointer-events-none'
              }`}
            >
              IN TRANSIT
            </span>

            {activeSubTargetId && (
              <button
                type="button"
                data-testid="whisper-reset-camera-btn"
                onClick={onClearFocus}
                className={`${interactivePointerClass} relative shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono text-[#F4F0EA] bg-white/10 hover:bg-white/20 border border-white/15 cursor-pointer transition-colors before:content-[''] before:absolute before:-inset-y-2 before:-inset-x-1`}
              >
                <Eye className="w-3 h-3" />
                <span>Reset View</span>
              </button>
            )}
          </div>

          {/* Unboxed Monumental Editorial Title & Concise Hook */}
          <div className="mt-0.5 sm:mt-2 flex flex-col gap-0.5 sm:gap-1">
            <h2
              className={`${isReducedMotion ? '' : 'cinema-reveal-delay-1 '}text-[16px] sm:text-[26px] font-medium tracking-[-0.025em] text-[#F4F0EA] font-display leading-[1.12] text-balance`}
            >
              {currentAct.title}
            </h2>
            <p
              className={`${isReducedMotion ? '' : 'cinema-reveal-delay-2 '}text-[11px] sm:text-xs text-[#E6E0D6]/90 leading-snug sm:leading-relaxed max-w-md line-clamp-2 sm:line-clamp-none`}
            >
              {currentAct.hook}
            </p>
            <p
              data-testid="companion-whisper-caption"
              className={`${isReducedMotion ? '' : 'cinema-reveal-delay-2 '}flex items-start gap-2 text-[10px] sm:text-[11px] leading-snug text-[#F4F0EA]/80 italic max-w-md`}
            >
              <span
                className="mt-1.5 w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: currentAct.accentColor }}
                aria-hidden="true"
              />
              <span className="line-clamp-2 sm:line-clamp-none">
                <span className="not-italic font-mono text-[10px] uppercase tracking-[0.14em] text-[#D6D0C4]/85 mr-1.5">
                  Zachary
                </span>
                {isInCorridor ? corridorDestAct.transitWhisper : currentAct.companionWhisper}
              </span>
            </p>
          </div>

          <div
            aria-hidden={!isInCorridor}
            data-testid="whisper-corridor-status"
            className={`flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.18em] text-[#F4F0EA]/85 overflow-hidden ${isReducedMotion ? 'transition-none' : 'transition-all duration-300 ease-out'} ${
              isInCorridor
                ? 'mt-1.5 sm:mt-2 max-h-8 opacity-100'
                : 'max-h-0 opacity-0 pointer-events-none'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${isReducedMotion ? '' : 'animate-pulse '}shrink-0`}
              style={{ backgroundColor: corridorDestAct.accentColor }}
              aria-hidden="true"
            />
            <span className="truncate">
              Skybridge Transit • {isArrivingAtCurrent ? 'Arriving at' : 'Approaching'} {corridorDestAct.actBadge}
            </span>
          </div>
        </div>

        {/* Tactile Numbered Architectural Sub-Target Pills */}
        <div
          role="group"
          aria-label="3D Scene Sub-Target Switcher"
          className={`flex flex-nowrap sm:flex-wrap items-center gap-1.5 sm:pt-1 max-w-full overflow-x-auto sm:overflow-visible snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-sm:py-1.5 max-sm:-my-1.5 max-sm:scroll-fade-x max-sm:pr-8 ${isReducedMotion ? 'transition-none' : 'transition-opacity duration-300'} ${
            isInCorridor ? 'opacity-90' : 'opacity-100'
          }`}
        >
          {subTargets.map((target, idx) => {
            const isSelected = activeSubTargetId === target.id;
            const indexNum = `0${idx + 1}`;
            return (
              <button
                key={target.id}
                type="button"
                data-testid={`whisper-subtarget-${target.id}`}
                data-cursor={target.badge}
                aria-pressed={isSelected}
                onClick={() => onSelectSubTarget(currentAct.actIndex, target.id)}
                style={
                  isSelected
                    ? {
                        borderColor: `${currentAct.accentColor}cc`,
                        backgroundColor: 'rgba(14, 16, 22, 0.92)',
                      }
                    : undefined
                }
                className={`${interactivePointerClass} relative group shrink-0 snap-start sm:snap-none inline-flex items-center gap-1.5 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[10px] sm:text-[11px] backdrop-blur-md transition-all cursor-pointer border before:content-[''] before:absolute before:-inset-y-1.5 sm:before:-inset-y-2 before:-inset-x-0.5 ${
                  isSelected
                    ? 'text-[#F4F0EA] font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_4px_14px_rgba(0,0,0,0.65)]'
                    : 'bg-[#08090d]/84 text-[#F4F0EA]/95 hover:text-white hover:bg-[#12141c]/92 border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.10),0_4px_12px_rgba(0,0,0,0.5)]'
                }`}
              >
                <span
                  className="font-mono text-[10px]"
                  style={{ color: isSelected ? currentAct.accentColor : '#d6d0c4' }}
                >
                  {indexNum}
                </span>
                <span className="tracking-wide">{target.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tactile Editorial Dossier Trigger */}
        <div className="sm:pt-1">
          <button
            type="button"
            data-testid="whisper-open-dossier-btn"
            data-cursor="DOSSIER"
            onClick={() => onToggleSheet(currentAct.actIndex)}
            style={{ borderColor: `${currentAct.accentColor}88` }}
            className={`${interactivePointerClass} inline-flex items-center gap-2 min-h-[36px] sm:min-h-[38px] px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-full text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.14em] text-[#F4F0EA] bg-[#08090d]/86 backdrop-blur-md hover:bg-[#141620]/94 border transition-all cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_6px_16px_rgba(0,0,0,0.6)]`}
          >
            <span>
              {isSheetOpen ? 'Close Chapter Dossier' : 'Inspect Chapter Dossier'}
            </span>
            {isSheetOpen ? (
              <X
                className="w-3.5 h-3.5"
                style={{ color: currentAct.accentColor }}
              />
            ) : (
              <ArrowUpRight
                className="w-3.5 h-3.5"
                style={{ color: currentAct.accentColor }}
              />
            )}
          </button>
        </div>
      </div>
    </aside>
  );
};
