export type HapticPattern = 'nav' | 'tap' | 'check' | 'success' | 'celebrate';

const PATTERNS: Record<HapticPattern, number | number[]> = {
  nav: 6,
  tap: 10,
  check: [14, 24, 10],
  success: [14, 32, 18],
  celebrate: [16, 40, 20, 40, 28],
};

/**
 * Feedback tátil sutil (principalmente Android/PWA).
 * Respeita o toggle "Animações fluidas" (data-motion="off") e falha silenciosamente sem suporte.
 */
export function triggerHaptic(pattern: HapticPattern = 'tap'): void {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    if (
      typeof document !== 'undefined' &&
      document.documentElement.getAttribute('data-motion') === 'off'
    ) {
      return;
    }
    navigator.vibrate(PATTERNS[pattern]);
  } catch {
    // fallback silencioso
  }
}
