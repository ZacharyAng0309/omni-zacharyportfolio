import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import App from '../App';

import { useEffect as mockUseEffect } from 'react';
import type { PortfolioEngine as MockPortfolioEngine } from '../graphics/SceneController';
import { CREDENTIALS } from '../data/credentials';

let capturedOnSelectCaseStudyNode: ((slug: string) => void) | undefined;
let capturedOnSelectSummitBeacon: (() => void) | undefined;
let activeMockController: MockPortfolioEngine | null = null;

vi.mock('../graphics/ThreeCanvas', () => ({
  ThreeCanvas: ({
    onSelectCaseStudyNode,
    onSelectSummitBeacon,
    onControllerReady,
  }: {
    onSelectCaseStudyNode?: (slug: string) => void;
    onSelectSummitBeacon?: () => void;
    onControllerReady?: (controller: MockPortfolioEngine) => void;
  }) => {
    capturedOnSelectCaseStudyNode = onSelectCaseStudyNode;
    capturedOnSelectSummitBeacon = onSelectSummitBeacon;
    mockUseEffect(() => {
      if (activeMockController) {
        onControllerReady?.(activeMockController);
      }
    }, [onControllerReady]);
    return <div data-testid="webgl-canvas" />;
  },
}));

describe('App Component Integration & Modal Raycasting Triggers', () => {
  beforeEach(() => {
    document.body.style.overflow = '';
    capturedOnSelectCaseStudyNode = undefined;
    capturedOnSelectSummitBeacon = undefined;
  });

  it('renders all primary portfolio sections and navigation HUD', () => {
    render(<App />);

    expect(screen.getAllByText(/Architect of Enterprise Intelligence/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/1st Place Worldwide • Team Sweetzerland/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Act 05 • The Frontier/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Act 02 • The Academy/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Act 03 • The Crucible/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Initiate Collaboration/i).length).toBeGreaterThan(0);

    // Verify new MOD-11 Diegetic Whisper HUD, 3D Hotspot Reticles, and Slide-Over Sheet
    expect(screen.getByTestId('whisper-stage-hud')).toBeDefined();
    expect(screen.getByTestId('diegetic-hotspot-layer')).toBeDefined();
    const sheet = screen.getByTestId('slide-over-inspection-sheet');
    expect(sheet.getAttribute('data-sheet-open')).toBe('false');
  });

  it('opens and closes SlideOverInspectionSheet when clicking a Diegetic 3D Hotspot or Whisper Sub-Target Pill', () => {
    render(<App />);

    const sheet = screen.getByTestId('slide-over-inspection-sheet');
    expect(sheet.getAttribute('data-sheet-open')).toBe('false');

    // Click a diegetic 3D hotspot reticle
    const hotspotBtn = screen.getByTestId('diegetic-hotspot-strategy-table');
    act(() => {
      fireEvent.click(hotspotBtn);
    });
    expect(sheet.getAttribute('data-sheet-open')).toBe('true');

    // Close the inspection sheet
    const closeSheetBtn = screen.getByTestId('close-inspection-sheet-btn');
    act(() => {
      fireEvent.click(closeSheetBtn);
    });
    expect(sheet.getAttribute('data-sheet-open')).toBe('false');
  });

  it('resets activeSubTargetId, selectedActOverride, and camera focus when closing SlideOverInspectionSheet via WhisperStageHUD toggle', () => {
    const clearSubTargetFocus = vi.fn();
    const focusSubTarget = vi.fn();
    const getProjectedHotspots = vi.fn(() => []);
    const fnCache = new Map<string | symbol, ReturnType<typeof vi.fn>>();
    activeMockController = new Proxy(
      { clearSubTargetFocus, focusSubTarget, getProjectedHotspots },
      {
        get(target, prop) {
          if (prop in target) return target[prop as keyof typeof target];
          if (prop === 'then') return undefined;
          let fn = fnCache.get(prop);
          if (!fn) {
            fn = vi.fn();
            fnCache.set(prop, fn);
          }
          return fn;
        },
      }
    ) as unknown as MockPortfolioEngine;

    try {
      render(<App />);

      const sheet = screen.getByTestId('slide-over-inspection-sheet');
      const toggleBtn = screen.getByTestId('whisper-open-dossier-btn');
      const subtargetBtn = screen.getByTestId('whisper-subtarget-strategy-table');

      // Select a sub-target (opens sheet and sets activeSubTargetId + selectedActOverride)
      act(() => {
        fireEvent.click(subtargetBtn);
      });
      expect(sheet.getAttribute('data-sheet-open')).toBe('true');
      expect(subtargetBtn.getAttribute('aria-pressed')).toBe('true');
      expect(screen.getByTestId('whisper-reset-camera-btn')).toBeDefined();
      expect(clearSubTargetFocus).not.toHaveBeenCalled();

      // Switch chapter inside sheet to Act 3 (sets selectedActOverride = 2 and releases stale Act 0 camera focus)
      act(() => {
        fireEvent.click(screen.getByTestId('sheet-tab-act-2'));
      });
      expect(sheet.textContent?.startsWith('Act 03 • The Crucible')).toBe(true);
      expect(clearSubTargetFocus).toHaveBeenCalledTimes(1);

      // Toggle closed via WhisperStageHUD button -> must clear sheet, activeSubTargetId, selectedActOverride, and camera focus
      act(() => {
        fireEvent.click(toggleBtn);
      });
      expect(sheet.getAttribute('data-sheet-open')).toBe('false');
      expect(screen.queryByTestId('whisper-reset-camera-btn')).toBeNull();
      expect(clearSubTargetFocus).toHaveBeenCalledTimes(2);

      // Active act falls back to scroll section (Act 0), so strategy-table subtarget is visible again & unpressed
      const resetSubtargetBtn = screen.getByTestId('whisper-subtarget-strategy-table');
      expect(resetSubtargetBtn.getAttribute('aria-pressed')).toBe('false');

      // Re-opening via WhisperStageHUD opens back at scroll Act 0 (not stale Act 03)
      act(() => {
        fireEvent.click(toggleBtn);
      });
      expect(sheet.getAttribute('data-sheet-open')).toBe('true');
      expect(sheet.textContent?.startsWith('Act 01 • Titanium Atelier')).toBe(true);
    } finally {
      activeMockController = null;
    }
  });

  it('renders warm editorial SlideOverInspectionSheet header, dispatches handshake_wave on submit, and cleans up timers on unmount', async () => {
    vi.useFakeTimers();
    const clearTimeoutSpy = vi.spyOn(globalThis, 'clearTimeout');
    const origClipboardDesc = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    });
    const dispatchedActions: string[] = [];
    const listener = (e: Event) => {
      const detail = (e as CustomEvent<{ action?: string }>).detail;
      if (detail?.action) dispatchedActions.push(detail.action);
    };
    window.addEventListener('portfolio:scene_action', listener);

    const { unmount } = render(<App />);

    // Open sheet
    act(() => {
      fireEvent.click(screen.getByTestId('whisper-open-dossier-btn'));
    });

    const sheet = screen.getByTestId('slide-over-inspection-sheet');
    expect(sheet.textContent).not.toMatch(/Left 60% Live Stage/i);

    // Copy email & submit dispatch form
    const copyBtn = within(sheet).getByRole('button', { name: /copy/i });
    await act(async () => {
      fireEvent.click(copyBtn);
      await Promise.resolve();
    });
    expect(within(sheet).getByText('Copied')).toBeDefined();

    const nameInput = within(sheet).getByPlaceholderText('Your Name / Organization');
    const emailInput = within(sheet).getByPlaceholderText('Corporate Email');
    const msgInput = within(sheet).getByPlaceholderText('Project scope or collaboration topic...');
    act(() => {
      fireEvent.change(nameInput, { target: { value: 'Ada Lovelace' } });
      fireEvent.change(emailInput, { target: { value: 'ada@analytical.org' } });
      fireEvent.change(msgInput, { target: { value: 'Exploring multi-agent systems.' } });
    });
    const submitBtn = within(sheet).getByRole('button', { name: /transmit direct dispatch/i });
    act(() => {
      fireEvent.click(submitBtn);
    });

    expect(dispatchedActions).toContain('handshake_wave');
    expect(within(sheet).getByText('Dispatch Prepared')).toBeDefined();

    // REF-22: Dispatch Prepared banner persists past 5000ms until user clicks "Compose Another"
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(within(sheet).getByText('Dispatch Prepared')).toBeDefined();

    act(() => {
      fireEvent.click(within(sheet).getByRole('button', { name: /compose another/i }));
    });
    expect(within(sheet).queryByText('Dispatch Prepared')).toBeNull();
    expect((within(sheet).getByPlaceholderText('Your Name / Organization') as HTMLInputElement).value).toBe('');
    expect((within(sheet).getByPlaceholderText('Corporate Email') as HTMLInputElement).value).toBe('');
    expect((within(sheet).getByPlaceholderText('Project scope or collaboration topic...') as HTMLTextAreaElement).value).toBe('');

    // Re-trigger Copy email timer right before unmount to verify active timeout cleanup
    await act(async () => {
      fireEvent.click(within(sheet).getByRole('button', { name: /copy/i }));
      await Promise.resolve();
    });
    const callsBeforeUnmount = clearTimeoutSpy.mock.calls.length;
    unmount();
    expect(clearTimeoutSpy.mock.calls.length).toBeGreaterThanOrEqual(callsBeforeUnmount + 1);

    window.removeEventListener('portfolio:scene_action', listener);
    clearTimeoutSpy.mockRestore();
    if (origClipboardDesc) {
      Object.defineProperty(navigator, 'clipboard', origClipboardDesc);
    } else {
      delete (navigator as unknown as { clipboard?: unknown }).clipboard;
    }
    vi.useRealTimers();
  });

  it('opens Hireti modal when 3D flagshipOrb triggers onSelectCaseStudyNode with "hireti"', () => {
    render(<App />);

    expect(capturedOnSelectCaseStudyNode).toBeDefined();

    // 3D scene raycast hit triggers onSelectCaseStudyNode('hireti')
    act(() => {
      capturedOnSelectCaseStudyNode!('hireti');
    });

    // Hireti modal should now be open
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeDefined();
    expect(within(dialog).getByText('Hireti (Team Sweetzerland)')).toBeDefined();
    expect(within(dialog).getByText(/Flagship AI • Team Lead & Product Strategist/i)).toBeDefined();
    expect(within(dialog).getByText(/Global Grand Champion/i)).toBeDefined();

    // Close modal
    const closeBtn = within(dialog).getByLabelText('Close modal');
    act(() => {
      fireEvent.click(closeBtn);
    });

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens Omni-Workstation modal when onSelectCaseStudyNode is triggered with "omni-workstation"', () => {
    render(<App />);

    expect(capturedOnSelectCaseStudyNode).toBeDefined();

    act(() => {
      capturedOnSelectCaseStudyNode!('omni-workstation');
    });

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeDefined();
    expect(within(dialog).getByText('Omni-Workstation — Autonomous Multi-Modal Agentic Factory')).toBeDefined();
    expect(within(dialog).getByText(/Agentic Systems • Lead Architect & Systems Designer/i)).toBeDefined();
    expect(within(dialog).getByText(/Autonomous Multi-Modal Engineering Framework/i)).toBeDefined();

    // Close via close button
    const closeBtn = within(dialog).getByLabelText('Close modal');
    act(() => {
      fireEvent.click(closeBtn);
    });

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens PressModal when 3D summit beacon callback is triggered', () => {
    render(<App />);

    expect(capturedOnSelectSummitBeacon).toBeDefined();

    act(() => {
      capturedOnSelectSummitBeacon!();
    });

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeDefined();
    expect(within(dialog).getByText(/National Press & Global Championship Verification/i)).toBeDefined();
    expect(within(dialog).getByText(/"To the Land of the Alps, we go!"/i)).toBeDefined();

    const closeBtn = within(dialog).getByLabelText('Close modal');
    act(() => {
      fireEvent.click(closeBtn);
    });

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps SlideOverInspectionSheet sticky header unclipped via overflow-clip and inner container scrollTo (never calling Element.scrollIntoView), clears CinemaTimelineHUD & bottom dock, supports 3D Peek fade, and syncs cross-act navigation', () => {
    const scrollIntoViewSpy = vi.spyOn(Element.prototype, 'scrollIntoView');
    const clearSubTargetFocus = vi.fn();
    const selectSubTarget = vi.fn();
    const getProjectedHotspots = vi.fn(() => []);
    const getActiveSubTarget = vi.fn(() => null);
    const fnCache = new Map<string | symbol, ReturnType<typeof vi.fn>>();
    activeMockController = new Proxy(
      { clearSubTargetFocus, selectSubTarget, getProjectedHotspots, getActiveSubTarget },
      {
        get(target, prop) {
          if (prop in target) return target[prop as keyof typeof target];
          if (prop === 'then') return undefined;
          let fn = fnCache.get(prop);
          if (!fn) {
            fn = vi.fn();
            fnCache.set(prop, fn);
          }
          return fn;
        },
      }
    ) as unknown as MockPortfolioEngine;

    try {
      render(<App />);

      const sheet = screen.getByTestId('slide-over-inspection-sheet');
      const timelineHud = screen.getByTestId('cinema-timeline-hud');
      expect(timelineHud.className).toContain('top-[calc(66px+env(safe-area-inset-top))]');
      expect(sheet.className).toContain('overflow-clip');
      expect(sheet.className).toContain('top-[calc(122px+env(safe-area-inset-top))]');
      expect(sheet.className).toContain('bottom-[calc(74px+env(safe-area-inset-bottom))]');
      expect(sheet.className).toContain('sm:top-[calc(132px+env(safe-area-inset-top))]');
      expect(sheet.className).toContain('sm:bottom-[calc(92px+env(safe-area-inset-bottom))]');
      expect(sheet.hasAttribute('data-peek-sheet')).toBe(true);

      const scroller = sheet.querySelector('.overflow-y-auto') as HTMLElement;
      const scrollerScrollToSpy = vi.fn();
      scroller.scrollTo = scrollerScrollToSpy;

      // Open sheet via sub-target pill and switch chapter tabs
      act(() => {
        fireEvent.click(screen.getByTestId('whisper-subtarget-optical-core'));
      });
      const scrollCallsAfterOpen = scrollerScrollToSpy.mock.calls.length;

      // Clicking another sub-target within the SAME chapter must not yank the inner drawer scroll position
      act(() => {
        fireEvent.click(screen.getByTestId('sheet-subtarget-strategy-table'));
      });
      expect(scrollerScrollToSpy.mock.calls.length).toBe(scrollCallsAfterOpen);

      // Switching chapter tab clears stale focus and scrolls drawer to Act 04
      act(() => {
        fireEvent.click(screen.getByTestId('sheet-tab-act-3'));
      });
      expect(clearSubTargetFocus).toHaveBeenCalledTimes(1);
      expect(scrollerScrollToSpy.mock.calls.length).toBe(scrollCallsAfterOpen + 1);

      // Cross-act Focus 3D Core click inside Act 05 section scrolls page to #ai-solutions so the target act is visible
      const act5Section = sheet.querySelector('[data-sheet-chapter="4"]') as HTMLElement;
      const focusCoreBtn = within(act5Section).getAllByRole('button', { name: /focus 3d core/i })[0]!;
      scrollIntoViewSpy.mockClear();
      act(() => {
        fireEvent.click(focusCoreBtn);
      });
      expect(selectSubTarget).toHaveBeenCalledWith(4, 'hireti-sweetzerland', { emitCallback: false });
      const aiSolutionsEl = document.getElementById('ai-solutions');
      expect(scrollIntoViewSpy.mock.instances).toContain(aiSolutionsEl);

      // Clicking top NavbarHUD clears active focus & resets sheet chapter override
      const navGrowthBtn = screen.getByRole('button', { name: '02. Growth' });
      act(() => {
        fireEvent.click(navGrowthBtn);
      });
      expect(clearSubTargetFocus).toHaveBeenCalledTimes(2);

      // SlideOverInspectionSheet must scroll only its inner scrollContainerRef (scrollTo), never scrollIntoView on chapter sections
      const sheetSectionScrollCalls = scrollIntoViewSpy.mock.instances.filter(
        (inst) => inst instanceof Element && inst.hasAttribute('data-sheet-chapter')
      );
      expect(sheetSectionScrollCalls).toHaveLength(0);
    } finally {
      activeMockController = null;
      scrollIntoViewSpy.mockRestore();
    }
  });

  it('releases active CameraRig focus when scrubbing CinemaTimelineHUD (keyboard & pointer) and avoids arming stale pendingNavAct when clicking the already-active chapter tab', () => {
    const clearSubTargetFocus = vi.fn();
    const selectSubTarget = vi.fn();
    const getProjectedHotspots = vi.fn(() => []);
    const getActiveSubTarget = vi.fn(() => null);
    const fnCache = new Map<string | symbol, ReturnType<typeof vi.fn>>();
    activeMockController = new Proxy(
      { clearSubTargetFocus, selectSubTarget, getProjectedHotspots, getActiveSubTarget },
      {
        get(target, prop) {
          if (prop in target) return target[prop as keyof typeof target];
          if (prop === 'then') return undefined;
          let fn = fnCache.get(prop);
          if (!fn) {
            fn = vi.fn();
            fnCache.set(prop, fn);
          }
          return fn;
        },
      }
    ) as unknown as MockPortfolioEngine;

    const origScrollHeightDesc = Object.getOwnPropertyDescriptor(document.documentElement, 'scrollHeight');
    const origInnerHeightDesc = Object.getOwnPropertyDescriptor(window, 'innerHeight');
    const origScrollYDesc = Object.getOwnPropertyDescriptor(window, 'scrollY');
    const origScrollTo = window.scrollTo;

    try {
      let currentScrollY = 0;
      Object.defineProperty(document.documentElement, 'scrollHeight', { value: 4800, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
      Object.defineProperty(window, 'scrollY', { get: () => currentScrollY, configurable: true });
      window.scrollTo = ((optsOrX: ScrollToOptions | number, y?: number) => {
        if (typeof optsOrX === 'number') {
          currentScrollY = y ?? 0;
        } else if (optsOrX && typeof optsOrX.top === 'number') {
          currentScrollY = optsOrX.top;
        }
      }) as typeof window.scrollTo;

      render(<App />);

      // Configure deterministic section offsets & rects for scroll synchronization
      const sectionIds = ['hero', 'timeline', 'vault', 'summit', 'ai-solutions', 'contact'];
      sectionIds.forEach((id, idx) => {
        const el = document.getElementById(id)!;
        Object.defineProperty(el, 'offsetTop', { value: idx * 800, configurable: true });
        el.getBoundingClientRect = () =>
          ({
            top: idx * 800 - currentScrollY,
            bottom: (idx + 1) * 800 - currentScrollY,
            height: 800,
            left: 0,
            right: 1280,
            width: 1280,
            x: 0,
            y: idx * 800 - currentScrollY,
            toJSON: () => {},
          }) as DOMRect;
      });

      const sheet = screen.getByTestId('slide-over-inspection-sheet');
      const slider = screen.getByTestId('cinema-timeline-track');
      Object.defineProperty(slider, 'getBoundingClientRect', {
        value: () => ({ left: 0, width: 400, top: 0, right: 400, bottom: 10, height: 10 }),
      });

      // 1. Focus Act 1 Optical Neural Core, then scrub via keyboard ArrowRight (stays within Act 1)
      const opticalCoreBtn = screen.getByTestId('whisper-subtarget-optical-core');
      act(() => {
        fireEvent.click(opticalCoreBtn);
      });
      expect(opticalCoreBtn.getAttribute('aria-pressed')).toBe('true');
      expect(screen.getByTestId('whisper-reset-camera-btn')).toBeDefined();

      act(() => {
        fireEvent.keyDown(slider, { key: 'ArrowRight' });
      });
      expect(clearSubTargetFocus).toHaveBeenCalledTimes(1);
      expect(opticalCoreBtn.getAttribute('aria-pressed')).toBe('false');
      expect(screen.queryByTestId('whisper-reset-camera-btn')).toBeNull();

      // 2. Re-focus Optical Neural Core, then scrub via pointerDown on timeline track
      currentScrollY = 0;
      act(() => {
        window.dispatchEvent(new Event('scroll'));
        fireEvent.click(opticalCoreBtn);
      });
      expect(opticalCoreBtn.getAttribute('aria-pressed')).toBe('true');

      act(() => {
        fireEvent.pointerDown(slider, { clientX: 20, pointerId: 1 });
        fireEvent.pointerUp(slider, { pointerId: 1 });
      });
      expect(clearSubTargetFocus).toHaveBeenCalledTimes(2);
      expect(opticalCoreBtn.getAttribute('aria-pressed')).toBe('false');
      expect(screen.queryByTestId('whisper-reset-camera-btn')).toBeNull();

      // 3. Click already-active chapter tab (01 Studio while on #hero), then immediately scroll to Act 2 (#timeline)
      // Must NOT leave a stale pendingNavAct that blocks the sheet from syncing to Act 02
      currentScrollY = 0;
      act(() => {
        window.dispatchEvent(new Event('scroll'));
        fireEvent.click(screen.getByTestId('sheet-tab-act-0'));
      });
      expect(sheet.textContent?.startsWith('Act 01 • Titanium Atelier')).toBe(true);

      currentScrollY = 800;
      act(() => {
        window.dispatchEvent(new Event('scroll'));
      });
      expect(sheet.textContent?.startsWith('Act 02 • The Academy')).toBe(true);

      // 4. Cross-act Focus 3D Core interrupted mid-flight by page wheel in Act 2 clears focus & syncs sheet to Act 02,
      //    whereas scrolling inside the sheet itself does NOT cancel pending cross-act focus
      currentScrollY = 0;
      act(() => {
        window.dispatchEvent(new Event('scroll'));
      });
      const act5Section = sheet.querySelector('[data-sheet-chapter="4"]') as HTMLElement;
      const focusCoreBtn = within(act5Section).getAllByRole('button', { name: /focus 3d core/i })[0]!;
      clearSubTargetFocus.mockClear();
      act(() => {
        fireEvent.click(focusCoreBtn);
      });
      expect(sheet.textContent?.startsWith('Act 05 • The Frontier')).toBe(true);

      // Mid-flight arrival in Act 2 (scrollY = 800) while pendingNavAct = 4
      currentScrollY = 800;
      act(() => {
        window.dispatchEvent(new Event('scroll'));
      });
      // Scrolling inside the inspection sheet must NOT interrupt the cross-act focus
      act(() => {
        fireEvent.wheel(act5Section, { deltaY: 120 });
      });
      expect(clearSubTargetFocus).not.toHaveBeenCalled();
      expect(sheet.textContent?.startsWith('Act 05 • The Frontier')).toBe(true);

      // Manual wheel on the page (outside sheet) cancels the cross-act jump and syncs back to Act 02
      act(() => {
        window.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true }));
      });
      expect(clearSubTargetFocus).toHaveBeenCalledTimes(1);
      expect(sheet.textContent?.startsWith('Act 02 • The Academy')).toBe(true);
    } finally {
      activeMockController = null;
      window.scrollTo = origScrollTo;
      if (origScrollHeightDesc) Object.defineProperty(document.documentElement, 'scrollHeight', origScrollHeightDesc);
      if (origInnerHeightDesc) Object.defineProperty(window, 'innerHeight', origInnerHeightDesc);
      if (origScrollYDesc) Object.defineProperty(window, 'scrollY', origScrollYDesc);
    }
  });

  it('keeps WhisperStageHUD corridor status mounted without layout jump and highlights active sub-target cards in SlideOverInspectionSheet', () => {
    const clearSubTargetFocus = vi.fn();
    const selectSubTarget = vi.fn();
    const getProjectedHotspots = vi.fn(() => []);
    const getActiveSubTarget = vi.fn(() => null);
    const fnCache = new Map<string | symbol, ReturnType<typeof vi.fn>>();
    activeMockController = new Proxy(
      { clearSubTargetFocus, selectSubTarget, getProjectedHotspots, getActiveSubTarget },
      {
        get(target, prop) {
          if (prop in target) return target[prop as keyof typeof target];
          if (prop === 'then') return undefined;
          let fn = fnCache.get(prop);
          if (!fn) {
            fn = vi.fn();
            fnCache.set(prop, fn);
          }
          return fn;
        },
      }
    ) as unknown as MockPortfolioEngine;

    const origScrollHeightDesc = Object.getOwnPropertyDescriptor(document.documentElement, 'scrollHeight');
    const origInnerHeightDesc = Object.getOwnPropertyDescriptor(window, 'innerHeight');
    const origScrollYDesc = Object.getOwnPropertyDescriptor(window, 'scrollY');

    try {
      let currentScrollY = 0;
      Object.defineProperty(document.documentElement, 'scrollHeight', { value: 4800, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
      Object.defineProperty(window, 'scrollY', { get: () => currentScrollY, configurable: true });

      render(<App />);

      const sectionIds = ['hero', 'timeline', 'vault', 'summit', 'ai-solutions', 'contact'];
      sectionIds.forEach((id, idx) => {
        const el = document.getElementById(id)!;
        Object.defineProperty(el, 'offsetTop', { value: idx * 800, configurable: true });
        el.getBoundingClientRect = () =>
          ({
            top: idx * 800 - currentScrollY,
            bottom: (idx + 1) * 800 - currentScrollY,
            height: 800,
            left: 0,
            right: 1280,
            width: 1280,
            x: 0,
            y: idx * 800 - currentScrollY,
            toJSON: () => {},
          }) as DOMRect;
      });

      const corridorStatus = screen.getByTestId('whisper-corridor-status');
      expect(corridorStatus).toBeDefined();
      expect(corridorStatus.className).toContain('max-h-0 opacity-0');

      currentScrollY = 400;
      act(() => {
        window.dispatchEvent(new Event('scroll'));
      });
      expect(corridorStatus.className).toContain('max-h-8 opacity-100');

      const sheet = screen.getByTestId('slide-over-inspection-sheet');
      expect(sheet.getAttribute('aria-hidden')).toBe('true');
      expect(sheet.hasAttribute('inert') || sheet.inert).toBe(true);

      currentScrollY = 0;
      act(() => {
        window.dispatchEvent(new Event('scroll'));
      });
      act(() => {
        fireEvent.click(screen.getByTestId('whisper-subtarget-optical-core'));
      });

      expect(sheet.getAttribute('aria-hidden')).toBe('false');
      expect(sheet.hasAttribute('inert')).toBe(false);
      const opticalBtn = within(sheet).getByRole('button', { name: 'Inspect Optical Nucleus' });
      expect(opticalBtn.getAttribute('data-subtarget-active')).toBe('true');

      // Verify inner drawer scroll spy highlights the scrolled-into chapter tab cleanly
      vi.useFakeTimers();
      try {
        act(() => {
          vi.advanceTimersByTime(600);
        });
        const scrollBody = sheet.querySelector('.overflow-y-auto') as HTMLElement;
        expect(scrollBody).not.toBeNull();
        scrollBody.getBoundingClientRect = () =>
          ({ top: 100, bottom: 700, height: 600, left: 700, right: 1200, width: 500, x: 700, y: 100, toJSON: () => {} }) as DOMRect;
        Array.from(scrollBody.querySelectorAll('[data-sheet-chapter]')).forEach((sec) => {
          const idx = Number(sec.getAttribute('data-sheet-chapter'));
          const topVal = idx <= 2 ? 120 - (2 - idx) * 600 : 120 + (idx - 2) * 600;
          (sec as HTMLElement).getBoundingClientRect = () =>
            ({ top: topVal, bottom: topVal + 580, height: 580, left: 700, right: 1200, width: 500, x: 700, y: topVal, toJSON: () => {} }) as DOMRect;
        });
        act(() => {
          fireEvent.scroll(scrollBody);
        });
        const activeTab03 = screen.getByTestId('sheet-tab-act-2');
        expect(activeTab03.className).toContain('font-semibold');
        // REF-17: Header badge & sub-target switcher sync with scrollSpyActIndex (Act 03)
        expect(screen.getByTestId('sheet-header-act-badge').textContent).toBe('Act 03 • The Crucible');
        const cloudAiHeaderPill = screen.getByTestId('sheet-subtarget-cloud-ai');
        expect(cloudAiHeaderPill).toBeDefined();
        act(() => {
          fireEvent.click(cloudAiHeaderPill);
        });
        expect(selectSubTarget).toHaveBeenCalledWith(2, 'cloud-ai', { emitCallback: false });
      } finally {
        vi.useRealTimers();
      }

      act(() => {
        fireEvent.click(screen.getByTestId('sheet-tab-act-4'));
      });
      const act5Section = sheet.querySelector('[data-sheet-chapter="4"]') as HTMLElement;
      const focusCoreBtn = within(act5Section).getAllByRole('button', { name: /focus 3d core/i })[0]!;
      act(() => {
        fireEvent.click(focusCoreBtn);
      });
      const highlightedCards = act5Section.querySelectorAll('[data-subtarget-active="true"]');
      expect(highlightedCards.length).toBe(1);
    } finally {
      activeMockController = null;
      if (origScrollHeightDesc) Object.defineProperty(document.documentElement, 'scrollHeight', origScrollHeightDesc);
      if (origInnerHeightDesc) Object.defineProperty(window, 'innerHeight', origInnerHeightDesc);
      if (origScrollYDesc) Object.defineProperty(window, 'scrollY', origScrollYDesc);
    }
  });

  it('closes only CaseStudyModal or PressModal on first Escape when stacked over SlideOverInspectionSheet, then closes the sheet on second Escape (REF-01)', () => {
    render(<App />);

    const sheet = screen.getByTestId('slide-over-inspection-sheet');
    act(() => {
      fireEvent.click(screen.getByTestId('whisper-open-dossier-btn'));
    });
    expect(sheet.getAttribute('data-sheet-open')).toBe('true');

    // 1. Open CaseStudyModal from Act 05 inside SlideOverInspectionSheet
    const act5Section = sheet.querySelector('[data-sheet-chapter="4"]') as HTMLElement;
    const inspectCaseStudyBtn = within(act5Section).getAllByRole('button', { name: /inspect drawer/i })[0]!;
    act(() => {
      fireEvent.click(inspectCaseStudyBtn);
    });
    expect(screen.getByRole('dialog')).toBeDefined();
    expect(sheet.getAttribute('data-sheet-open')).toBe('true');

    // First Escape closes CaseStudyModal ONLY
    act(() => {
      fireEvent.keyDown(window, { key: 'Escape' });
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(sheet.getAttribute('data-sheet-open')).toBe('true');

    // Second Escape closes SlideOverInspectionSheet
    act(() => {
      fireEvent.keyDown(window, { key: 'Escape' });
    });
    expect(sheet.getAttribute('data-sheet-open')).toBe('false');

    // 2. Repeat for PressModal via Inspect Trophy Proof in Act 04
    act(() => {
      fireEvent.click(screen.getByTestId('whisper-open-dossier-btn'));
    });
    expect(sheet.getAttribute('data-sheet-open')).toBe('true');

    const inspectTrophyBtn = within(sheet).getByRole('button', { name: /inspect trophy proof/i });
    inspectTrophyBtn.focus();
    act(() => {
      fireEvent.click(inspectTrophyBtn);
    });
    expect(screen.getByRole('dialog')).toBeDefined();

    // First Escape closes PressModal ONLY and restores focus to Inspect Trophy Proof inside the sheet
    act(() => {
      fireEvent.keyDown(window, { key: 'Escape' });
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(sheet.getAttribute('data-sheet-open')).toBe('true');
    expect(document.activeElement).toBe(inspectTrophyBtn);

    // Second Escape closes SlideOverInspectionSheet
    act(() => {
      fireEvent.keyDown(window, { key: 'Escape' });
    });
    expect(sheet.getAttribute('data-sheet-open')).toBe('false');
  });

  it('moves focus into SlideOverInspectionSheet on open and restores focus on close at 1280px and 375px including unmounted hotspot pins (REF-02)', () => {
    const origWidth = window.innerWidth;
    const origHeight = window.innerHeight;

    try {
      // 1. Desktop 1280x800: Whisper trigger -> open sheet -> Escape restores focus
      Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
      const { unmount } = render(<App />);

      const sheetDesktop = screen.getByTestId('slide-over-inspection-sheet');
      const whisperOpenDesktop = screen.getByTestId('whisper-open-dossier-btn');
      whisperOpenDesktop.focus();
      act(() => {
        fireEvent.click(whisperOpenDesktop);
      });
      expect(sheetDesktop.contains(document.activeElement)).toBe(true);

      act(() => {
        fireEvent.keyDown(window, { key: 'Escape' });
      });
      expect(sheetDesktop.getAttribute('data-sheet-open')).toBe('false');
      expect(document.activeElement).toBe(whisperOpenDesktop);
      unmount();

      // 2. Mobile 375x812: WhisperStageHUD becomes inert while open, then un-inerts & receives focus on close
      Object.defineProperty(window, 'innerWidth', { value: 375, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: 812, configurable: true });
      render(<App />);

      const sheetMobile = screen.getByTestId('slide-over-inspection-sheet');
      const whisperHudMobile = screen.getByTestId('whisper-stage-hud');
      const whisperOpenMobile = screen.getByTestId('whisper-open-dossier-btn');
      whisperOpenMobile.focus();
      act(() => {
        fireEvent.click(whisperOpenMobile);
      });
      expect(whisperHudMobile.hasAttribute('inert') || whisperHudMobile.inert).toBe(true);
      expect(sheetMobile.contains(document.activeElement)).toBe(true);

      act(() => {
        fireEvent.click(screen.getByTestId('close-inspection-sheet-btn'));
      });
      expect(whisperHudMobile.hasAttribute('inert')).toBe(false);
      expect(document.activeElement).toBe(whisperOpenMobile);

      // 3. Mobile 375x812: DiegeticHotspotLayer unmounts portrait pin while open, then remounts & restores focus on close
      const hotspotPin = screen.getByTestId('diegetic-hotspot-strategy-table');
      hotspotPin.focus();
      act(() => {
        fireEvent.click(hotspotPin);
      });
      expect(screen.queryByTestId('diegetic-hotspot-strategy-table')).toBeNull();
      expect(sheetMobile.contains(document.activeElement)).toBe(true);

      act(() => {
        fireEvent.keyDown(window, { key: 'Escape' });
      });
      const remountedPin = screen.getByTestId('diegetic-hotspot-strategy-table');
      expect(document.activeElement).toBe(remountedPin);
    } finally {
      Object.defineProperty(window, 'innerWidth', { value: origWidth, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: origHeight, configurable: true });
    }
  });

  it('renders all Act 03 credentials on the first click of "All Credentials" after Product & BA and supports subsequent filtering (REF-04)', () => {
    render(<App />);

    act(() => {
      fireEvent.click(screen.getByTestId('whisper-open-dossier-btn'));
    });
    act(() => {
      fireEvent.click(screen.getByTestId('sheet-tab-act-2'));
    });

    const sheet = screen.getByTestId('slide-over-inspection-sheet');
    const act3Section = sheet.querySelector('[data-sheet-chapter="2"]') as HTMLElement;

    // Filter to Product & BA (2 credentials)
    act(() => {
      fireEvent.click(within(act3Section).getByRole('button', { name: /product & ba/i }));
    });
    expect(act3Section.querySelectorAll('[data-subtarget-active]').length).toBe(2);

    // Single click on All Credentials must immediately render all CREDENTIALS.length (9) entries
    act(() => {
      fireEvent.click(within(act3Section).getByRole('button', { name: /all credentials/i }));
    });
    expect(act3Section.querySelectorAll('[data-subtarget-active]').length).toBe(CREDENTIALS.length);
    for (const cred of CREDENTIALS) {
      expect(within(act3Section).getByText(cred.title)).toBeDefined();
    }
    expect(screen.getByTestId('sheet-subtarget-cloud-ai').getAttribute('aria-pressed')).toBe('false');

    // Subsequent click on Cloud & AI subtarget still filters cleanly to 3 Cloud & AI entries
    act(() => {
      fireEvent.click(screen.getByTestId('sheet-subtarget-cloud-ai'));
    });
    expect(act3Section.querySelectorAll('[data-subtarget-active]').length).toBe(3);
    expect(screen.getByTestId('sheet-subtarget-cloud-ai').getAttribute('aria-pressed')).toBe('true');
  });

  it('uses instant scroll on initial open and long jumps, smooth scroll on short tab hops, and resets scroll-spy on reopen (REF-06)', () => {
    const origScrollHeightDesc = Object.getOwnPropertyDescriptor(document.documentElement, 'scrollHeight');
    const origInnerHeightDesc = Object.getOwnPropertyDescriptor(window, 'innerHeight');
    const origScrollYDesc = Object.getOwnPropertyDescriptor(window, 'scrollY');

    try {
      let currentScrollY = 4000;
      Object.defineProperty(document.documentElement, 'scrollHeight', { value: 4800, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
      Object.defineProperty(window, 'scrollY', { get: () => currentScrollY, configurable: true });

      render(<App />);

      const sheet = screen.getByTestId('slide-over-inspection-sheet');
      const scroller = sheet.querySelector('.overflow-y-auto') as HTMLElement;
      expect(scroller).not.toBeNull();

      let currentScrollTop = 0;
      Object.defineProperty(scroller, 'clientHeight', { value: 600, configurable: true });
      Object.defineProperty(scroller, 'scrollTop', {
        get: () => currentScrollTop,
        set: (val: number) => {
          currentScrollTop = val;
        },
        configurable: true,
      });
      scroller.getBoundingClientRect = () =>
        ({ top: 100, bottom: 700, height: 600, left: 20, right: 355, width: 335, x: 20, y: 100, toJSON: () => {} }) as DOMRect;

      Array.from(scroller.querySelectorAll('[data-sheet-chapter]')).forEach((sec) => {
        const idx = Number(sec.getAttribute('data-sheet-chapter'));
        (sec as HTMLElement).getBoundingClientRect = () => {
          const baseTop = 116 + idx * 700 - currentScrollTop;
          return {
            top: baseTop,
            bottom: baseTop + 680,
            height: 680,
            left: 20,
            right: 355,
            width: 335,
            x: 20,
            y: baseTop,
            toJSON: () => {},
          } as DOMRect;
        };
      });

      const scrollToSpy = vi.fn((opts?: ScrollToOptions | number) => {
        if (opts && typeof opts === 'object' && typeof opts.top === 'number') {
          currentScrollTop = opts.top;
        }
      });
      scroller.scrollTo = scrollToSpy as unknown as typeof scroller.scrollTo;

      // 1. Initial open directly on Act 06 (chapter 5) -> instant scroll
      act(() => {
        window.dispatchEvent(new Event('scroll'));
      });
      act(() => {
        fireEvent.click(screen.getByTestId('whisper-open-dossier-btn'));
      });
      expect(scrollToSpy).toHaveBeenCalledTimes(1);
      expect(scrollToSpy.mock.calls[0]?.[0]).toMatchObject({ behavior: 'instant' });
      expect(currentScrollTop).toBeGreaterThan(3000);

      // 2. Short interactive hop while open (Act 06 -> Act 05, distance 700px <= 1400px) -> smooth scroll
      act(() => {
        fireEvent.click(screen.getByTestId('sheet-tab-act-4'));
      });
      expect(scrollToSpy).toHaveBeenCalledTimes(2);
      expect(scrollToSpy.mock.calls[1]?.[0]).toMatchObject({ behavior: 'smooth' });

      // 3. Long interactive jump while open (Act 05 -> Act 01, distance 2800px > 1400px) -> instant scroll
      act(() => {
        fireEvent.click(screen.getByTestId('sheet-tab-act-0'));
      });
      expect(scrollToSpy).toHaveBeenCalledTimes(3);
      expect(scrollToSpy.mock.calls[2]?.[0]).toMatchObject({ behavior: 'instant' });

      // 4. Simulate scroll-spy highlighting Act 03, then close & reopen on Act 01 -> scrollSpyActIndex must reset
      act(() => {
        scroller.dispatchEvent(new Event('scrollend'));
      });
      currentScrollTop = 1400;
      act(() => {
        fireEvent.scroll(scroller);
      });
      expect(screen.getByTestId('sheet-tab-act-2').getAttribute('aria-pressed')).toBe('true');

      currentScrollY = 0;
      act(() => {
        window.dispatchEvent(new Event('scroll'));
      });
      act(() => {
        fireEvent.click(screen.getByTestId('close-inspection-sheet-btn'));
      });
      act(() => {
        fireEvent.click(screen.getByTestId('whisper-open-dossier-btn'));
      });
      expect(screen.getByTestId('sheet-tab-act-0').getAttribute('aria-pressed')).toBe('true');
      expect(screen.getByTestId('sheet-tab-act-2').getAttribute('aria-pressed')).toBe('false');
    } finally {
      if (origScrollHeightDesc) Object.defineProperty(document.documentElement, 'scrollHeight', origScrollHeightDesc);
      if (origInnerHeightDesc) Object.defineProperty(window, 'innerHeight', origInnerHeightDesc);
      if (origScrollYDesc) Object.defineProperty(window, 'scrollY', origScrollYDesc);
    }
  });

  it('syncs document.documentElement.dataset.reducedMotion and suppresses HUD motion classes when toggling Reduce 3D Motion (REF-15)', () => {
    const { container, unmount } = render(<App />);

    expect(document.documentElement.dataset.reducedMotion).toBe('false');
    expect(container.querySelector('.hotspot-pulse-ring')).not.toBeNull();
    expect(container.querySelector('.cinema-reveal')).not.toBeNull();

    const motionBtn = screen.getByRole('button', { name: 'Reduce 3D Motion' });
    act(() => {
      fireEvent.click(motionBtn);
    });

    expect(document.documentElement.dataset.reducedMotion).toBe('true');
    expect(container.querySelector('.hotspot-pulse-ring')).toBeNull();
    expect(container.querySelector('.cinema-reveal')).toBeNull();
    expect(container.querySelector('.animate-pulse')).toBeNull();

    unmount();
    expect(document.documentElement.dataset.reducedMotion).toBeUndefined();
  });

  it('scrolls back to the active chapter and resets scroll-spy header badge when clicking a tab matching activeActIndex after manual scroll-spy (REF-17)', () => {
    const origScrollHeightDesc = Object.getOwnPropertyDescriptor(document.documentElement, 'scrollHeight');
    const origInnerHeightDesc = Object.getOwnPropertyDescriptor(window, 'innerHeight');
    const origScrollYDesc = Object.getOwnPropertyDescriptor(window, 'scrollY');
    const origScrollTo = window.scrollTo;

    try {
      let currentScrollY = 0;
      Object.defineProperty(document.documentElement, 'scrollHeight', { value: 4800, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
      Object.defineProperty(window, 'scrollY', { get: () => currentScrollY, configurable: true });
      window.scrollTo = ((optsOrX: ScrollToOptions | number, y?: number) => {
        if (typeof optsOrX === 'number') {
          currentScrollY = y ?? 0;
        } else if (optsOrX && typeof optsOrX.top === 'number') {
          currentScrollY = optsOrX.top;
        }
      }) as typeof window.scrollTo;

      render(<App />);

      const sheet = screen.getByTestId('slide-over-inspection-sheet');
      const scroller = sheet.querySelector('.overflow-y-auto') as HTMLElement;
      expect(scroller).not.toBeNull();

      let currentScrollTop = 0;
      Object.defineProperty(scroller, 'clientHeight', { value: 600, configurable: true });
      Object.defineProperty(scroller, 'scrollTop', {
        get: () => currentScrollTop,
        set: (val: number) => {
          currentScrollTop = val;
        },
        configurable: true,
      });
      scroller.getBoundingClientRect = () =>
        ({ top: 100, bottom: 700, height: 600, left: 20, right: 355, width: 335, x: 20, y: 100, toJSON: () => {} }) as DOMRect;

      Array.from(scroller.querySelectorAll('[data-sheet-chapter]')).forEach((sec) => {
        const idx = Number(sec.getAttribute('data-sheet-chapter'));
        (sec as HTMLElement).getBoundingClientRect = () => {
          const baseTop = 116 + idx * 700 - currentScrollTop;
          return {
            top: baseTop,
            bottom: baseTop + 680,
            height: 680,
            left: 20,
            right: 355,
            width: 335,
            x: 20,
            y: baseTop,
            toJSON: () => {},
          } as DOMRect;
        };
      });

      const scrollToSpy = vi.fn((opts?: ScrollToOptions | number) => {
        if (opts && typeof opts === 'object' && typeof opts.top === 'number') {
          currentScrollTop = opts.top;
        }
      });
      scroller.scrollTo = scrollToSpy as unknown as typeof scroller.scrollTo;

      // Open sheet while page is on Act 01 (activeActIndex === 0)
      act(() => {
        fireEvent.click(screen.getByTestId('whisper-open-dossier-btn'));
      });
      expect(screen.getByTestId('sheet-header-act-badge').textContent).toBe('Act 01 • Titanium Atelier');

      // Clear programmatic scroll guard and manually scroll inner container to Chapter 04
      act(() => {
        scroller.dispatchEvent(new Event('scrollend'));
      });
      currentScrollTop = 2100;
      act(() => {
        fireEvent.scroll(scroller);
      });
      expect(screen.getByTestId('sheet-header-act-badge').textContent).toBe('Act 04 • The Alpine Summit');
      expect(screen.getByTestId('sheet-tab-act-3').getAttribute('aria-pressed')).toBe('true');

      // Click tab 01 (which matches activeActIndex === 0) -> must scroll back & reset badge to Act 01
      const callsBeforeTab0 = scrollToSpy.mock.calls.length;
      act(() => {
        fireEvent.click(screen.getByTestId('sheet-tab-act-0'));
      });
      expect(scrollToSpy.mock.calls.length).toBe(callsBeforeTab0 + 1);
      expect(currentScrollTop).toBeLessThan(100);
      expect(screen.getByTestId('sheet-header-act-badge').textContent).toBe('Act 01 • Titanium Atelier');
      expect(screen.getByTestId('sheet-tab-act-0').getAttribute('aria-pressed')).toBe('true');
      expect(screen.getByTestId('sheet-tab-act-3').getAttribute('aria-pressed')).toBe('false');
    } finally {
      window.scrollTo = origScrollTo;
      if (origScrollHeightDesc) Object.defineProperty(document.documentElement, 'scrollHeight', origScrollHeightDesc);
      if (origInnerHeightDesc) Object.defineProperty(window, 'innerHeight', origInnerHeightDesc);
      if (origScrollYDesc) Object.defineProperty(window, 'scrollY', origScrollYDesc);
    }
  });

  it('provides WCAG h1 and Skip Link and avoids double audio on Act 06 Initiate Dispatch', () => {
    const triggerSceneActionSpy = vi.fn();
    const selectSubTargetSpy = vi.fn();
    activeMockController = {
      triggerSceneAction: triggerSceneActionSpy,
      selectSubTarget: selectSubTargetSpy,
      getActiveSubTarget: () => null,
      clearSubTargetFocus: vi.fn(),
      updateScroll: vi.fn(),
      setReducedMotion: vi.fn(),
      setSheetOpen: vi.fn(),
      isEngineExplodedState: () => false,
      isFrontierStrataExplodedState: () => false,
      toggleAudio: () => true,
      isAudioEnabled: () => false,
      getCameraFov: () => 46,
      getCompanionActionState: () => 'idle',
      getProjectedHotspots: () => [],
    } as unknown as MockPortfolioEngine;

    const origScrollHeightDesc = Object.getOwnPropertyDescriptor(document.documentElement, 'scrollHeight');
    const origInnerHeightDesc = Object.getOwnPropertyDescriptor(window, 'innerHeight');
    const origScrollYDesc = Object.getOwnPropertyDescriptor(window, 'scrollY');
    try {
      Object.defineProperty(document.documentElement, 'scrollHeight', { value: 4800, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
      Object.defineProperty(window, 'scrollY', { value: 4000, configurable: true });

      render(<App />);
      const skipLink = screen.getByRole('link', { name: /skip to active chapter narrative/i });
      expect(skipLink.getAttribute('href')).toBe('#whisper-narrative');
      const h1 = screen.getByRole('heading', { level: 1 });
      expect(h1.textContent).toContain('Zachary');

      act(() => {
        window.dispatchEvent(new Event('scroll'));
      });
      act(() => {
        fireEvent.click(screen.getByTestId('trigger-3d-gesture-btn'));
      });

      expect(triggerSceneActionSpy).toHaveBeenCalledWith('cosmic_pulse', { section: 'contact' });
      expect(selectSubTargetSpy).toHaveBeenCalledWith(5, 'direct-dispatch', {
        emitCallback: false,
        silent: true,
      });
    } finally {
      activeMockController = null;
      if (origScrollHeightDesc) Object.defineProperty(document.documentElement, 'scrollHeight', origScrollHeightDesc);
      if (origInnerHeightDesc) Object.defineProperty(window, 'innerHeight', origInnerHeightDesc);
      if (origScrollYDesc) Object.defineProperty(window, 'scrollY', origScrollYDesc);
    }
  });
});

