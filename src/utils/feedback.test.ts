import { describe, expect, it } from 'vitest';
import { triggerFeedback, type FeedbackEvent } from './feedback';

const ALL_EVENTS: FeedbackEvent[] = [
  'nav',
  'toggle-on',
  'toggle-off',
  'check',
  'uncheck',
  'water',
  'success',
  'celebrate',
];

describe('triggerFeedback', () => {
  it('runs safely in environments without vibrate or AudioContext', () => {
    for (const evt of ALL_EVENTS) {
      expect(() => triggerFeedback(evt)).not.toThrow();
    }
  });
});
