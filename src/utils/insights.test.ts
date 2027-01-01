import { describe, expect, it } from 'vitest';
import type { DailyLog, GoalItem, HabitConfig, PlannerData, TaskItem } from '@/types/planner';
import {
  analyzeBodyMindPatterns,
  buildMorningBriefing,
  formatInsightsSummaryText,
  formatMorningBriefingText,
} from './insights';
import {
  getDefaultDailyLog,
  getEffectiveHabitTarget,
  getSleepWeeklyHealth,
  getWaterPaceProgress,
} from './selectors';

const BASE_HABITS: HabitConfig[] = [
  { id: 'sono', name: 'Sono', icon: 'moon', type: 'sleep', target: 8, step: 0.5, unit: 'h', active: true, builtin: true },
  { id: 'agua', name: 'Água', icon: 'droplets', type: 'water', target: 2.5, step: 0.25, unit: 'L', active: true, builtin: true },
  { id: 'treino', name: 'Treino', icon: 'dumbbell', type: 'workout', target: 6, step: 1, unit: 'x', active: true, builtin: true },
  { id: 'sem_acucar', name: 'Sem açúcar', icon: 'candy-off', type: 'nosugar', target: 1, step: 1, unit: 'dia', active: true, builtin: true },
  { id: 'leitura', name: 'Leitura', icon: 'book-open', type: 'reading', target: 20, step: 5, unit: 'pág.', active: true, builtin: true },
  { id: 'humor', name: 'Humor', icon: 'smile', type: 'mood', target: 1, step: 1, unit: '', active: true, builtin: true },
];

describe('getEffectiveHabitTarget', () => {
  it('returns base targets normally and gentler targets in minimalMode', () => {
    const sleep = BASE_HABITS[0];
    const water = BASE_HABITS[1];
    const reading = BASE_HABITS[4];
    const customNum: HabitConfig = {
      id: 'c1',
      name: 'Alongar',
      icon: 'check-circle',
      type: 'number',
      target: 10,
      step: 1,
      unit: 'min',
      active: true,
      builtin: false,
    };

    expect(getEffectiveHabitTarget(sleep, { ...getDefaultDailyLog(), minimalMode: false })).toBe(8);
    expect(getEffectiveHabitTarget(water, { ...getDefaultDailyLog(), minimalMode: false })).toBe(2.5);
    expect(getEffectiveHabitTarget(reading, { ...getDefaultDailyLog(), minimalMode: false })).toBe(20);

    const light = { ...getDefaultDailyLog(), minimalMode: true };
    expect(getEffectiveHabitTarget(sleep, light)).toBe(6.5);
    expect(getEffectiveHabitTarget(water, light)).toBe(1.5);
    expect(getEffectiveHabitTarget(reading, light)).toBe(5);
    expect(getEffectiveHabitTarget(customNum, light)).toBe(5);
  });
});

describe('getSleepWeeklyHealth', () => {
  it('calculates weekly sleep debt and handles midnight-crossing bedtime regularity', () => {
    const logs: Record<string, DailyLog> = {
      '2027-01-04': { ...getDefaultDailyLog(), sono: 6.5, sleepStart: 1430 }, // 23:50
      '2027-01-05': { ...getDefaultDailyLog(), sono: 7.0, sleepStart: 10 },   // 00:10
      '2027-01-06': { ...getDefaultDailyLog(), sono: 7.5, sleepStart: 1435 }, // 23:55
    };

    const health = getSleepWeeklyHealth(logs, '2027-01-06', 8);
    expect(health.loggedDays).toBe(3);
    expect(health.avgHours).toBe(7);
    expect(health.debtHours).toBe(3); // 1.5 + 1.0 + 0.5
    expect(health.regularityLabel).toBe('Ótima');
    expect(health.bedtimeSpreadMins).toBeLessThanOrEqual(15);
  });

  it('flags irregular bedtimes when spread exceeds 60 minutes', () => {
    const logs: Record<string, DailyLog> = {
      '2027-01-05': { ...getDefaultDailyLog(), sono: 8, sleepStart: 1320 }, // 22:00
      '2027-01-06': { ...getDefaultDailyLog(), sono: 8, sleepStart: 90 },   // 01:30
    };

    const health = getSleepWeeklyHealth(logs, '2027-01-06', 8);
    expect(health.debtHours).toBe(0);
    expect(health.regularityLabel).toBe('Irregular');
    expect(health.bedtimeSpreadMins).toBeGreaterThan(60);
  });
});

describe('getWaterPaceProgress', () => {
  it('computes midday ratio and evening cutoff', () => {
    const midday = new Date(2027, 0, 5, 14, 0, 0);
    const midPace = getWaterPaceProgress(midday, 7, 21);
    expect(midPace.ratio).toBeCloseTo(0.5, 2);
    expect(midPace.expectedLiters(2.5)).toBe(1.25);
    expect(midPace.isEveningCutoff).toBe(false);

    const night = new Date(2027, 0, 5, 21, 30, 0);
    const nightPace = getWaterPaceProgress(night, 7, 21);
    expect(nightPace.ratio).toBe(1);
    expect(nightPace.isEveningCutoff).toBe(true);
  });
});

describe('analyzeBodyMindPatterns', () => {
  it('returns onboarding message when logs are sparse', () => {
    const insights = analyzeBodyMindPatterns(
      { dailyLogs: {}, tasks: [], habits: BASE_HABITS, goals: [] },
      '2027-01-10'
    );
    expect(insights.length).toBeGreaterThanOrEqual(1);
    expect(insights[0].id).toBe('onboarding');
    expect(formatInsightsSummaryText(insights)).toContain('Coletando seus primeiros padrões');
  });

  it('detects sleep-debt, sleep-mood and workout-mood correlations', () => {
    const logs: Record<string, DailyLog> = {
      '2027-01-04': { ...getDefaultDailyLog(), sono: 8, sleepStart: 1380, treino: true, humor: 'otimo', energia: 'alta', agua: 2.5 },
      '2027-01-05': { ...getDefaultDailyLog(), sono: 8, sleepStart: 1390, treino: true, humor: 'bem', energia: 'alta', agua: 2.4 },
      '2027-01-06': { ...getDefaultDailyLog(), sono: 5.5, sleepStart: 1385, treino: false, humor: 'baixo', energia: 'baixa', agua: 1.0 },
      '2027-01-07': { ...getDefaultDailyLog(), sono: 6, sleepStart: 1395, treino: false, humor: 'dificil', energia: 'baixa', agua: 1.0 },
    };

    const insights = analyzeBodyMindPatterns(
      { dailyLogs: logs, tasks: [], habits: BASE_HABITS, goals: [] },
      '2027-01-07'
    );
    const ids = insights.map((i) => i.id);
    expect(ids).toContain('sleep-debt');
    expect(ids).toContain('sleep-mood');
    expect(ids).toContain('workout-mood');
    expect(ids).toContain('water-energy');
  });
});

describe('buildMorningBriefing', () => {
  it('summarizes priority tasks, upcoming goal step, and sleep-aware tip', () => {
    const tasks: TaskItem[] = [
      { id: 't1', date: '2027-01-05', time: '09:00', text: 'Reunião cliente', done: false, priority: true },
      { id: 't2', date: '2027-01-05', time: '14:00', text: 'Organizar arquivos', done: false },
    ];
    const goals: GoalItem[] = [
      {
        id: 'g1',
        category: 'Carreira',
        type: 'steps',
        title: 'Certificação',
        steps: [{ id: 's1', text: 'Estudar módulo 1', done: false, dueDate: '2027-01-12' }],
      },
    ];
    const logs: Record<string, DailyLog> = {
      '2027-01-04': { ...getDefaultDailyLog(), sono: 5.5, treino: true },
    };
    const data: Pick<PlannerData, 'settings' | 'dailyLogs' | 'tasks' | 'habits' | 'goals'> = {
      settings: { name: 'Gabriel', style: 'vidro', tone: 'escuro', autoDark: true, palette: 'vinho', lastSync: null },
      dailyLogs: logs,
      tasks,
      habits: BASE_HABITS,
      goals,
    };

    const briefing = buildMorningBriefing(data, '2027-01-05');
    expect(briefing.priorityTasks).toEqual(['09:00 Reunião cliente']);
    expect(briefing.pendingTasksCount).toBe(2);
    expect(briefing.yesterdaySleep).toBe(5.5);
    expect(briefing.upcomingSteps[0].stepText).toBe('Estudar módulo 1');
    expect(briefing.tip).toContain('Dia leve');

    const text = formatMorningBriefingText(briefing);
    expect(text).toContain('Reunião cliente');
    expect(text).toContain('Estudar módulo 1');
  });
});
