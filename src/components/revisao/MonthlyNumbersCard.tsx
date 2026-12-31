import { GlassPanel } from '@/components/ui';
import { formatHoursHM } from '@/utils/date';

export interface MonthlyNumbersCardProps {
  avgSleepHours: number | null;
  waterTotalLiters: number;
  workoutsCount: number;
  pagesRead: number;
  doneTasks: number;
  totalTasks: number;
  showNoSugar?: boolean;
  noSugarDaysCount?: number;
}

export function MonthlyNumbersCard({
  avgSleepHours,
  waterTotalLiters,
  workoutsCount,
  pagesRead,
  doneTasks,
  totalTasks,
  showNoSugar = false,
  noSugarDaysCount = 0,
}: MonthlyNumbersCardProps) {
  const avgSleepLabel = avgSleepHours !== null ? formatHoursHM(avgSleepHours) : '—';
  const waterLabel = `${waterTotalLiters.toFixed(1).replace('.', ',')} L`;

  return (
    <GlassPanel as="section" className="p-5 sm:p-6">
      <h2 className="font-bold text-base leading-tight mb-1">O mês em números</h2>
      <p className="text-xs mb-4" style={{ color: 'var(--text-subtle)' }}>
        Do que você marcou
      </p>

      <div className="grid grid-cols-2 gap-3">
        <div className="glass-sub p-3.5">
          <div className="text-2xl font-extrabold tabular-nums">{avgSleepLabel}</div>
          <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-subtle)' }}>
            de sono por noite
          </div>
        </div>

        <div className="glass-sub p-3.5">
          <div className="text-2xl font-extrabold tabular-nums">{waterLabel}</div>
          <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-subtle)' }}>
            de água
          </div>
        </div>

        <div className="glass-sub p-3.5">
          <div className="text-2xl font-extrabold tabular-nums">{workoutsCount}</div>
          <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-subtle)' }}>
            {workoutsCount === 1 ? 'treino' : 'treinos'}
          </div>
        </div>

        <div className="glass-sub p-3.5">
          <div className="text-2xl font-extrabold tabular-nums">{pagesRead}</div>
          <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-subtle)' }}>
            páginas lidas
          </div>
        </div>

        {showNoSugar ? (
          <div className="glass-sub p-3.5">
            <div className="text-2xl font-extrabold tabular-nums">{noSugarDaysCount}</div>
            <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-subtle)' }}>
              {noSugarDaysCount === 1 ? 'dia sem açúcar' : 'dias sem açúcar'}
            </div>
          </div>
        ) : null}

        <div className={`glass-sub p-3.5 ${showNoSugar ? '' : 'col-span-2'}`}>
          <div className="text-2xl font-extrabold tabular-nums">
            {doneTasks} de {totalTasks}
          </div>
          <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-subtle)' }}>
            tarefas feitas no mês
          </div>
        </div>
      </div>
    </GlassPanel>
  );
}
