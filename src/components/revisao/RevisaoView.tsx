import { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { GlassPanel } from '@/components/ui';
import { usePlannerStore } from '@/store/usePlannerStore';
import type { MonthlyReview } from '@/types/planner';
import { MONTH_NAMES, MOODS } from '@/utils/constants';
import { formatMonthKey, toDateKey } from '@/utils/date';
import { MonthlyNumbersCard } from './MonthlyNumbersCard';
import { SleepMoodChart, type SleepMoodDayPoint } from './SleepMoodChart';
import { InsightsCard } from './InsightsCard';
import { LifeBalanceChart } from './LifeBalanceChart';

const EMPTY_REVIEW: MonthlyReview = {
  good: '',
  hard: '',
  next: '',
  rating: null,
};

const RATING_VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

export function RevisaoView() {
  const reviewCursor = usePlannerStore((s) => s.reviewCursor);
  const reviews = usePlannerStore((s) => s.reviews);
  const habits = usePlannerStore((s) => s.habits);
  const dailyLogs = usePlannerStore((s) => s.dailyLogs);
  const tasks = usePlannerStore((s) => s.tasks);

  const showNoSugar = habits.some((h) => h.id === 'sem_acucar' && h.active);

  const shiftReviewCursor = usePlannerStore((s) => s.shiftReviewCursor);
  const resetReviewCursor = usePlannerStore((s) => s.resetReviewCursor);
  const updateReview = usePlannerStore((s) => s.updateReview);

  const { year, month } = reviewCursor;
  const monthKey = formatMonthKey(year, month);
  const review = reviews[monthKey] ?? EMPTY_REVIEW;

  const now = new Date();
  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth();
  const monthNameLower = MONTH_NAMES[month].toLowerCase();
  const nextMonthNameLower = MONTH_NAMES[(month + 1) % 12].toLowerCase();

  const {
    avgSleepHours,
    waterTotalLiters,
    workoutsCount,
    pagesRead,
    noSugarDaysCount,
    doneTasks,
    totalTasks,
    chartPoints,
  } = useMemo(() => {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const moodMap = new Map(MOODS.map((m) => [m.id, m]));

    let sleepSum = 0;
    let sleepDays = 0;
    let waterSum = 0;
    let workouts = 0;
    let pages = 0;
    let noSugarDays = 0;

    const monthDateKeys = new Set<string>();
    const points: SleepMoodDayPoint[] = [];

    for (let day = 1; day <= daysInMonth; day++) {
      const dateKey = toDateKey(new Date(year, month, day));
      monthDateKeys.add(dateKey);

      const log = dailyLogs[dateKey];
      const sleepHours = Number(log?.sono || 0);
      if (sleepHours > 0) {
        sleepSum += sleepHours;
        sleepDays += 1;
      }

      waterSum += Number(log?.agua || 0);
      if (log?.treino) workouts += 1;
      pages += Number(log?.leitura || 0);
      if (log?.semAcucar === 'ok') noSugarDays += 1;

      const moodOpt = log?.humor ? moodMap.get(log.humor) : undefined;
      points.push({
        day,
        dateKey,
        sleepHours,
        moodScore: moodOpt ? moodOpt.score : null,
        moodLabel: moodOpt ? moodOpt.label : null,
        moodEmoji: moodOpt ? moodOpt.emoji : null,
      });
    }

    let doneT = 0;
    let totalT = 0;
    for (const task of tasks) {
      if (monthDateKeys.has(task.date)) {
        totalT += 1;
        if (task.done) doneT += 1;
      }
    }

    return {
      avgSleepHours: sleepDays > 0 ? sleepSum / sleepDays : null,
      waterTotalLiters: waterSum,
      workoutsCount: workouts,
      pagesRead: pages,
      noSugarDaysCount: noSugarDays,
      doneTasks: doneT,
      totalTasks: totalT,
      chartPoints: points,
    };
  }, [year, month, dailyLogs, tasks]);

  return (
    <div className="stagger-children flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Revisão do mês</h1>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
            Dez minutos no fim do mês. Fica guardado enquanto você escreve.
          </p>
        </div>

        <GlassPanel className="px-2 py-1.5 !rounded-2xl flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => shiftReviewCursor(-1)}
            aria-label="Mês anterior"
            className="p-1.5 rounded-xl transition hover:bg-[var(--glass-bg-hover)] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-2 text-xs font-semibold min-w-[125px] text-center tabular-nums">
            {MONTH_NAMES[month]} de {year}
          </span>
          <button
            type="button"
            onClick={() => shiftReviewCursor(1)}
            aria-label="Próximo mês"
            className="p-1.5 rounded-xl transition hover:bg-[var(--glass-bg-hover)] cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {!isCurrentMonth ? (
            <button
              type="button"
              onClick={resetReviewCursor}
              className="px-2.5 py-1 text-[11px] font-semibold glass-sub hover:brightness-110 ml-0.5 cursor-pointer"
            >
              Esse mês
            </button>
          ) : null}
        </GlassPanel>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <GlassPanel as="section" className="xl:col-span-7 p-5 sm:p-6 flex flex-col gap-4 min-w-0">
          <h2 className="font-bold text-base">Como foi {monthNameLower}?</h2>

          <div>
            <label htmlFor="rev-good" className="text-xs font-semibold mb-1.5 block">
              O que foi bom?
            </label>
            <textarea
              id="rev-good"
              rows={3}
              className="pill-input w-full px-3.5 py-2.5 text-sm resize-y"
              placeholder="Uma coisa já serve"
              value={review.good}
              onChange={(e) => updateReview(monthKey, { good: e.target.value })}
            />
          </div>

          <div>
            <label htmlFor="rev-hard" className="text-xs font-semibold mb-1.5 block">
              O que foi difícil?
            </label>
            <textarea
              id="rev-hard"
              rows={3}
              className="pill-input w-full px-3.5 py-2.5 text-sm resize-y"
              placeholder="Sem se cobrar"
              value={review.hard}
              onChange={(e) => updateReview(monthKey, { hard: e.target.value })}
            />
          </div>

          <div>
            <label htmlFor="rev-next" className="text-xs font-semibold mb-1.5 block">
              O que vai continuar em {nextMonthNameLower}?
            </label>
            <textarea
              id="rev-next"
              rows={3}
              className="pill-input w-full px-3.5 py-2.5 text-sm resize-y"
              placeholder="Uma coisa pequena"
              value={review.next}
              onChange={(e) => updateReview(monthKey, { next: e.target.value })}
            />
          </div>

          <div>
            <span className="text-xs font-semibold mb-2 block">
              Que nota você dá para o mês?
            </span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Nota do mês de 1 a 10">
              {RATING_VALUES.map((n) => {
                const selected = review.rating === n;
                return (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => updateReview(monthKey, { rating: selected ? null : n })}
                    className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-xs font-bold tabular-nums transition cursor-pointer ${
                      selected ? '' : 'glass-sub hover:brightness-110'
                    }`}
                    style={
                      selected
                        ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                        : undefined
                    }
                  >
                    {n}
                  </button>
                );
              })}
            </div>
          </div>
        </GlassPanel>

        <div className="xl:col-span-5 flex flex-col gap-5 min-w-0">
          <MonthlyNumbersCard
            avgSleepHours={avgSleepHours}
            waterTotalLiters={waterTotalLiters}
            workoutsCount={workoutsCount}
            pagesRead={pagesRead}
            doneTasks={doneTasks}
            totalTasks={totalTasks}
            showNoSugar={showNoSugar}
            noSugarDaysCount={noSugarDaysCount}
          />

          <SleepMoodChart key={monthKey} month={month} points={chartPoints} />
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-7 min-w-0">
          <InsightsCard />
        </div>
        <div className="xl:col-span-5 min-w-0">
          <LifeBalanceChart />
        </div>
      </div>
    </div>
  );
}
