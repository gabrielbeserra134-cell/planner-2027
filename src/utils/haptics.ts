export type HapticPattern = 'tap' | 'success' | 'celebrate';

const PATTERNS: Record<HapticPattern, number | number[]> = {
  tap: 8,
  success: [10, 30, 14],
  celebrate: [12, 40, 16, 40, 22],
};

/**
 * Feedback tátil sutil (principalmente Android/PWA).
 * Respeita prefers-reduced-motion e falha silenciosamente em navegadores sem suporte.
 */
export function triggerHaptic(pattern: HapticPattern = 'tap'): void {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    navigator.vibrate(PATTERNS[pattern]);
  } catch {
    // fallback silencioso
  }
}
