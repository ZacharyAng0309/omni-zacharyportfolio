import React, { useEffect, useRef, useState } from 'react';

export interface MagneticCursorProps {
  accentColor?: string;
  isReducedMotion?: boolean;
}

export const MagneticCursor: React.FC<MagneticCursorProps> = ({
  accentColor = '#d4b483',
  isReducedMotion = false,
}) => {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const [cursorText, setCursorText] = useState<string>('');
  const [isHovering, setIsHovering] = useState<boolean>(false);
  const [isVisible, setIsVisible] = useState<boolean>(false);
  const [isSupported, setIsSupported] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches
  );
  const [osReducedMotion, setOsReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const effectiveReducedMotion = isReducedMotion || osReducedMotion;

  const mousePos = useRef({ x: -100, y: -100 });
  const ringPos = useRef({ x: -100, y: -100 });
  const ringVelocity = useRef({ x: 0, y: 0 });
  const rafId = useRef<number | null>(null);
  const isVisibleRef = useRef<boolean>(false);
  const hasPointerPosRef = useRef<boolean>(false);
  const isHoveringRef = useRef<boolean>(false);
  const cursorTextRef = useRef<string>('');
  const lastHoveredTargetRef = useRef<EventTarget | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const pointerMql = window.matchMedia('(hover: hover) and (pointer: fine)');
    const motionMql = window.matchMedia('(prefers-reduced-motion: reduce)');

    const syncPointerSupport = (e?: MediaQueryListEvent) => {
      setIsSupported(typeof e?.matches === 'boolean' ? e.matches : pointerMql.matches);
    };
    const syncReducedMotion = (e?: MediaQueryListEvent) => {
      setOsReducedMotion(typeof e?.matches === 'boolean' ? e.matches : motionMql.matches);
    };

    syncPointerSupport();
    syncReducedMotion();

    pointerMql.addEventListener?.('change', syncPointerSupport);
    motionMql.addEventListener?.('change', syncReducedMotion);
    return () => {
      pointerMql.removeEventListener?.('change', syncPointerSupport);
      motionMql.removeEventListener?.('change', syncReducedMotion);
    };
  }, []);

  useEffect(() => {
    if (!isSupported || effectiveReducedMotion) {
      isVisibleRef.current = false;
      return;
    }

    const commitHover = (nextHover: boolean, nextText: string) => {
      if (isHoveringRef.current !== nextHover) {
        isHoveringRef.current = nextHover;
        setIsHovering(nextHover);
      }
      if (cursorTextRef.current !== nextText) {
        cursorTextRef.current = nextText;
        setCursorText(nextText);
      }
    };

    const syncTransforms = () => {
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${mousePos.current.x}px, ${mousePos.current.y}px, 0)`;
      }
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ringPos.current.x}px, ${ringPos.current.y}px, 0)`;
      }
    };

    const stopLoop = () => {
      if (rafId.current !== null) {
        cancelAnimationFrame(rafId.current);
        rafId.current = null;
      }
    };

    const loop = () => {
      if (!isVisibleRef.current) {
        rafId.current = null;
        return;
      }

      const springK = 0.24;
      const damping = 0.76;

      const dx = mousePos.current.x - ringPos.current.x;
      const dy = mousePos.current.y - ringPos.current.y;
      const ax = dx * springK;
      const ay = dy * springK;

      ringVelocity.current.x = (ringVelocity.current.x + ax) * damping;
      ringVelocity.current.y = (ringVelocity.current.y + ay) * damping;

      ringPos.current.x += ringVelocity.current.x;
      ringPos.current.y += ringVelocity.current.y;

      const nextDx = mousePos.current.x - ringPos.current.x;
      const nextDy = mousePos.current.y - ringPos.current.y;

      if (
        Math.abs(nextDx) < 0.15 &&
        Math.abs(nextDy) < 0.15 &&
        Math.abs(ringVelocity.current.x) < 0.05 &&
        Math.abs(ringVelocity.current.y) < 0.05
      ) {
        ringPos.current.x = mousePos.current.x;
        ringPos.current.y = mousePos.current.y;
        ringVelocity.current.x = 0;
        ringVelocity.current.y = 0;
        syncTransforms();
        rafId.current = null;
        return;
      }

      syncTransforms();
      rafId.current = requestAnimationFrame(loop);
    };

    const startLoop = () => {
      if (rafId.current === null && isVisibleRef.current) {
        rafId.current = requestAnimationFrame(loop);
      }
    };

    const updateHoverState = (target: EventTarget | null) => {
      const el =
        target instanceof Element
          ? target
          : target instanceof Node
            ? target.parentElement
            : null;
      const cursorTarget = el?.closest('[data-cursor]') as HTMLElement | null;
      if (cursorTarget) {
        const text = cursorTarget.getAttribute('data-cursor') || '';
        commitHover(true, text);
      } else if (el?.closest('button, a, [role="button"]')) {
        commitHover(true, '');
      } else {
        const hoveredProp =
          typeof document !== 'undefined' ? document.body.dataset.hoveredProp || '' : '';
        if (hoveredProp && (!el || el.tagName === 'CANVAS' || el === document.body)) {
          commitHover(true, hoveredProp);
        } else {
          commitHover(false, '');
        }
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      hasPointerPosRef.current = true;
      mousePos.current.x = e.clientX;
      mousePos.current.y = e.clientY;

      if (!isVisibleRef.current) {
        ringPos.current.x = e.clientX;
        ringPos.current.y = e.clientY;
        ringVelocity.current.x = 0;
        ringVelocity.current.y = 0;
        isVisibleRef.current = true;
        setIsVisible(true);
      }

      const target = e.target;
      lastHoveredTargetRef.current = target;
      updateHoverState(target);
      syncTransforms();
      startLoop();
    };

    const onMouseLeave = () => {
      if (isVisibleRef.current) {
        isVisibleRef.current = false;
        setIsVisible(false);
      }
      stopLoop();
    };

    const onMouseEnter = () => {
      if (!hasPointerPosRef.current) return;
      if (!isVisibleRef.current) {
        ringPos.current.x = mousePos.current.x;
        ringPos.current.y = mousePos.current.y;
        ringVelocity.current.x = 0;
        ringVelocity.current.y = 0;
        isVisibleRef.current = true;
        setIsVisible(true);
      }
      startLoop();
    };

    let bodyObserver: MutationObserver | null = null;
    if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
      bodyObserver = new MutationObserver(() => {
        if (!isVisibleRef.current) return;
        updateHoverState(lastHoveredTargetRef.current);
        startLoop();
      });
      bodyObserver.observe(document.body, {
        attributes: true,
        attributeFilter: ['data-hovered-prop'],
      });
    }

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    document.addEventListener('mouseleave', onMouseLeave);
    document.addEventListener('mouseenter', onMouseEnter);

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseleave', onMouseLeave);
      document.removeEventListener('mouseenter', onMouseEnter);
      bodyObserver?.disconnect();
      stopLoop();
      isVisibleRef.current = false;
      setIsVisible(false);
    };
  }, [isSupported, effectiveReducedMotion]);

  useEffect(() => {
    if (!isVisible) return;
    if (dotRef.current) {
      dotRef.current.style.transform = `translate3d(${mousePos.current.x}px, ${mousePos.current.y}px, 0)`;
    }
    if (ringRef.current) {
      ringRef.current.style.transform = `translate3d(${ringPos.current.x}px, ${ringPos.current.y}px, 0)`;
    }
  }, [isVisible]);

  if (!isSupported || effectiveReducedMotion || !isVisible) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[60] overflow-hidden" aria-hidden="true">
      {/* High-precision Core Dot */}
      <div
        ref={dotRef}
        className="fixed top-0 left-0 -ml-1 -mt-1 h-2 w-2 rounded-full transition-opacity duration-200"
        style={{
          willChange: 'transform',
          backgroundColor: accentColor,
          boxShadow: `0 0 8px ${accentColor}e6`,
        }}
      />

      {/* Spring Ring with Contextual Capsule (0x0 positioned wrapper so child centering never collides with translate3d) */}
      <div
        ref={ringRef}
        className="fixed top-0 left-0 pointer-events-none"
        style={{ willChange: 'transform' }}
      >
        <div
          className={`-translate-x-1/2 -translate-y-1/2 flex items-center justify-center rounded-full border transition-all duration-200 ease-out ${
            cursorText
              ? 'h-7 min-w-14 w-auto px-3'
              : isHovering
                ? 'h-14 w-14'
                : 'h-10 w-10'
          }`}
          style={{
            borderColor: isHovering || cursorText ? `${accentColor}cc` : `${accentColor}66`,
            backgroundColor: isHovering || cursorText ? `${accentColor}16` : `${accentColor}0a`,
            boxShadow:
              isHovering || cursorText
                ? `inset 0 0 14px ${accentColor}38, 0 0 20px ${accentColor}26`
                : `0 0 10px ${accentColor}1c`,
          }}
        >
          {cursorText && (
            <span
              className="whitespace-nowrap font-mono text-[9px] font-bold tracking-widest uppercase drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]"
              style={{ color: accentColor }}
            >
              {cursorText}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
