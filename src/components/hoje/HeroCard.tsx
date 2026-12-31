import { ChevronLeft, ChevronRight } from 'lucide-react';
import { GlassPanel, HabitIcon, ProgressRing } from '@/components/ui';
import { usePlannerStore } from '@/store/usePlannerStore';
import type { HabitType } from '@/types/planner';
import { MONTH_SHORT } from '@/utils/constants';
import {
  formatLongDatePtBr,
  getDayOfYearInfo,
  getGreeting,
  parseDateKey,
  toDateKey,
} from '@/utils/date';
import {
  formatHabitShortVal,
  getDefaultDailyLog,
  getHabitProgress,
  isHabitDone,
} from '@/utils/selectors';

const HABIT_ACCENT_VAR: Partial<Record<HabitType, string>> = {
  sleep: 'var(--accent-sleep)',
  water: 'var(--accent-water)',
  workout: 'var(--accent-workout)',
  supplements: 'var(--accent-supplements)',
  nosugar: 'var(--accent-nosugar)',
  reading: 'var(--accent-reading)',
  mood: 'var(--accent-mood)',
};

function HeroIllustration() {
  const hour = new Date().getHours();
  const isNight = hour >= 18 || hour < 6;

  if (isNight) {
    return (
      <svg
        viewBox="0 0 210 96"
        className="w-36 sm:w-44 h-auto opacity-90"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M10 16 Q 65 44 120 18 T 206 24"
          stroke="var(--text-subtle)"
          strokeWidth="1.3"
        />
        <circle cx="40" cy="30" r="2.6" fill="var(--accent)" />
        <circle cx="76" cy="33" r="2.4" fill="var(--text-main)" />
        <circle cx="110" cy="23" r="2.4" fill="var(--accent)" />
        <circle cx="150" cy="22" r="2.4" fill="var(--text-main)" />
        <path
          d="M140 56a20 20 0 1 0 18-26 15 15 0 0 1-18 26z"
          stroke="var(--text-main)"
          strokeWidth="2"
          fill="var(--glass-strong)"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 210 96"
      className="w-36 sm:w-44 h-auto opacity-90"
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="145"
        cy="48"
        r="21"
        stroke="var(--text-main)"
        strokeWidth="2"
        fill="var(--glass-strong)"
      />
      <g stroke="var(--accent)" strokeWidth="2" strokeLinecap="round">
        <line x1="145" y1="14" x2="145" y2="21" />
        <line x1="145" y1="75" x2="145" y2="82" />
        <line x1="111" y1="48" x2="118" y2="48" />
        <line x1="172" y1="48" x2="179" y2="48" />
        <line x1="121" y1="24" x2="126" y2="29" />
        <line x1="164" y1="67" x2="169" y2="72" />
        <line x1="169" y1="24" x2="164" y2="29" />
        <line x1="126" y1="67" x2="121" y2="72" />
      </g>
      <path
        d="M90 68h42a10 10 0 0 0 0-20 14 14 0 0 0-27-3 11 11 0 0 0-15 23z"
        fill="var(--glass-strong)"
        stroke="var(--text-muted)"
        strokeWidth="1.5"
      />
    </svg>
  );
}

export function HeroCard() {
  const userName = usePlannerStore((s) => s.settings.name);
  const selectedDateKey = usePlannerStore((s) => s.selectedDateKey);
  const habits = usePlannerStore((s) => s.habits);
  const supplements = usePlannerStore((s) => s.supplements);
  const dailyLogs = usePlannerStore((s) => s.dailyLogs);
  const shiftSelectedDate = usePlannerStore((s) => s.shiftSelectedDate);
  const goToToday = usePlannerStore((s) => s.goToToday);

  const todayKey = toDateKey(new Date());
  const isToday = selectedDateKey === todayKey;
  const selectedDate = parseDateKey(selectedDateKey);
  const dateLabel = formatLongDatePtBr(selectedDateKey);
  const yearInfo = getDayOfYearInfo(selectedDate);

  const activeHabits = habits.filter((h) => h.active);
  const log = dailyLogs[selectedDateKey]
    ? { ...getDefaultDailyLog(), ...dailyLogs[selectedDateKey] }
    : getDefaultDailyLog();
  const doneCount = activeHabits.filter((h) => isHabitDone(h, log, supplements, selectedDateKey)).length;

  const handleScrollToCard = (habitId: string) => {
    const el = document.getElementById(`card-${habitId}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <GlassPanel as="section" className="p-5 sm:p-7 flex flex-col justify-between gap-5 h-full">
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div
            className="flex items-center gap-1.5 text-xs font-medium min-w-0"
            style={{ color: 'var(--text-muted)' }}
          >
            <button
              type="button"
              onClick={() => shiftSelectedDate(-1)}
              aria-label="Dia anterior"
              className="p-1 rounded-lg transition hover:bg-[var(--glass-bg-hover)] cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <span className="capitalize truncate">{dateLabel}</span>
            <button
              type="button"
              onClick={() => shiftSelectedDate(1)}
              aria-label="Próximo dia"
              className="p-1 rounded-lg transition hover:bg-[var(--glass-bg-hover)] cursor-pointer shrink-0"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {!isToday ? (
            <button
              type="button"
              onClick={goToToday}
              className="px-3 py-1 rounded-full text-[11px] font-semibold glass-sub hover:brightness-110 transition cursor-pointer shrink-0"
            >
              Voltar para hoje
            </button>
          ) : null}
        </div>

        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-3xl sm:text-4xl xl:text-[2.75rem] font-extrabold tracking-tight leading-[1.06] break-words">
              {isToday ? (
                <>
                  {getGreeting()},
                  <br />
                  {userName}
                </>
              ) : (
                <>
                  Como foi
                  <br />
                  esse dia
                </>
              )}
            </h1>
            <p className="mt-2.5 text-sm" style={{ color: 'var(--text-muted)' }}>
              <strong className="tabular-nums">
                {doneCount} de {activeHabits.length}
              </strong>{' '}
              cuidados do dia {doneCount === 1 ? 'já foi feito' : 'já foram feitos'}.
            </p>
          </div>

          <div className="hidden sm:block shrink-0">
            <HeroIllustration />
          </div>
        </div>
      </div>

      {activeHabits.length > 0 ? (
        <div
          className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto max-w-full pb-1 pt-3 border-t"
          style={{ borderColor: 'var(--glass-border)' }}
        >
          {activeHabits.map((h) => {
            const prog = getHabitProgress(h, log, supplements, selectedDateKey);
            const done = isHabitDone(h, log, supplements, selectedDateKey);
            const shortVal = formatHabitShortVal(h, log, dailyLogs, selectedDateKey, supplements);
            const ringColor = HABIT_ACCENT_VAR[h.type] ?? 'var(--accent)';

            return (
              <button
                key={h.id}
                type="button"
                onClick={() => handleScrollToCard(h.id)}
                title={`Ir para ${h.name}`}
                className="habit-ring-btn shrink-0 bg-transparent border-0 text-inherit"
              >
                <ProgressRing
                  progress={prog}
                  size={48}
                  strokeWidth={3.8}
                  color={done || prog > 0 ? ringColor : 'var(--ring-fill)'}
                >
                  <HabitIcon
                    name={h.icon}
                    className="w-4 h-4"
                    style={{ color: done ? ringColor : 'var(--text-main)' }}
                  />
                </ProgressRing>
                <span className="text-[11px] font-semibold leading-tight max-w-[74px] truncate">
                  {h.name}
                </span>
                <span
                  className="text-[10px] leading-tight tabular-nums max-w-[74px] truncate"
                  style={{ color: 'var(--text-subtle)' }}
                >
                  {shortVal}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="pt-3 border-t" style={{ borderColor: 'var(--glass-border)' }}>
        <div className="flex items-center justify-between gap-2 text-[11px] mb-1.5">
          <span className="font-bold tabular-nums">{yearInfo.year}</span>
          <span className="tabular-nums text-right" style={{ color: 'var(--text-muted)' }}>
            Dia {yearInfo.dayOfYear} de {yearInfo.totalDays}, <strong>{yearInfo.percent}%</strong>{' '}
            do ano
          </span>
        </div>
        <div
          className="h-2 rounded-full overflow-hidden mb-1.5"
          style={{ background: 'var(--ring-track)' }}
        >
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${yearInfo.percent}%`, background: 'var(--accent)' }}
          />
        </div>
        <div className="grid grid-cols-12 text-center">
          {MONTH_SHORT.map((monthLabel, idx) => {
            const isCurrentMonth = idx === selectedDate.getMonth();
            return (
              <span
                key={monthLabel}
                className={`text-[9px] sm:text-[10px] ${isCurrentMonth ? 'font-bold' : ''}`}
                style={{ color: isCurrentMonth ? 'var(--text-main)' : 'var(--text-subtle)' }}
              >
                {monthLabel}
              </span>
            );
          })}
        </div>
      </div>
    </GlassPanel>
  );
}
