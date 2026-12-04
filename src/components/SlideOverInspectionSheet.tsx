import React, { useState, useEffect, useRef } from 'react';
import { assetUrl } from '../utils/assetUrl';
import {
  X,
  Trophy,
  BookOpen,
  Award,
  Layers,
  Compass,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Mail,
  Copy,
  Check,
  Send,
  CheckCircle2,
} from 'lucide-react';
import { ContactInquirySchema, type CaseStudy } from '../domain/contracts';
import { TIMELINE_MILESTONES } from '../data/timeline';
import { CREDENTIALS } from '../data/credentials';
import { PRESS_CITES } from '../data/pressCites';
import { CASE_STUDIES } from '../data/caseStudies';
import { PERSONAL_INTEREST_LENSES, type PersonalInterestLens } from '../data/personalInterestLenses';
import { WHISPER_ACTS } from '../data/whisperActs';
import { SceneController } from '../graphics/SceneController';

export interface SlideOverInspectionSheetProps {
  isOpen: boolean;
  activeActIndex: number;
  activeSubTargetId: string | null;
  isReducedMotion?: boolean;
  onClose: () => void;
  onSelectAct: (actIndex: number) => void;
  onSelectSubTarget: (actIndex: number, subTargetId: string | null) => void;
  onSelectCaseStudy: (study: CaseStudy) => void;
  onInspectPressModal: () => void;
}

const isRestorableFocusTarget = (el: Element | null): el is HTMLElement => {
  if (!(el instanceof HTMLElement) || !el.isConnected) return false;
  if (el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') return false;
  if ((el as HTMLElement & { inert?: boolean }).inert) return false;
  if (el.closest('[inert], [aria-hidden="true"]')) return false;
  if (typeof window !== 'undefined') {
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
  }
  return true;
};

const CHAPTER_TABS = [
  { actIndex: 0, code: '01', label: 'Atelier' },
  { actIndex: 1, code: '02', label: 'Academy' },
  { actIndex: 2, code: '03', label: 'Crucible' },
  { actIndex: 3, code: '04', label: 'Summit' },
  { actIndex: 4, code: '05', label: 'Frontier' },
  { actIndex: 5, code: '06', label: 'Horizon' },
] as const;

export const SlideOverInspectionSheet: React.FC<SlideOverInspectionSheetProps> = ({
  isOpen,
  activeActIndex,
  activeSubTargetId,
  isReducedMotion = false,
  onClose,
  onSelectAct,
  onSelectSubTarget,
  onSelectCaseStudy,
  onInspectPressModal,
}) => {
  const sheetRef = useRef<HTMLElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [credentialFilter, setCredentialFilter] = useState<
    'all' | 'cloud-ai' | 'product-ba' | 'global-wins'
  >(() =>
    activeSubTargetId === 'cloud-ai' ||
    activeSubTargetId === 'product-ba' ||
    activeSubTargetId === 'global-wins'
      ? activeSubTargetId
      : 'all'
  );
  const [openPressId, setOpenPressId] = useState<string>(PRESS_CITES[0]?.id ?? 'cite-the-star');
  const [selectedLensId, setSelectedLensId] = useState<string>(
    PERSONAL_INTEREST_LENSES[0]?.id ?? 'ai-systems'
  );
  const [inquirySubject, setInquirySubject] = useState<string>(
    PERSONAL_INTEREST_LENSES[0]?.approachSubject ?? 'AI Systems & Multi-Agent Strategy Inquiry'
  );
  const [formData, setFormData] = useState({ name: '', email: '', message: '' });
  const [formErrors, setFormErrors] = useState<{ name?: string; email?: string; message?: string }>({});
  const [submitted, setSubmitted] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const dispatchStatusRef = useRef<HTMLDivElement>(null);
  const [prevSubTargetId, setPrevSubTargetId] = useState<string | null>(activeSubTargetId);
  const [prevActIndexProp, setPrevActIndexProp] = useState<number>(activeActIndex);
  const [prevIsOpen, setPrevIsOpen] = useState<boolean>(false);
  const [returnFocusEl, setReturnFocusEl] = useState<HTMLElement | null>(null);
  const [returnFocusTestId, setReturnFocusTestId] = useState<string | null>(null);
  const [scrollSpyActIndex, setScrollSpyActIndex] = useState<number | null>(null);
  const [scrollRequestNonce, setScrollRequestNonce] = useState(0);
  const wasOpenRef = useRef<boolean>(false);
  const wasSheetOpenForScrollRef = useRef<boolean>(false);
  const isReducedMotionRef = useRef<boolean>(isReducedMotion);
  const copyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const programmaticScrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isProgrammaticScrollRef = useRef(false);

  useEffect(() => {
    isReducedMotionRef.current = isReducedMotion;
  }, [isReducedMotion]);

  useEffect(() => {
    if (submitted) {
      dispatchStatusRef.current?.focus();
    }
  }, [submitted]);

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
      if (programmaticScrollTimeoutRef.current) clearTimeout(programmaticScrollTimeoutRef.current);
    };
  }, []);

  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    setScrollSpyActIndex(null);
    if (isOpen && typeof document !== 'undefined') {
      const active = document.activeElement;
      if (
        active instanceof HTMLElement &&
        active !== document.body &&
        !active.closest('[data-testid="slide-over-inspection-sheet"]')
      ) {
        setReturnFocusEl(active);
        setReturnFocusTestId(active.getAttribute('data-testid'));
      } else {
        setReturnFocusEl(null);
        setReturnFocusTestId(null);
      }
    }
  }

  if (activeActIndex !== prevActIndexProp) {
    setPrevActIndexProp(activeActIndex);
    setScrollSpyActIndex(null);
  }

  // Synchronize internal filter/accordion state when activeSubTargetId changes without effect cascades
  if (activeSubTargetId !== prevSubTargetId) {
    setPrevSubTargetId(activeSubTargetId);
    if (
      activeSubTargetId === 'cloud-ai' ||
      activeSubTargetId === 'product-ba' ||
      activeSubTargetId === 'global-wins'
    ) {
      setCredentialFilter(activeSubTargetId);
    } else if (activeSubTargetId === null) {
      setCredentialFilter('all');
    }
    const matchingLens = PERSONAL_INTEREST_LENSES.find((l) => l.id === activeSubTargetId);
    if (matchingLens) {
      setSelectedLensId(matchingLens.id);
      setInquirySubject(matchingLens.approachSubject);
    }
  }

  // Move focus into the sheet on open and restore focus to the initiating trigger on close
  useEffect(() => {
    if (isOpen) {
      wasOpenRef.current = true;
      if (!document.querySelector('[role="dialog"]')) {
        closeBtnRef.current?.focus();
      }
      const timer = setTimeout(() => {
        if (
          !document.querySelector('[role="dialog"]') &&
          sheetRef.current &&
          !sheetRef.current.contains(document.activeElement)
        ) {
          closeBtnRef.current?.focus();
        }
      }, 30);
      return () => clearTimeout(timer);
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      if (isRestorableFocusTarget(returnFocusEl)) {
        returnFocusEl.focus();
      } else if (returnFocusTestId) {
        const escapedId =
          typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
            ? CSS.escape(returnFocusTestId)
            : returnFocusTestId.replace(/"/g, '\\"');
        const remounted = document.querySelector(`[data-testid="${escapedId}"]`);
        if (isRestorableFocusTarget(remounted)) {
          remounted.focus();
        } else {
          const fallback = document.querySelector('[data-testid="whisper-open-dossier-btn"]');
          if (isRestorableFocusTarget(fallback)) {
            fallback.focus();
          }
        }
      } else if (
        document.activeElement === document.body ||
        sheetRef.current?.contains(document.activeElement)
      ) {
        const fallback = document.querySelector('[data-testid="whisper-open-dossier-btn"]');
        if (isRestorableFocusTarget(fallback)) {
          fallback.focus();
        }
      }
    }
    return undefined;
  }, [isOpen, returnFocusEl, returnFocusTestId]);

  // Smoothly scroll ONLY the inner scroll container when opening or switching chapters
  // (never call Element.scrollIntoView, which scrolls ancestor overflow-hidden containers and clips the sticky header;
  // omit activeSubTargetId from dependencies so clicking intra-chapter filters/accordions/lenses preserves scroll position)
  useEffect(() => {
    void scrollRequestNonce;
    const container = scrollContainerRef.current;
    if (!isOpen || !container) {
      wasSheetOpenForScrollRef.current = false;
      isProgrammaticScrollRef.current = false;
      if (programmaticScrollTimeoutRef.current) {
        clearTimeout(programmaticScrollTimeoutRef.current);
        programmaticScrollTimeoutRef.current = null;
      }
      return undefined;
    }

    const isInitialOpen = !wasSheetOpenForScrollRef.current;
    wasSheetOpenForScrollRef.current = true;

    const chapterEl = container.querySelector(
      `[data-sheet-chapter="${activeActIndex}"]`
    ) as HTMLElement | null;
    if (chapterEl) {
      const containerRect = container.getBoundingClientRect();
      const chapterRect = chapterEl.getBoundingClientRect();
      const targetTop = Math.max(
        0,
        container.scrollTop + (chapterRect.top - containerRect.top) - 12
      );
      if (typeof container.scrollTo === 'function') {
        const distancePx = Math.abs(targetTop - container.scrollTop);
        const prefersReduced =
          isReducedMotionRef.current ||
          (typeof window !== 'undefined' &&
            typeof window.matchMedia === 'function' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches) ||
          (typeof document !== 'undefined' &&
            document.documentElement?.dataset?.reducedMotion === 'true');
        const isLongJump = distancePx > Math.max(1400, container.clientHeight * 2);
        const useInstantScroll = isInitialOpen || prefersReduced || isLongJump;

        isProgrammaticScrollRef.current = true;
        if (programmaticScrollTimeoutRef.current) clearTimeout(programmaticScrollTimeoutRef.current);
        const clearGuard = () => {
          isProgrammaticScrollRef.current = false;
          if (programmaticScrollTimeoutRef.current) {
            clearTimeout(programmaticScrollTimeoutRef.current);
            programmaticScrollTimeoutRef.current = null;
          }
        };
        const handleScrollEnd = () => {
          clearGuard();
        };
        container.addEventListener('scrollend', handleScrollEnd, { once: true });
        programmaticScrollTimeoutRef.current = setTimeout(
          clearGuard,
          useInstantScroll ? 120 : 520
        );
        container.scrollTo({
          top: targetTop,
          behavior: useInstantScroll ? 'instant' : 'smooth',
        });
        return () => {
          container.removeEventListener('scrollend', handleScrollEnd);
        };
      } else {
        container.scrollTop = targetTop;
      }
    }
    return undefined;
  }, [isOpen, activeActIndex, scrollRequestNonce]);

  const handleContainerScroll = () => {
    if (!isOpen || isProgrammaticScrollRef.current || !scrollContainerRef.current) return;
    const container = scrollContainerRef.current;
    const containerTop = container.getBoundingClientRect().top;
    const sections = container.querySelectorAll('[data-sheet-chapter]');
    let detected = activeActIndex;
    sections.forEach((sec) => {
      const idxAttr = sec.getAttribute('data-sheet-chapter');
      const idx = idxAttr !== null ? Number(idxAttr) : NaN;
      if (Number.isNaN(idx)) return;
      if (sec.getBoundingClientRect().top - containerTop <= 88) {
        detected = idx;
      }
    });
    if (detected !== scrollSpyActIndex) {
      setScrollSpyActIndex(detected);
    }
  };

  // Escape key closes the slide-over inspection sheet (unless a higher-priority modal/menu already handled it)
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (e.defaultPrevented) return;
      if (document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const filteredCredentials = CREDENTIALS.filter((cred) => {
    if (credentialFilter === 'all') return true;
    if (credentialFilter === 'cloud-ai') {
      return /Cloud|AI/i.test(cred.badgeType);
    }
    if (credentialFilter === 'product-ba') {
      return /PM|Business Analysis/i.test(cred.badgeType);
    }
    return /World Championship|Academic|Hackathon/i.test(cred.badgeType);
  });

  const highlightedActIndex = scrollSpyActIndex ?? activeActIndex;
  const activeAct = WHISPER_ACTS[activeActIndex] ?? WHISPER_ACTS[0]!;
  const headerAct = WHISPER_ACTS[highlightedActIndex] ?? activeAct;

  const activeSubTargets = SceneController.DIORAMA_SUB_TARGETS.filter(
    (t) => t.actIndex === highlightedActIndex
  );

  const activeLens: PersonalInterestLens =
    PERSONAL_INTEREST_LENSES.find((l) => l.id === selectedLensId) ??
    PERSONAL_INTEREST_LENSES[0]!;

  const handleSelectLens = (lens: PersonalInterestLens, prefill = false) => {
    setSelectedLensId(lens.id);
    setInquirySubject(lens.approachSubject);
    onSelectSubTarget(5, lens.id);
    if (prefill) {
      setFormData((prev) => ({ ...prev, message: lens.starterPrompt }));
      setFormErrors((prev) => ({ ...prev, message: undefined }));
      setSubmitted(false);
    }
  };

  const handleCopyEmail = () => {
    const email = 'ziyang.ang02@gmail.com';
    const markCopied = () => {
      setCopyError(null);
      setCopiedEmail(true);
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
      copyTimeoutRef.current = setTimeout(() => {
        setCopiedEmail(false);
        copyTimeoutRef.current = null;
      }, 2200);
    };

    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (clipboard && typeof clipboard.writeText === 'function') {
      clipboard
        .writeText(email)
        .then(markCopied)
        .catch(() => {
          setCopiedEmail(false);
          setCopyError('Clipboard unavailable — please copy ziyang.ang02@gmail.com manually.');
        });
      return;
    }

    let execCopied = false;
    if (typeof document !== 'undefined' && typeof document.execCommand === 'function') {
      try {
        execCopied = document.execCommand('copy');
      } catch {
        execCopied = false;
      }
    }
    if (execCopied) {
      markCopied();
    } else {
      setCopiedEmail(false);
      setCopyError('Clipboard unavailable — please copy ziyang.ang02@gmail.com manually.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = formData.name.trim();
    const trimmedEmail = formData.email.trim();
    const trimmedMessage = formData.message.trim();
    const parsed = ContactInquirySchema.safeParse({
      name: trimmedName,
      email: trimmedEmail,
      subject: inquirySubject,
      message: trimmedMessage,
    });
    const nextErrors: { name?: string; email?: string; message?: string } = {};

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === 'name' && !nextErrors.name) {
          nextErrors.name = 'Please enter your name or organization.';
        } else if (field === 'email' && !nextErrors.email) {
          nextErrors.email = !trimmedEmail
            ? 'Please enter your email address.'
            : 'Please enter a valid email address.';
        } else if (field === 'message' && !nextErrors.message) {
          nextErrors.message = 'Please share your project scope or topic.';
        }
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setFormErrors(nextErrors);
      return;
    }

    setFormErrors({});
    setSubmitted(true);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('portfolio:scene_action', {
          detail: { action: 'handshake_wave', subject: inquirySubject },
        })
      );
    }
    const subject = encodeURIComponent(`${inquirySubject} — ${trimmedName}`);
    const body = encodeURIComponent(
      `Topic: ${inquirySubject}\nFrom: ${trimmedName} (${trimmedEmail})\n\nMessage:\n${trimmedMessage}`
    );
    window.location.href = `mailto:ziyang.ang02@gmail.com?subject=${subject}&body=${body}`;
  };

  return (
    <aside
      ref={sheetRef}
      aria-label="3D Chapter & Prop Inspection Sheet"
      aria-hidden={!isOpen}
      inert={!isOpen}
      data-testid="slide-over-inspection-sheet"
      data-sheet-open={isOpen ? 'true' : 'false'}
      data-peek-sheet
      className={`fixed top-[calc(122px+env(safe-area-inset-top))] bottom-[calc(74px+env(safe-area-inset-bottom))] sm:top-[calc(132px+env(safe-area-inset-top))] sm:bottom-[calc(92px+env(safe-area-inset-bottom))] right-[max(0.75rem,env(safe-area-inset-right))] sm:right-[max(1.5rem,env(safe-area-inset-right))] z-40 w-[calc(100vw-1.5rem)] sm:w-[380px] md:w-[420px] lg:w-[440px] xl:w-[500px] max-w-xl rounded-3xl bg-[#12100e]/92 backdrop-blur-2xl border border-white/12 shadow-[0_24px_80px_rgba(0,0,0,0.85)] flex flex-col overflow-clip ${
        isReducedMotion ? 'transition-none' : 'transition-[transform,opacity] duration-300'
      } ${
        isOpen
          ? 'translate-x-0 opacity-100 pointer-events-auto'
          : 'translate-x-[112%] opacity-0 pointer-events-none'
      }`}
    >
      {/* Sticky Drawer Header: Slim Editorial Badge + Wrapped/Inline Chapter Switcher + Sub-Target Pills */}
      <div className="px-3.5 py-1.5 sm:px-4 sm:py-2.5 border-b border-white/10 bg-white/[0.02] space-y-1 sm:space-y-2 flex-shrink-0">
        <div className="flex flex-wrap xl:flex-nowrap items-center justify-between gap-x-2 gap-y-1 sm:gap-y-1.5">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span
              aria-hidden="true"
              className={`w-2 h-2 rounded-full flex-shrink-0 ${
                isReducedMotion ? 'transition-none' : 'transition-colors duration-300'
              }`}
              style={{ backgroundColor: headerAct.accentColor }}
            />
            <span
              data-testid="sheet-header-act-badge"
              className={`text-[10px] font-mono uppercase tracking-[0.08em] sm:tracking-[0.15em] xl:tracking-[0.11em] font-semibold truncate ${
                isReducedMotion ? 'transition-none' : 'transition-colors duration-300'
              }`}
              style={{ color: headerAct.accentColor }}
            >
              {headerAct.actBadge}
            </span>
          </div>

          {/* Compact 01..06 Chapter Switcher (Wrapped below xl:, inline on xl+) */}
          <div
            className="order-3 xl:order-2 w-full xl:w-auto flex items-center justify-between xl:justify-start gap-1"
            role="group"
            aria-label="Chapter switcher"
          >
            {CHAPTER_TABS.map((tab) => {
              const isCurrent = highlightedActIndex === tab.actIndex;
              const tabAccent = WHISPER_ACTS[tab.actIndex]?.accentColor ?? '#c8a97e';
              return (
                <button
                  key={tab.code}
                  type="button"
                  data-testid={`sheet-tab-act-${tab.actIndex}`}
                  aria-pressed={isCurrent}
                  title={`${tab.code} · ${tab.label}`}
                  onClick={() => {
                    setScrollSpyActIndex(null);
                    if (tab.actIndex === activeActIndex) {
                      setScrollRequestNonce((n) => n + 1);
                    }
                    onSelectAct(tab.actIndex);
                  }}
                  style={
                    isCurrent
                      ? {
                          borderColor: `${tabAccent}88`,
                          backgroundColor: `${tabAccent}1c`,
                          color: tabAccent,
                        }
                      : undefined
                  }
                  className={`relative inline-flex items-center justify-center flex-1 xl:flex-none min-w-[26px] min-h-[28px] sm:min-w-[30px] xl:min-w-[26px] sm:min-h-[32px] xl:min-h-[34px] px-1.5 py-0.5 rounded-md text-[10px] font-mono ${
                    isReducedMotion ? 'transition-none' : 'transition-colors'
                  } cursor-pointer border before:content-[''] before:absolute before:-inset-y-1.5 xl:before:inset-y-0 before:inset-x-0 ${
                    isCurrent
                      ? 'font-semibold'
                      : 'bg-white/[0.03] text-[#B8B0A4] hover:text-[#F4F0EA] border-white/10'
                  }`}
                >
                  {tab.code}
                  <span className="sr-only"> {tab.label}</span>
                </button>
              );
            })}
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            data-testid="close-inspection-sheet-btn"
            aria-label="Close inspection sheet"
            onClick={onClose}
            className={`order-2 xl:order-3 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-[#D6D0C4] hover:text-[#F4F0EA] flex items-center justify-center ${
              isReducedMotion ? 'transition-none' : 'transition-colors'
            } cursor-pointer flex-shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4F0EA]/80`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Slim Sub-Target Switcher for the Highlighted/Active Act */}
        {activeSubTargets.length > 0 && (
          <div className="flex flex-nowrap sm:flex-wrap gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-sm:scroll-fade-x max-sm:pr-8">
            {activeSubTargets.map((target) => {
              const isSelected = activeSubTargetId === target.id;
              return (
                <button
                  key={target.id}
                  type="button"
                  data-testid={`sheet-subtarget-${target.id}`}
                  aria-pressed={isSelected}
                  onClick={() => onSelectSubTarget(highlightedActIndex, target.id)}
                  className={`shrink-0 min-h-[28px] sm:min-h-[32px] inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-mono ${
                    isReducedMotion ? 'transition-none' : 'transition-all'
                  } cursor-pointer border ${
                    isSelected
                      ? 'bg-[#F4F0EA] text-[#14110f] font-semibold border-[#F4F0EA]'
                      : 'bg-white/[0.05] text-[#D6D0C4] hover:text-[#F4F0EA] border-white/10'
                  }`}
                >
                  {target.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Scrollable Deep-Dive Evidence Body */}
      <div
        ref={scrollContainerRef}
        onScroll={handleContainerScroll}
        className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-8 divide-y divide-white/10"
      >
        {/* =================================================================
         * ACT 01: SOVEREIGN TITANIUM ATELIER & EXECUTIVE DOSSIER
         * ================================================================= */}
        <section data-sheet-chapter="0" className="min-h-full pb-6 space-y-4">
          <div
            data-subtarget-active={activeSubTargetId === 'executive-dossier' ? 'true' : 'false'}
            className={`flex items-start gap-4 rounded-2xl transition-all duration-300 ${
              activeSubTargetId === 'executive-dossier'
                ? 'p-2.5 -mx-2.5 bg-[#d4b483]/[0.07] ring-1 ring-[#d4b483]/45'
                : ''
            }`}
          >
            <div className="relative w-[104px] h-[138px] flex-shrink-0 rounded-2xl overflow-hidden border border-[#d4b483]/35 bg-[#0e0d10] shadow-[0_12px_32px_rgba(0,0,0,0.6)]">
              <img
                src={assetUrl('images/zachary_editorial_portrait.webp')}
                alt="Ang Zi Yang (Zachary) — Executive Studio Portrait"
                data-testid="executive-editorial-portrait"
                width={104}
                height={138}
                decoding="async"
                className="w-full h-full object-cover object-top"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#0e0d10]/85 to-transparent"
              />
            </div>

            <div className="space-y-1.5 min-w-0">
              <span className="text-[11px] font-mono uppercase tracking-widest text-[#d4b483]">
                EXECUTIVE DOSSIER • KUALA LUMPUR / ZÜRICH
              </span>
              <h3 className="text-xl font-bold text-[#F4F0EA] font-display leading-tight">
                Ang Zi Yang (Zachary)
              </h3>
              <p className="text-[11px] font-mono text-[#e2c799]/90 leading-snug">
                Business Analyst, Soft Space · Hilti Global Champion
              </p>
              <p className="text-xs text-[#D6D0C4] leading-relaxed">
                Bridging C-suite commercial strategy, zero-defect digital banking super-apps, and multi-agent AI architectures.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10">
              <div className="text-lg font-bold text-[#c8a97e] font-display">1st / 53</div>
              <div className="text-[11px] text-[#D6D0C4]">Hilti Global IT Champion</div>
            </div>
            <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10">
              <div className="text-lg font-bold text-[#e2c799] font-display">3.75 · 3.89</div>
              <div className="text-[11px] text-[#D6D0C4]">First-Class BSc · SE Dip</div>
            </div>
            <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10">
              <div className="text-lg font-bold text-amber-400 font-display">14 Quests</div>
              <div className="text-[11px] text-[#D6D0C4]">Google Cloud &amp; Vertex AI</div>
            </div>
            <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10">
              <div className="text-lg font-bold text-[#e2c799] font-display">-35% BRD</div>
              <div className="text-[11px] text-[#D6D0C4]">C-Suite AI Automation</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-subtarget-active={activeSubTargetId === 'strategy-table' ? 'true' : 'false'}
              onClick={() => onSelectSubTarget(0, 'strategy-table')}
              className={`px-3 py-2 rounded-xl border border-[#c8a97e]/40 text-xs font-mono text-[#f3e5cc] cursor-pointer transition-colors ${
                activeSubTargetId === 'strategy-table'
                  ? 'ring-1 ring-[#c8a97e]/70 bg-[#c8a97e]/25'
                  : 'bg-[#c8a97e]/15 hover:bg-[#c8a97e]/25'
              }`}
            >
              Explode 3D Strategy Core
            </button>
            <button
              type="button"
              data-subtarget-active={activeSubTargetId === 'optical-core' ? 'true' : 'false'}
              onClick={() => onSelectSubTarget(0, 'optical-core')}
              className={`px-3 py-2 rounded-xl border text-xs font-mono text-[#F4F0EA] cursor-pointer transition-colors ${
                activeSubTargetId === 'optical-core'
                  ? 'ring-1 ring-[#e2c799]/60 bg-[#e2c799]/15 border-[#e2c799]/50'
                  : 'bg-white/[0.06] hover:bg-white/12 border-white/10'
              }`}
            >
              Inspect Optical Nucleus
            </button>
          </div>
        </section>

        {/* =================================================================
         * ACT 02: THE ACADEMY LIBRARY (CAREER & ACADEMIC TIMELINE)
         * ================================================================= */}
        <section data-sheet-chapter="1" className="min-h-full pt-6 pb-6 space-y-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-widest text-[#d4a359]">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Act 02 • The Academy</span>
            </div>
            <h3 className="text-lg font-bold text-[#F4F0EA] font-display">
              Academic Foundations &amp; Career Ascent
            </h3>
            <p className="text-xs text-[#B8B0A4]">
              Click any milestone volume to slide the book off the 3D mahogany shelf and update the Illuminated Tome.
            </p>
          </div>

          <div className="space-y-2.5">
            {TIMELINE_MILESTONES.map((mile, idx) => {
              const volMap = ['vol-4', 'vol-3', 'vol-3', 'vol-2', 'vol-3', 'vol-2', 'vol-1'];
              const targetVol = volMap[idx] ?? 'vol-3';
              const isVolActive = activeSubTargetId === targetVol;
              return (
                <button
                  key={mile.id}
                  type="button"
                  aria-pressed={isVolActive}
                  data-subtarget-active={isVolActive ? 'true' : 'false'}
                  onClick={() => onSelectSubTarget(1, targetVol)}
                  className={`w-full text-left block p-3.5 rounded-2xl hover:bg-white/[0.07] focus-visible:bg-white/[0.08] border focus-visible:border-[#d4a359] transition-all cursor-pointer space-y-1.5 ${
                    isVolActive
                      ? 'bg-[#d4a359]/[0.10] border-[#d4a359]/60 shadow-[0_0_20px_rgba(212,163,89,0.14)]'
                      : 'bg-white/[0.03] border-white/10'
                  }`}
                >
                  <span className="flex items-center justify-between gap-2 text-[10px] font-mono text-[#d4a359]">
                    <span>{mile.period}</span>
                    <span className="px-2 py-0.5 rounded-full bg-white/10 text-[#D6D0C4]">
                      {mile.category}
                    </span>
                  </span>
                  <span className="block text-sm font-bold text-[#F4F0EA]">{mile.role}</span>
                  <span className="block text-xs text-[#B8B0A4]">
                    {mile.organization} • {mile.location}
                  </span>
                  <span className="block space-y-1 pt-1 text-xs text-[#D6D0C4]">
                    {mile.keyImpacts.slice(0, 2).map((impact, i) => (
                      <span key={i} className="flex items-start gap-2 leading-relaxed">
                        <span aria-hidden="true" className="text-[#d4a359] mt-0.5">•</span>
                        <span>{impact}</span>
                      </span>
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* =================================================================
         * ACT 03: THE CRUCIBLE STAGE (CREDENTIAL VAULT & GDSC)
         * ================================================================= */}
        <section data-sheet-chapter="2" className="min-h-full pt-6 pb-6 space-y-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-widest text-[#eab308]">
              <Award className="w-3.5 h-3.5" />
              <span>Act 03 • The Crucible</span>
            </div>
            <h3 className="text-lg font-bold text-[#F4F0EA] font-display">
              Verified Credential Vault &amp; Cloud Mastery
            </h3>
          </div>

          {/* Category Filter Buttons (Synced with 3D Orbiting Medallions) */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              aria-pressed={credentialFilter === 'all'}
              onClick={() => {
                setCredentialFilter('all');
                onSelectSubTarget(2, null);
              }}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-medium cursor-pointer border ${
                credentialFilter === 'all'
                  ? 'bg-[#eab308]/15 text-[#fde047] border-[#eab308]/45 font-semibold'
                  : 'bg-white/[0.04] text-[#D6D0C4] border-white/10'
              }`}
            >
              All Credentials
            </button>
            <button
              type="button"
              aria-pressed={credentialFilter === 'cloud-ai'}
              onClick={() => {
                setCredentialFilter('cloud-ai');
                onSelectSubTarget(2, 'cloud-ai');
              }}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-medium cursor-pointer border ${
                credentialFilter === 'cloud-ai'
                  ? 'bg-sky-500/15 text-sky-200 border-sky-400/45 font-semibold'
                  : 'bg-white/[0.04] text-[#D6D0C4] border-white/10'
              }`}
            >
              Cloud &amp; AI Badges
            </button>
            <button
              type="button"
              aria-pressed={credentialFilter === 'product-ba'}
              onClick={() => {
                setCredentialFilter('product-ba');
                onSelectSubTarget(2, 'product-ba');
              }}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-medium cursor-pointer border ${
                credentialFilter === 'product-ba'
                  ? 'bg-purple-500/20 text-purple-300 border-purple-400/50 font-semibold'
                  : 'bg-white/[0.04] text-[#D6D0C4] border-white/10'
              }`}
            >
              Product &amp; BA
            </button>
            <button
              type="button"
              aria-pressed={credentialFilter === 'global-wins'}
              onClick={() => {
                setCredentialFilter('global-wins');
                onSelectSubTarget(2, 'global-wins');
              }}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-medium cursor-pointer border ${
                credentialFilter === 'global-wins'
                  ? 'bg-amber-500/20 text-amber-300 border-amber-400/50 font-semibold'
                  : 'bg-white/[0.04] text-[#D6D0C4] border-white/10'
              }`}
            >
              Academic &amp; Global Wins
            </button>
          </div>

          <div className="space-y-2.5">
            {filteredCredentials.map((cred) => {
              const credCategory = /Cloud|AI/i.test(cred.badgeType)
                ? 'cloud-ai'
                : /PM|Business Analysis/i.test(cred.badgeType)
                  ? 'product-ba'
                  : 'global-wins';
              const isCredActive = activeSubTargetId === credCategory;
              return (
                <div
                  key={cred.id}
                  data-subtarget-active={isCredActive ? 'true' : 'false'}
                  className={`p-3.5 rounded-2xl border transition-all space-y-1.5 ${
                    isCredActive
                      ? 'bg-[#eab308]/[0.08] border-[#eab308]/50'
                      : 'bg-white/[0.03] border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                    <span style={{ color: cred.color }}>{cred.badgeType}</span>
                    <span className="text-[#B8B0A4]">{cred.issueDate}</span>
                  </div>
                  <div className="text-sm font-bold text-[#F4F0EA]">{cred.title}</div>
                  <div className="text-xs text-[#B8B0A4]">{cred.issuer}</div>
                  <ul className="space-y-1 pt-1 text-xs text-[#D6D0C4] list-disc list-inside">
                    {cred.highlights.slice(0, 3).map((h, idx) => (
                      <li key={idx}>{h}</li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>

        {/* =================================================================
         * ACT 04: THE ALPINE SUMMIT (HILTI CHAMPIONSHIP & NATIONAL PRESS)
         * ================================================================= */}
        <section data-sheet-chapter="3" className="min-h-full pt-6 pb-6 space-y-4">
          <div
            data-subtarget-active={activeSubTargetId === 'schaan-hq' ? 'true' : 'false'}
            className={`space-y-1 rounded-2xl transition-all ${
              activeSubTargetId === 'schaan-hq'
                ? 'p-2.5 -mx-2.5 bg-amber-400/[0.07] ring-1 ring-amber-400/40'
                : ''
            }`}
          >
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-widest text-amber-400">
              <Trophy className="w-3.5 h-3.5" />
              <span>Act 04 • Mount Pilatus Summit (2,128m)</span>
            </div>
            <h3 className="text-lg font-bold text-[#F4F0EA] font-display">
              1st Place Worldwide • Team Sweetzerland
            </h3>
            <p className="text-xs text-[#D6D0C4] leading-relaxed">
              Triumphing over 53 international university teams at the Hilti IT Competition 2024, followed by an executive technical pitch in Schaan, Liechtenstein and scaling Mount Pilatus, Switzerland.
            </p>
          </div>

          <button
            type="button"
            aria-label="Inspect Trophy Proof"
            data-subtarget-active={activeSubTargetId === 'hilti-trophy' ? 'true' : 'false'}
            onClick={() => {
              onSelectSubTarget(3, 'hilti-trophy');
              onInspectPressModal();
            }}
            className={`w-full py-2.5 px-4 rounded-2xl border border-amber-400/40 text-amber-200 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-all ${
              activeSubTargetId === 'hilti-trophy'
                ? 'ring-1 ring-amber-400/75 bg-amber-400/25'
                : 'bg-amber-400/15 hover:bg-amber-400/25'
            }`}
          >
            <Trophy className="w-4 h-4 text-amber-400" />
            <span>Inspect Trophy Proof &amp; National Press Verification</span>
          </button>

          {/* Interactive Press Citation Accordions */}
          <div className="space-y-2">
            {PRESS_CITES.map((cite) => {
              const isExpanded = openPressId === cite.id;
              return (
                <div
                  key={cite.id}
                  data-subtarget-active={activeSubTargetId === 'star-press' ? 'true' : 'false'}
                  className={`rounded-2xl border overflow-hidden transition-all ${
                    activeSubTargetId === 'star-press'
                      ? 'border-amber-400/55 bg-amber-400/[0.07]'
                      : 'bg-white/[0.03] border-white/10'
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => {
                      setOpenPressId(isExpanded ? '' : cite.id);
                      onSelectSubTarget(3, 'star-press');
                    }}
                    className="w-full p-3.5 text-left flex items-center justify-between gap-2 hover:bg-white/[0.04] transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="text-[10px] font-mono text-amber-400 uppercase">
                        {cite.source} • {cite.badge}
                      </div>
                      <div className="text-xs font-bold text-[#F4F0EA] mt-0.5">{cite.title}</div>
                    </div>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-[#B8B0A4] flex-shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#B8B0A4] flex-shrink-0" />
                    )}
                  </button>
                  {isExpanded && (
                    <div className="px-3.5 pb-3.5 pt-1 space-y-2 text-xs text-[#D6D0C4] border-t border-white/5">
                      <blockquote className="italic text-[#F4F0EA]/90 border-l-2 border-amber-400/60 pl-2.5">
                        {cite.quote}
                      </blockquote>
                      <p className="text-[#B8B0A4] leading-relaxed">{cite.description}</p>
                      <a
                        href={cite.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#f59e0b] hover:underline font-mono text-[11px]"
                      >
                        <span>Read Official Publication</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* =================================================================
         * ACT 05: THE FRONTIER AI LAB (FLAGSHIP CASE STUDIES)
         * ================================================================= */}
        <section data-sheet-chapter="4" className="min-h-full pt-6 pb-6 space-y-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-widest text-[#f97316]">
              <Layers className="w-3.5 h-3.5" />
              <span>Act 05 • The Frontier</span>
            </div>
            <h3 className="text-lg font-bold text-[#F4F0EA] font-display">
              Flagship AI &amp; Fintech System Blueprints
            </h3>
          </div>

          <div className="space-y-3">
            {CASE_STUDIES.map((study) => {
              const isStudyActive = activeSubTargetId === study.slug;
              return (
                <div
                  key={study.id}
                  data-subtarget-active={isStudyActive ? 'true' : 'false'}
                  className={`p-4 rounded-2xl border transition-all space-y-2.5 ${
                    isStudyActive
                      ? 'bg-[#f97316]/[0.09] border-[#f97316]/60 shadow-[0_0_24px_rgba(249,115,22,0.14)]'
                      : 'bg-white/[0.03] border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-[10px] font-mono uppercase font-bold"
                      style={{ color: study.accentColor }}
                    >
                      {study.category} • {study.role}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-[#F4F0EA]">{study.title}</div>
                  <p className="text-xs text-[#D6D0C4] leading-relaxed">{study.subtitle}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {study.techStack.slice(0, 4).map((tech) => (
                      <span
                        key={tech}
                        className="px-2 py-0.5 rounded-md bg-white/[0.06] text-[10px] font-mono text-[#D6D0C4]"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                  <div className="pt-2 flex items-center gap-2">
                    <button
                      type="button"
                      aria-label={`Inspect Drawer for ${study.title}`}
                      onClick={() => {
                        onSelectSubTarget(4, study.slug);
                        onSelectCaseStudy(study);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#F4F0EA] text-[#14110f] hover:bg-[#e8e1d5] text-xs font-semibold cursor-pointer transition-colors"
                    >
                      Inspect Drawer
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectSubTarget(4, study.slug)}
                      className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/12 text-[#D6D0C4] hover:text-[#F4F0EA] text-xs font-mono cursor-pointer border border-white/10"
                    >
                      Focus 3D Core
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* =================================================================
         * ACT 06: THE HORIZON PORTAL (PERSONAL LENSES & DIRECT DISPATCH)
         * ================================================================= */}
        <section data-sheet-chapter="5" className="min-h-full pt-6 pb-6 space-y-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-widest text-[#e5d3b3]">
              <Compass className="w-3.5 h-3.5" />
              <span>Act 06 • The Horizon Portal</span>
            </div>
            <h3 className="text-lg font-bold text-[#F4F0EA] font-display">
              Personal Lenses &amp; Direct Dispatch
            </h3>
            <p className="text-xs text-[#B8B0A4]">
              Click any lens below to morph the 3D Horizon Observatory color theme and pre-fill your conversation topic.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PERSONAL_INTEREST_LENSES.map((lens) => {
              const isSelected = lens.id === selectedLensId;
              return (
                <button
                  key={lens.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleSelectLens(lens, true)}
                  style={isSelected ? { borderColor: lens.color } : undefined}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer flex items-center gap-1.5 border ${
                    isSelected
                      ? 'bg-white/15 text-[#F4F0EA] font-semibold'
                      : 'bg-white/[0.04] text-[#D6D0C4] border-white/10'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: lens.color }}
                  />
                  <span>{lens.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div
            data-subtarget-active={activeSubTargetId === activeLens.id ? 'true' : 'false'}
            className={`p-3.5 rounded-2xl border space-y-1.5 transition-all ${
              activeSubTargetId === activeLens.id
                ? 'bg-white/[0.08] border-white/30 ring-1 ring-white/20'
                : 'bg-white/[0.04] border-white/10'
            }`}
          >
            <div className="text-xs font-bold" style={{ color: activeLens.color }}>
              {activeLens.title}
            </div>
            <p className="text-xs text-[#D6D0C4] leading-relaxed">{activeLens.description}</p>
          </div>

          {/* Direct Email Copy Bar */}
          <div
            data-subtarget-active={activeSubTargetId === 'direct-dispatch' ? 'true' : 'false'}
            className={`flex items-center justify-between gap-2 p-2.5 rounded-2xl border transition-all ${
              activeSubTargetId === 'direct-dispatch'
                ? 'bg-[#c8a97e]/[0.10] border-[#c8a97e]/55 ring-1 ring-[#c8a97e]/35'
                : 'bg-white/[0.04] border-white/10'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-mono text-[#F4F0EA] truncate">
              <Mail className="w-3.5 h-3.5 text-[#c8a97e] flex-shrink-0" />
              <span className="truncate">ziyang.ang02@gmail.com</span>
            </div>
            <button
              type="button"
              onClick={handleCopyEmail}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-mono text-[#F4F0EA] flex items-center gap-1.5 cursor-pointer"
            >
              {copiedEmail ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#c8a97e]" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>

          {copyError && (
            <p role="alert" className="text-[11px] font-mono text-amber-300 px-1">
              {copyError}
            </p>
          )}

          {/* Direct Dispatch Form */}
          {submitted ? (
            <div
              ref={dispatchStatusRef}
              tabIndex={-1}
              role="status"
              aria-live="polite"
              className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-center space-y-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            >
              <CheckCircle2 className="w-6 h-6 mx-auto text-emerald-300" />
              <div className="text-xs font-bold">Dispatch Prepared</div>
              <p className="text-[11px] text-[#D6D0C4] leading-relaxed">
                If your email client did not open automatically, copy{' '}
                <span className="font-mono text-[#F4F0EA]">ziyang.ang02@gmail.com</span> above or send a follow-up below.
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-mono text-[#F4F0EA] cursor-pointer transition-colors"
                >
                  {copiedEmail ? 'Email Copied' : 'Copy Email'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSubmitted(false);
                    setFormData({ name: '', email: '', message: '' });
                    setFormErrors({});
                  }}
                  className="px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/15 border border-white/15 text-[11px] font-mono text-[#D6D0C4] cursor-pointer transition-colors"
                >
                  Compose Another
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-3">
              <div>
                <label
                  htmlFor="dispatch-name"
                  className="block mb-1 text-[11px] font-mono uppercase tracking-wider text-[#D6D0C4]"
                >
                  Your Name / Organization
                </label>
                <input
                  id="dispatch-name"
                  type="text"
                  autoComplete="name"
                  required
                  aria-invalid={Boolean(formErrors.name)}
                  aria-describedby={formErrors.name ? 'dispatch-name-error' : undefined}
                  placeholder="Your Name / Organization"
                  value={formData.name}
                  onChange={(e) => {
                    setFormData({ ...formData, name: e.target.value });
                    if (formErrors.name) setFormErrors((prev) => ({ ...prev, name: undefined }));
                  }}
                  className={`w-full px-3.5 py-2.5 rounded-xl bg-white/5 border text-[#F4F0EA] text-xs placeholder:text-[#A8A095] focus:border-[#c8a97e] ${
                    formErrors.name ? 'border-rose-400/70' : 'border-white/10'
                  }`}
                />
                {formErrors.name && (
                  <p id="dispatch-name-error" role="alert" className="mt-1 text-[11px] text-rose-300">
                    {formErrors.name}
                  </p>
                )}
              </div>
              <div>
                <label
                  htmlFor="dispatch-email"
                  className="block mb-1 text-[11px] font-mono uppercase tracking-wider text-[#D6D0C4]"
                >
                  Corporate Email
                </label>
                <input
                  id="dispatch-email"
                  type="email"
                  autoComplete="email"
                  required
                  aria-invalid={Boolean(formErrors.email)}
                  aria-describedby={formErrors.email ? 'dispatch-email-error' : undefined}
                  placeholder="Corporate Email"
                  value={formData.email}
                  onChange={(e) => {
                    setFormData({ ...formData, email: e.target.value });
                    if (formErrors.email) setFormErrors((prev) => ({ ...prev, email: undefined }));
                  }}
                  className={`w-full px-3.5 py-2.5 rounded-xl bg-white/5 border text-[#F4F0EA] text-xs placeholder:text-[#A8A095] focus:border-[#c8a97e] ${
                    formErrors.email ? 'border-rose-400/70' : 'border-white/10'
                  }`}
                />
                {formErrors.email && (
                  <p id="dispatch-email-error" role="alert" className="mt-1 text-[11px] text-rose-300">
                    {formErrors.email}
                  </p>
                )}
              </div>
              <div>
                <label
                  htmlFor="dispatch-message"
                  className="block mb-1 text-[11px] font-mono uppercase tracking-wider text-[#D6D0C4]"
                >
                  Project Scope or Topic
                </label>
                <textarea
                  id="dispatch-message"
                  required
                  rows={3}
                  aria-invalid={Boolean(formErrors.message)}
                  aria-describedby={formErrors.message ? 'dispatch-message-error' : undefined}
                  placeholder="Project scope or collaboration topic..."
                  value={formData.message}
                  onChange={(e) => {
                    setFormData({ ...formData, message: e.target.value });
                    if (formErrors.message) setFormErrors((prev) => ({ ...prev, message: undefined }));
                  }}
                  className={`w-full px-3.5 py-2.5 rounded-xl bg-white/5 border text-[#F4F0EA] text-xs placeholder:text-[#A8A095] focus:border-[#c8a97e] resize-none ${
                    formErrors.message ? 'border-rose-400/70' : 'border-white/10'
                  }`}
                />
                {formErrors.message && (
                  <p id="dispatch-message-error" role="alert" className="mt-1 text-[11px] text-rose-300">
                    {formErrors.message}
                  </p>
                )}
              </div>
              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-full bg-[#F4F0EA] text-[#14110f] text-xs font-semibold hover:bg-[#e8e1d5] transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Transmit Direct Dispatch</span>
                <Send className="w-3.5 h-3.5" />
              </button>
              <p className="text-[11px] text-[#B8B0A4] text-center leading-relaxed">
                Opens your default mail app — or copy <span className="font-mono text-[#D6D0C4]">ziyang.ang02@gmail.com</span> above if no mail client is configured.
              </p>
            </form>
          )}
        </section>
      </div>
    </aside>
  );
};
