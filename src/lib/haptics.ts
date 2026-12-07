// Lightweight, safe Haptic Touch utility for mobile touch interactions.
// Silently no-ops on desktop or devices that do not support Vibration API.

function canVibrate(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return false;
  }
  if (
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return false;
  }
  return true;
}

/** Subtle crisp tap for navigation tabs, filter buttons, and cards */
export function hapticTap(): void {
  if (!canVibrate()) return;
  try {
    navigator.vibrate(10);
  } catch {
    // ignore unsupported/blocked vibration calls
  }
}

/** Medium tactile feedback for favorites, pull-to-refresh threshold, and primary CTAs */
export function hapticMedium(): void {
  if (!canVibrate()) return;
  try {
    navigator.vibrate(18);
  } catch {
    // ignore
  }
}

/** Gentle double-pulse confirmation when refresh or action succeeds */
export function hapticSuccess(): void {
  if (!canVibrate()) return;
  try {
    navigator.vibrate([12, 36, 16]);
  } catch {
    // ignore
  }
}
