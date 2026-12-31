import { MONTH_NAMES, WEEKDAY_FULL } from './constants';

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  result.setDate(result.getDate() + days);
  return result;
}

export function getStartOfWeek(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const offset = d.getDay() === 0 ? -6 : 1 - d.getDay();
  d.setDate(d.getDate() + offset);
  return d;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export interface DayOfYearInfo {
  year: number;
  dayOfYear: number;
  totalDays: number;
  percent: number;
}

/**
 * Calcula corretamente o dia do ano e o percentual, inclusive em anos bissextos
 * e na virada 31/12/2026 -> 01/01/2027 (evita desvios de horário de verão via UTC).
 */
export function getDayOfYearInfo(date: Date): DayOfYearInfo {
  const year = date.getFullYear();
  const totalDays = isLeapYear(year) ? 366 : 365;
  const startUtc = Date.UTC(year, 0, 1);
  const currentUtc = Date.UTC(year, date.getMonth(), date.getDate());
  const dayOfYear = Math.floor((currentUtc - startUtc) / 86_400_000) + 1;
  const percent = Math.round((dayOfYear / totalDays) * 100);
  return { year, dayOfYear, totalDays, percent };
}

export function formatLongDatePtBr(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return `${WEEKDAY_FULL[d.getDay()]}, ${d.getDate()} de ${MONTH_NAMES[d.getMonth()].toLowerCase()}`;
}

export function formatMonthKey(year: number, month: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}`;
}

export function minsToHHMM(mins: number): string {
  const normalized = ((Math.round(mins) % 1440) + 1440) % 1440;
  const h = String(Math.floor(normalized / 60)).padStart(2, '0');
  const m = String(normalized % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export function calcSleepHours(sleepStartMins: number, wakeMins: number): number {
  let diff = wakeMins - sleepStartMins;
  if (diff <= 0) diff += 1440;
  return Math.round((diff / 60) * 100) / 100;
}

export function formatHoursHM(hours: number): string {
  if (!hours || hours <= 0) return '0h';
  const totalMins = Math.round(hours * 60);
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  if (m === 0) return `${h}h`;
  return `${h}h${String(m).padStart(2, '0')}`;
}

export function parseTaskInput(raw: string): { time: string; text: string } {
  const trimmed = raw.trim();
  const match = trimmed.match(/^(\d{1,2})(?:[:hH](\d{2})?)\s+(.+)$/);
  if (!match) {
    return { time: '', text: trimmed };
  }
  const hh = String(Math.min(23, Number(match[1]))).padStart(2, '0');
  const mm = match[2] ? String(Math.min(59, Number(match[2]))).padStart(2, '0') : '00';
  return {
    time: `${hh}:${mm}`,
    text: match[3].trim(),
  };
}

export function getGreeting(hour: number = new Date().getHours()): string {
  if (hour >= 5 && hour < 12) return 'Bom dia';
  if (hour >= 12 && hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

export function uid(): string {
  return `id_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
