import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { WhisperStageHUD } from '../components/WhisperStageHUD';
import { DiegeticHotspotLayer } from '../components/DiegeticHotspotLayer';
import { SpatialStageControlDock } from '../components/SpatialStageControlDock';
import { SlideOverInspectionSheet } from '../components/SlideOverInspectionSheet';
import { MagneticCursor } from '../components/MagneticCursor';

describe('M3 HUD Components (R1.1, R1.2, R1.5, R1.6, R1.7)', () => {
  describe('WhisperStageHUD (R1.1)', () => {
    const origWidth = window.innerWidth;
    const origHeight = window.innerHeight;

    afterEach(() => {
      Object.defineProperty(window, 'innerWidth', { value: origWidth, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: origHeight, configurable: true });
    });

    it('renders companionActionState pill with default idle and active intro/usher states', () => {
      const { rerender } = render(
        <WhisperStageHUD
          activeSection="hero"
          activeSubTargetId={null}
          isSheetOpen={false}
          onSelectSubTarget={vi.fn()}
          onToggleSheet={vi.fn()}
          onClearFocus={vi.fn()}
        />
      );

      const pill = screen.getByTestId('whisper-companion-state');
      expect(pill.getAttribute('data-companion-state')).toBe('idle');
      expect(pill.textContent).toContain('Idle');

      rerender(
        <WhisperStageHUD
          activeSection="hero"
          activeSubTargetId="strategy-table"
          isSheetOpen={true}
          companionActionState="usher"
          onSelectSubTarget={vi.fn()}
          onToggleSheet={vi.fn()}
          onClearFocus={vi.fn()}
        />
      );

      expect(pill.getAttribute('data-companion-state')).toBe('usher');
      expect(pill.textContent).toContain('Usher');

      const hud = screen.getByTestId('whisper-stage-hud');
      expect(hud.className).toContain('max-lg:opacity-0');
      expect(hud.className).toContain('max-lg:invisible');
      expect(hud.className).toContain('lg:max-w-md');

      const dossierBtn = screen.getByTestId('whisper-open-dossier-btn');
      expect(dossierBtn.className).toContain('min-h-[36px]');

      const subTargetBtn = screen.getByTestId('whisper-subtarget-strategy-table');
      expect(subTargetBtn.className).toContain('before:-inset-y-2');
      expect(subTargetBtn.className).toContain('before:-inset-y-1.5');
      expect(subTargetBtn.className).toContain('py-0.5');

      const resetBtn = screen.getByTestId('whisper-reset-camera-btn');
      expect(resetBtn.className).toContain('before:-inset-y-2');
    });

    it('disables child pointer-events and sets inert/aria-hidden when isSheetOpen on <1024px viewports, while staying interactive on >=1024px', () => {
      Object.defineProperty(window, 'innerWidth', { value: 768, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: 1024, configurable: true });

      render(
        <WhisperStageHUD
          activeSection="hero"
          activeSubTargetId="strategy-table"
          isSheetOpen={true}
          onSelectSubTarget={vi.fn()}
          onToggleSheet={vi.fn()}
          onClearFocus={vi.fn()}
        />
      );

      const hud = screen.getByTestId('whisper-stage-hud') as HTMLElement;
      expect(hud.getAttribute('aria-hidden')).toBe('true');
      expect(hud.hasAttribute('inert') || hud.inert).toBe(true);
      const childShell = hud.querySelector(':scope > div:nth-child(2)') as HTMLElement;
      expect(childShell.className).toContain('max-lg:pointer-events-none');
      expect(childShell.className).toContain('lg:pointer-events-auto');
      expect(childShell.className.split(/\s+/)).not.toContain('pointer-events-auto');

      // Resizing to desktop (>= 1024px) keeps HUD interactive/visible even with sheet open
      act(() => {
        Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
        window.dispatchEvent(new Event('resize'));
      });
      expect(hud.getAttribute('aria-hidden')).toBeNull();
      expect(hud.hasAttribute('inert')).toBe(false);
    });
  });

  describe('DiegeticHotspotLayer (R1.2)', () => {
    const origWidth = window.innerWidth;
    const origHeight = window.innerHeight;

    afterEach(() => {
      Object.defineProperty(window, 'innerWidth', { value: origWidth, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: origHeight, configurable: true });
    });

    it('uses 44px w-11 h-11 hitboxes, applies portrait Y clamping when controller is null, and flips mobile labels left above 48%', () => {
      Object.defineProperty(window, 'innerWidth', { value: 375, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: 812, configurable: true });

      render(
        <DiegeticHotspotLayer
          activeSection="hero"
          activeSubTargetId={null}
          controller={null}
          onSelectSubTarget={vi.fn()}
        />
      );

      // Fallback position #2 has x: 52, y: 32 (> 48% on mobile -> openLeft)
      const opticalHotspot = screen.getByTestId('diegetic-hotspot-optical-core');
      expect(opticalHotspot.className).toContain('w-11');
      expect(opticalHotspot.className).toContain('h-11');
      const labelSpan = opticalHotspot.querySelector(':scope > span.pointer-events-none');
      expect(labelSpan?.className).toContain('right-[calc(50%+18px)]');
      expect(labelSpan?.className).toContain('max-w-[min(42vw,180px)]');

      // Fallback position #1 has x: 34, y: 42 (<= 48% on mobile -> openRight)
      const strategyHotspot = screen.getByTestId('diegetic-hotspot-strategy-table');
      const strategyLabel = strategyHotspot.querySelector(':scope > span.pointer-events-none');
      expect(strategyLabel?.className).toContain('left-[calc(50%+18px)]');
    });

    it('tightens openLeft on 640-767px viewports, enforces >=14% top clearance, and clamps desktop bottom dock zone', () => {
      Object.defineProperty(window, 'innerWidth', { value: 640, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: 900, configurable: true });

      const mockController = {
        getCamera: () => ({ aspect: 1440 / 900 }),
        getProjectedHotspots: () => [
          {
            id: 'strategy-table',
            actIndex: 0,
            label: 'Top Edge Pin',
            badge: 'CORE',
            accentColor: '#d4b483',
            xPercent: 62,
            yPercent: 0,
            visible: true,
          },
          {
            id: 'optical-core',
            actIndex: 0,
            label: 'Bottom Dock Pin',
            badge: 'DOCK',
            accentColor: '#d4b483',
            xPercent: 70,
            yPercent: 95,
            visible: true,
          },
          {
            id: 'executive-brief',
            actIndex: 0,
            label: 'Bottom Whisper Pin',
            badge: 'HUD',
            accentColor: '#d4b483',
            xPercent: 30,
            yPercent: 85,
            visible: true,
          },
        ],
      } as unknown as Parameters<typeof DiegeticHotspotLayer>[0]['controller'];

      render(
        <DiegeticHotspotLayer
          activeSection="hero"
          activeSubTargetId={null}
          controller={mockController}
          onSelectSubTarget={vi.fn()}
        />
      );

      // At 640px width, xPercent=62 flips left so the 260px pill never overflows the right edge
      const topPin = screen.getByTestId('diegetic-hotspot-strategy-table');
      expect(topPin.style.top).toBe('14%');
      const topLabel = topPin.querySelector(':scope > span.pointer-events-none');
      expect(topLabel?.className).toContain('right-[calc(50%+18px)]');

      // Right-bottom dock zone pin clamped safely above SpatialStageControlDock
      const dockPin = screen.getByTestId('diegetic-hotspot-optical-core');
      expect(parseFloat(dockPin.style.top)).toBeLessThanOrEqual(74);

      // Left-bottom WhisperHUD zone pin clamped safely at <= 62%
      const whisperPin = screen.getByTestId('diegetic-hotspot-executive-brief');
      expect(parseFloat(whisperPin.style.top)).toBeLessThanOrEqual(62);

      // Widening to 768px keeps xPercent=62 opening right
      act(() => {
        Object.defineProperty(window, 'innerWidth', { value: 768, configurable: true });
        window.dispatchEvent(new Event('resize'));
      });
      expect(topLabel?.className).toContain('left-[calc(50%+18px)]');
    });
  });

  describe('SpatialStageControlDock (R1.6)', () => {
    it('positions dock at sm:bottom-6 with >= 42px/44px accessible button heights', () => {
      render(<SpatialStageControlDock activeSection="hero" />);

      const dock = screen.getByTestId('spatial-stage-control-dock');
      expect(dock.className).toContain('sm:bottom-6');
      expect(screen.getByTestId('peek-stage-toggle').className).toContain('min-h-[42px]');
      expect(screen.getByTestId('peek-stage-toggle').className).toContain('sm:min-h-[44px]');
      expect(screen.getByTestId('trigger-3d-gesture-btn').className).toContain('min-h-[42px]');
      expect(screen.getByTestId('trigger-3d-gesture-btn').className).toContain('sm:min-h-[44px]');
    });
  });

  describe('SlideOverInspectionSheet (R1.5)', () => {
    it('uses semantic buttons for Act 02 timeline cards, aria-pressed on tabs/pills, and inline validation errors on Direct Dispatch', () => {
      render(
        <SlideOverInspectionSheet
          isOpen={true}
          activeActIndex={1}
          activeSubTargetId="vol-4"
          onClose={vi.fn()}
          onSelectAct={vi.fn()}
          onSelectSubTarget={vi.fn()}
          onSelectCaseStudy={vi.fn()}
          onInspectPressModal={vi.fn()}
        />
      );

      const sheet = screen.getByTestId('slide-over-inspection-sheet');
      expect(sheet.querySelectorAll('[role="button"]').length).toBe(0);

      const act2Section = sheet.querySelector('[data-sheet-chapter="1"]')!;
      const cardButtons = act2Section.querySelectorAll('button[type="button"]');
      expect(cardButtons.length).toBeGreaterThan(0);
      expect(cardButtons[0]?.getAttribute('aria-pressed')).toBe('true');

      const tabAct1 = screen.getByTestId('sheet-tab-act-1');
      expect(tabAct1.getAttribute('aria-pressed')).toBe('true');

      const closeBtn = screen.getByTestId('close-inspection-sheet-btn');
      expect(closeBtn.className).toContain('w-10');
      expect(closeBtn.className).toContain('h-10');

      // Direct Dispatch invalid submission shows accessible inline role="alert" messages
      const submitBtn = screen.getByRole('button', { name: /transmit direct dispatch/i });
      fireEvent.click(submitBtn);

      const alerts = screen.getAllByRole('alert');
      expect(alerts.length).toBe(3);
      expect(screen.getByPlaceholderText('Your Name / Organization').getAttribute('aria-invalid')).toBe('true');

      // Invalid email format
      fireEvent.change(screen.getByPlaceholderText('Your Name / Organization'), {
        target: { value: 'Zachary Tester' },
      });
      fireEvent.change(screen.getByPlaceholderText('Corporate Email'), {
        target: { value: 'invalid-email' },
      });
      fireEvent.change(screen.getByPlaceholderText('Project scope or collaboration topic...'), {
        target: { value: 'AI Architecture' },
      });
      fireEvent.click(submitBtn);
      expect(screen.getByRole('alert').textContent).toMatch(/valid email/i);
    });
  });

  describe('MagneticCursor (R1.7)', () => {
    const origMatchMedia = window.matchMedia;
    const origRaf = window.requestAnimationFrame;
    const origCancelRaf = window.cancelAnimationFrame;

    beforeEach(() => {
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        value: (query: string) => ({
          matches: query.includes('hover: hover'),
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        }),
      });
    });

    afterEach(() => {
      Object.defineProperty(window, 'matchMedia', { writable: true, value: origMatchMedia });
      window.requestAnimationFrame = origRaf;
      window.cancelAnimationFrame = origCancelRaf;
    });

    it('mounts at z-[60], pauses rAF when converged, and renders non-clipping capsule for long cursorText', () => {
      let nextRafId = 1;
      const queuedCallbacks: FrameRequestCallback[] = [];
      const rafSpy = vi.fn((cb: FrameRequestCallback) => {
        queuedCallbacks.push(cb);
        return nextRafId++;
      });
      window.requestAnimationFrame = rafSpy as typeof window.requestAnimationFrame;
      window.cancelAnimationFrame = vi.fn();

      const { container } = render(
        <div>
          <button type="button" data-cursor="EXPLODE STRATA">
            Explode
          </button>
          <MagneticCursor />
        </div>
      );

      // Should NOT spin rAF while invisible prior to mousemove
      expect(rafSpy).toHaveBeenCalledTimes(0);

      const triggerBtn = screen.getByRole('button', { name: 'Explode' });
      act(() => {
        fireEvent.mouseMove(triggerBtn, { clientX: 160, clientY: 240 });
      });

      const overlay = container.querySelector('.z-\\[60\\]');
      expect(overlay).not.toBeNull();
      const label = screen.getByText('EXPLODE STRATA');
      expect(label.className).toContain('whitespace-nowrap');
      expect(label.parentElement?.className).toContain('w-auto');
      expect(label.parentElement?.className).toContain('px-3');

      // Run queued rAF callback: since ring snapped to mousePos on first move, it converges and pauses (no new rAF scheduled)
      const callCountAfterMove = rafSpy.mock.calls.length;
      expect(callCountAfterMove).toBe(1);
      act(() => {
        queuedCallbacks.shift()?.(16);
      });
      expect(rafSpy).toHaveBeenCalledTimes(callCountAfterMove);
    });

    it('handles non-Element mousemove targets (Text node / Document), honors OS prefers-reduced-motion fallback, and resets visibility on cleanup', () => {
      const rafSpy = vi.fn(() => 1);
      window.requestAnimationFrame = rafSpy as typeof window.requestAnimationFrame;
      window.cancelAnimationFrame = vi.fn();

      const { rerender, container } = render(
        <div>
          <button type="button" data-cursor="TEXT NODE">
            TextTarget
          </button>
          <MagneticCursor isReducedMotion={false} />
        </div>
      );

      const triggerBtn = screen.getByRole('button', { name: 'TextTarget' });
      const textNode = triggerBtn.firstChild!;
      expect(textNode.nodeType).toBe(Node.TEXT_NODE);

      expect(() => {
        act(() => {
          textNode.dispatchEvent(new MouseEvent('mousemove', { clientX: 80, clientY: 90, bubbles: true }));
          document.dispatchEvent(new MouseEvent('mousemove', { clientX: 100, clientY: 110, bubbles: true }));
        });
      }).not.toThrow();

      // Toggling isReducedMotion true -> false cleans up and resets visibility
      rerender(
        <div>
          <button type="button" data-cursor="TEXT NODE">
            TextTarget
          </button>
          <MagneticCursor isReducedMotion={true} />
        </div>
      );
      expect(container.querySelector('.z-\\[60\\]')).toBeNull();

      rerender(
        <div>
          <button type="button" data-cursor="TEXT NODE">
            TextTarget
          </button>
          <MagneticCursor isReducedMotion={false} />
        </div>
      );
      // Remains hidden until next mousemove (isVisible reset in cleanup)
      expect(container.querySelector('.z-\\[60\\]')).toBeNull();

      act(() => {
        fireEvent.mouseMove(triggerBtn, { clientX: 220, clientY: 260 });
      });
      expect(container.querySelector('.z-\\[60\\]')).not.toBeNull();
      expect(screen.getByText('TEXT NODE')).toBeDefined();

      // OS prefers-reduced-motion fallback disables standalone MagneticCursor even without isReducedMotion prop
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        value: (query: string) => ({
          matches: query.includes('hover: hover') || query.includes('prefers-reduced-motion'),
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        }),
      });
      const rafBeforeOsReduced = rafSpy.mock.calls.length;
      const standalone = render(<MagneticCursor />);
      act(() => {
        fireEvent.mouseMove(document, { clientX: 120, clientY: 140 });
      });
      expect(standalone.container.innerHTML).toBe('');
      expect(rafSpy.mock.calls.length).toBe(rafBeforeOsReduced);
    });
  });
});
