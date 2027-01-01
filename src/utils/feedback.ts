import { usePlannerStore } from '@/store/usePlannerStore';
import { triggerHaptic, type HapticPattern } from './haptics';
import { playSoftTone, type SoftToneKind } from './sound';

export type FeedbackEvent =
  | 'nav'
  | 'toggle-on'
  | 'toggle-off'
  | 'check'
  | 'uncheck'
  | 'water'
  | 'success'
  | 'celebrate';

const FEEDBACK_MAP: Record<FeedbackEvent, { haptic: HapticPattern; sound: SoftToneKind }> = {
  nav: { haptic: 'nav', sound: 'nav' },
  'toggle-on': { haptic: 'tap', sound: 'toggle-on' },
  'toggle-off': { haptic: 'tap', sound: 'toggle-off' },
  check: { haptic: 'check', sound: 'check' },
  uncheck: { haptic: 'tap', sound: 'uncheck' },
  water: { haptic: 'tap', sound: 'water' },
  success: { haptic: 'success', sound: 'check' },
  celebrate: { haptic: 'celebrate', sound: 'celebrate' },
};

/**
 * Feedback multissensorial unificado: combina vibração tátil sutil (Android/PWA)
 * com micro-som suave em Web Audio respeitando a preferência "Sons suaves".
 */
export function triggerFeedback(event: FeedbackEvent): void {
  const { haptic, sound } = FEEDBACK_MAP[event];
  triggerHaptic(haptic);
  let soundEnabled = true;
  try {
    soundEnabled = usePlannerStore.getState().settings.soundEnabled !== false;
  } catch {
    soundEnabled = true;
  }
  playSoftTone(sound, soundEnabled);
}
