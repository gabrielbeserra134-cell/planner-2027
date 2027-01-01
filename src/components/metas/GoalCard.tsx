import { useState, type FormEvent } from 'react';
import { Check, Pencil, Target, Trash2, X } from 'lucide-react';
import { CheckCircle, GlassPanel, HabitIcon } from '@/components/ui';
import type { GoalItem, GoalStep } from '@/types/planner';
import { CATEGORY_COLORS, CATEGORY_ICONS, MONTH_SHORT } from '@/utils/constants';
import { parseDateKey, toDateKey } from '@/utils/date';
import { triggerFeedback } from '@/utils/feedback';
import { getGoalProgress } from '@/utils/selectors';

export interface GoalCardProps {
  goal: GoalItem;
  onEdit: (goal: GoalItem) => void;
  onDelete: (goalId: string) => void;
  onToggleStep: (goalId: string, stepId: string) => void;
  onAddStep: (goalId: string, text: string, dueDate?: string) => void;
  onUpdateStep: (goalId: string, stepId: string, text: string, dueDate?: string) => void;
  onDeleteStep: (goalId: string, stepId: string) => void;
  onAdjustQuantity: (goalId: string, delta: number) => void;
}

function isBookGoal(goal: GoalItem): boolean {
  const combined = `${goal.title} ${goal.unit ?? ''}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return /\b(livro|livros|leitura|ler|ebook|capitulo|capitulos)\b/.test(combined);
}

function formatDueDateLabel(dueDate?: string): string | null {
  if (!dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return null;
  const parsed = parseDateKey(dueDate);
  const monthLabel = MONTH_SHORT[parsed.getMonth()] ?? '';
  return `até ${parsed.getDate()} de ${monthLabel}`;
}

function MiniBookIcon({ read, color }: { read: boolean; color: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="w-[24px] h-[24px] transition-transform duration-150"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M5 4.5C5 3.67 5.67 3 6.5 3H18a1 1 0 0 1 1 1v13H6.5A1.5 1.5 0 0 0 5 18.5V4.5Z"
        fill={read ? color : 'transparent'}
        stroke={read ? color : 'var(--control-border)'}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M5 18.5A1.5 1.5 0 0 1 6.5 17H19v2.5a1 1 0 0 1-1 1H6.5A1.5 1.5 0 0 1 5 19v-.5Z"
        fill={read ? 'color-mix(in srgb, white 82%, transparent)' : 'transparent'}
        stroke={read ? color : 'var(--control-border)'}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {read ? (
        <path d="M14 3v6.2l1.6-1.1 1.6 1.1V3" fill="rgba(255, 255, 255, 0.88)" />
      ) : (
        <line
          x1="8.5"
          y1="7.5"
          x2="15"
          y2="7.5"
          stroke="var(--text-subtle)"
          strokeWidth="1.4"
          strokeLinecap="round"
          opacity="0.65"
        />
      )}
    </svg>
  );
}

interface StepsStaircaseProps {
  steps: GoalStep[];
  color: string;
  doneCount: number;
  isComplete: boolean;
  onToggleStep: (stepId: string) => void;
}

function StepsStaircase({
  steps,
  color,
  doneCount,
  isComplete,
  onToggleStep,
}: StepsStaircaseProps) {
  const total = steps.length;
  if (total === 0) return null;

  const activeIndex = doneCount > 0 ? Math.min(doneCount - 1, total - 1) : 0;

  return (
    <div
      className="glass-sub px-3 pt-4 pb-2.5 flex items-end gap-1.5 h-[108px]"
      role="group"
      aria-label="Escadinha de progresso dos passos"
    >
      {steps.map((step, idx) => {
        const heightPct =
          total === 1 ? 66 : Math.round(24 + (idx / (total - 1)) * 56);
        const filled = idx < doneCount;
        const isLatestFilled = filled && idx === doneCount - 1;
        const isCurrentDot = idx === activeIndex;
        const isLastStep = idx === total - 1;

        return (
          <div
            key={step.id}
            className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 min-w-0"
          >
            <div className="h-4 flex items-center justify-center shrink-0">
              {isLastStep ? (
                <Target
                  className="w-4 h-4 transition-colors duration-300"
                  style={{ color: isComplete ? color : 'var(--text-muted)' }}
                  aria-hidden="true"
                />
              ) : isCurrentDot ? (
                <span
                  className="w-2.5 h-2.5 rounded-full transition-all duration-300"
                  style={{
                    background: '#ffffff',
                    boxShadow: `0 0 0 2.5px ${color}, 0 0 10px color-mix(in srgb, ${color} 65%, transparent)`,
                  }}
                  aria-hidden="true"
                />
              ) : null}
            </div>

            <button
              type="button"
              onClick={() => {
                triggerFeedback(step.done ? 'uncheck' : 'check');
                onToggleStep(step.id);
              }}
              title={`${step.done ? 'Concluído' : 'Pendente'}: ${step.text}`}
              aria-label={`Alternar passo ${idx + 1}: ${step.text}`}
              className="w-full rounded-t-lg rounded-b-xs transition-all duration-300 cursor-pointer border-0 hover:brightness-110 active:scale-[0.98]"
              style={{
                height: `${heightPct}%`,
                background: filled
                  ? isLatestFilled
                    ? color
                    : `color-mix(in srgb, ${color} 78%, transparent)`
                  : 'var(--ring-track)',
                boxShadow: filled
                  ? `inset 0 1px 0 rgba(255, 255, 255, 0.35)`
                  : `inset 0 1px 0 var(--glass-border)`,
              }}
            />
          </div>
        );
      })}
    </div>
  );
}

export function GoalCard({
  goal,
  onEdit,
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
  const [editingStepDueDate, setEditingStepDueDate] = useState('');
  const pct = getGoalProgress(goal);
  const isComplete = pct === 100;
  const catColor = CATEGORY_COLORS[goal.category] ?? 'var(--accent)';
  const todayKey = toDateKey(new Date());

  const startEditStep = (step: GoalStep) => {
    setEditingStepId(step.id);
    setEditingStepText(step.text);
    setEditingStepDueDate(step.dueDate ?? '');
  };

  const cancelEditStep = () => {
    setEditingStepId(null);
    setEditingStepText('');
    setEditingStepDueDate('');
  };

  const handleEditStepSubmit = (e: FormEvent<HTMLFormElement>, stepId: string) => {
    e.preventDefault();
    const trimmed = editingStepText.trim();
    if (trimmed) {
      onUpdateStep(goal.id, stepId, trimmed, editingStepDueDate.trim());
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

  const renderCardHeader = (subtitle: string) => (
    <div className="flex items-start justify-between gap-2.5">
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <div
          className="w-10 h-10 rounded-xl shrink-0 flex items-center justify-center shadow-sm"
          style={{
            background: catColor,
            color: 'var(--cat-ink)',
            boxShadow: `0 6px 16px -4px color-mix(in srgb, ${catColor} 55%, transparent)`,
          }}
        >
          <HabitIcon name={CATEGORY_ICONS[goal.category]} className="w-5 h-5" />
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="font-bold text-base leading-snug break-words">{goal.title}</h3>
          <div className="flex flex-wrap items-center gap-1.5 mt-1">
            <span
              className="inline-flex items-center text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full"
              style={{
                background: `color-mix(in srgb, ${catColor} 16%, transparent)`,
                border: `1px solid color-mix(in srgb, ${catColor} 38%, transparent)`,
                color: catColor,
              }}
            >
              {goal.category}
            </span>
            <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-subtle)' }}>
              {subtitle}
            </span>
            {isComplete ? (
              <span
                className="inline-flex items-center gap-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full"
                style={{
                  background: `color-mix(in srgb, ${catColor} 20%, transparent)`,
                  color: catColor,
                }}
              >
                <Check className="w-2.5 h-2.5 stroke-[3]" aria-hidden="true" />
                Concluída
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex flex-col items-end gap-1 flex-shrink-0">
        <span className="inline-flex items-center gap-1 text-sm font-extrabold tabular-nums">
          <Target className="w-3.5 h-3.5 shrink-0" style={{ color: catColor }} aria-hidden="true" />
          {pct}%
        </span>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => onEdit(goal)}
            aria-label={`Editar meta ${goal.title}`}
            title="Editar meta"
            className="p-1.5 rounded-lg transition hover:bg-[var(--ring-track)] cursor-pointer"
            style={{ color: 'var(--text-subtle)' }}
          >
            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(goal.id)}
            aria-label={`Remover meta ${goal.title}`}
            title="Remover meta"
            className="p-1.5 rounded-lg transition hover:bg-[var(--ring-track)] hover:text-rose-500 cursor-pointer"
            style={{ color: 'var(--text-subtle)' }}
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );

  if (goal.type === 'quantity') {
    const current = Math.max(0, Number(goal.current ?? 0));
    const target = Math.max(1, Number(goal.target ?? 1));
    const bookMode = isBookGoal(goal);
    const showItems = bookMode ? target <= 30 : target <= 24;
    const subtitle = `${current} de ${target}${goal.unit ? ` ${goal.unit}` : ''}`;

    return (
      <GlassPanel as="article" className="p-5 flex flex-col gap-3.5 min-w-0">
        {renderCardHeader(subtitle)}

        <div
          className="h-2 rounded-full overflow-hidden"
          style={{ background: 'var(--ring-track)' }}
        >
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${pct}%`, background: catColor }}
          />
        </div>

        {showItems ? (
          bookMode ? (
            <div
              className="flex flex-wrap gap-1.5 py-1"
              role="group"
              aria-label={`Progresso de leitura de ${goal.title}`}
            >
              {Array.from({ length: target }, (_, index) => {
                const isRead = index < current;
                return (
                  <button
                    key={index}
                    type="button"
                    onClick={() => {
                      const delta = index + 1 === current ? -1 : index + 1 - current;
                      if (delta < 0) triggerFeedback('uncheck');
                      else if (current < target && current + delta >= target) triggerFeedback('celebrate');
                      else triggerFeedback('check');
                      onAdjustQuantity(goal.id, delta);
                    }}
                    aria-label={`${isRead ? 'Livro lido' : 'Marcar livro'} ${index + 1} de ${target}`}
                    title={isRead ? `Livro ${index + 1} (lido)` : `Marcar até o livro ${index + 1}`}
                    className="p-0.5 rounded-md cursor-pointer hover:scale-110 active:scale-95 transition-transform bg-transparent border-0"
                  >
                    <MiniBookIcon read={isRead} color={catColor} />
                  </button>
                );
              })}
            </div>
          ) : (
            <div
              className="flex flex-wrap gap-1.5 py-1"
              role="group"
              aria-label={`Progresso de ${goal.title}`}
            >
              {Array.from({ length: target }, (_, index) => {
                const filled = index < current;
                return (
                  <button
                    key={index}
                    type="button"
                    onClick={() => {
                      const delta = index + 1 === current ? -1 : index + 1 - current;
                      if (delta < 0) triggerFeedback('uncheck');
                      else if (current < target && current + delta >= target) triggerFeedback('celebrate');
                      else triggerFeedback('check');
                      onAdjustQuantity(goal.id, delta);
                    }}
                    aria-label={`${filled ? 'Concluído' : 'Marcar'} ${index + 1} de ${target}`}
                    title={filled ? `${index + 1} (feito)` : `Marcar até ${index + 1}`}
                    className="w-7 h-7 rounded-lg transition-all duration-150 cursor-pointer hover:scale-105 active:scale-95"
                    style={{
                      background: filled ? catColor : 'var(--ring-track)',
                      border: filled ? `1px solid ${catColor}` : '1px solid var(--glass-border)',
                      boxShadow: filled ? 'inset 0 1px 0 rgba(255,255,255,0.3)' : undefined,
                    }}
                  />
                );
              })}
            </div>
          )
        ) : null}

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              triggerFeedback(current + 1 >= target ? 'celebrate' : 'check');
              onAdjustQuantity(goal.id, 1);
            }}
            disabled={current >= target}
            className="btn-accent px-3.5 py-1.5 text-xs"
            style={
              current < target
                ? { background: catColor, color: 'var(--cat-ink)' }
                : undefined
            }
          >
            Mais 1
          </button>
          <button
            type="button"
            onClick={() => {
              triggerFeedback('uncheck');
              onAdjustQuantity(goal.id, -1);
            }}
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
  const subtitle = `${doneSteps} de ${goal.steps.length} ${goal.steps.length === 1 ? 'passo' : 'passos'}`;

  return (
    <GlassPanel as="article" className="p-5 flex flex-col gap-3.5 min-w-0">
      {renderCardHeader(subtitle)}

      <StepsStaircase
        steps={goal.steps}
        color={catColor}
        doneCount={doneSteps}
        isComplete={isComplete}
        onToggleStep={(stepId) => onToggleStep(goal.id, stepId)}
      />

      <div className="flex flex-col">
        {goal.steps.length > 0 ? (
          goal.steps.map((step) => {
            const dueLabel = formatDueDateLabel(step.dueDate);
            const isOverdue = Boolean(!step.done && step.dueDate && step.dueDate < todayKey);

            return editingStepId === step.id ? (
              <form
                key={step.id}
                onSubmit={(e) => handleEditStepSubmit(e, step.id)}
                className="flex flex-col gap-1.5 py-2 border-b last:border-b-0 min-w-0"
                style={{ borderColor: 'var(--glass-border)' }}
              >
                <div className="flex items-center gap-1.5 min-w-0">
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
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[10px]" style={{ color: 'var(--text-subtle)' }}>
                    Prazo (opcional):
                  </span>
                  <input
                    type="date"
                    value={editingStepDueDate}
                    onChange={(e) => setEditingStepDueDate(e.target.value)}
                    aria-label="Prazo opcional do passo"
                    className="pill-input px-2 py-0.5 text-[11px] tabular-nums"
                  />
                  {editingStepDueDate ? (
                    <button
                      type="button"
                      onClick={() => setEditingStepDueDate('')}
                      className="text-[10px] underline cursor-pointer bg-transparent border-0 p-0"
                      style={{ color: 'var(--text-subtle)' }}
                    >
                      Limpar
                    </button>
                  ) : null}
                </div>
              </form>
            ) : (
              <div
                key={step.id}
                className="group flex items-start gap-2.5 text-xs py-2 border-b last:border-b-0 min-w-0"
                style={{ borderColor: 'var(--glass-border)' }}
              >
                <CheckCircle
                  checked={step.done}
                  size="sm"
                  accentColor={catColor}
                  className="mt-0.5"
                  onClick={() => onToggleStep(goal.id, step.id)}
                  aria-label={`Marcar passo ${step.text}`}
                />
                <button
                  type="button"
                  onClick={() => onToggleStep(goal.id, step.id)}
                  className="text-left min-w-0 flex-1 cursor-pointer bg-transparent border-0 p-0"
                  style={{ color: 'var(--text-main)' }}
                >
                  <div
                    className={`leading-relaxed whitespace-normal break-words ${
                      step.done ? 'line-through opacity-60' : ''
                    }`}
                  >
                    {step.text}
                  </div>
                  {dueLabel ? (
                    <div
                      className="text-[10px] mt-0.5 tabular-nums"
                      style={{ color: isOverdue ? '#f43f5e' : 'var(--text-subtle)' }}
                    >
                      {dueLabel}
                    </div>
                  ) : null}
                </button>
                <div className="flex items-center gap-0.5 flex-shrink-0 opacity-75 sm:opacity-45 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={() => startEditStep(step)}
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
            );
          })
        ) : (
          <p className="text-xs italic py-2" style={{ color: 'var(--text-subtle)' }}>
            Nenhum passo ainda. Adicione um passo abaixo.
          </p>
        )}
      </div>

      <form
        onSubmit={handleAddStepSubmit}
        className="flex gap-2 pt-2.5 border-t"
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
