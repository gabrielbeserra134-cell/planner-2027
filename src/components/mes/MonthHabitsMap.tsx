import { useMemo } from 'react';
import { GlassPanel, HabitIcon } from '@/components/ui';
import type { DailyLog, HabitConfig, SupplementItem } from '@/types/planner';
import { MONTH_NAMES } from '@/utils/constants';
import { toDateKey } from '@/utils/date';
import { isHabitDone } from '@/utils/selectors';

export interface MonthHabitsMapProps {
  year: number;
  month: number;
  daysInMonth: number;
  todayKey: string;
  habits: HabitConfig[];
  supplements: SupplementItem[];
  dailyLogs: Record<string, DailyLog>;
  onSelectDay: (dateKey: string) => void;
}

export function MonthHabitsMap({
  year,
  month,
  daysInMonth,
  todayKey,
  habits,
  supplements,
  dailyLogs,
  onSelectDay,
}: MonthHabitsMapProps) {
  const activeHabits = useMemo(() => habits.filter((h) => h.active), [habits]);

  const monthDays = useMemo(
    () =>
      Array.from({ length: daysInMonth }, (_, idx) => {
        const day = idx + 1;
        return {
          day,
          dateKey: toDateKey(new Date(year, month, day)),
        };
      }),
    [year, month, daysInMonth]
  );

  const rows = useMemo(
    () =>
      activeHabits.map((habit) => {
        let totalDone = 0;
        const statuses = monthDays.map(({ day, dateKey }) => {
          const done = isHabitDone(habit, dailyLogs[dateKey], supplements, dateKey);
          if (done) totalDone += 1;
          return { day, dateKey, done };
        });
        return { habit, totalDone, statuses };
      }),
    [activeHabits, monthDays, dailyLogs, supplements]
  );

  const monthLabel = MONTH_NAMES[month].toLowerCase();

  return (
    <GlassPanel as="section" className="p-5 flex flex-col gap-4">
      <div>
        <h2 className="font-bold text-base leading-tight">Mapa do mês</h2>
        <p className="text-xs mt-0.5" style={{ color: 'var(--text-subtle)' }}>
          Cada coluna é um dia. O número é quantos dias bateram a meta.
        </p>
      </div>

      {rows.length === 0 ? (
        <div
          className="glass-sub p-5 text-center text-xs"
          style={{ color: 'var(--text-subtle)' }}
        >
          Nenhum cuidado ativo neste momento. Ative hábitos em &ldquo;Do seu jeito&rdquo;.
        </div>
      ) : (
        <div className="overflow-x-auto pb-1">
          <div className="flex flex-col gap-1.5 w-full">
            {/* Cabeçalho discreto de dias */}
            <div className="flex items-center gap-2 sm:gap-3 pb-1">
              <div className="w-[74px] sm:w-28 flex-shrink-0" aria-hidden="true" />
              <div className="relative h-3.5 flex-1 min-w-0">
                {monthDays.map(({ day, dateKey }) => {
                  const isToday = dateKey === todayKey;
                  const showTick =
                    day === 1 || day === daysInMonth || (day % 5 === 0 && daysInMonth - day >= 3);
                  if (!showTick) return null;

                  const isFirst = day === 1;
                  const isLast = day === daysInMonth;
                  const positionClass = isFirst
                    ? 'left-0'
                    : isLast
                      ? 'right-0'
                      : '-translate-x-1/2';

                  return (
                    <span
                      key={dateKey}
                      className={`absolute top-0 text-[9px] leading-none tabular-nums whitespace-nowrap ${positionClass}`}
                      style={{
                        left: isFirst || isLast ? undefined : `${((day - 0.5) / daysInMonth) * 100}%`,
                        color: isToday ? 'var(--accent)' : 'var(--text-subtle)',
                        fontWeight: isToday ? 700 : 500,
                      }}
                    >
                      {day}
                    </span>
                  );
                })}
              </div>
              <span
                className="w-8 text-right text-[10px] font-semibold flex-shrink-0"
                style={{ color: 'var(--text-subtle)' }}
              >
                Total
              </span>
            </div>

            {/* Matriz hábito × dias */}
            {rows.map(({ habit, totalDone, statuses }) => (
              <div key={habit.id} className="flex items-center gap-2 sm:gap-3 py-1">
                <div className="w-[74px] sm:w-28 flex items-center gap-1.5 sm:gap-2 text-xs font-medium flex-shrink-0 min-w-0">
                  <HabitIcon
                    name={habit.icon}
                    className="w-3.5 h-3.5 flex-shrink-0"
                    style={{ color: 'var(--accent)' }}
                  />
                  <span className="truncate">{habit.name}</span>
                </div>

                <div
                  className="flex-1 min-w-0 flex gap-[1.5px] sm:gap-[2px]"
                  role="list"
                  aria-label={`Dias de ${habit.name}`}
                >
                  {statuses.map(({ day, dateKey, done }) => {
                    const isToday = dateKey === todayKey;
                    const label = `${habit.name}, dia ${day} de ${monthLabel}: ${
                      done ? 'meta batida' : 'pendente'
                    }`;
                    return (
                      <button
                        key={dateKey}
                        type="button"
                        role="listitem"
                        onClick={() => onSelectDay(dateKey)}
                        title={label}
                        aria-label={label}
                        className="h-5 flex-1 rounded-[3px] min-w-[3px] sm:min-w-[4px] transition-opacity duration-150 hover:opacity-80 cursor-pointer"
                        style={{
                          background: done ? 'var(--accent)' : 'var(--ring-track)',
                          boxShadow: isToday ? 'inset 0 0 0 1px var(--text-main)' : undefined,
                        }}
                      />
                    );
                  })}
                </div>

                <span className="w-8 text-right text-xs font-bold tabular-nums flex-shrink-0">
                  {totalDone}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </GlassPanel>
  );
}
