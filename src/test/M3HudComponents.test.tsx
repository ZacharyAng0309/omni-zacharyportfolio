import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { WhisperStageHUD } from '../components/WhisperStageHUD';
import { DiegeticHotspotLayer } from '../components/DiegeticHotspotLayer';
import { SpatialStageControlDock } from '../components/SpatialStageControlDock';
import { SlideOverInspectionSheet } from '../components/SlideOverInspectionSheet';
import { MagneticCursor } from '../components/MagneticCursor';
import { CREDENTIALS } from '../data/credentials';
import { getInspectionSheetBounds } from '../utils/inspectionSheetBounds';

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
      expect(hud.className).toContain('bottom-[calc(76px+env(safe-area-inset-bottom))]');
      expect(hud.className).toContain('sm:bottom-[calc(92px+env(safe-area-inset-bottom))]');
      expect(hud.className).toContain('lg:bottom-[max(2rem,env(safe-area-inset-bottom))]');
      expect(hud.className.split(/\s+/)).not.toContain('sm:bottom-8');

      const pillGroup = screen.getByRole('group', { name: '3D Scene Sub-Target Switcher' });
      expect(pillGroup.className).toContain('flex-nowrap');
      expect(pillGroup.className).toContain('sm:flex-wrap');
      expect(pillGroup.className).toContain('overflow-x-auto');

      const dossierBtn = screen.getByTestId('whisper-open-dossier-btn');
      expect(dossierBtn.className).toContain('min-h-[36px]');
      expect(dossierBtn.className).toContain('max-lg:pointer-events-none');
      expect(dossierBtn.className).toContain('lg:pointer-events-auto');

      const subTargetBtn = screen.getByTestId('whisper-subtarget-strategy-table');
      expect(subTargetBtn.className).toContain('before:-inset-y-2');
      expect(subTargetBtn.className).toContain('before:-inset-y-1.5');
      expect(subTargetBtn.className).toContain('py-0.5');
      expect(subTargetBtn.className).toContain('snap-start');
      expect(subTargetBtn.className).toContain('max-lg:pointer-events-none');
      expect(subTargetBtn.className).toContain('lg:pointer-events-auto');

      const resetBtn = screen.getByTestId('whisper-reset-camera-btn');
      expect(resetBtn.className).toContain('before:-inset-y-2');
      expect(resetBtn.className).toContain('max-lg:pointer-events-none');
      expect(resetBtn.className).toContain('lg:pointer-events-auto');
    });

    it('keeps inner WhisperStageHUD shell pointer-events-none unconditionally and puts pointer-events-auto strictly on interactive buttons (REF-22)', () => {
      Object.defineProperty(window, 'innerWidth', { value: 768, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: 1024, configurable: true });

      const { rerender } = render(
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
      expect(childShell.className.split(/\s+/)).toContain('pointer-events-none');
      expect(childShell.className).not.toContain('pointer-events-auto');
      expect(childShell.className).not.toContain('lg:pointer-events-auto');

      const resetBtn = screen.getByTestId('whisper-reset-camera-btn');
      const subTargetBtn = screen.getByTestId('whisper-subtarget-strategy-table');
      const dossierBtn = screen.getByTestId('whisper-open-dossier-btn');
      for (const btn of [resetBtn, subTargetBtn, dossierBtn]) {
        expect(btn.className).toContain('max-lg:pointer-events-none');
        expect(btn.className).toContain('lg:pointer-events-auto');
      }

      // Resizing to desktop (>= 1024px) keeps HUD visible while inner shell stays pointer-events-none
      act(() => {
        Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
        window.dispatchEvent(new Event('resize'));
      });
      expect(hud.getAttribute('aria-hidden')).toBeNull();
      expect(hud.hasAttribute('inert')).toBe(false);
      expect(childShell.className.split(/\s+/)).toContain('pointer-events-none');

      // Closing sheet sets pointer-events-auto directly on the 3 button sets while keeping childShell pointer-events-none
      rerender(
        <WhisperStageHUD
          activeSection="hero"
          activeSubTargetId="strategy-table"
          isSheetOpen={false}
          onSelectSubTarget={vi.fn()}
          onToggleSheet={vi.fn()}
          onClearFocus={vi.fn()}
        />
      );
      expect(childShell.className.split(/\s+/)).toContain('pointer-events-none');
      expect(childShell.className).not.toContain('pointer-events-auto');
      for (const btn of [resetBtn, subTargetBtn, dossierBtn]) {
        expect(btn.className.split(/\s+/)).toContain('pointer-events-auto');
      }
    });

    it('suppresses cinema-reveal* and animate-pulse classes when isReducedMotion is true (REF-15)', () => {
      const { container, rerender } = render(
        <WhisperStageHUD
          activeSection="hero"
          scrollProgress={0.12}
          activeSubTargetId={null}
          isSheetOpen={false}
          isReducedMotion={false}
          companionActionState="usher"
          onSelectSubTarget={vi.fn()}
          onToggleSheet={vi.fn()}
          onClearFocus={vi.fn()}
        />
      );
      expect(container.querySelector('.cinema-reveal')).not.toBeNull();
      expect(container.querySelector('.cinema-reveal-delay-1')).not.toBeNull();
      expect(container.querySelector('.cinema-reveal-delay-2')).not.toBeNull();
      expect(container.querySelector('.animate-pulse')).not.toBeNull();

      rerender(
        <WhisperStageHUD
          activeSection="hero"
          scrollProgress={0.12}
          activeSubTargetId={null}
          isSheetOpen={false}
          isReducedMotion={true}
          companionActionState="usher"
          onSelectSubTarget={vi.fn()}
          onToggleSheet={vi.fn()}
          onClearFocus={vi.fn()}
        />
      );
      expect(container.querySelector('.cinema-reveal')).toBeNull();
      expect(container.querySelector('.cinema-reveal-delay-1')).toBeNull();
      expect(container.querySelector('.cinema-reveal-delay-2')).toBeNull();
      expect(container.querySelector('.animate-pulse')).toBeNull();
    });
  });

  describe('DiegeticHotspotLayer (R1.2)', () => {
    const origWidth = window.innerWidth;
    const origHeight = window.innerHeight;

    afterEach(() => {
      Object.defineProperty(window, 'innerWidth', { value: origWidth, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: origHeight, configurable: true });
    });

    it('uses 44px w-11 h-11 hitboxes, clamps non-truncating mobile labels inside viewport edges, and flips mobile labels left above 48% (REF-23)', () => {
      Object.defineProperty(window, 'innerWidth', { value: 375, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: 812, configurable: true });

      const { rerender } = render(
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
      const labelSpan = opticalHotspot.querySelector(':scope > span.pointer-events-none') as HTMLElement;
      expect(labelSpan.className).toContain('right-[calc(50%+18px)]');
      expect(labelSpan.className).toContain('whitespace-normal');
      expect(labelSpan.className).toContain('sm:whitespace-nowrap');
      expect(labelSpan.className).toContain('rounded-2xl');
      expect(labelSpan.className).toContain('sm:rounded-full');
      expect(labelSpan.className).toContain('group-hover:max-w-[var(--hotspot-label-max,240px)]');
      const labelTextSpan = labelSpan.querySelector(':scope > span:last-child') as HTMLElement;
      expect(labelTextSpan.className).toContain('sm:truncate');
      expect(labelTextSpan.className.split(/\s+/)).not.toContain('truncate');

      // Mobile --hotspot-label-max clamps to left edge (pinCenter 195 - 18 - 8 - 4 = 165)
      const mobileLeftMax = parseInt(labelSpan.style.getPropertyValue('--hotspot-label-max'), 10);
      expect(mobileLeftMax).toBeLessThanOrEqual(240);
      expect(mobileLeftMax).toBeGreaterThanOrEqual(110);
      expect((52 / 100) * 375 - 18 - mobileLeftMax).toBeGreaterThanOrEqual(8);

      // Selected state applies max-w-[var(--hotspot-label-max,240px)] and max-h-24
      rerender(
        <DiegeticHotspotLayer
          activeSection="hero"
          activeSubTargetId="optical-core"
          controller={null}
          onSelectSubTarget={vi.fn()}
        />
      );
      expect(labelSpan.className).toContain('max-w-[var(--hotspot-label-max,240px)]');
      expect(labelSpan.className).toContain('max-h-24');

      // Fallback position #1 has x: 34, y: 42 (<= 48% on mobile -> openRight)
      const strategyHotspot = screen.getByTestId('diegetic-hotspot-strategy-table');
      const strategyLabel = strategyHotspot.querySelector(':scope > span.pointer-events-none') as HTMLElement;
      expect(strategyLabel.className).toContain('left-[calc(50%+18px)]');
      const mobileRightMax = parseInt(strategyLabel.style.getPropertyValue('--hotspot-label-max'), 10);
      expect((34 / 100) * 375 + 18 + mobileRightMax).toBeLessThanOrEqual(375 - 8);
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

    it('dynamically culls pins and flips/caps openLeft labels before SlideOverInspectionSheet edge across 862x700 and 1024x640 (REF-08)', () => {
      Object.defineProperty(window, 'innerWidth', { value: 862, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: 700, configurable: true });

      const mockController = {
        getCamera: () => ({ aspect: 862 / 700 }),
        getProjectedHotspots: () => [
          {
            id: 'strategy-table',
            actIndex: 0,
            label: 'Visible Left Pin',
            badge: 'CORE',
            accentColor: '#d4b483',
            xPercent: 40,
            yPercent: 45,
            visible: true,
          },
          {
            id: 'optical-core',
            actIndex: 0,
            label: 'Visible At 44 Percent',
            badge: 'OPTICS',
            accentColor: '#d4b483',
            xPercent: 44,
            yPercent: 25,
            visible: true,
          },
          {
            id: 'academy-volume',
            actIndex: 0,
            label: 'Culled At 46 Percent',
            badge: 'SHEET',
            accentColor: '#d4b483',
            xPercent: 46,
            yPercent: 45,
            visible: true,
          },
          {
            id: 'executive-brief',
            actIndex: 0,
            label: 'Culled At 52 Percent',
            badge: 'BRIEF',
            accentColor: '#d4b483',
            xPercent: 52,
            yPercent: 45,
            visible: true,
          },
        ],
      } as unknown as Parameters<typeof DiegeticHotspotLayer>[0]['controller'];

      const { rerender } = render(
        <DiegeticHotspotLayer
          activeSection="hero"
          activeSubTargetId="strategy-table"
          isSheetOpen={true}
          controller={mockController}
          onSelectSubTarget={vi.fn()}
        />
      );

      // At 862x700 with 420px sheet open (sheetLeftPct = 48.49%, buffer = 3% -> cutoff 45.49%):
      // 40% and 44% render, while 46% and 52% are culled
      expect(screen.getByTestId('diegetic-hotspot-strategy-table')).toBeDefined();
      expect(screen.getByTestId('diegetic-hotspot-optical-core')).toBeDefined();
      expect(screen.queryByTestId('diegetic-hotspot-academy-volume')).toBeNull();
      expect(screen.queryByTestId('diegetic-hotspot-executive-brief')).toBeNull();

      // At 1024x640 (sheetLeftPx = 560, sheetLeftPct = 54.69% -> cutoff 51.69%):
      // 40%, 44%, and 46% render (40% flips openLeft); 52% is culled; --hotspot-label-max <= rightAvailablePx
      act(() => {
        Object.defineProperty(window, 'innerWidth', { value: 1024, configurable: true });
        Object.defineProperty(window, 'innerHeight', { value: 640, configurable: true });
        window.dispatchEvent(new Event('resize'));
      });
      const mock1024 = {
        getCamera: () => ({ aspect: 1024 / 640 }),
        getProjectedHotspots: mockController!.getProjectedHotspots,
      } as unknown as Parameters<typeof DiegeticHotspotLayer>[0]['controller'];

      rerender(
        <DiegeticHotspotLayer
          activeSection="hero"
          activeSubTargetId="strategy-table"
          isSheetOpen={true}
          controller={mock1024}
          onSelectSubTarget={vi.fn()}
        />
      );

      const pin40 = screen.getByTestId('diegetic-hotspot-strategy-table');
      const label40 = pin40.querySelector(':scope > span.pointer-events-none') as HTMLElement;
      expect(label40.className).toContain('right-[calc(50%+18px)]');
      expect(label40.className).toContain('sm:max-w-[var(--hotspot-label-max,260px)]');
      const maxLabelPx = parseInt(label40.style.getPropertyValue('--hotspot-label-max'), 10);
      expect(maxLabelPx).toBeLessThanOrEqual(260);
      expect(maxLabelPx).toBeGreaterThan(0);

      expect(screen.getByTestId('diegetic-hotspot-optical-core')).toBeDefined();
      expect(screen.getByTestId('diegetic-hotspot-academy-volume')).toBeDefined();
      expect(screen.queryByTestId('diegetic-hotspot-executive-brief')).toBeNull();

      // Closing sheet at 1024x640 restores 40% pin opening to the right
      rerender(
        <DiegeticHotspotLayer
          activeSection="hero"
          activeSubTargetId="strategy-table"
          isSheetOpen={false}
          controller={mock1024}
          onSelectSubTarget={vi.fn()}
        />
      );
      expect(label40.className).toContain('left-[calc(50%+18px)]');
    });

    it('clamps hotspot Y above WhisperStageHUD on 1024x900 sheet-open without altering 1280x800 closed golden baseline (REF-09)', () => {
      const whisperEl = document.createElement('div');
      whisperEl.setAttribute('data-testid', 'whisper-stage-hud');
      whisperEl.getBoundingClientRect = () =>
        ({
          left: 40,
          right: 488,
          top: 575.1,
          bottom: 868,
          width: 448,
          height: 292.9,
          x: 40,
          y: 575.1,
          toJSON: () => {},
        }) as DOMRect;
      document.body.appendChild(whisperEl);

      try {
        Object.defineProperty(window, 'innerWidth', { value: 1024, configurable: true });
        Object.defineProperty(window, 'innerHeight', { value: 900, configurable: true });

        const mockController = {
          getCamera: () => ({ aspect: 1024 / 900 }),
          getProjectedHotspots: () => [
            {
              id: 'optical-core',
              actIndex: 0,
              label: 'Optical Neural Core',
              badge: 'OPTICS',
              accentColor: '#d4b483',
              xPercent: 16,
              yPercent: 62,
              visible: true,
            },
          ],
        } as unknown as Parameters<typeof DiegeticHotspotLayer>[0]['controller'];

        const { rerender } = render(
          <DiegeticHotspotLayer
            activeSection="hero"
            activeSubTargetId={null}
            isSheetOpen={true}
            controller={mockController}
            onSelectSubTarget={vi.fn()}
          />
        );

        const pin = screen.getByTestId('diegetic-hotspot-optical-core');
        const clampedTopPct = parseFloat(pin.style.top);
        const clampedBottomPx = (clampedTopPct / 100) * 900 + 22;
        expect(clampedBottomPx).toBeLessThanOrEqual(575.1 - 8);

        // At 1280x800 sheet-closed, golden baseline yPercent = 62% must remain untouched
        act(() => {
          Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
          Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
          window.dispatchEvent(new Event('resize'));
        });
        const mock1280 = {
          getCamera: () => ({ aspect: 1280 / 800 }),
          getProjectedHotspots: mockController!.getProjectedHotspots,
        } as unknown as Parameters<typeof DiegeticHotspotLayer>[0]['controller'];

        rerender(
          <DiegeticHotspotLayer
            activeSection="hero"
            activeSubTargetId={null}
            isSheetOpen={false}
            controller={mock1280}
            onSelectSubTarget={vi.fn()}
          />
        );
        expect(parseFloat(pin.style.top)).toBe(62);
      } finally {
        whisperEl.remove();
      }
    });

    it('recomputes openLeft and --hotspot-label-max after horizontal de-overlap shift and suppresses hotspot-pulse-ring under isReducedMotion (W2 Hardening & REF-15)', () => {
      Object.defineProperty(window, 'innerWidth', { value: 640, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });

      const mockController = {
        getCamera: () => ({ aspect: 640 / 800 }),
        getProjectedHotspots: () => [
          {
            id: 'strategy-table',
            actIndex: 0,
            label: 'Top Anchor Pin',
            badge: 'CORE',
            accentColor: '#d4b483',
            xPercent: 48,
            yPercent: 14,
            visible: true,
          },
          {
            id: 'optical-core',
            actIndex: 0,
            label: 'Horizontally Shifted Pin',
            badge: 'OPTICS',
            accentColor: '#d4b483',
            xPercent: 48,
            yPercent: 14,
            visible: true,
          },
        ],
      } as unknown as Parameters<typeof DiegeticHotspotLayer>[0]['controller'];

      const { container, rerender } = render(
        <DiegeticHotspotLayer
          activeSection="hero"
          activeSubTargetId={null}
          isSheetOpen={false}
          isReducedMotion={false}
          controller={mockController}
          onSelectSubTarget={vi.fn()}
        />
      );

      expect(container.querySelectorAll('.hotspot-pulse-ring').length).toBe(2);

      // Pin 2 shifts horizontally from 48% -> >50% (at 640px, openLeft threshold is >50%), OR falls downward if room exists;
      // verify either downward fallback occurred OR horizontal shift updated openLeft cleanly
      const pin2 = screen.getByTestId('diegetic-hotspot-optical-core');
      const pin2LeftPct = parseFloat(pin2.style.left);
      const pin2TopPct = parseFloat(pin2.style.top);
      const pin2Label = pin2.querySelector(':scope > span.pointer-events-none') as HTMLElement;
      expect(pin2LeftPct !== 48 || pin2TopPct !== 14).toBe(true);
      if (pin2LeftPct > 50) {
        expect(pin2Label.className).toContain('right-[calc(50%+18px)]');
      }

      // Now test sheet-open horizontal shift flipping openLeft at 1024x640 (25% -> rightAvailable 286 >= 260 => openRight; +48px => 304px, rightAvailable 238 < 260 => flips openLeft)
      act(() => {
        Object.defineProperty(window, 'innerWidth', { value: 1024, configurable: true });
        Object.defineProperty(window, 'innerHeight', { value: 640, configurable: true });
        window.dispatchEvent(new Event('resize'));
      });
      const mockSheetCollide = {
        getCamera: () => ({ aspect: 1024 / 640 }),
        getProjectedHotspots: () => [
          {
            id: 'strategy-table',
            actIndex: 0,
            label: 'Anchor 1',
            badge: 'CORE',
            accentColor: '#d4b483',
            xPercent: 25,
            yPercent: 14,
            visible: true,
          },
          {
            id: 'optical-core',
            actIndex: 0,
            label: 'Anchor 2',
            badge: 'OPTICS',
            accentColor: '#d4b483',
            xPercent: 25,
            yPercent: 22,
            visible: true,
          },
          {
            id: 'executive-brief',
            actIndex: 0,
            label: 'Shifted Pin',
            badge: 'BRIEF',
            accentColor: '#d4b483',
            xPercent: 25,
            yPercent: 14,
            visible: true,
          },
        ],
      } as unknown as Parameters<typeof DiegeticHotspotLayer>[0]['controller'];

      rerender(
        <DiegeticHotspotLayer
          activeSection="hero"
          activeSubTargetId={null}
          isSheetOpen={true}
          isReducedMotion={true}
          controller={mockSheetCollide}
          onSelectSubTarget={vi.fn()}
        />
      );
      expect(container.querySelectorAll('.hotspot-pulse-ring').length).toBe(0);
      const shiftedPin = screen.getByTestId('diegetic-hotspot-executive-brief');
      const shiftedLeftPx = (parseFloat(shiftedPin.style.left) / 100) * 1024;
      const shiftedLabel = shiftedPin.querySelector(':scope > span.pointer-events-none') as HTMLElement;
      expect(shiftedLeftPx).toBeGreaterThan(290);
      expect(shiftedLabel.className).toContain('right-[calc(50%+18px)]');

      // Also verify --hotspot-label-max recomputation when shifting right toward 420px sheet at 862x700
      act(() => {
        Object.defineProperty(window, 'innerWidth', { value: 862, configurable: true });
        Object.defineProperty(window, 'innerHeight', { value: 700, configurable: true });
        window.dispatchEvent(new Event('resize'));
      });
      const mock862Collide = {
        getCamera: () => ({ aspect: 862 / 700 }),
        getProjectedHotspots: () => [
          {
            id: 'strategy-table',
            actIndex: 0,
            label: 'Anchor 1',
            badge: 'CORE',
            accentColor: '#d4b483',
            xPercent: 18,
            yPercent: 14,
            visible: true,
          },
          {
            id: 'optical-core',
            actIndex: 0,
            label: 'Anchor 2',
            badge: 'OPTICS',
            accentColor: '#d4b483',
            xPercent: 18,
            yPercent: 21,
            visible: true,
          },
          {
            id: 'executive-brief',
            actIndex: 0,
            label: 'Shifted 862 Pin',
            badge: 'BRIEF',
            accentColor: '#d4b483',
            xPercent: 18,
            yPercent: 14,
            visible: true,
          },
        ],
      } as unknown as Parameters<typeof DiegeticHotspotLayer>[0]['controller'];

      rerender(
        <DiegeticHotspotLayer
          activeSection="hero"
          activeSubTargetId={null}
          isSheetOpen={true}
          isReducedMotion={true}
          controller={mock862Collide}
          onSelectSubTarget={vi.fn()}
        />
      );
      const shifted862Pin = screen.getByTestId('diegetic-hotspot-executive-brief');
      const shifted862Px = (parseFloat(shifted862Pin.style.left) / 100) * 862;
      const shifted862Label = shifted862Pin.querySelector(':scope > span.pointer-events-none') as HTMLElement;
      const recomputedMax862 = parseInt(shifted862Label.style.getPropertyValue('--hotspot-label-max'), 10);
      expect(shifted862Px).toBeGreaterThan(195);
      expect(recomputedMax862).toBeLessThanOrEqual(418 - (shifted862Px + 18) - 6);
    });

    it('enforces HUD bounds inside collision loop so post-horizontal-shift clamping never lands on a placed pin', () => {
      const whisperEl = document.createElement('div');
      whisperEl.setAttribute('data-testid', 'whisper-stage-hud');
      whisperEl.getBoundingClientRect = () =>
        ({
          left: 220,
          right: 500,
          top: 142,
          bottom: 242,
          width: 280,
          height: 100,
          x: 220,
          y: 142,
          toJSON: () => {},
        }) as DOMRect;
      document.body.appendChild(whisperEl);

      try {
        Object.defineProperty(window, 'innerWidth', { value: 1000, configurable: true });
        Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });

        const mockController = {
          getCamera: () => ({ aspect: 1000 / 800 }),
          getProjectedHotspots: () => [
            {
              id: 'strategy-table',
              actIndex: 0,
              label: 'Pin 1',
              badge: 'P1',
              accentColor: '#d4b483',
              xPercent: 18,
              yPercent: 14,
              visible: true,
            },
            {
              id: 'optical-core',
              actIndex: 0,
              label: 'Pin 2',
              badge: 'P2',
              accentColor: '#d4b483',
              xPercent: 22.8,
              yPercent: 14,
              visible: true,
            },
            {
              id: 'executive-brief',
              actIndex: 0,
              label: 'Pin 3',
              badge: 'P3',
              accentColor: '#d4b483',
              xPercent: 18,
              yPercent: 22,
              visible: true,
            },
            {
              id: 'extra-pin',
              actIndex: 0,
              label: 'Pin 4',
              badge: 'P4',
              accentColor: '#d4b483',
              xPercent: 18,
              yPercent: 22,
              visible: true,
            },
          ],
        } as unknown as Parameters<typeof DiegeticHotspotLayer>[0]['controller'];

        render(
          <DiegeticHotspotLayer
            activeSection="hero"
            activeSubTargetId={null}
            isSheetOpen={false}
            controller={mockController}
            onSelectSubTarget={vi.fn()}
          />
        );

        const ids = ['strategy-table', 'optical-core', 'executive-brief', 'extra-pin'];
        const coords = ids.map((id) => {
          const el = screen.getByTestId(`diegetic-hotspot-${id}`);
          return {
            id,
            xPx: (parseFloat(el.style.left) / 100) * 1000,
            yPx: (parseFloat(el.style.top) / 100) * 800,
          };
        });

        for (let i = 0; i < coords.length; i++) {
          for (let j = i + 1; j < coords.length; j++) {
            const dist = Math.hypot(coords[i]!.xPx - coords[j]!.xPx, coords[i]!.yPx - coords[j]!.yPx);
            expect(dist).toBeGreaterThanOrEqual(45);
          }
          // Any pin horizontally overlapping the Whisper rect must sit cleanly above whisper.top - 8
          if (coords[i]!.xPx + 22 > 220 - 8 && coords[i]!.xPx - 22 < 500 + 8) {
            expect(coords[i]!.yPx + 22).toBeLessThanOrEqual(142 - 8 + 0.5);
          }
        }
      } finally {
        whisperEl.remove();
      }
    });

    it('sanitizes non-finite xPercent and zero/non-positive viewportWidth in computeLabelPlacement without NaNpx or negative max-width (REF-23)', () => {
      const targetWidths = [320, 375, 639, 862, 1024, 1280] as const;

      for (const vw of targetWidths) {
        for (const isSheetOpen of [false, true] as const) {
          Object.defineProperty(window, 'innerWidth', { value: vw, configurable: true });
          Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });

          const mockController = {
            getCamera: () => ({ aspect: 1.5 }),
            getProjectedHotspots: () => [
              {
                id: 'strategy-table',
                actIndex: 0,
                label: 'NaN Projection Pin',
                badge: 'TEST',
                accentColor: '#d4b483',
                xPercent: Number.NaN,
                yPercent: 45,
                visible: true,
              },
            ],
          } as unknown as Parameters<typeof DiegeticHotspotLayer>[0]['controller'];

          const { unmount } = render(
            <DiegeticHotspotLayer
              activeSection="hero"
              activeSubTargetId={null}
              isSheetOpen={isSheetOpen}
              controller={mockController}
              onSelectSubTarget={vi.fn()}
            />
          );

          const pin = screen.getByTestId('diegetic-hotspot-strategy-table');
          const labelSpan = pin.querySelector(':scope > span.pointer-events-none') as HTMLElement;
          const rawMax = labelSpan.style.getPropertyValue('--hotspot-label-max');
          expect(rawMax).not.toBe('NaNpx');
          expect(rawMax).toMatch(/^\d+px$/);
          const parsedMax = Number.parseFloat(rawMax);
          expect(Number.isFinite(parsedMax)).toBe(true);
          expect(parsedMax).toBeGreaterThanOrEqual(0);
          expect(parsedMax).toBeLessThanOrEqual(260);
          unmount();
        }
      }

      // Portrait mobile (320x568, 375x812) with xPercent: NaN and isSheetOpen: false
      for (const [vw, vh] of [
        [320, 568],
        [375, 812],
      ] as const) {
        Object.defineProperty(window, 'innerWidth', { value: vw, configurable: true });
        Object.defineProperty(window, 'innerHeight', { value: vh, configurable: true });
        const portraitController = {
          getCamera: () => ({ aspect: vw / vh }),
          getProjectedHotspots: () => [
            {
              id: 'strategy-table',
              actIndex: 0,
              label: 'Portrait NaN Pin',
              badge: 'PORT',
              accentColor: '#d4b483',
              xPercent: Number.NaN,
              yPercent: 40,
              visible: true,
            },
          ],
        } as unknown as Parameters<typeof DiegeticHotspotLayer>[0]['controller'];

        const { unmount } = render(
          <DiegeticHotspotLayer
            activeSection="hero"
            activeSubTargetId={null}
            isSheetOpen={false}
            controller={portraitController}
            onSelectSubTarget={vi.fn()}
          />
        );
        const labelSpan = screen
          .getByTestId('diegetic-hotspot-strategy-table')
          .querySelector(':scope > span.pointer-events-none') as HTMLElement;
        const rawMax = labelSpan.style.getPropertyValue('--hotspot-label-max');
        expect(rawMax).toMatch(/^\d+px$/);
        const parsedMax = Number.parseFloat(rawMax);
        expect(Number.isFinite(parsedMax)).toBe(true);
        expect(parsedMax).toBeGreaterThanOrEqual(110);
        expect(parsedMax).toBeLessThanOrEqual(240);
        unmount();
      }

      // Zero viewportWidth yields 0px (never 110px, negative, or NaNpx)
      Object.defineProperty(window, 'innerWidth', { value: 0, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
      for (const [isSheetOpen, xPercent] of [
        [false, 50],
        [false, Number.NaN],
        [true, Number.NaN],
      ] as const) {
        const zeroController = {
          getCamera: () => ({ aspect: 1.5 }),
          getProjectedHotspots: () => [
            {
              id: 'strategy-table',
              actIndex: 0,
              label: 'Zero Viewport Pin',
              badge: 'ZERO',
              accentColor: '#d4b483',
              xPercent,
              yPercent: 45,
              visible: true,
            },
          ],
        } as unknown as Parameters<typeof DiegeticHotspotLayer>[0]['controller'];

        const { unmount } = render(
          <DiegeticHotspotLayer
            activeSection="hero"
            activeSubTargetId={null}
            isSheetOpen={isSheetOpen}
            controller={zeroController}
            onSelectSubTarget={vi.fn()}
          />
        );
        const labelSpan = screen
          .getByTestId('diegetic-hotspot-strategy-table')
          .querySelector(':scope > span.pointer-events-none') as HTMLElement;
        expect(labelSpan.style.getPropertyValue('--hotspot-label-max')).toBe('0px');
        unmount();
      }
    });
  });

  describe('SpatialStageControlDock (R1.6)', () => {
    it('positions dock at sm:bottom-6 with env(safe-area-inset-bottom), <360px compaction, and >= 42px/44px accessible button heights (REF-23)', () => {
      render(<SpatialStageControlDock activeSection="contact" />);

      const dock = screen.getByTestId('spatial-stage-control-dock');
      expect(dock.className).toContain('bottom-[max(0.75rem,env(safe-area-inset-bottom))]');
      expect(dock.className).toContain('sm:bottom-[max(1.5rem,env(safe-area-inset-bottom))]');
      expect(dock.className).toContain('max-w-[calc(100vw-0.75rem)]');
      expect(dock.className).toContain('min-[360px]:gap-1');

      const peekBtn = screen.getByTestId('peek-stage-toggle');
      const triggerBtn = screen.getByTestId('trigger-3d-gesture-btn');
      expect(peekBtn.className).toContain('min-h-[42px]');
      expect(peekBtn.className).toContain('sm:min-h-[44px]');
      expect(peekBtn.className).toContain('text-[9px]');
      expect(peekBtn.className).toContain('min-[360px]:text-[10px]');
      expect(triggerBtn.className).toContain('min-h-[42px]');
      expect(triggerBtn.className).toContain('sm:min-h-[44px]');
      expect(triggerBtn.className).toContain('px-2');
      expect(triggerBtn.className).toContain('min-[360px]:px-2.5');
      expect(triggerBtn.textContent).toContain('Initiate Dispatch');
    });

    it('toggles standalone explode state once without double-flipping and syncs independent hero/ai-solutions states via portfolio:explode_state_change', () => {
      const dispatchSpy = vi.spyOn(window, 'dispatchEvent');
      try {
        const { rerender } = render(<SpatialStageControlDock activeSection="hero" controller={null} />);
        const btn = screen.getByTestId('trigger-3d-gesture-btn');
        expect(btn.textContent).toContain('Explode Core');
        expect(btn.getAttribute('aria-pressed')).toBe('false');

        // Standalone click toggles once (Explode Core -> Collapse Core) and dispatches ONLY portfolio:scene_action
        fireEvent.click(btn);
        expect(btn.textContent).toContain('Collapse Core');
        expect(btn.getAttribute('aria-pressed')).toBe('true');

        const dispatchedTypes = dispatchSpy.mock.calls
          .map(([ev]) => (ev instanceof CustomEvent ? ev.type : null))
          .filter(Boolean);
        expect(dispatchedTypes).toContain('portfolio:scene_action');
        expect(dispatchedTypes).not.toContain('portfolio:explode_strata');

        fireEvent.click(btn);
        expect(btn.textContent).toContain('Explode Core');
        expect(btn.getAttribute('aria-pressed')).toBe('false');

        // With controller: pre-exploded hero initializes Collapse Core, while ai-solutions stays independent
        const mockController = {
          triggerSceneAction: vi.fn(),
          isEngineExplodedState: () => true,
          isFrontierStrataExplodedState: () => false,
        } as unknown as Parameters<typeof SpatialStageControlDock>[0]['controller'];

        rerender(<SpatialStageControlDock activeSection="hero" controller={mockController} />);
        expect(btn.textContent).toContain('Collapse Core');
        expect(btn.getAttribute('aria-pressed')).toBe('true');

        rerender(<SpatialStageControlDock activeSection="ai-solutions" controller={mockController} />);
        expect(btn.textContent).toContain('Explode Strata');
        expect(btn.getAttribute('aria-pressed')).toBe('false');

        act(() => {
          window.dispatchEvent(
            new CustomEvent('portfolio:explode_state_change', {
              detail: { hero: false, 'ai-solutions': true },
            })
          );
        });
        expect(btn.textContent).toContain('Collapse Strata');
        expect(btn.getAttribute('aria-pressed')).toBe('true');
      } finally {
        dispatchSpy.mockRestore();
      }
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

    it('moves focus into the sheet on open and restores focus on close while guarding inert triggers (REF-02)', () => {
      const triggerBtn = document.createElement('button');
      triggerBtn.textContent = 'External Trigger';
      triggerBtn.setAttribute('data-testid', 'external-sheet-trigger');
      document.body.appendChild(triggerBtn);
      triggerBtn.focus();
      expect(document.activeElement).toBe(triggerBtn);

      const { rerender } = render(
        <SlideOverInspectionSheet
          isOpen={false}
          activeActIndex={0}
          activeSubTargetId={null}
          onClose={vi.fn()}
          onSelectAct={vi.fn()}
          onSelectSubTarget={vi.fn()}
          onSelectCaseStudy={vi.fn()}
          onInspectPressModal={vi.fn()}
        />
      );

      // Open sheet -> focus moves inside sheet to close button
      rerender(
        <SlideOverInspectionSheet
          isOpen={true}
          activeActIndex={0}
          activeSubTargetId={null}
          onClose={vi.fn()}
          onSelectAct={vi.fn()}
          onSelectSubTarget={vi.fn()}
          onSelectCaseStudy={vi.fn()}
          onInspectPressModal={vi.fn()}
        />
      );
      const sheet = screen.getByTestId('slide-over-inspection-sheet');
      expect(sheet.contains(document.activeElement)).toBe(true);

      // Close sheet -> focus restores to external trigger
      rerender(
        <SlideOverInspectionSheet
          isOpen={false}
          activeActIndex={0}
          activeSubTargetId={null}
          onClose={vi.fn()}
          onSelectAct={vi.fn()}
          onSelectSubTarget={vi.fn()}
          onSelectCaseStudy={vi.fn()}
          onInspectPressModal={vi.fn()}
        />
      );
      expect(document.activeElement).toBe(triggerBtn);

      // Open again, then mark trigger inert before closing -> must not restore focus to inert element
      triggerBtn.focus();
      rerender(
        <SlideOverInspectionSheet
          isOpen={true}
          activeActIndex={0}
          activeSubTargetId={null}
          onClose={vi.fn()}
          onSelectAct={vi.fn()}
          onSelectSubTarget={vi.fn()}
          onSelectCaseStudy={vi.fn()}
          onInspectPressModal={vi.fn()}
        />
      );
      triggerBtn.setAttribute('inert', '');
      const focusSpy = vi.spyOn(triggerBtn, 'focus');
      rerender(
        <SlideOverInspectionSheet
          isOpen={false}
          activeActIndex={0}
          activeSubTargetId={null}
          onClose={vi.fn()}
          onSelectAct={vi.fn()}
          onSelectSubTarget={vi.fn()}
          onSelectCaseStudy={vi.fn()}
          onInspectPressModal={vi.fn()}
        />
      );
      expect(focusSpy).not.toHaveBeenCalled();

      document.body.removeChild(triggerBtn);
    });

    it('renders all credentials on first click of "All Credentials" after Product & BA in Act 03 (REF-04)', () => {
      const handleSelectSubTarget = vi.fn();
      const { rerender } = render(
        <SlideOverInspectionSheet
          isOpen={true}
          activeActIndex={2}
          activeSubTargetId="product-ba"
          onClose={vi.fn()}
          onSelectAct={vi.fn()}
          onSelectSubTarget={handleSelectSubTarget}
          onSelectCaseStudy={vi.fn()}
          onInspectPressModal={vi.fn()}
        />
      );

      // Initially filtered to product-ba (2 credentials)
      const act3Section = screen
        .getByTestId('slide-over-inspection-sheet')
        .querySelector('[data-sheet-chapter="2"]')!;
      expect(act3Section.querySelectorAll('[data-subtarget-active]').length).toBe(2);

      // Single click on All Credentials calls onSelectSubTarget(2, null) and shows all CREDENTIALS.length (9)
      fireEvent.click(screen.getByRole('button', { name: /all credentials/i }));
      expect(handleSelectSubTarget).toHaveBeenCalledWith(2, null);

      rerender(
        <SlideOverInspectionSheet
          isOpen={true}
          activeActIndex={2}
          activeSubTargetId={null}
          onClose={vi.fn()}
          onSelectAct={vi.fn()}
          onSelectSubTarget={handleSelectSubTarget}
          onSelectCaseStudy={vi.fn()}
          onInspectPressModal={vi.fn()}
        />
      );
      expect(act3Section.querySelectorAll('[data-subtarget-active]').length).toBe(CREDENTIALS.length);
      for (const cred of CREDENTIALS) {
        expect(within(act3Section as HTMLElement).getByText(cred.title)).toBeDefined();
      }
    });

    it('matches getInspectionSheetBounds breakpoints, wraps <1280px chapter tabs, and enforces >=36px Act 6 lens pills (REF-17)', () => {
      expect(getInspectionSheetBounds(375)).toEqual({
        sheetWidthPx: 351,
        sheetRightMarginPx: 12,
        sheetLeftPx: 12,
        sheetLeftPct: (12 / 375) * 100,
      });
      expect(getInspectionSheetBounds(640).sheetWidthPx).toBe(380);
      expect(getInspectionSheetBounds(768).sheetWidthPx).toBe(420);
      expect(getInspectionSheetBounds(862)).toMatchObject({
        sheetWidthPx: 420,
        sheetRightMarginPx: 24,
        sheetLeftPx: 418,
      });
      expect(getInspectionSheetBounds(1024).sheetWidthPx).toBe(440);
      expect(getInspectionSheetBounds(1280).sheetWidthPx).toBe(500);

      for (const invalidWidth of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
        const bounds = getInspectionSheetBounds(invalidWidth);
        expect(Number.isFinite(bounds.sheetWidthPx)).toBe(true);
        expect(Number.isFinite(bounds.sheetRightMarginPx)).toBe(true);
        expect(Number.isFinite(bounds.sheetLeftPx)).toBe(true);
        expect(Number.isFinite(bounds.sheetLeftPct)).toBe(true);
      }

      render(
        <SlideOverInspectionSheet
          isOpen={true}
          activeActIndex={5}
          activeSubTargetId={null}
          isReducedMotion={true}
          onClose={vi.fn()}
          onSelectAct={vi.fn()}
          onSelectSubTarget={vi.fn()}
          onSelectCaseStudy={vi.fn()}
          onInspectPressModal={vi.fn()}
        />
      );

      const sheet = screen.getByTestId('slide-over-inspection-sheet');
      expect(sheet.className).toContain('sm:w-[380px]');
      expect(sheet.className).toContain('md:w-[420px]');
      expect(sheet.className).toContain('lg:w-[440px]');
      expect(sheet.className).toContain('xl:w-[500px]');
      expect(sheet.className).toContain('transition-none');

      const tabGroup = within(sheet).getByRole('group', { name: 'Chapter switcher' });
      expect(tabGroup.className).toContain('order-3');
      expect(tabGroup.className).toContain('xl:order-2');
      expect(tabGroup.className).toContain('w-full');
      expect(tabGroup.className).toContain('xl:w-auto');

      const act6Section = sheet.querySelector('[data-sheet-chapter="5"]') as HTMLElement;
      const aiLensBtn = within(act6Section).getByRole('button', { name: /ai & multi-agent systems/i });
      expect(aiLensBtn.className).toContain('min-h-[36px]');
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

    it('subscribes to (hover: hover) and (pointer: fine) matchMedia change events and removes both listeners on unmount (REF-24)', () => {
      window.requestAnimationFrame = vi.fn(() => 1) as typeof window.requestAnimationFrame;
      window.cancelAnimationFrame = vi.fn();

      type ChangeListener = (e: MediaQueryListEvent) => void;
      const pointerListeners = new Set<ChangeListener>();
      const motionListeners = new Set<ChangeListener>();
      let pointerMatches = false;
      const motionMatches = false;

      const pointerRemoveSpy = vi.fn((ev: string, fn: EventListenerOrEventListenerObject) => {
        if (ev === 'change' && typeof fn === 'function') pointerListeners.delete(fn as ChangeListener);
      });
      const motionRemoveSpy = vi.fn((ev: string, fn: EventListenerOrEventListenerObject) => {
        if (ev === 'change' && typeof fn === 'function') motionListeners.delete(fn as ChangeListener);
      });

      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        value: (query: string) => {
          const isPointerQuery = query.includes('hover: hover');
          return {
            get matches() {
              return isPointerQuery ? pointerMatches : motionMatches;
            },
            media: query,
            onchange: null,
            addListener: vi.fn(),
            removeListener: vi.fn(),
            addEventListener: vi.fn((ev: string, fn: EventListenerOrEventListenerObject) => {
              if (ev === 'change' && typeof fn === 'function') {
                (isPointerQuery ? pointerListeners : motionListeners).add(fn as ChangeListener);
              }
            }),
            removeEventListener: isPointerQuery ? pointerRemoveSpy : motionRemoveSpy,
            dispatchEvent: vi.fn(),
          };
        },
      });

      const { container, unmount } = render(<MagneticCursor />);
      expect(pointerListeners.size).toBe(1);
      expect(motionListeners.size).toBe(1);

      // Initially unsupported (touch device) -> mousemove does not render cursor
      act(() => {
        fireEvent.mouseMove(document, { clientX: 120, clientY: 140 });
      });
      expect(container.querySelector('.z-\\[60\\]')).toBeNull();

      // Transition to fine pointer (e.g. dock/mouse attached)
      pointerMatches = true;
      act(() => {
        for (const cb of pointerListeners) {
          cb({ matches: true } as MediaQueryListEvent);
        }
      });
      act(() => {
        fireEvent.mouseMove(document, { clientX: 140, clientY: 160 });
      });
      expect(container.querySelector('.z-\\[60\\]')).not.toBeNull();

      // Transition back to coarse/non-hover pointer -> cursor unmounts
      pointerMatches = false;
      act(() => {
        for (const cb of pointerListeners) {
          cb({ matches: false } as MediaQueryListEvent);
        }
      });
      expect(container.querySelector('.z-\\[60\\]')).toBeNull();

      unmount();
      expect(pointerRemoveSpy).toHaveBeenCalledTimes(1);
      expect(motionRemoveSpy).toHaveBeenCalledTimes(1);
      expect(pointerListeners.size).toBe(0);
      expect(motionListeners.size).toBe(0);
    });
  });

  describe('Wave 5A+5B Hardening (Timeline Clamping, ARIA States, Zod & Clipboard Honest Error)', () => {
    const origW = window.innerWidth;
    const origH = window.innerHeight;

    afterEach(() => {
      Object.defineProperty(window, 'innerWidth', { value: origW, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: origH, configurable: true });
    });

    it('clamps DiegeticHotspotLayer pins below cinema-timeline-hud on short viewports and >=1280px Whisper closed (§5.4)', () => {
      Object.defineProperty(window, 'innerWidth', { value: 1024, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: 640, configurable: true });

      const timelineEl = document.createElement('section');
      timelineEl.setAttribute('data-testid', 'cinema-timeline-hud');
      timelineEl.getBoundingClientRect = () =>
        ({ left: 200, right: 824, top: 66, bottom: 100, width: 624, height: 34, x: 200, y: 66, toJSON: () => {} }) as DOMRect;
      document.body.appendChild(timelineEl);

      const whisperEl = document.createElement('aside');
      whisperEl.setAttribute('data-testid', 'whisper-stage-hud');
      whisperEl.getBoundingClientRect = () =>
        ({ left: 40, right: 560, top: 440, bottom: 610, width: 520, height: 170, x: 40, y: 440, toJSON: () => {} }) as DOMRect;
      document.body.appendChild(whisperEl);

      try {
        const mockController = {
          getCamera: () => ({ aspect: 1024 / 640 }),
          getProjectedHotspots: () => [
            { id: 'strategy-table', actIndex: 0, label: 'High Pin', badge: '01', accentColor: '#d4b483', xPercent: 30, yPercent: 10, visible: true },
            { id: 'optical-core', actIndex: 0, label: 'Whisper Clamped Pin', badge: '02', accentColor: '#e2c799', xPercent: 30, yPercent: 60, visible: true },
          ],
        } as unknown as Parameters<typeof DiegeticHotspotLayer>[0]['controller'];

        const { rerender } = render(
          <DiegeticHotspotLayer
            activeSection="hero"
            activeSubTargetId={null}
            isSheetOpen={false}
            controller={mockController}
            onSelectSubTarget={vi.fn()}
          />
        );

        const highPin = screen.getByTestId('diegetic-hotspot-strategy-table');
        const highCenterYPx = (parseFloat(highPin.style.top) / 100) * 640;
        expect(highCenterYPx - 22).toBeGreaterThanOrEqual(100);

        // >=1280px closed Whisper clamping (§5.4)
        Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
        Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
        whisperEl.getBoundingClientRect = () =>
          ({ left: 40, right: 560, top: 460, bottom: 768, width: 520, height: 308, x: 40, y: 460, toJSON: () => {} }) as DOMRect;
        act(() => {
          window.dispatchEvent(new Event('resize'));
        });
        const mock1280 = {
          getCamera: () => ({ aspect: 1280 / 800 }),
          getProjectedHotspots: mockController!.getProjectedHotspots,
        } as unknown as Parameters<typeof DiegeticHotspotLayer>[0]['controller'];
        rerender(
          <DiegeticHotspotLayer
            activeSection="hero"
            activeSubTargetId={null}
            isSheetOpen={false}
            controller={mock1280}
            onSelectSubTarget={vi.fn()}
          />
        );
        const clampedPin1280 = screen.getByTestId('diegetic-hotspot-optical-core');
        expect((parseFloat(clampedPin1280.style.top) / 100) * 800 + 22).toBeLessThanOrEqual(460 - 8);
      } finally {
        timelineEl.remove();
        whisperEl.remove();
      }
    });

    it('renders WhisperStageHUD corridor Arriving copy at w>=0.5, X icon on open, and honest clipboard rejection + ARIA states in Sheet', async () => {
      const { rerender } = render(
        <WhisperStageHUD
          activeSection="contact"
          scrollProgress={0.922}
          activeSubTargetId={null}
          isSheetOpen={true}
          onSelectSubTarget={vi.fn()}
          onToggleSheet={vi.fn()}
          onClearFocus={vi.fn()}
        />
      );
      expect(screen.getByTestId('whisper-corridor-status').textContent).toContain('Arriving at');
      expect(screen.getByTestId('whisper-open-dossier-btn').textContent).toContain('Close Chapter Dossier');

      rerender(
        <WhisperStageHUD
          activeSection="ai-solutions"
          scrollProgress={0.895}
          activeSubTargetId={null}
          isSheetOpen={false}
          onSelectSubTarget={vi.fn()}
          onToggleSheet={vi.fn()}
          onClearFocus={vi.fn()}
        />
      );
      expect(screen.getByTestId('whisper-corridor-status').textContent).toContain('Approaching');

      const origClipboardDesc = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
        configurable: true,
      });

      try {
        render(
          <SlideOverInspectionSheet
            isOpen={true}
            activeActIndex={5}
            activeSubTargetId={null}
            onClose={vi.fn()}
            onSelectAct={vi.fn()}
            onSelectSubTarget={vi.fn()}
            onSelectCaseStudy={vi.fn()}
            onInspectPressModal={vi.fn()}
          />
        );
        const sheet = screen.getByTestId('slide-over-inspection-sheet');
        expect(within(sheet).getByRole('button', { name: 'All Credentials' }).getAttribute('aria-pressed')).toBe('true');

        await act(async () => {
          fireEvent.click(within(sheet).getByRole('button', { name: 'Copy' }));
          await Promise.resolve();
        });
        expect(within(sheet).queryByText('Copied')).toBeNull();
        expect(within(sheet).getByText(/Clipboard unavailable/i)).toBeDefined();

        // Submit valid form -> role="status" appears; clicking a lens resets submitted
        fireEvent.change(within(sheet).getByPlaceholderText('Your Name / Organization'), { target: { value: 'Zach Tester' } });
        fireEvent.change(within(sheet).getByPlaceholderText('Corporate Email'), { target: { value: 'zach@example.com' } });
        fireEvent.change(within(sheet).getByPlaceholderText('Project scope or collaboration topic...'), { target: { value: 'Testing live status focus' } });
        fireEvent.click(within(sheet).getByRole('button', { name: /transmit direct dispatch/i }));
        expect(within(sheet).getByRole('status').textContent).toContain('Dispatch Prepared');

        const act6Section = sheet.querySelector('[data-sheet-chapter="5"]') as HTMLElement;
        fireEvent.click(within(act6Section).getByRole('button', { name: /crypto & quant/i }));
        expect(within(sheet).queryByRole('status')).toBeNull();
      } finally {
        if (origClipboardDesc) {
          Object.defineProperty(navigator, 'clipboard', origClipboardDesc);
        } else {
          delete (navigator as unknown as { clipboard?: unknown }).clipboard;
        }
      }
    });
  });
});
