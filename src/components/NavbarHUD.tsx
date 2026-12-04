import React, { useState, useEffect, useRef } from 'react';
import { Mail, EyeOff, Eye, Menu, X, Volume2, VolumeX } from 'lucide-react';
import { scrollToSectionCinematic } from '../utils/cinematicScroll';
import { acquireBodyScrollLock } from '../utils/bodyScrollLock';
import { WHISPER_ACTS } from '../data/whisperActs';

const FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  '[href]:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"]):not([disabled])',
].join(', ');

interface NavbarHUDProps {
  activeSection: string;
  isReducedMotion: boolean;
  onToggleReducedMotion: () => void;
  isAudioEnabled?: boolean;
  onToggleAudio?: () => void;
  onSelectSection?: (sectionId: string) => void;
}

export const NavbarHUD: React.FC<NavbarHUDProps> = ({
  activeSection,
  isReducedMotion,
  onToggleReducedMotion,
  isAudioEnabled = false,
  onToggleAudio,
  onSelectSection,
}) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const brandBtnRef = useRef<HTMLButtonElement>(null);
  const hamburgerBtnRef = useRef<HTMLButtonElement>(null);
  const mobileDialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasMobileMenuOpenRef = useRef(false);
  const closedByDesktopResizeRef = useRef(false);

  const activeActAccent =
    WHISPER_ACTS.find((a) => a.sectionId === activeSection)?.accentColor ?? '#c8a97e';

  const navItems = [
    { id: 'hero', label: '01. Overview' },
    { id: 'timeline', label: '02. Growth' },
    { id: 'vault', label: '03. Mastery' },
    { id: 'summit', label: '04. Hilti Peak' },
    { id: 'ai-solutions', label: '05. Projects' },
    { id: 'contact', label: '06. Interests & Approach' },
  ];

  const scrollTo = (id: string) => {
    setIsMobileMenuOpen(false);
    if (onSelectSection) {
      onSelectSection(id);
    } else {
      scrollToSectionCinematic(id, { reducedMotion: isReducedMotion });
    }
  };

  // Focus trap, Escape close, body scroll lock, and focus restoration for Mobile Navigation dialog
  useEffect(() => {
    if (isMobileMenuOpen) {
      wasMobileMenuOpenRef.current = true;
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      const releaseScrollLock = acquireBodyScrollLock();

      const focusFirstInDialog = () => {
        const dialog = mobileDialogRef.current;
        if (!dialog) return;
        const focusable = dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
        focusable[0]?.focus();
      };

      focusFirstInDialog();
      const timer = setTimeout(() => {
        if (mobileDialogRef.current && !mobileDialogRef.current.contains(document.activeElement)) {
          focusFirstInDialog();
        }
      }, 30);

      const handleKeyDown = (e: KeyboardEvent) => {
        const dialogs = document.querySelectorAll('[role="dialog"]');
        const topDialog = dialogs[dialogs.length - 1];

        if (e.key === 'Escape') {
          if (e.defaultPrevented) return;
          if (topDialog && topDialog !== mobileDialogRef.current) return;
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          setIsMobileMenuOpen(false);
          return;
        }

        if (e.key === 'Tab') {
          const dialog = mobileDialogRef.current;
          if (!dialog) return;
          if (topDialog && topDialog !== dialog) return;
          const focusable = dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
          if (focusable.length === 0) {
            e.preventDefault();
            return;
          }

          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (!first || !last) return;

          if (!dialog.contains(document.activeElement)) {
            e.preventDefault();
            if (e.shiftKey) {
              last.focus();
            } else {
              first.focus();
            }
            return;
          }

          if (e.shiftKey) {
            if (document.activeElement === first) {
              e.preventDefault();
              last.focus();
            }
          } else {
            if (document.activeElement === last) {
              e.preventDefault();
              first.focus();
            }
          }
        }
      };

      const handleResize = () => {
        if (window.innerWidth >= 1024) {
          closedByDesktopResizeRef.current = true;
          setIsMobileMenuOpen(false);
        }
      };
      const mql =
        typeof window.matchMedia === 'function' ? window.matchMedia('(min-width: 1024px)') : null;
      const handleMediaChange = (e: MediaQueryListEvent) => {
        if (e.matches || window.innerWidth >= 1024) {
          closedByDesktopResizeRef.current = true;
          setIsMobileMenuOpen(false);
        }
      };

      window.addEventListener('keydown', handleKeyDown, true);
      window.addEventListener('resize', handleResize);
      mql?.addEventListener?.('change', handleMediaChange);
      return () => {
        clearTimeout(timer);
        releaseScrollLock();
        window.removeEventListener('keydown', handleKeyDown, true);
        window.removeEventListener('resize', handleResize);
        mql?.removeEventListener?.('change', handleMediaChange);
      };
    }

    if (wasMobileMenuOpenRef.current) {
      wasMobileMenuOpenRef.current = false;
      const closedByResize = closedByDesktopResizeRef.current;
      closedByDesktopResizeRef.current = false;
      const prev = previousFocusRef.current;
      const isVisible = (el: HTMLElement | null): el is HTMLElement => {
        if (!el || !el.isConnected) return false;
        if (typeof window === 'undefined') return true;
        const style = window.getComputedStyle(el);
        return style.display !== 'none' && style.visibility !== 'hidden';
      };
      if (
        prev &&
        prev !== document.body &&
        typeof prev.focus === 'function' &&
        document.body.contains(prev) &&
        isVisible(prev) &&
        (!closedByResize || prev !== hamburgerBtnRef.current)
      ) {
        prev.focus();
      } else if (!closedByResize && isVisible(hamburgerBtnRef.current)) {
        hamburgerBtnRef.current.focus();
      } else if (isVisible(brandBtnRef.current)) {
        brandBtnRef.current.focus();
      }
    }
    return undefined;
  }, [isMobileMenuOpen]);

  return (
    <>
      {/* Full-Screen Mobile Backdrop Scrim to isolate menu from body content */}
      {isMobileMenuOpen && (
        <div
          data-testid="mobile-menu-backdrop"
          onClick={() => setIsMobileMenuOpen(false)}
          className="fixed inset-0 bg-black/85 backdrop-blur-xl z-[45] lg:hidden"
          aria-hidden="true"
        />
      )}

      <header
        data-peek-hide
        className="fixed top-0 left-0 right-0 z-50 pt-[max(0.375rem,env(safe-area-inset-top))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:pl-[max(2rem,env(safe-area-inset-left))] sm:pr-[max(2rem,env(safe-area-inset-right))] pointer-events-none"
      >
        <nav
          role="navigation"
          aria-label="Executive Portfolio Navigation"
          className={`pointer-events-auto max-w-5xl mx-auto flex items-center justify-between gap-2 px-4 py-1 sm:px-5 sm:py-1 rounded-full bg-[#0a0908]/82 backdrop-blur-2xl border border-white/12 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_16px_36px_rgba(0,0,0,0.7)] ${isReducedMotion ? 'transition-none' : 'transition-all duration-300'} relative`}
        >
          {/* Brand / Monogram */}
          <button
            ref={brandBtnRef}
            type="button"
            onClick={() => scrollTo('hero')}
            className="flex items-center gap-2 sm:gap-2.5 cursor-pointer group min-h-[38px] shrink-0 text-left rounded-full pr-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4F0EA]/80"
          >
            <div className="w-7 h-7 rounded-full bg-white/10 border border-white/20 flex items-center justify-center font-bold text-xs tracking-tighter text-white group-hover:scale-105 transition-transform">
              ZA
            </div>
            <span className="font-semibold tracking-tight text-white text-sm whitespace-nowrap">
              Zachary Ang
            </span>
          </button>

          {/* Desktop Apple Style Section Pills */}
          <div className="hidden lg:flex items-center lg:gap-4 xl:gap-6 text-xs font-medium text-neutral-400">
            {navItems.map((item) => {
              const isActive = activeSection === item.id;
              const actAccent =
                WHISPER_ACTS.find((a) => a.sectionId === item.id)?.accentColor ?? '#c8a97e';
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => scrollTo(item.id)}
                  className={`relative transition-colors cursor-pointer py-1 whitespace-nowrap ${
                    isActive
                      ? 'text-white font-semibold'
                      : 'hover:text-white'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className={`absolute bottom-0 inset-x-0.5 h-[2px] rounded-full ${isReducedMotion ? 'transition-none' : 'transition-colors duration-300'}`}
                      style={{
                        backgroundColor: actAccent,
                        boxShadow: `0 0 8px ${actAccent}`,
                      }}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Actions & Accessibility */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {onToggleAudio && (
              <button
                type="button"
                aria-pressed={isAudioEnabled}
                onClick={onToggleAudio}
                title={isAudioEnabled ? 'Mute Procedural Web Audio' : 'Enable Procedural Web Audio'}
                aria-label={isAudioEnabled ? 'Mute Procedural Web Audio' : 'Enable Procedural Web Audio'}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-neutral-400 hover:text-white hover:bg-white/10 transition-colors"
              >
                {isAudioEnabled ? (
                  <Volume2
                    className={`w-4 h-4 ${isReducedMotion ? '' : 'animate-pulse'}`}
                    style={{ color: activeActAccent }}
                  />
                ) : (
                  <VolumeX className="w-4 h-4 text-neutral-400" />
                )}
              </button>
            )}

            <button
              type="button"
              aria-pressed={isReducedMotion}
              onClick={onToggleReducedMotion}
              title={isReducedMotion ? 'Enable 3D Animations' : 'Reduce 3D Motion'}
              aria-label={isReducedMotion ? 'Enable 3D Animations' : 'Reduce 3D Motion'}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-neutral-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              {isReducedMotion ? <EyeOff className="w-4 h-4 text-amber-400" /> : <Eye className="w-4 h-4" />}
            </button>

            <a
              href="mailto:ziyang.ang02@gmail.com?subject=Strategic%20Inquiry%20-%20Ang%20Zi%20Yang%20(Zachary)"
              className="hidden sm:flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-full bg-white text-black hover:bg-neutral-200 transition-all cursor-pointer shadow-sm hover:scale-102 active:scale-98 min-h-[44px] whitespace-nowrap shrink-0"
            >
              <Mail className="w-3 h-3 text-black" />
              <span>Get in Touch</span>
            </a>

            {/* Mobile Hamburger Toggle Button (min 44x44px touch target) */}
            <button
              ref={hamburgerBtnRef}
              type="button"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              aria-expanded={isMobileMenuOpen}
              aria-label={isMobileMenuOpen ? 'Close Navigation Menu' : 'Open Navigation Menu'}
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-neutral-300 hover:text-white hover:bg-white/10 transition-colors"
            >
              {isMobileMenuOpen ? <X className="w-5 h-5 text-[#F4F0EA]" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </nav>

        {/* Mobile Frosted Navigation Drawer / Dropdown */}
        {isMobileMenuOpen && (
          <div
            ref={mobileDialogRef}
            className={`pointer-events-auto lg:hidden max-w-5xl mx-auto mt-2 p-3.5 rounded-3xl bg-[#12100e]/95 backdrop-blur-2xl shadow-2xl ${isReducedMotion ? '' : 'animate-fadeIn'} border border-white/15 relative z-50 ring-1 ring-white/10`}
            role="dialog"
            aria-modal="true"
            aria-label="Mobile Navigation"
          >
            <div className="flex flex-col space-y-1">
              <div className="flex items-center justify-between px-2 pb-1.5 mb-1 border-b border-white/10">
                <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#D6D0C4]">
                  Navigation
                </span>
                <button
                  type="button"
                  onClick={() => setIsMobileMenuOpen(false)}
                  aria-label="Close Navigation Drawer"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[#D6D0C4] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {navItems.map((item) => {
                const isActive = activeSection === item.id;
                const actAccent =
                  WHISPER_ACTS.find((a) => a.sectionId === item.id)?.accentColor ?? '#c8a97e';
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => scrollTo(item.id)}
                    style={
                      isActive
                        ? {
                            backgroundColor: `${actAccent}1f`,
                            borderColor: `${actAccent}66`,
                            color: '#F4F0EA',
                          }
                        : undefined
                    }
                    className={`w-full text-left px-4 py-3 rounded-2xl text-xs font-medium flex items-center justify-between transition-colors min-h-[44px] border ${
                      isActive
                        ? 'font-semibold'
                        : 'text-[#D6D0C4] hover:bg-white/5 hover:text-[#F4F0EA] border-transparent'
                    }`}
                  >
                    <span>{item.label}</span>
                    {isActive && (
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: actAccent }}
                      />
                    )}
                  </button>
                );
              })}

              <div className="pt-2 mt-2 border-t border-white/10 flex items-stretch gap-2">
                {onToggleAudio && (
                  <button
                    type="button"
                    aria-pressed={isAudioEnabled}
                    onClick={onToggleAudio}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-full text-xs font-semibold bg-white/10 text-white hover:bg-white/20 transition-all cursor-pointer min-h-[44px] whitespace-nowrap"
                  >
                    {isAudioEnabled ? (
                      <>
                        <Volume2
                          className={`w-4 h-4 ${isReducedMotion ? '' : 'animate-pulse'}`}
                          style={{ color: activeActAccent }}
                        />
                        <span>Sound: On</span>
                      </>
                    ) : (
                      <>
                        <VolumeX className="w-4 h-4 text-neutral-400" />
                        <span>Sound: Off</span>
                      </>
                    )}
                  </button>
                )}

                <a
                  href="mailto:ziyang.ang02@gmail.com?subject=Strategic%20Inquiry%20-%20Ang%20Zi%20Yang%20(Zachary)"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-full text-xs font-semibold bg-white text-black hover:bg-neutral-200 transition-all cursor-pointer shadow-md min-h-[44px] whitespace-nowrap"
                >
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  <span>Email Zachary</span>
                </a>
              </div>
            </div>
          </div>
        )}
      </header>
    </>
  );
};
