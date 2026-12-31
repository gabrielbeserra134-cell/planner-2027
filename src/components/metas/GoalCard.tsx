import { useState, type FormEvent } from 'react';
import { Check, Pencil, Trash2, X } from 'lucide-react';
import { CheckCircle, GlassPanel } from '@/components/ui';
import type { GoalItem } from '@/types/planner';
import { getGoalProgress } from '@/utils/selectors';

export interface GoalCardProps {
  goal: GoalItem;
  onDelete: (goalId: string) => void;
  onToggleStep: (goalId: string, stepId: string) => void;
  onAddStep: (goalId: string, text: string) => void;
  onUpdateStep: (goalId: string, stepId: string, text: string) => void;
  onDeleteStep: (goalId: string, stepId: string) => void;
  onAdjustQuantity: (goalId: string, delta: number) => void;
}

export function GoalCard({
  goal,
  onDelete,
  onToggleStep,
  onAddStep,
  onUpdateStep,
  onDeleteStep,
  onAdjustQuantity,
}: GoalCardProps) {
  const [newStepText, setNewStepText] = useState('');
  const [editingStepId, setEditingStepId] = useState<string | null>(null);
  const [editingStepText, setEditingStepText] = useState('');
  const pct = getGoalProgress(goal);

  const startEditStep = (stepId: string, currentText: string) => {
    setEditingStepId(stepId);
    setEditingStepText(currentText);
  };

  const cancelEditStep = () => {
    setEditingStepId(null);
    setEditingStepText('');
  };

  const handleEditStepSubmit = (e: FormEvent<HTMLFormElement>, stepId: string) => {
    e.preventDefault();
    const trimmed = editingStepText.trim();
    if (trimmed) {
      onUpdateStep(goal.id, stepId, trimmed);
    }
    cancelEditStep();
  };

  const handleAddStepSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = newStepText.trim();
    if (!trimmed) return;
    onAddStep(goal.id, trimmed);
    setNewStepText('');
  };

  if (goal.type === 'quantity') {
    const current = Math.max(0, Number(goal.current ?? 0));
    const target = Math.max(1, Number(goal.target ?? 1));
    const showSquares = target <= 24;

    return (
      <GlassPanel as="article" className="p-5 flex flex-col gap-3 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span
              className="inline-block text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full glass-sub"
              style={{ color: 'var(--text-muted)' }}
            >
              {goal.category}
            </span>
            <h3 className="font-bold text-base mt-2 leading-snug break-words">{goal.title}</h3>
            <div className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-subtle)' }}>
              {current} de {target}
              {goal.unit ? ` ${goal.unit}` : ''}
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <span className="text-sm font-extrabold tabular-nums">{pct}%</span>
            <button
              type="button"
              onClick={() => onDelete(goal.id)}
              aria-label={`Remover meta ${goal.title}`}
              title="Remover meta"
              className="p-1.5 rounded-lg transition hover:brightness-125 cursor-pointer"
              style={{ color: 'var(--text-subtle)' }}
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {showSquares ? (
          <div className="flex flex-wrap gap-1.5 py-1.5" aria-hidden="true">
            {Array.from({ length: target }, (_, index) => (
              <span
                key={index}
                className="w-5 h-5 rounded-md transition-colors duration-200"
                style={{
                  background: index < current ? 'var(--accent)' : 'var(--ring-track)',
                }}
              />
            ))}
          </div>
        ) : null}

        <div
          className="h-1.5 rounded-full overflow-hidden"
          style={{ background: 'var(--ring-track)' }}
        >
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${pct}%`, background: 'var(--ring-fill)' }}
          />
        </div>

        <div className="flex flex-wrap gap-2 mt-auto pt-2">
          <button
            type="button"
            onClick={() => onAdjustQuantity(goal.id, 1)}
            disabled={current >= target}
            className="btn-accent px-3.5 py-1.5 text-xs"
          >
            Mais 1
          </button>
          <button
            type="button"
            onClick={() => onAdjustQuantity(goal.id, -1)}
            disabled={current <= 0}
            className="glass-sub px-3 py-1.5 text-xs font-medium cursor-pointer hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed"
          >
            Tirar
          </button>
        </div>
      </GlassPanel>
    );
  }

  const doneSteps = goal.steps.filter((s) => s.done).length;

  return (
    <GlassPanel as="article" className="p-5 flex flex-col gap-3 min-w-0">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <span
            className="inline-block text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full glass-sub"
            style={{ color: 'var(--text-muted)' }}
          >
            {goal.category}
          </span>
          <h3 className="font-bold text-base mt-2 leading-snug break-words">{goal.title}</h3>
          <div className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-subtle)' }}>
            {doneSteps} de {goal.steps.length} {goal.steps.length === 1 ? 'passo' : 'passos'}
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          <span className="text-sm font-extrabold tabular-nums">{pct}%</span>
          <button
            type="button"
            onClick={() => onDelete(goal.id)}
            aria-label={`Remover meta ${goal.title}`}
            title="Remover meta"
            className="p-1.5 rounded-lg transition hover:brightness-125 cursor-pointer"
            style={{ color: 'var(--text-subtle)' }}
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        className="h-1.5 rounded-full overflow-hidden"
        style={{ background: 'var(--ring-track)' }}
      >
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${pct}%`, background: 'var(--ring-fill)' }}
        />
      </div>

      <div className="flex flex-col gap-2">
        {goal.steps.length > 0 ? (
          goal.steps.map((step) =>
            editingStepId === step.id ? (
              <form
                key={step.id}
                onSubmit={(e) => handleEditStepSubmit(e, step.id)}
                className="flex items-center gap-1.5 min-w-0"
              >
                <input
                  type="text"
                  autoFocus
                  value={editingStepText}
                  onChange={(e) => setEditingStepText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      cancelEditStep();
                    }
                  }}
                  aria-label={`Novo texto para o passo ${step.text}`}
                  className="pill-input flex-1 min-w-0 px-2.5 py-1 text-xs"
                />
                <button
                  type="submit"
                  aria-label="Salvar passo"
                  title="Salvar passo"
                  className="btn-accent p-1.5 rounded-lg flex-shrink-0"
                >
                  <Check className="w-3 h-3" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={cancelEditStep}
                  aria-label="Cancelar edição"
                  title="Cancelar edição"
                  className="glass-sub p-1.5 rounded-lg cursor-pointer hover:brightness-110 flex-shrink-0"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              </form>
            ) : (
              <div key={step.id} className="group flex items-start gap-2 text-xs min-w-0">
                <CheckCircle
                  checked={step.done}
                  size="sm"
                  className="mt-0.5"
                  onClick={() => onToggleStep(goal.id, step.id)}
                  aria-label={`Marcar passo ${step.text}`}
                />
                <button
                  type="button"
                  onClick={() => onToggleStep(goal.id, step.id)}
                  className={`text-left leading-relaxed min-w-0 flex-1 break-words cursor-pointer bg-transparent border-0 p-0 ${
                    step.done ? 'line-through opacity-60' : ''
                  }`}
                  style={{ color: 'var(--text-main)' }}
                >
                  {step.text}
                </button>
                <div className="flex items-center gap-0.5 flex-shrink-0 opacity-75 sm:opacity-45 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={() => startEditStep(step.id, step.text)}
                    aria-label={`Editar passo ${step.text}`}
                    title="Editar passo"
                    className="p-1 rounded-md hover:bg-[var(--ring-track)] transition cursor-pointer"
                    style={{ color: 'var(--text-subtle)' }}
                  >
                    <Pencil className="w-3 h-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteStep(goal.id, step.id)}
                    aria-label={`Excluir passo ${step.text}`}
                    title="Excluir passo"
                    className="p-1 rounded-md hover:bg-[var(--ring-track)] hover:text-rose-500 transition cursor-pointer"
                    style={{ color: 'var(--text-subtle)' }}
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )
          )
        ) : (
          <p className="text-xs italic" style={{ color: 'var(--text-subtle)' }}>
            Nenhum passo ainda. Adicione um passo abaixo.
          </p>
        )}
      </div>

      <form
        onSubmit={handleAddStepSubmit}
        className="flex gap-2 mt-auto pt-2.5 border-t"
        style={{ borderColor: 'var(--glass-border)' }}
      >
        <input
          type="text"
          value={newStepText}
          onChange={(e) => setNewStepText(e.target.value)}
          className="pill-input flex-1 min-w-0 px-2.5 py-1.5 text-xs"
          placeholder="+ Adicionar passo..."
          aria-label={`Adicionar passo em ${goal.title}`}
        />
        <button
          type="submit"
          className="glass-sub px-3 py-1.5 text-xs font-semibold cursor-pointer hover:brightness-110 flex-shrink-0"
        >
          Ok
        </button>
      </form>
    </GlassPanel>
  );
}
