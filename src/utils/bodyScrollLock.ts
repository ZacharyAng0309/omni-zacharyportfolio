let lockCount = 0;
let previousOverflow: string | null = null;

/**
 * Acquires a reference-counted scroll lock on `document.body`.
 * Captures the prior `document.body.style.overflow` value on the `0 -> 1`
 * transition and restores it only when the last active lock is released.
 */
export function acquireBodyScrollLock(): () => void {
  if (typeof document === 'undefined' || !document.body) {
    return () => {};
  }

  if (lockCount === 0) {
    previousOverflow = document.body.style.overflow;
  }
  lockCount += 1;
  document.body.style.overflow = 'hidden';

  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (lockCount <= 0) {
      lockCount = 0;
      return;
    }
    lockCount -= 1;
    if (lockCount === 0) {
      document.body.style.overflow = previousOverflow ?? '';
      previousOverflow = null;
    }
  };
}

export function getBodyScrollLockCount(): number {
  return lockCount;
}

export function resetBodyScrollLockForTests(): void {
  lockCount = 0;
  previousOverflow = null;
  if (typeof document !== 'undefined' && document.body) {
    document.body.style.overflow = '';
  }
}
