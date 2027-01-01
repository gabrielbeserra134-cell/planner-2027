import { type TouchEvent, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, Feather, MoonStar } from 'lucide-react';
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
import { triggerHaptic } from '@/utils/haptics';
import { playSoftTone } from '@/utils/sound';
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
        viewBox="0 0 132 76"
        className="w-[104px] sm:w-40 h-auto opacity-95"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="38" cy="24" r="2.6" fill="var(--text-subtle)" />
        <circle cx="58" cy="14" r="2" fill="var(--accent)" opacity="0.85" />
        <circle cx="106" cy="26" r="2.4" fill="var(--text-subtle)" />
        <path
          d="M74 18a20 20 0 1 0 19 27 15.5 15.5 0 0 1-19-27z"
          fill="var(--accent)"
        />
        <line
          x1="8"
          y1="62"
          x2="124"
          y2="62"
          stroke="var(--text-main)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 132 76"
      className="w-[104px] sm:w-40 h-auto opacity-95"
      fill="none"
      aria-hidden="true"
    >
      <g stroke="var(--ring-track)" strokeWidth="4.5" strokeLinecap="round">
        <line x1="66" y1="8" x2="66" y2="18" />
        <line x1="41" y1="15" x2="46" y2="23" />
        <line x1="91" y1="15" x2="86" y2="23" />
        <line x1="22" y1="31" x2="31" y2="36" />
        <line x1="110" y1="31" x2="101" y2="36" />
        <line x1="14" y1="53" x2="24" y2="53" />
        <line x1="118" y1="53" x2="108" y2="53" />
      </g>
      <path d="M36 62a30 30 0 0 1 60 0z" fill="var(--accent)" />
      <line
        x1="8"
        y1="62"
        x2="124"
        y2="62"
        stroke="var(--text-main)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function HeroCard() {
  const userName = usePlannerStore((s) => s.settings.name);
  const soundEnabled = usePlannerStore((s) => s.settings.soundEnabled !== false);
  const selectedDateKey = usePlannerStore((s) => s.selectedDateKey);
  const habits = usePlannerStore((s) => s.habits);
  const supplements = usePlannerStore((s) => s.supplements);
  const dailyLogs = usePlannerStore((s) => s.dailyLogs);
  const shiftSelectedDate = usePlannerStore((s) => s.shiftSelectedDate);
  const goToToday = usePlannerStore((s) => s.goToToday);
  const toggleMinimalMode = usePlannerStore((s) => s.toggleMinimalMode);
  const setCloseDayOpen = usePlannerStore((s) => s.setCloseDayOpen);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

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
  const isAllDone = activeHabits.length > 0 && doneCount === activeHabits.length;
  const highlightText = log.dayHighlight?.trim() ?? '';

  const prevAllDoneRef = useRef<{ dateKey: string; allDone: boolean }>({
    dateKey: selectedDateKey,
    allDone: isAllDone,
  });

  useEffect(() => {
    const prev = prevAllDoneRef.current;
    if (prev.dateKey !== selectedDateKey) {
      prevAllDoneRef.current = { dateKey: selectedDateKey, allDone: isAllDone };
      return;
    }
    if (!prev.allDone && isAllDone) {
      triggerHaptic('celebrate');
      playSoftTone('celebrate', soundEnabled);
    }
    prevAllDoneRef.current = { dateKey: selectedDateKey, allDone: isAllDone };
  }, [selectedDateKey, isAllDone, soundEnabled]);

  const handleTouchStart = (e: TouchEvent<HTMLElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: TouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > 55 && Math.abs(dy) < 40) {
      shiftSelectedDate(dx < 0 ? 1 : -1);
    }
  };

  const handleScrollToCard = (habitId: string) => {
    const el = document.getElementById(`card-${habitId}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const currentMonth = selectedDate.getMonth();

  return (
    <GlassPanel
      as="section"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className={`p-4 sm:p-6 flex flex-col justify-between gap-4 sm:gap-5 h-full ${
        isAllDone ? 'hero-celebrate' : ''
      }`.trim()}
    >
      <div className="flex flex-col gap-3.5 sm:gap-5">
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

          <div className="flex items-center gap-1.5 flex-wrap">
            {!isToday ? (
              <button
                type="button"
                onClick={goToToday}
                className="px-3 py-1 rounded-full text-[11px] font-semibold glass-sub hover:brightness-110 transition cursor-pointer shrink-0"
              >
                Voltar para hoje
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => {
                toggleMinimalMode(selectedDateKey);
                triggerHaptic('tap');
              }}
              aria-pressed={Boolean(log.minimalMode)}
              className="px-2.5 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer shrink-0 hover:brightness-110"
              style={
                log.minimalMode
                  ? {
                      background: 'var(--accent)',
                      color: 'var(--accent-ink)',
                      border: '1px solid var(--accent)',
                    }
                  : {
                      background: 'var(--sub-bg)',
                      color: 'var(--text-main)',
                      border: '1px solid var(--glass-border)',
                    }
              }
            >
              <Feather className="w-3 h-3" aria-hidden="true" />
              <span>Dia leve</span>
            </button>

            <button
              type="button"
              onClick={() => setCloseDayOpen(true)}
              className="px-2.5 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer shrink-0 hover:brightness-110"
              style={
                log.dayClosed
                  ? {
                      background: 'color-mix(in srgb, var(--accent) 16%, transparent)',
                      color: 'var(--text-main)',
                      border: '1px solid color-mix(in srgb, var(--accent) 55%, transparent)',
                    }
                  : {
                      background: 'var(--sub-bg)',
                      color: 'var(--text-main)',
                      border: '1px solid var(--glass-border)',
                    }
              }
            >
              <MoonStar
                className="w-3 h-3"
                style={log.dayClosed ? { color: 'var(--accent)' } : undefined}
                aria-hidden="true"
              />
              <span>{log.dayClosed ? '✓ Fechado' : 'Fechar dia'}</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-[28px] sm:text-4xl xl:text-[2.65rem] font-extrabold tracking-tight leading-[1.06] break-words">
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
            <p className="mt-2 text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
              <strong className="tabular-nums">
                {doneCount} de {activeHabits.length}
              </strong>{' '}
              cuidados do dia {doneCount === 1 ? 'já foi feito' : 'já foram feitos'}.
            </p>
            {highlightText ? (
              <p
                className="mt-1 text-xs truncate max-w-full"
                style={{ color: 'var(--text-subtle)' }}
                title={highlightText}
              >
                ✦ {highlightText}
              </p>
            ) : null}
          </div>

          <div className="shrink-0">
            <HeroIllustration />
          </div>
        </div>
      </div>

      {activeHabits.length > 0 ? (
        <div
          className="flex flex-wrap justify-center gap-x-1.5 gap-y-2.5 sm:gap-x-2 pt-3 border-t"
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
                className="habit-ring-btn w-[74px] sm:w-[80px] sm:px-1.5 sm:py-2 bg-transparent border-0 text-inherit"
              >
                <ProgressRing
                  progress={prog}
                  size={48}
                  strokeWidth={4.8}
                  color={done || prog > 0 ? ringColor : 'var(--ring-fill)'}
                  innerFill={done ? ringColor : undefined}
                >
                  <HabitIcon
                    name={h.icon}
                    className="w-4 h-4"
                    style={{ color: done ? 'var(--accent-ink)' : 'var(--text-main)' }}
                  />
                </ProgressRing>
                <span className="text-[11px] font-semibold leading-tight text-center w-full break-words">
                  {h.id === 'suplementos' ? (
                    <>
                      <span className="sm:hidden">Suplem.</span>
                      <span className="hidden sm:inline">{h.name}</span>
                    </>
                  ) : (
                    h.name
                  )}
                </span>
                <span
                  className="text-[10px] leading-tight tabular-nums text-center w-full truncate"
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
            const isCurrentMonth = idx === currentMonth;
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
