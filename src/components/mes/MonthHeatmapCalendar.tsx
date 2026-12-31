import { useMemo } from 'react';
import { GlassPanel } from '@/components/ui';
import { resolveEffectiveTone } from '@/hooks/useThemeSync';
import type { DailyLog, HabitConfig, SupplementItem, TaskItem, ToneMode } from '@/types/planner';
import { MONTH_NAMES, WEEKDAY_SHORT } from '@/utils/constants';
import { toDateKey } from '@/utils/date';
import { getDayRatio, isHabitDone } from '@/utils/selectors';

export interface MonthHeatmapCalendarProps {
  year: number;
  month: number;
  daysInMonth: number;
  firstWeekday: number;
  todayKey: string;
  habits: HabitConfig[];
  supplements: SupplementItem[];
  dailyLogs: Record<string, DailyLog>;
  tasks: TaskItem[];
  tone: ToneMode;
  autoDark: boolean;
  onSelectDay: (dateKey: string) => void;
}

type HeatLevel = 0 | 1 | 2 | 3 | 4;

function getHeatLevel(ratio: number): HeatLevel {
  if (ratio <= 0) return 0;
  if (ratio < 0.35) return 1;
  if (ratio < 0.6) return 2;
  if (ratio < 0.85) return 3;
  return 4;
}

function getHeatBackground(level: HeatLevel): string {
  return `var(--heat-${level})`;
}

function getHeatTextColor(level: HeatLevel, effectiveTone: ToneMode): string {
  if (level === 4) return 'var(--accent-ink)';
  if (level === 3 && effectiveTone === 'escuro') return 'var(--accent-ink)';
  return 'var(--text-main)';
}

function getPendingDotColor(level: HeatLevel, effectiveTone: ToneMode): string {
  if (level === 4) return 'var(--accent-ink)';
  if (level === 3) {
    return effectiveTone === 'escuro' ? 'var(--accent-ink)' : 'var(--text-main)';
  }
  return 'var(--accent)';
}

export function MonthHeatmapCalendar({
  year,
  month,
  daysInMonth,
  firstWeekday,
  todayKey,
  habits,
  supplements,
  dailyLogs,
  tasks,
  tone,
  autoDark,
  onSelectDay,
}: MonthHeatmapCalendarProps) {
  const effectiveTone = resolveEffectiveTone(tone, autoDark);
  const activeHabits = useMemo(() => habits.filter((h) => h.active), [habits]);

  const pendingDates = useMemo(() => {
    const set = new Set<string>();
    for (const task of tasks) {
      if (!task.done) set.add(task.date);
    }
    return set;
  }, [tasks]);

  const cells = useMemo(() => {
    const result: Array<{
      day: number;
      dateKey: string;
      ratio: number;
      doneCount: number;
      level: HeatLevel;
      isToday: boolean;
      hasPending: boolean;
    }> = [];

    for (let day = 1; day <= daysInMonth; day++) {
      const dateKey = toDateKey(new Date(year, month, day));
      const ratio = getDayRatio(habits, dailyLogs, dateKey, supplements);
      const log = dailyLogs[dateKey];
      const doneCount = activeHabits.filter((h) => isHabitDone(h, log, supplements, dateKey)).length;
      result.push({
        day,
        dateKey,
        ratio,
        doneCount,
        level: getHeatLevel(ratio),
        isToday: dateKey === todayKey,
        hasPending: pendingDates.has(dateKey),
      });
    }

    return result;
  }, [year, month, daysInMonth, habits, supplements, activeHabits, dailyLogs, todayKey, pendingDates]);

  const monthLabel = MONTH_NAMES[month].toLowerCase();

  return (
    <GlassPanel as="section" className="p-5 flex flex-col gap-4">
      <div>
        <h2 className="font-bold text-base leading-tight">Calendário</h2>
        <p className="text-xs mt-0.5" style={{ color: 'var(--text-subtle)' }}>
          Toque em um dia para abrir na aba Hoje
        </p>
      </div>

      <div>
        <div
          className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold mb-2"
          style={{ color: 'var(--text-subtle)' }}
          aria-hidden="true"
        >
          {WEEKDAY_SHORT.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: firstWeekday }, (_, idx) => (
            <div key={`empty-${idx}`} className="aspect-square" aria-hidden="true" />
          ))}

          {cells.map((cell) => {
            const textColor = getHeatTextColor(cell.level, effectiveTone);
            const dotColor = getPendingDotColor(cell.level, effectiveTone);
            const pct = Math.round(cell.ratio * 100);
            const ariaLabel = `Dia ${cell.day} de ${monthLabel}: ${cell.doneCount} de ${activeHabits.length} cuidados feitos (${pct}%)${
              cell.isToday ? ', hoje' : ''
            }${cell.hasPending ? ', com tarefa pendente' : ''}`;

            return (
              <button
                key={cell.dateKey}
                type="button"
                onClick={() => onSelectDay(cell.dateKey)}
                title={ariaLabel}
                aria-label={ariaLabel}
                className="aspect-square rounded-xl flex flex-col items-center justify-center transition-transform duration-150 hover:scale-[1.04] active:scale-[0.97] cursor-pointer focus-visible:outline-none"
                style={{
                  background: getHeatBackground(cell.level),
                  color: textColor,
                  border: '1px solid var(--glass-border)',
                  boxShadow: cell.isToday ? '0 0 0 2px var(--text-main)' : undefined,
                }}
              >
                <span className="text-xs sm:text-sm font-semibold tabular-nums leading-none">
                  {cell.day}
                </span>
                <span className="h-2 flex items-center justify-center mt-0.5">
                  {cell.hasPending ? (
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ background: dotColor }}
                      aria-hidden="true"
                    />
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div
        className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t text-[11px]"
        style={{ borderColor: 'var(--glass-border)', color: 'var(--text-subtle)' }}
      >
        <div className="flex items-center gap-1.5">
          <span>Menos</span>
          {([0, 1, 2, 3, 4] as const).map((lvl) => (
            <span
              key={lvl}
              className="w-3.5 h-3.5 rounded-[4px]"
              style={{
                background: getHeatBackground(lvl),
                border: '1px solid var(--glass-border)',
              }}
              aria-hidden="true"
            />
          ))}
          <span>Mais</span>
        </div>

        <div className="flex items-center gap-1.5">
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{ background: 'var(--accent)' }}
            aria-hidden="true"
          />
          <span>Tarefa pendente</span>
        </div>
      </div>
    </GlassPanel>
  );
}
