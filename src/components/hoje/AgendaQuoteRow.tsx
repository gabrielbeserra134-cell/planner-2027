import { CalendarCheck2, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { CheckCircle, GlassPanel } from '@/components/ui';
import { usePlannerStore } from '@/store/usePlannerStore';
import { MONTH_SHORT, QUOTES } from '@/utils/constants';
import { parseDateKey, toDateKey } from '@/utils/date';

export function AgendaQuoteRow() {
  const [quickInput, setQuickInput] = useState('');

  const selectedDateKey = usePlannerStore((s) => s.selectedDateKey);
  const tasks = usePlannerStore((s) => s.tasks);
  const quoteIndex = usePlannerStore((s) => s.quoteIndex);

  const addTaskFromRaw = usePlannerStore((s) => s.addTaskFromRaw);
  const toggleTask = usePlannerStore((s) => s.toggleTask);
  const deleteTask = usePlannerStore((s) => s.deleteTask);
  const bringTaskToToday = usePlannerStore((s) => s.bringTaskToToday);
  const nextQuote = usePlannerStore((s) => s.nextQuote);

  const todayKey = toDateKey(new Date());
  const isToday = selectedDateKey === todayKey;

  const dayTasks = tasks
    .filter((t) => t.date === selectedDateKey)
    .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));

  const pendingCount = dayTasks.filter((t) => !t.done).length;

  const overdueTasks = isToday
    ? tasks
        .filter((t) => t.date < todayKey && !t.done)
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 3)
    : [];

  const handleQuickAdd = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = quickInput.trim();
    if (!trimmed) return;
    addTaskFromRaw(trimmed, selectedDateKey);
    setQuickInput('');
  };

  const currentQuote = QUOTES[quoteIndex % QUOTES.length];

  return (
    <div className="flex flex-col gap-5 h-full min-w-0">
      <GlassPanel as="section" className="p-5 sm:p-6 flex flex-col gap-3 flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-xl glass-sub flex items-center justify-center shrink-0"
              style={{ color: 'var(--accent)' }}
            >
              <CalendarCheck2 className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="font-bold text-base leading-tight">Agenda</h2>
              <p className="text-xs truncate" style={{ color: 'var(--text-subtle)' }}>
                {pendingCount === 0
                  ? 'Tudo em dia'
                  : `${pendingCount} ${
                      pendingCount === 1 ? 'coisa ainda para fazer' : 'coisas ainda para fazer'
                    }`}
              </p>
            </div>
          </div>
        </div>

        <div className="flex-1">
          {dayTasks.length > 0 ? (
            dayTasks.map((task) => (
              <div
                key={task.id}
                className="flex items-center gap-2.5 py-2 border-b last:border-b-0 group"
                style={{ borderColor: 'var(--glass-border)' }}
              >
                <CheckCircle
                  checked={task.done}
                  onClick={() => toggleTask(task.id)}
                  aria-label={task.done ? `Desmarcar "${task.text}"` : `Concluir "${task.text}"`}
                />
                <span
                  className="text-xs font-semibold tabular-nums w-11 shrink-0"
                  style={{ color: 'var(--text-subtle)' }}
                >
                  {task.time || '--:--'}
                </span>
                <span
                  className={`text-sm flex-1 min-w-0 truncate ${
                    task.done ? 'line-through opacity-60' : ''
                  }`}
                >
                  {task.text}
                </span>
                <button
                  type="button"
                  onClick={() => deleteTask(task.id)}
                  aria-label={`Remover tarefa "${task.text}"`}
                  title="Remover tarefa"
                  className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 p-1.5 rounded-lg transition hover:bg-[var(--glass-bg-hover)] cursor-pointer shrink-0"
                >
                  <Trash2
                    className="w-3.5 h-3.5"
                    style={{ color: 'var(--text-subtle)' }}
                    aria-hidden="true"
                  />
                </button>
              </div>
            ))
          ) : (
            <div className="py-5 text-center text-xs" style={{ color: 'var(--text-subtle)' }}>
              Sem tarefas para este dia.
            </div>
          )}
        </div>

        <form onSubmit={handleQuickAdd} className="flex gap-2 mt-1">
          <input
            type="text"
            value={quickInput}
            onChange={(e) => setQuickInput(e.target.value)}
            placeholder="Ex: 15h orçamento ou 19h corrida"
            aria-label="Adicionar tarefa rápida"
            className="pill-input flex-1 min-w-0 px-3.5 py-2 text-sm"
          />
          <button type="submit" className="btn-accent px-3.5 py-2 text-sm shrink-0">
            Anotar
          </button>
        </form>

        {overdueTasks.length > 0 ? (
          <div className="pt-3 border-t" style={{ borderColor: 'var(--glass-border)' }}>
            <div className="text-xs font-semibold mb-2" style={{ color: 'var(--text-muted)' }}>
              Ficou para trás
            </div>
            <div className="flex flex-col gap-1.5">
              {overdueTasks.map((task) => {
                const dt = parseDateKey(task.date);
                return (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-2 glass-sub px-3 py-1.5"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium truncate">{task.text}</div>
                      <div className="text-[10px] tabular-nums" style={{ color: 'var(--text-subtle)' }}>
                        {dt.getDate()} de {MONTH_SHORT[dt.getMonth()]}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => bringTaskToToday(task.id)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 cursor-pointer transition hover:brightness-110"
                      style={{
                        background: 'var(--glass-strong)',
                        border: '1px solid var(--glass-border)',
                        color: 'var(--text-main)',
                      }}
                    >
                      Trazer
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </GlassPanel>

      <GlassPanel
        as="section"
        className="p-4 sm:p-5 flex items-center justify-between gap-4 min-w-0"
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <Sparkles
            className="w-4 h-4 shrink-0 mt-1"
            style={{ color: 'var(--accent)' }}
            aria-hidden="true"
          />
          <p className="text-sm sm:text-base font-bold leading-snug tracking-tight break-words">
            {currentQuote}
          </p>
        </div>
        <button
          type="button"
          onClick={nextQuote}
          className="px-3 py-1.5 rounded-xl text-xs font-semibold glass-sub flex items-center gap-1.5 hover:brightness-110 transition cursor-pointer shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          Trocar
        </button>
      </GlassPanel>
    </div>
  );
}
