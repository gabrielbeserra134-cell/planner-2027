import type { PlannerData } from '@/types/planner';
import { MOODS } from './constants';
import { addDays, formatHoursHM, getGreeting, parseDateKey, toDateKey } from './date';
import { countWeeklyWorkouts, getSleepWeeklyHealth } from './selectors';

export interface PlannerInsight {
  id: string;
  category: 'sono' | 'energia' | 'habitos' | 'foco';
  title: string;
  detail: string;
  tone: 'positive' | 'caution' | 'neutral';
}

export interface UpcomingGoalStepSummary {
  goalTitle: string;
  stepText: string;
  dueDate: string;
}

export interface MorningBriefingData {
  greeting: string;
  dateKey: string;
  priorityTasks: string[];
  pendingTasksCount: number;
  upcomingSteps: UpcomingGoalStepSummary[];
  workoutsDone: number;
  workoutTarget: number;
  yesterdaySleep: number | null;
  sleepTarget: number;
  tip: string;
}

const MOOD_SCORE_MAP = new Map(MOODS.map((m) => [m.id, m.score]));
const ENERGY_SCORE_MAP: Record<string, number> = {
  baixa: 1,
  media: 2,
  alta: 3,
};

function avg(nums: number[]): number {
  return nums.reduce((s, n) => s + n, 0) / nums.length;
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function analyzeBodyMindPatterns(
  data: Pick<PlannerData, 'dailyLogs' | 'tasks' | 'habits' | 'goals'>,
  refDateKey: string,
  lookbackDays = 30
): PlannerInsight[] {
  const insights: PlannerInsight[] = [];
  const refDate = parseDateKey(refDateKey);
  const sleepTarget = data.habits.find((h) => h.id === 'sono')?.target ?? 8;
  const waterTarget = data.habits.find((h) => h.id === 'agua')?.target ?? 2.5;
  const noSugarActive = data.habits.some((h) => h.id === 'sem_acucar' && h.active);

  // 1. Regularidade e dívida de sono da última semana
  const sleepHealth = getSleepWeeklyHealth(data.dailyLogs, refDateKey, sleepTarget);
  if (sleepHealth.loggedDays >= 2) {
    if (sleepHealth.debtHours >= 3) {
      insights.push({
        id: 'sleep-debt',
        category: 'sono',
        tone: 'caution',
        title: `Dívida de sono de ${formatHoursHM(sleepHealth.debtHours)} nos últimos 7 dias`,
        detail: `Sua média ficou em ${formatHoursHM(sleepHealth.avgHours ?? 0)} contra meta de ${String(
          sleepTarget
        ).replace('.', ',')}h. Priorize dormir 30 min mais cedo nas próximas noites.`,
      });
    } else if (sleepHealth.regularityLabel === 'Ótima' && sleepHealth.bedtimeSpreadMins !== null) {
      insights.push({
        id: 'sleep-regular',
        category: 'sono',
        tone: 'positive',
        title: 'Ritmo circadiano muito estável',
        detail: `Seu horário de dormir variou apenas ±${sleepHealth.bedtimeSpreadMins} min na semana — isso melhora muito a recuperação mental e o humor.`,
      });
    } else if (sleepHealth.regularityLabel === 'Irregular' && sleepHealth.bedtimeSpreadMins !== null) {
      insights.push({
        id: 'sleep-irregular',
        category: 'sono',
        tone: 'caution',
        title: `Horário de dormir variou ±${sleepHealth.bedtimeSpreadMins} min`,
        detail:
          'Mesmo dormindo horas suficientes, variar demais o horário desregula seu relógio biológico. Tente fixar uma janela de 30 minutos.',
      });
    }
  }

  // Coletar amostras dos últimos N dias
  const goodSleepMood: number[] = [];
  const shortSleepMood: number[] = [];
  const workoutMood: number[] = [];
  const restMood: number[] = [];
  const workoutEnergy: number[] = [];
  const restEnergy: number[] = [];
  const hydratedEnergy: number[] = [];
  const lowWaterEnergy: number[] = [];
  const noSugarTaskRates: number[] = [];
  const sugarTaskRates: number[] = [];
  const noSugarMood: number[] = [];
  const sugarMood: number[] = [];

  for (let i = lookbackDays - 1; i >= 0; i--) {
    const dk = toDateKey(addDays(refDate, -i));
    const log = data.dailyLogs[dk];
    if (!log) continue;

    const moodScore = log.humor ? MOOD_SCORE_MAP.get(log.humor) : undefined;
    const energyScore = log.energia ? ENERGY_SCORE_MAP[log.energia] : undefined;
    const sleepHrs = Number(log.sono || 0);
    const waterL = Number(log.agua || 0);

    if (sleepHrs > 0 && moodScore !== undefined) {
      if (sleepHrs >= sleepTarget - 0.5) goodSleepMood.push(moodScore);
      else shortSleepMood.push(moodScore);
    }

    if (moodScore !== undefined) {
      if (log.treino) workoutMood.push(moodScore);
      else restMood.push(moodScore);
    }

    if (energyScore !== undefined) {
      if (log.treino) workoutEnergy.push(energyScore);
      else restEnergy.push(energyScore);
      if (waterL >= waterTarget * 0.8) hydratedEnergy.push(energyScore);
      else if (waterL > 0) lowWaterEnergy.push(energyScore);
    }

    if (noSugarActive && (log.semAcucar === 'ok' || log.semAcucar === 'broke')) {
      const dayTasks = data.tasks.filter((t) => t.date === dk);
      if (dayTasks.length > 0) {
        const rate = dayTasks.filter((t) => t.done).length / dayTasks.length;
        if (log.semAcucar === 'ok') noSugarTaskRates.push(rate);
        else sugarTaskRates.push(rate);
      }
      if (moodScore !== undefined) {
        if (log.semAcucar === 'ok') noSugarMood.push(moodScore);
        else sugarMood.push(moodScore);
      }
    }
  }

  // 2. Sono × Humor
  if (goodSleepMood.length >= 2 && shortSleepMood.length >= 2) {
    const diff = round1(avg(goodSleepMood) - avg(shortSleepMood));
    if (diff >= 0.4) {
      insights.push({
        id: 'sleep-mood',
        category: 'sono',
        tone: 'positive',
        title: `Dormir perto de ${String(sleepTarget).replace('.', ',')}h eleva seu humor`,
        detail: `Média de humor ${round1(avg(goodSleepMood))}/5 nos dias bem dormidos contra ${round1(
          avg(shortSleepMood)
        )}/5 quando dormiu menos.`,
      });
    }
  }

  // 3. Treino × Humor / Energia
  if (workoutMood.length >= 2 && restMood.length >= 2) {
    const diff = round1(avg(workoutMood) - avg(restMood));
    if (diff >= 0.35) {
      insights.push({
        id: 'workout-mood',
        category: 'habitos',
        tone: 'positive',
        title: 'Treino melhora seu humor no mesmo dia',
        detail: `Nos dias com treino, seu humor médio sobe para ${round1(
          avg(workoutMood)
        )}/5 (versus ${round1(avg(restMood))}/5 sem treino).`,
      });
    }
  }

  if (workoutEnergy.length >= 2 && restEnergy.length >= 2) {
    const diff = avg(workoutEnergy) - avg(restEnergy);
    if (diff >= 0.3) {
      insights.push({
        id: 'workout-energy',
        category: 'energia',
        tone: 'positive',
        title: 'Dias de treino aumentam sua bateria física',
        detail: 'Sua energia registrada foi consistentemente maior quando você treinou.',
      });
    }
  }

  // 4. Hidratação × Energia
  if (hydratedEnergy.length >= 2 && lowWaterEnergy.length >= 2) {
    const diff = avg(hydratedEnergy) - avg(lowWaterEnergy);
    if (diff >= 0.3) {
      insights.push({
        id: 'water-energy',
        category: 'energia',
        tone: 'positive',
        title: 'Boa hidratação sustenta sua energia',
        detail: `Quando bebeu ao menos 80% da meta de água, sua bateria física foi visivelmente maior.`,
      });
    }
  }

  // 5. Sem açúcar × Foco / Humor
  if (noSugarTaskRates.length >= 2 && sugarTaskRates.length >= 2) {
    const okPct = Math.round(avg(noSugarTaskRates) * 100);
    const brokePct = Math.round(avg(sugarTaskRates) * 100);
    if (okPct - brokePct >= 12) {
      insights.push({
        id: 'nosugar-focus',
        category: 'foco',
        tone: 'positive',
        title: 'Sem açúcar aumenta seu foco nas tarefas',
        detail: `Você concluiu ${okPct}% da Agenda nos dias sem açúcar, contra ${brokePct}% quando consumiu açúcar.`,
      });
    }
  } else if (noSugarMood.length >= 2 && sugarMood.length >= 2) {
    const diff = round1(avg(noSugarMood) - avg(sugarMood));
    if (diff >= 0.4) {
      insights.push({
        id: 'nosugar-mood',
        category: 'habitos',
        tone: 'positive',
        title: 'Dias sem açúcar estabilizam seu humor',
        detail: `Humor médio de ${round1(avg(noSugarMood))}/5 nos dias sem açúcar contra ${round1(
          avg(sugarMood)
        )}/5 quando quebrou o desafio.`,
      });
    }
  }

  if (insights.length < 1) {
    insights.push({
      id: 'onboarding',
      category: 'habitos',
      tone: 'neutral',
      title: 'Coletando seus primeiros padrões',
      detail:
        'Continue registrando sono, água, treino, humor e energia por 3 a 5 dias. O planner cruza esses dados automaticamente para mostrar o que mais eleva seu bem-estar.',
    });
  }

  return insights.slice(0, 5);
}

export function buildMorningBriefing(
  data: Pick<PlannerData, 'settings' | 'dailyLogs' | 'tasks' | 'habits' | 'goals'>,
  dateKey: string
): MorningBriefingData {
  const refDate = parseDateKey(dateKey);
  const yesterdayKey = toDateKey(addDays(refDate, -1));
  const sleepTarget = data.habits.find((h) => h.id === 'sono')?.target ?? 8;
  const workoutTarget = data.habits.find((h) => h.id === 'treino')?.target ?? 6;
  const workoutsDone = countWeeklyWorkouts(data.dailyLogs, refDate);
  const yesterdaySleepRaw = Number(data.dailyLogs[yesterdayKey]?.sono || 0);
  const yesterdaySleep = yesterdaySleepRaw > 0 ? yesterdaySleepRaw : null;

  const pendingTasks = data.tasks
    .filter((t) => t.date === dateKey && !t.done)
    .sort((a, b) => {
      const pDiff = Number(Boolean(b.priority)) - Number(Boolean(a.priority));
      if (pDiff !== 0) return pDiff;
      return (a.time || '99:99').localeCompare(b.time || '99:99');
    });

  const priorityTasks = pendingTasks
    .filter((t) => t.priority)
    .slice(0, 3)
    .map((t) => (t.time ? `${t.time} ${t.text}` : t.text));

  const fallbackTop =
    priorityTasks.length > 0
      ? priorityTasks
      : pendingTasks
          .slice(0, 3)
          .map((t) => (t.time ? `${t.time} ${t.text}` : t.text));

  const upcomingSteps: UpcomingGoalStepSummary[] = [];
  for (const goal of data.goals) {
    if (goal.type !== 'steps') continue;
    for (const step of goal.steps) {
      if (!step.done && step.dueDate) {
        upcomingSteps.push({
          goalTitle: goal.title,
          stepText: step.text,
          dueDate: step.dueDate,
        });
      }
    }
  }
  upcomingSteps.sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  let tip = 'Escolha até 3 prioridades logo cedo e avance um passo pequeno por vez.';
  if (yesterdaySleep !== null && yesterdaySleep < sleepTarget - 1) {
    tip = `Como ontem você dormiu ${formatHoursHM(yesterdaySleep)}, considere ativar o "Dia leve" e focar no essencial hoje.`;
  } else if (priorityTasks.length > 0) {
    tip = 'Comece pela primeira prioridade antes de checar distrações — use 25 min de Modo Foco.';
  } else if (pendingTasks.length > 3) {
    tip = 'Você tem mais de 3 tarefas hoje. Marque até 3 estrelas como prioridades para reduzir a fadiga mental.';
  }

  return {
    greeting: `${getGreeting()}, ${data.settings.name}!`,
    dateKey,
    priorityTasks: fallbackTop,
    pendingTasksCount: pendingTasks.length,
    upcomingSteps: upcomingSteps.slice(0, 3),
    workoutsDone,
    workoutTarget,
    yesterdaySleep,
    sleepTarget,
    tip,
  };
}

export function formatMorningBriefingText(briefing: MorningBriefingData): string {
  const lines: string[] = [briefing.greeting];

  if (briefing.priorityTasks.length > 0) {
    lines.push(
      `Foco de hoje (${briefing.pendingTasksCount} ${
        briefing.pendingTasksCount === 1 ? 'pendente' : 'pendentes'
      }): ${briefing.priorityTasks.join(' • ')}.`
    );
  } else {
    lines.push('Agenda de hoje livre por enquanto — ótima chance de avançar uma meta de 2027.');
  }

  const sleepPart =
    briefing.yesterdaySleep !== null
      ? `Sono ontem: ${formatHoursHM(briefing.yesterdaySleep)}`
      : `Meta de sono: ${String(briefing.sleepTarget).replace('.', ',')}h`;
  lines.push(`${sleepPart} | Treinos na semana: ${briefing.workoutsDone} de ${briefing.workoutTarget}.`);

  if (briefing.upcomingSteps.length > 0) {
    const nextStep = briefing.upcomingSteps[0];
    lines.push(`Próximo prazo de meta: "${nextStep.stepText}" (${nextStep.goalTitle}) até ${nextStep.dueDate}.`);
  }

  lines.push(`Dica: ${briefing.tip}`);
  return lines.join('\n');
}

export function formatInsightsSummaryText(insights: PlannerInsight[]): string {
  if (!insights.length) {
    return 'Ainda não há dados suficientes para cruzar seus padrões. Continue registrando seus dias!';
  }
  const bullets = insights.map((item) => `• ${item.title}: ${item.detail}`);
  return `Padrões detectados no seu planner:\n${bullets.join('\n')}`;
}
