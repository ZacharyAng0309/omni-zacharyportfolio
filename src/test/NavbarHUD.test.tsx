import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { NavbarHUD } from '../components/NavbarHUD';
import { SlideOverInspectionSheet } from '../components/SlideOverInspectionSheet';
import { ModalInspectionDrawer } from '../components/ModalInspectionDrawer';
import { resetBodyScrollLockForTests } from '../utils/bodyScrollLock';

describe('NavbarHUD Component', () => {
  beforeEach(() => {
    resetBodyScrollLockForTests();
  });

  afterEach(() => {
    resetBodyScrollLockForTests();
  });

  it('renders brand monogram and navigation items', () => {
    render(
      <NavbarHUD
        activeSection="hero"
        isReducedMotion={false}
        onToggleReducedMotion={vi.fn()}
      />
    );

    expect(screen.getByText('Zachary Ang')).toBeDefined();
    expect(screen.getByText('01. Overview')).toBeDefined();
    expect(screen.getByText('02. Growth')).toBeDefined();
    expect(screen.getByText('03. Mastery')).toBeDefined();
    expect(screen.getByText('04. Hilti Peak')).toBeDefined();
    expect(screen.getByText('05. Projects')).toBeDefined();
    expect(screen.getByText('06. Interests & Approach')).toBeDefined();
  });

  it('contains desktop "Get in Touch" link routed to ziyang.ang02@gmail.com', () => {
    render(
      <NavbarHUD
        activeSection="hero"
        isReducedMotion={false}
        onToggleReducedMotion={vi.fn()}
      />
    );

    const getInTouchLink = screen.getByRole('link', { name: /get in touch/i });
    expect(getInTouchLink).toBeDefined();
    expect(getInTouchLink.getAttribute('href')).toContain('mailto:ziyang.ang02@gmail.com');
  });

  it('triggers onToggleReducedMotion on motion button click', () => {
    const handleToggle = vi.fn();
    render(
      <NavbarHUD
        activeSection="hero"
        isReducedMotion={false}
        onToggleReducedMotion={handleToggle}
      />
    );

    const toggleBtn = screen.getByTitle('Reduce 3D Motion');
    fireEvent.click(toggleBtn);
    expect(handleToggle).toHaveBeenCalledTimes(1);
  });

  it('keeps animate-pulse on Volume2 when isReducedMotion is false and suppresses it when true (REF-15)', () => {
    const { container, rerender } = render(
      <NavbarHUD
        activeSection="hero"
        isReducedMotion={false}
        isAudioEnabled={true}
        onToggleReducedMotion={vi.fn()}
        onToggleAudio={vi.fn()}
      />
    );
    expect(container.querySelector('.animate-pulse')).not.toBeNull();

    rerender(
      <NavbarHUD
        activeSection="hero"
        isReducedMotion={true}
        isAudioEnabled={true}
        onToggleReducedMotion={vi.fn()}
        onToggleAudio={vi.fn()}
      />
    );
    expect(container.querySelector('.animate-pulse')).toBeNull();
  });

  it('expands mobile menu with backdrop scrim, locks scroll, and renders mobile contact email', () => {
    render(
      <NavbarHUD
        activeSection="hero"
        isReducedMotion={false}
        onToggleReducedMotion={vi.fn()}
      />
    );

    // Initial state: backdrop scrim does not exist
    expect(screen.queryByTestId('mobile-menu-backdrop')).toBeNull();

    // Click hamburger button to open mobile menu
    const menuBtn = screen.getByLabelText('Open Navigation Menu');
    fireEvent.click(menuBtn);

    // Backdrop scrim must be rendered above z-40 inspection sheet and stage dock
    const backdrop = screen.getByTestId('mobile-menu-backdrop');
    expect(backdrop).toBeDefined();
    expect(backdrop.className).toContain('z-[45]');

    // Body scroll must be locked to prevent collapsing/bleeding through body content
    expect(document.body.style.overflow).toBe('hidden');

    // Drawer dialog must be visible
    const drawer = screen.getByRole('dialog', { name: 'Mobile Navigation' });
    expect(drawer).toBeDefined();

    // Mobile email link must be routed to ziyang.ang02@gmail.com
    const mobileEmailLink = screen.getByText('Email Zachary').closest('a');
    expect(mobileEmailLink).not.toBeNull();
    expect(mobileEmailLink?.getAttribute('href')).toContain('mailto:ziyang.ang02@gmail.com');

    // Clicking backdrop must close the drawer and restore scroll
    fireEvent.click(backdrop);
    expect(screen.queryByTestId('mobile-menu-backdrop')).toBeNull();
    expect(document.body.style.overflow).toBe('');
  });

  it('closes mobile menu on Escape key press and restores body scroll', () => {
    render(
      <NavbarHUD
        activeSection="hero"
        isReducedMotion={false}
        onToggleReducedMotion={vi.fn()}
      />
    );

    const menuBtn = screen.getByLabelText('Open Navigation Menu');
    fireEvent.click(menuBtn);
    expect(document.body.style.overflow).toBe('hidden');

    // Press Escape
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('mobile-menu-backdrop')).toBeNull();
    expect(document.body.style.overflow).toBe('');
  });

  it('closes mobile menu and scrolls to section when nav item is tapped', () => {
    const scrollMock = vi.fn();
    const heroEl = document.createElement('div');
    heroEl.id = 'summit';
    heroEl.scrollIntoView = scrollMock;
    document.body.appendChild(heroEl);

    render(
      <NavbarHUD
        activeSection="hero"
        isReducedMotion={false}
        onToggleReducedMotion={vi.fn()}
      />
    );

    // Open mobile menu
    fireEvent.click(screen.getByLabelText('Open Navigation Menu'));
    expect(screen.getByTestId('mobile-menu-backdrop')).toBeDefined();

    // Click "04. Hilti Peak" inside the drawer
    const drawer = screen.getByRole('dialog', { name: 'Mobile Navigation' });
    const allButtons = drawer.querySelectorAll('button');
    const summitItem = Array.from(allButtons).find((b) => b.textContent?.includes('04. Hilti Peak'));
    expect(summitItem).toBeDefined();
    fireEvent.click(summitItem!);

    expect(scrollMock).toHaveBeenCalled();
    expect(screen.queryByTestId('mobile-menu-backdrop')).toBeNull();
    expect(document.body.style.overflow).toBe('');

    document.body.removeChild(heroEl);
  });

  it('sets aria-current="page" on active desktop & mobile items, aria-pressed on Audio/Reduced Motion toggles, traps Tab focus in mobile dialog, restores focus on close, and uses warm accent tokens without text-cyan-400', () => {
    const { container } = render(
      <NavbarHUD
        activeSection="vault"
        isReducedMotion={true}
        isAudioEnabled={true}
        onToggleReducedMotion={vi.fn()}
        onToggleAudio={vi.fn()}
      />
    );

    const desktopVaultBtn = screen.getByRole('button', { name: '03. Mastery' });
    expect(desktopVaultBtn.getAttribute('aria-current')).toBe('page');
    expect(desktopVaultBtn.className).toContain('text-white');
    expect(desktopVaultBtn.className).toContain('font-semibold');

    const desktopHeroBtn = screen.getByRole('button', { name: '01. Overview' });
    expect(desktopHeroBtn.getAttribute('aria-current')).toBeNull();

    const audioBtn = screen.getByRole('button', { name: 'Mute Procedural Web Audio' });
    expect(audioBtn.getAttribute('aria-pressed')).toBe('true');

    const motionBtn = screen.getByRole('button', { name: 'Enable 3D Animations' });
    expect(motionBtn.getAttribute('aria-pressed')).toBe('true');

    expect(container.innerHTML).not.toContain('text-cyan-400');
    expect(container.querySelector('.animate-pulse')).toBeNull();

    const menuBtn = screen.getByLabelText('Open Navigation Menu');
    menuBtn.focus();
    fireEvent.click(menuBtn);

    const drawer = screen.getByRole('dialog', { name: 'Mobile Navigation' });
    expect(drawer.getAttribute('aria-modal')).toBe('true');
    expect(drawer.className).toContain('bg-[#12100e]/95');
    expect(drawer.className).not.toContain('animate-fadeIn');
    expect(container.innerHTML).not.toContain('text-cyan-400');
    expect(drawer.querySelector('.animate-pulse')).toBeNull();

    const focusableInDrawer = drawer.querySelectorAll<HTMLElement>('button, a');
    const firstEl = focusableInDrawer[0]!;
    const lastEl = focusableInDrawer[focusableInDrawer.length - 1]!;
    expect(document.activeElement).toBe(firstEl);

    const mobileVaultBtn = Array.from(drawer.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('03. Mastery')
    );
    expect(mobileVaultBtn?.getAttribute('aria-current')).toBe('page');

    // Shift+Tab on first element wraps to last
    fireEvent.keyDown(window, { key: 'Shift' });
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(lastEl);

    // Tab on last element wraps to first
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: false });
    expect(document.activeElement).toBe(firstEl);

    // Closing via Escape restores focus to the hamburger button trigger
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Mobile Navigation' })).toBeNull();
    expect(document.activeElement).toBe(menuBtn);
  });

  describe('Viewport Resize & Dual-Overlay Escape Isolation', () => {
    const origWidth = window.innerWidth;

    afterEach(() => {
      Object.defineProperty(window, 'innerWidth', { value: origWidth, configurable: true });
    });

    it('auto-closes mobile drawer, clears body scroll lock, and removes Tab trap when viewport widens >= 1024px', () => {
      Object.defineProperty(window, 'innerWidth', { value: 375, configurable: true });
      render(
        <NavbarHUD
          activeSection="hero"
          isReducedMotion={false}
          onToggleReducedMotion={vi.fn()}
        />
      );

      fireEvent.click(screen.getByLabelText('Open Navigation Menu'));
      expect(screen.getByRole('dialog', { name: 'Mobile Navigation' })).toBeDefined();
      expect(document.body.style.overflow).toBe('hidden');

      act(() => {
        Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
        window.dispatchEvent(new Event('resize'));
      });

      expect(screen.queryByRole('dialog', { name: 'Mobile Navigation' })).toBeNull();
      expect(document.body.style.overflow).toBe('');

      // Desktop navigation Tab event is no longer trapped
      const desktopBtn = screen.getByRole('button', { name: '01. Overview' });
      desktopBtn.focus();
      const tabEv = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
      window.dispatchEvent(tabEv);
      expect(tabEv.defaultPrevented).toBe(false);
    });

    it('closes only Mobile Navigation on first Escape when SlideOverInspectionSheet is also open, then closes sheet on second Escape', () => {
      const onCloseSheet = vi.fn();
      render(
        <>
          <SlideOverInspectionSheet
            isOpen={true}
            activeActIndex={0}
            activeSubTargetId={null}
            onClose={onCloseSheet}
            onSelectAct={vi.fn()}
            onSelectSubTarget={vi.fn()}
            onSelectCaseStudy={vi.fn()}
            onInspectPressModal={vi.fn()}
          />
          <NavbarHUD
            activeSection="hero"
            isReducedMotion={false}
            onToggleReducedMotion={vi.fn()}
          />
        </>
      );

      fireEvent.click(screen.getByLabelText('Open Navigation Menu'));
      expect(screen.getByRole('dialog', { name: 'Mobile Navigation' })).toBeDefined();

      // First Escape closes only the top-most mobile menu
      fireEvent.keyDown(window, { key: 'Escape' });
      expect(screen.queryByRole('dialog', { name: 'Mobile Navigation' })).toBeNull();
      expect(onCloseSheet).not.toHaveBeenCalled();

      // Second Escape closes SlideOverInspectionSheet
      fireEvent.keyDown(window, { key: 'Escape' });
      expect(onCloseSheet).toHaveBeenCalledTimes(1);
    });

    it('preserves active ModalInspectionDrawer body scroll lock across NavbarHUD mount and mobile-menu close (REF-24)', () => {
      document.body.style.overflow = 'auto';

      const { unmount: unmountModal } = render(
        <ModalInspectionDrawer isOpen={true} onClose={vi.fn()} title="Locked Modal">
          <p>Content</p>
        </ModalInspectionDrawer>
      );
      expect(document.body.style.overflow).toBe('hidden');

      // Mounting closed NavbarHUD must NOT clobber the modal's body scroll lock
      const { unmount: unmountNav } = render(
        <NavbarHUD
          activeSection="hero"
          isReducedMotion={false}
          onToggleReducedMotion={vi.fn()}
        />
      );
      expect(document.body.style.overflow).toBe('hidden');

      // Opening and closing mobile menu must keep overflow 'hidden' while modal remains open
      fireEvent.click(screen.getByLabelText('Open Navigation Menu'));
      expect(document.body.style.overflow).toBe('hidden');

      fireEvent.keyDown(window, { key: 'Escape' });
      expect(screen.queryByRole('dialog', { name: 'Mobile Navigation' })).toBeNull();
      expect(document.body.style.overflow).toBe('hidden');

      unmountNav();
      expect(document.body.style.overflow).toBe('hidden');

      // Closing the last lock owner restores the original overflow ('auto')
      unmountModal();
      expect(document.body.style.overflow).toBe('auto');
    });

    it('includes internal Close button inside Mobile Navigation dialog and falls back focus to brand button when widening >=1024px', () => {
      Object.defineProperty(window, 'innerWidth', { value: 375, configurable: true });
      render(
        <NavbarHUD
          activeSection="hero"
          isReducedMotion={false}
          onToggleReducedMotion={vi.fn()}
        />
      );

      fireEvent.click(screen.getByLabelText('Open Navigation Menu'));
      const drawer = screen.getByRole('dialog', { name: 'Mobile Navigation' });
      const internalClose = within(drawer).getByLabelText('Close Navigation Drawer');
      expect(internalClose).toBeDefined();

      // Widening >=1024px moves focus onto visible brand button instead of lg:hidden hamburger
      act(() => {
        Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
        window.dispatchEvent(new Event('resize'));
      });
      expect(screen.queryByRole('dialog', { name: 'Mobile Navigation' })).toBeNull();
      expect(document.activeElement).toBe(screen.getByRole('button', { name: /zachary ang/i }));
    });
  });
});
