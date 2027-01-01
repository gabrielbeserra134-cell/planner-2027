import { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { GlassPanel } from '@/components/ui';
import { usePlannerStore } from '@/store/usePlannerStore';
import { MONTH_NAMES } from '@/utils/constants';
import { toDateKey } from '@/utils/date';
import { getDayRatio } from '@/utils/selectors';
import { MonthHabitsMap } from './MonthHabitsMap';
import { MonthHeatmapCalendar } from './MonthHeatmapCalendar';

export function MesView() {
  const monthCursor = usePlannerStore((s) => s.monthCursor);
  const habits = usePlannerStore((s) => s.habits);
  const supplements = usePlannerStore((s) => s.supplements);
  const dailyLogs = usePlannerStore((s) => s.dailyLogs);
  const tasks = usePlannerStore((s) => s.tasks);
  const tone = usePlannerStore((s) => s.settings.tone);
  const autoDark = usePlannerStore((s) => s.settings.autoDark);

  const shiftMonthCursor = usePlannerStore((s) => s.shiftMonthCursor);
  const setSelectedDateKey = usePlannerStore((s) => s.setSelectedDateKey);
  const setActiveTab = usePlannerStore((s) => s.setActiveTab);

  const { year, month } = monthCursor;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstWeekday = new Date(year, month, 1).getDay();
  const todayKey = toDateKey(new Date());

  const wellDays = useMemo(() => {
    let count = 0;
    for (let day = 1; day <= daysInMonth; day++) {
      const dateKey = toDateKey(new Date(year, month, day));
      if (getDayRatio(habits, dailyLogs, dateKey, supplements) >= 0.6) {
        count += 1;
      }
    }
    return count;
  }, [year, month, daysInMonth, habits, supplements, dailyLogs]);

  const handleSelectDay = (dateKey: string) => {
    setSelectedDateKey(dateKey);
    setActiveTab('hoje');
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Mês</h1>
          <p className="text-xs sm:text-sm tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {wellDays} {wellDays === 1 ? 'dia bem cuidado' : 'dias bem cuidados'} até aqui.
          </p>
        </div>

        <GlassPanel className="px-2 py-1.5 !rounded-2xl flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => shiftMonthCursor(-1)}
            aria-label="Mês anterior"
            className="p-1.5 rounded-xl transition hover:bg-[var(--glass-bg-hover)] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-2.5 text-xs font-semibold min-w-[128px] text-center tabular-nums">
            {MONTH_NAMES[month]} de {year}
          </span>
          <button
            type="button"
            onClick={() => shiftMonthCursor(1)}
            aria-label="Próximo mês"
            className="p-1.5 rounded-xl transition hover:bg-[var(--glass-bg-hover)] cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </GlassPanel>
      </div>

      <div className="stagger-children grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-6 min-w-0">
          <MonthHeatmapCalendar
            year={year}
            month={month}
            daysInMonth={daysInMonth}
            firstWeekday={firstWeekday}
            todayKey={todayKey}
            habits={habits}
            supplements={supplements}
            dailyLogs={dailyLogs}
            tasks={tasks}
            tone={tone}
            autoDark={autoDark}
            onSelectDay={handleSelectDay}
          />
        </div>

        <div className="xl:col-span-6 min-w-0">
          <MonthHabitsMap
            year={year}
            month={month}
            daysInMonth={daysInMonth}
            todayKey={todayKey}
            habits={habits}
            supplements={supplements}
            dailyLogs={dailyLogs}
            onSelectDay={handleSelectDay}
          />
        </div>
      </div>
    </div>
  );
}
