import type {
  DailyLog,
  GoalCategory,
  GoalItem,
  HabitConfig,
  NoSugarStatus,
  SupplementItem,
} from '@/types/planner';
import { MOODS, NO_SUGAR_MILESTONES, WEEKDAY_LETTER, WEEKDAY_SHORT } from './constants';
import { addDays, formatHoursHM, getStartOfWeek, parseDateKey, toDateKey } from './date';

export function getDefaultDailyLog(): DailyLog {
  return {
    sono: 0,
    sleepStart: 1410, // 23:30
    sleepWake: 420,   // 07:00
    agua: 0,
    treino: false,
    suplementos: {},
    semAcucar: null,
    leitura: 0,
    humor: null,
    energia: null,
    minimalMode: false,
    dayHighlight: '',
    dayClosed: false,
  };
}

export function getEffectiveHabitTarget(habit: HabitConfig, log?: DailyLog): number {
  const baseTarget = Number(habit.target || 1);
  if (!log?.minimalMode) return baseTarget;
  if (habit.type === 'sleep') {
    return Math.max(5.5, Math.round((baseTarget - 1.5) * 2) / 2);
  }
  if (habit.type === 'water') {
    return Math.max(1, Math.round(baseTarget * 0.6 * 4) / 4);
  }
  if (habit.type === 'reading') {
    return Math.max(1, Math.min(5, Math.ceil(baseTarget * 0.25)));
  }
  if (habit.type === 'number') {
    return Math.max(1, Math.ceil(baseTarget * 0.5));
  }
  return baseTarget;
}

export function normalizeSupplementDays(days?: number[]): number[] | undefined {
  if (!Array.isArray(days) || !days.length) return undefined;
  const unique = Array.from(
    new Set(
      days
        .map((d) => Math.floor(Number(d)))
        .filter((d) => Number.isFinite(d) && d >= 0 && d <= 6)
    )
  ).sort((a, b) => a - b);
  if (unique.length === 0 || unique.length === 7) return undefined;
  return unique;
}

export function isSupplementScheduledForDate(
  item: SupplementItem,
  dateKey?: string
): boolean {
  if (!dateKey || !item.days || item.days.length === 0 || item.days.length === 7) {
    return true;
  }
  const dayOfWeek = parseDateKey(dateKey).getDay();
  return item.days.includes(dayOfWeek);
}

export function getSupplementsForDate(
  supplements: readonly SupplementItem[] = [],
  dateKey?: string
): SupplementItem[] {
  if (!dateKey) return [...supplements];
  return supplements.filter((item) => isSupplementScheduledForDate(item, dateKey));
}

export function formatSupplementDaysLabel(days?: number[]): string {
  const norm = normalizeSupplementDays(days);
  if (!norm) return '';
  const key = norm.join(',');
  if (key === '1,2,3,4,5') return 'Seg–Sex';
  if (key === '0,6') return 'Fds';
  return norm.map((d) => WEEKDAY_SHORT[d]).join(', ');
}

export function getTakenSupplementsCount(
  log: DailyLog | undefined,
  supplements: readonly SupplementItem[] = [],
  dateKey?: string
): number {
  const scheduled = getSupplementsForDate(supplements, dateKey);
  if (!scheduled.length) return 0;
  const map = log?.suplementos ?? {};
  return scheduled.filter((s) => Boolean(map[s.id])).length;
}

export function isHabitDone(
  habit: HabitConfig,
  log?: DailyLog,
  supplements: readonly SupplementItem[] = [],
  dateKey?: string
): boolean {
  if (habit.type === 'supplements') {
    const scheduled = getSupplementsForDate(supplements, dateKey);
    if (!scheduled.length) return false;
    return getTakenSupplementsCount(log, scheduled) >= scheduled.length;
  }
  if (habit.type === 'nosugar') {
    return log?.semAcucar === 'ok';
  }
  const val = log?.[habit.id];
  if (habit.type === 'workout' || habit.type === 'toggle' || habit.type === 'mood') {
    return Boolean(val);
  }
  return Number(val || 0) >= Math.max(0.01, getEffectiveHabitTarget(habit, log));
}

export function getHabitProgress(
  habit: HabitConfig,
  log?: DailyLog,
  supplements: readonly SupplementItem[] = [],
  dateKey?: string
): number {
  if (habit.type === 'supplements') {
    const scheduled = getSupplementsForDate(supplements, dateKey);
    if (!scheduled.length) return 0;
    return Math.min(1, getTakenSupplementsCount(log, scheduled) / scheduled.length);
  }
  if (habit.type === 'nosugar') {
    return log?.semAcucar === 'ok' ? 1 : 0;
  }
  const val = log?.[habit.id];
  if (habit.type === 'workout' || habit.type === 'toggle' || habit.type === 'mood') {
    return val ? 1 : 0;
  }
  return Math.min(1, Math.max(0, Number(val || 0)) / Math.max(0.01, getEffectiveHabitTarget(habit, log)));
}

export function countWeeklyWorkouts(
  dailyLogs: Record<string, DailyLog>,
  refDate: Date
): number {
  const start = getStartOfWeek(refDate);
  let count = 0;
  for (let i = 0; i < 7; i++) {
    const key = toDateKey(addDays(start, i));
    if (dailyLogs[key]?.treino) count++;
  }
  return count;
}

export function formatHabitShortVal(
  habit: HabitConfig,
  log: DailyLog | undefined,
  dailyLogs: Record<string, DailyLog>,
  selectedDateKey: string,
  supplements: readonly SupplementItem[] = []
): string {
  if (habit.type === 'supplements') {
    const scheduled = getSupplementsForDate(supplements, selectedDateKey);
    if (supplements.length > 0 && scheduled.length === 0) return 'Folga';
    const taken = getTakenSupplementsCount(log, scheduled);
    return `${taken}/${scheduled.length}`;
  }
  if (habit.type === 'nosugar') {
    if (log?.semAcucar === 'ok') return 'sem';
    if (log?.semAcucar === 'broke') return 'comi';
    return 'marcar';
  }
  const val = log?.[habit.id];
  if (habit.type === 'sleep') {
    const hrs = Number(val || 0);
    return hrs > 0 ? formatHoursHM(hrs) : `0/${habit.target}h`;
  }
  if (habit.type === 'water') {
    return `${Number(val || 0).toFixed(2).replace('.', ',')} ${habit.unit}`;
  }
  if (habit.type === 'workout') {
    return `${countWeeklyWorkouts(dailyLogs, parseDateKey(selectedDateKey))} de ${habit.target}`;
  }
  if (habit.type === 'reading') {
    return `${Number(val || 0)} ${habit.unit}`;
  }
  if (habit.type === 'mood') {
    return MOODS.find((m) => m.id === val)?.label || 'marcar';
  }
  if (habit.type === 'toggle') {
    return val ? 'feito' : 'pendente';
  }
  return `${Number(val || 0)} ${habit.unit || ''}`.trim();
}

export function getDayRatio(
  habits: HabitConfig[],
  dailyLogs: Record<string, DailyLog>,
  dateKey: string,
  supplements: readonly SupplementItem[] = []
): number {
  const active = habits.filter((h) => {
    if (!h.active) return false;
    // Se há suplementos cadastrados mas nenhum está agendado neste dia da semana, não penaliza o dia
    if (h.type === 'supplements' && supplements.length > 0) {
      return getSupplementsForDate(supplements, dateKey).length > 0;
    }
    return true;
  });
  if (!active.length) return 0;
  const log = dailyLogs[dateKey];
  const doneCount = active.filter((h) => isHabitDone(h, log, supplements, dateKey)).length;
  return doneCount / active.length;
}

export function getGoalProgress(goal: GoalItem): number {
  if (goal.type === 'quantity') {
    return Math.min(
      100,
      Math.round((Number(goal.current || 0) / Math.max(1, Number(goal.target || 1))) * 100)
    );
  }
  if (!goal.steps.length) return 0;
  return Math.round((goal.steps.filter((s) => s.done).length / goal.steps.length) * 100);
}

export function getCategoryProgress(goals: GoalItem[], category: GoalCategory): number {
  const list = goals.filter((g) => g.category === category);
  if (!list.length) return 0;
  return Math.round(list.reduce((sum, g) => sum + getGoalProgress(g), 0) / list.length);
}

export interface NoSugarDaySummary {
  dateKey: string;
  day: number;
  status: NoSugarStatus;
}

export interface NoSugarStats {
  todayStatus: NoSugarStatus;
  currentStreak: number;
  bestRecord: number;
  nextMilestone: number | null;
  last14Days: NoSugarDaySummary[];
}

export function computeDerivedBestNoSugarStreak(dailyLogs: Record<string, DailyLog>): number {
  const okKeys = Object.keys(dailyLogs)
    .filter((k) => dailyLogs[k]?.semAcucar === 'ok')
    .sort();
  if (!okKeys.length) return 0;

  let best = 0;
  let run = 0;
  let prevKey: string | null = null;

  for (const key of okKeys) {
    if (prevKey && toDateKey(addDays(parseDateKey(prevKey), 1)) === key) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > best) best = run;
    prevKey = key;
  }
  return best;
}

/**
 * Calcula sequência atual, recorde histórico, próximo marco e últimos 14 dias do desafio Sem açúcar.
 * Regra: se `refDateKey` ainda não foi marcado (`null`), preserva a sequência até ontem;
 * qualquer dia passado em branco ou marcado como `'broke'` interrompe a sequência atual.
 */
export function getNoSugarStats(
  dailyLogs: Record<string, DailyLog>,
  refDateKey: string,
  storedBestRecord: number
): NoSugarStats {
  const refDate = parseDateKey(refDateKey);
  const todayStatus: NoSugarStatus = dailyLogs[refDateKey]?.semAcucar ?? null;

  let currentStreak = 0;
  if (todayStatus !== 'broke') {
    let cursor = todayStatus === 'ok' ? refDate : addDays(refDate, -1);
    while (dailyLogs[toDateKey(cursor)]?.semAcucar === 'ok') {
      currentStreak += 1;
      cursor = addDays(cursor, -1);
    }
  }

  const derivedBest = computeDerivedBestNoSugarStreak(dailyLogs);
  const bestRecord = Math.max(storedBestRecord || 0, derivedBest, currentStreak);
  const nextMilestone = NO_SUGAR_MILESTONES.find((m) => m > currentStreak) ?? null;

  const last14Days: NoSugarDaySummary[] = Array.from({ length: 14 }, (_, idx) => {
    const d = addDays(refDate, idx - 13);
    const dk = toDateKey(d);
    return {
      dateKey: dk,
      day: d.getDate(),
      status: dailyLogs[dk]?.semAcucar ?? null,
    };
  });

  return {
    todayStatus,
    currentStreak,
    bestRecord,
    nextMilestone,
    last14Days,
  };
}

export interface ReadingRhythmDot {
  dateKey: string;
  letter: string;
  pages: number;
  metTarget: boolean;
  isSelected: boolean;
}

export function getLast7ReadingDays(
  dailyLogs: Record<string, DailyLog>,
  refDateKey: string,
  targetPages: number
): ReadingRhythmDot[] {
  const refDate = parseDateKey(refDateKey);
  return Array.from({ length: 7 }, (_, idx) => {
    const d = addDays(refDate, idx - 6);
    const dk = toDateKey(d);
    const pages = Number(dailyLogs[dk]?.leitura || 0);
    const weekdayIdx = d.getDay() === 0 ? 6 : d.getDay() - 1; // 0=Seg .. 6=Dom
    return {
      dateKey: dk,
      letter: WEEKDAY_LETTER[weekdayIdx],
      pages,
      metTarget: pages >= Math.max(1, targetPages),
      isSelected: dk === refDateKey,
    };
  });
}

export interface SleepWeeklyHealth {
  loggedDays: number;
  avgHours: number | null;
  debtHours: number;
  bedtimeSpreadMins: number | null;
  regularityLabel: 'Ótima' | 'Boa' | 'Irregular' | null;
}

export function getSleepWeeklyHealth(
  dailyLogs: Record<string, DailyLog>,
  refDateKey: string,
  sleepTarget: number
): SleepWeeklyHealth {
  const refDate = parseDateKey(refDateKey);
  const safeTarget = Math.max(1, Number(sleepTarget || 8));
  let loggedDays = 0;
  let totalHours = 0;
  let debt = 0;
  const bedtimes: number[] = [];

  for (let idx = -6; idx <= 0; idx++) {
    const dk = toDateKey(addDays(refDate, idx));
    const entry = dailyLogs[dk];
    const hrs = Number(entry?.sono || 0);
    if (hrs > 0) {
      loggedDays += 1;
      totalHours += hrs;
      debt += Math.max(0, safeTarget - hrs);
      if (typeof entry?.sleepStart === 'number') {
        const normStart = entry.sleepStart < 720 ? entry.sleepStart + 1440 : entry.sleepStart;
        bedtimes.push(normStart);
      }
    }
  }

  let bedtimeSpreadMins: number | null = null;
  let regularityLabel: SleepWeeklyHealth['regularityLabel'] = null;
  if (bedtimes.length >= 2) {
    const mean = bedtimes.reduce((s, v) => s + v, 0) / bedtimes.length;
    const mad = bedtimes.reduce((s, v) => s + Math.abs(v - mean), 0) / bedtimes.length;
    bedtimeSpreadMins = Math.round(mad);
    regularityLabel =
      bedtimeSpreadMins <= 30 ? 'Ótima' : bedtimeSpreadMins <= 60 ? 'Boa' : 'Irregular';
  }

  return {
    loggedDays,
    avgHours: loggedDays > 0 ? Math.round((totalHours / loggedDays) * 100) / 100 : null,
    debtHours: Math.round(debt * 10) / 10,
    bedtimeSpreadMins,
    regularityLabel,
  };
}

export interface WaterPaceProgress {
  ratio: number;
  expectedLiters: (target: number) => number;
  isEveningCutoff: boolean;
}

export function getWaterPaceProgress(
  now: Date = new Date(),
  wakeHour = 7,
  stopHour = 21
): WaterPaceProgress {
  const currentHours = now.getHours() + now.getMinutes() / 60;
  const span = Math.max(1, stopHour - wakeHour);
  const ratio = Math.max(0, Math.min(1, (currentHours - wakeHour) / span));
  return {
    ratio,
    expectedLiters: (target: number) => Math.round(Math.max(0, target) * ratio * 100) / 100,
    isEveningCutoff: now.getHours() >= stopHour,
  };
}
