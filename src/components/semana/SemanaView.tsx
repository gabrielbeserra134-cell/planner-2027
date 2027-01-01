import { useMemo, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { CheckCircle, GlassPanel } from '@/components/ui';
import { usePlannerStore } from '@/store/usePlannerStore';
import { MONTH_SHORT, MOODS, WEEKDAY_SHORT } from '@/utils/constants';
import { addDays, getStartOfWeek, toDateKey } from '@/utils/date';
import { ModalNovaTarefa } from './ModalNovaTarefa';

function formatAverageMood(scores: number[]): string {
  if (scores.length === 0) return 'sem marcar';
  const avg = scores.reduce((sum, score) => sum + score, 0) / scores.length;
  if (avg >= 4.4) return 'Ótimo';
  if (avg >= 3.6) return 'Bem';
  if (avg >= 2.6) return 'Normal';
  if (avg >= 1.8) return 'Baixo';
  return 'Difícil';
}

export function SemanaView() {
  const tasks = usePlannerStore((s) => s.tasks);
  const habits = usePlannerStore((s) => s.habits);
  const dailyLogs = usePlannerStore((s) => s.dailyLogs);
  const weekOffset = usePlannerStore((s) => s.weekOffset);
  const shiftWeekOffset = usePlannerStore((s) => s.shiftWeekOffset);
  const setWeekOffset = usePlannerStore((s) => s.setWeekOffset);
  const toggleTask = usePlannerStore((s) => s.toggleTask);
  const moveTaskToDate = usePlannerStore((s) => s.moveTaskToDate);
  const deleteTask = usePlannerStore((s) => s.deleteTask);

  const todayKey = toDateKey(new Date());
  const [modalDateKey, setModalDateKey] = useState<string | null>(null);

  const days = useMemo(() => {
    const start = getStartOfWeek(addDays(new Date(), weekOffset * 7));
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [weekOffset]);

  const dayKeys = useMemo(() => days.map(toDateKey), [days]);

  const rangeStr = useMemo(() => {
    const first = days[0];
    const last = days[6];
    const d1 = String(first.getDate()).padStart(2, '0');
    const d2 = String(last.getDate()).padStart(2, '0');
    return `${d1} ${MONTH_SHORT[first.getMonth()]} a ${d2} ${MONTH_SHORT[last.getMonth()]}`;
  }, [days]);

  const { doneTasks, totalTasks, workoutsCount, workoutTarget, waterTotal, moodLabel } =
    useMemo(() => {
      const keySet = new Set(dayKeys);
      const weekTasks = tasks.filter((t) => keySet.has(t.date));
      const done = weekTasks.filter((t) => t.done).length;
      const target = habits.find((h) => h.id === 'treino')?.target ?? 6;
      const workouts = dayKeys.filter((k) => Boolean(dailyLogs[k]?.treino)).length;
      const water = dayKeys.reduce((sum, k) => sum + Number(dailyLogs[k]?.agua || 0), 0);
      const scores = dayKeys
        .map((k) => MOODS.find((m) => m.id === dailyLogs[k]?.humor)?.score)
        .filter((score): score is number => typeof score === 'number');

      return {
        doneTasks: done,
        totalTasks: weekTasks.length,
        workoutsCount: workouts,
        workoutTarget: target,
        waterTotal: water,
        moodLabel: formatAverageMood(scores),
      };
    }, [dayKeys, tasks, habits, dailyLogs]);

  const tasksByDay = useMemo(() => {
    const map: Record<string, typeof tasks> = {};
    for (const key of dayKeys) {
      map[key] = tasks
        .filter((t) => t.date === key)
        .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
    }
    return map;
  }, [dayKeys, tasks]);

  return (
    <div className="flex flex-col gap-5 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Semana</h1>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
            Um dia de cada vez.
          </p>
        </div>

        <GlassPanel
          className="px-2 py-1.5 flex items-center gap-1 flex-wrap"
          style={{ borderRadius: '16px' }}
        >
          <button
            type="button"
            onClick={() => shiftWeekOffset(-1)}
            aria-label="Semana anterior"
            className="p-1.5 rounded-xl transition hover:brightness-125 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <span className="px-2 text-xs font-semibold tabular-nums whitespace-nowrap">
            {rangeStr}
          </span>

          <button
            type="button"
            onClick={() => shiftWeekOffset(1)}
            aria-label="Próxima semana"
            className="p-1.5 rounded-xl transition hover:brightness-125 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>

          {weekOffset !== 0 ? (
            <button
              type="button"
              onClick={() => setWeekOffset(0)}
              className="px-2.5 py-1 text-[11px] font-semibold glass-sub ml-1 cursor-pointer hover:brightness-110"
            >
              Essa semana
            </button>
          ) : null}
        </GlassPanel>
      </div>

      <div className="stagger-children grid grid-cols-2 lg:grid-cols-4 gap-3">
        <GlassPanel className="p-4 min-w-0">
          <div className="text-2xl font-extrabold tabular-nums">
            {doneTasks} de {totalTasks}
          </div>
          <div className="text-xs mt-0.5" style={{ color: 'var(--text-subtle)' }}>
            tarefas feitas
          </div>
        </GlassPanel>

        <GlassPanel className="p-4 min-w-0">
          <div className="text-2xl font-extrabold tabular-nums">
            {workoutsCount} de {workoutTarget}
          </div>
          <div className="text-xs mt-0.5" style={{ color: 'var(--text-subtle)' }}>
            treinos
          </div>
        </GlassPanel>

        <GlassPanel className="p-4 min-w-0">
          <div className="text-2xl font-extrabold tabular-nums">
            {waterTotal.toFixed(2).replace('.', ',')} L
          </div>
          <div className="text-xs mt-0.5" style={{ color: 'var(--text-subtle)' }}>
            de água
          </div>
        </GlassPanel>

        <GlassPanel className="p-4 min-w-0">
          <div className="text-2xl font-extrabold truncate">{moodLabel}</div>
          <div className="text-xs mt-0.5" style={{ color: 'var(--text-subtle)' }}>
            humor da semana
          </div>
        </GlassPanel>
      </div>

      <div className="stagger-children grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {days.map((day, idx) => {
          const dateKey = dayKeys[idx];
          const isToday = dateKey === todayKey;
          const dayTasks = tasksByDay[dateKey] ?? [];
          const dayLabel = `${WEEKDAY_SHORT[day.getDay()]} ${day.getDate()}`;

          return (
            <GlassPanel
              key={dateKey}
              as="article"
              className="p-4 flex flex-col gap-3 min-h-[180px] min-w-0"
              style={
                isToday
                  ? {
                      borderColor: 'var(--accent)',
                      boxShadow: '0 0 0 2px var(--accent), var(--card-shadow)',
                    }
                  : undefined
              }
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-bold text-sm tabular-nums truncate">{dayLabel}</span>
                  {isToday ? (
                    <span
                      className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md flex-shrink-0"
                      style={{
                        background: 'var(--accent)',
                        color: 'var(--accent-ink)',
                      }}
                    >
                      Hoje
                    </span>
                  ) : null}
                </div>

                <button
                  type="button"
                  onClick={() => setModalDateKey(dateKey)}
                  aria-label={`Adicionar tarefa em ${dayLabel}`}
                  title={`Adicionar tarefa em ${dayLabel}`}
                  className="w-7 h-7 rounded-lg glass-sub flex items-center justify-center hover:brightness-110 cursor-pointer flex-shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="flex flex-col gap-2 flex-1 min-w-0">
                {dayTasks.length > 0 ? (
                  dayTasks.map((task) => (
                    <div
                      key={task.id}
                      className="group flex items-start gap-2 text-xs min-w-0"
                    >
                      <CheckCircle
                        checked={task.done}
                        size="sm"
                        className="mt-0.5"
                        onClick={() => toggleTask(task.id)}
                        aria-label={`Marcar tarefa ${task.text}`}
                      />

                      <div
                        className={`min-w-0 flex-1 leading-relaxed break-words ${
                          task.done ? 'line-through opacity-60' : ''
                        }`}
                      >
                        {task.time ? (
                          <span
                            className="font-semibold mr-1 tabular-nums"
                            style={{ color: 'var(--text-subtle)' }}
                          >
                            {task.time}
                          </span>
                        ) : null}
                        {task.text}
                      </div>

                      <div className="flex items-center gap-0.5 flex-shrink-0 -mr-1">
                        {!task.done ? (
                          <button
                            type="button"
                            onClick={() => moveTaskToDate(task.id, toDateKey(addDays(day, 1)))}
                            aria-label={`Mover tarefa ${task.text} para o próximo dia`}
                            title="Mover para o próximo dia"
                            className="opacity-55 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 p-1 rounded-lg transition hover:brightness-125 cursor-pointer flex-shrink-0"
                            style={{ color: 'var(--text-subtle)' }}
                          >
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        ) : null}

                        <button
                          type="button"
                          onClick={() => deleteTask(task.id)}
                          aria-label={`Remover tarefa ${task.text}`}
                          title="Remover tarefa"
                          className="opacity-55 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 p-1 rounded-lg transition hover:brightness-125 cursor-pointer flex-shrink-0"
                          style={{ color: 'var(--text-subtle)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div
                    className="text-xs italic my-auto text-center"
                    style={{ color: 'var(--text-subtle)' }}
                  >
                    Livre
                  </div>
                )}
              </div>
            </GlassPanel>
          );
        })}
      </div>

      <ModalNovaTarefa
        open={modalDateKey !== null}
        initialDate={modalDateKey ?? todayKey}
        onClose={() => setModalDateKey(null)}
      />
    </div>
  );
}
