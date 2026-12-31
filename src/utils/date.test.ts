import { describe, expect, it } from 'vitest';
import {
  calcSleepHours,
  formatHoursHM,
  getDayOfYearInfo,
  minsToHHMM,
  parseDateKey,
  parseTaskInput,
  toDateKey,
} from './date';

describe('date utilities', () => {
  it('handles year rollover 31/12/2026 -> 01/01/2027 accurately', () => {
    const dec31 = getDayOfYearInfo(parseDateKey('2026-12-31'));
    expect(dec31).toEqual({ year: 2026, dayOfYear: 365, totalDays: 365, percent: 100 });

    const jan01 = getDayOfYearInfo(parseDateKey('2027-01-01'));
    expect(jan01).toEqual({ year: 2027, dayOfYear: 1, totalDays: 365, percent: 0 });
  });

  it('handles leap year 2028 correctly', () => {
    const leapEnd = getDayOfYearInfo(parseDateKey('2028-12-31'));
    expect(leapEnd.totalDays).toBe(366);
    expect(leapEnd.dayOfYear).toBe(366);
  });

  it('calculates sleep hours crossing midnight', () => {
    expect(minsToHHMM(1410)).toBe('23:30');
    expect(minsToHHMM(420)).toBe('07:00');
    expect(calcSleepHours(1410, 420)).toBe(7.5);
    expect(formatHoursHM(7.5)).toBe('7h30');
    expect(formatHoursHM(8)).toBe('8h');
  });

  it('parses quick task inputs with PT-BR times', () => {
    expect(parseTaskInput('15h orçamento')).toEqual({ time: '15:00', text: 'orçamento' });
    expect(parseTaskInput('19:30 corrida leve')).toEqual({ time: '19:30', text: 'corrida leve' });
    expect(parseTaskInput('Comprar livro')).toEqual({ time: '', text: 'Comprar livro' });
  });

  it('round-trips date keys', () => {
    const key = '2027-07-04';
    expect(toDateKey(parseDateKey(key))).toBe(key);
  });
});
