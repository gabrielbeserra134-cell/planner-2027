import { Plus, Target, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Modal } from '@/components/ui';
import { usePlannerStore } from '@/store/usePlannerStore';
import type { GoalCategory, GoalItem } from '@/types/planner';
import { GOAL_CATEGORIES } from '@/utils/constants';
import { uid } from '@/utils/date';

export interface ModalNovaMetaProps {
  open: boolean;
  defaultCategory?: GoalCategory;
  editingGoal?: GoalItem | null;
  onClose: () => void;
}

interface StepDraftRow {
  id: string;
  text: string;
  dueDate: string;
}

function makeEmptyRow(): StepDraftRow {
  return { id: uid(), text: '', dueDate: '' };
}

const OPTION_STYLE = {
  background: 'var(--modal-bg)',
  color: 'var(--text-main)',
};

export function ModalNovaMeta({
  open,
  defaultCategory = 'Saúde',
  editingGoal = null,
  onClose,
}: ModalNovaMetaProps) {
  const addGoal = usePlannerStore((s) => s.addGoal);
  const updateGoal = usePlannerStore((s) => s.updateGoal);

  const isEditing = Boolean(editingGoal);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<GoalCategory>(defaultCategory);
  const [type, setType] = useState<'steps' | 'quantity'>('steps');
  const [target, setTarget] = useState('12');
  const [unit, setUnit] = useState('livros');
  const [stepRows, setStepRows] = useState<StepDraftRow[]>(() => [
    makeEmptyRow(),
    makeEmptyRow(),
    makeEmptyRow(),
  ]);

  useEffect(() => {
    if (!open) return;
    if (editingGoal) {
      setTitle(editingGoal.title);
      setCategory(editingGoal.category);
      setType(editingGoal.type);
      setTarget(String(editingGoal.target ?? 12));
      setUnit(editingGoal.unit ?? '');
      setStepRows([makeEmptyRow(), makeEmptyRow(), makeEmptyRow()]);
      return;
    }
    setTitle('');
    setCategory(defaultCategory);
    setType('steps');
    setTarget('12');
    setUnit('livros');
    setStepRows([makeEmptyRow(), makeEmptyRow(), makeEmptyRow()]);
  }, [open, defaultCategory, editingGoal]);

  const handleUpdateRow = (id: string, patch: Partial<Omit<StepDraftRow, 'id'>>) => {
    setStepRows((rows) => rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const handleRemoveRow = (id: string) => {
    setStepRows((rows) =>
      rows.length > 1
        ? rows.filter((row) => row.id !== id)
        : [{ ...rows[0], text: '', dueDate: '' }]
    );
  };

  const handleAddRow = () => {
    setStepRows((rows) => [...rows, makeEmptyRow()]);
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;

    if (editingGoal) {
      if (editingGoal.type === 'quantity') {
        const parsedTarget = Math.max(1, Math.round(Number(target) || 1));
        updateGoal(editingGoal.id, {
          title: cleanTitle,
          category,
          target: parsedTarget,
          unit: unit.trim(),
        });
      } else {
        updateGoal(editingGoal.id, {
          title: cleanTitle,
          category,
        });
      }
      onClose();
      return;
    }

    if (type === 'quantity') {
      const parsedTarget = Math.max(1, Math.round(Number(target) || 1));
      addGoal({
        title: cleanTitle,
        category,
        type: 'quantity',
        target: parsedTarget,
        unit: unit.trim(),
      });
    } else {
      const steps = stepRows
        .filter((r) => r.text.trim())
        .map((r) => ({
          text: r.text.trim(),
          ...(r.dueDate ? { dueDate: r.dueDate } : {}),
        }));
      addGoal({
        title: cleanTitle,
        category,
        type: 'steps',
        steps,
      });
    }

    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Editar meta' : 'Nova meta'}
      icon={<Target className="w-4 h-4" style={{ color: 'var(--accent)' }} aria-hidden="true" />}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        <div>
          <label
            htmlFor="goal-title-input"
            className="text-xs font-semibold mb-1.5 block"
            style={{ color: 'var(--text-muted)' }}
          >
            Qual é a meta?
          </label>
          <input
            id="goal-title-input"
            type="text"
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="pill-input w-full min-w-0 px-3 py-2 text-sm"
            placeholder="Ex: Ler 12 livros em 2027"
          />
        </div>

        <div className="flex flex-col gap-3">
          <div>
            <label
              htmlFor="goal-cat-input"
              className="text-xs font-semibold mb-1.5 block"
              style={{ color: 'var(--text-muted)' }}
            >
              Área da vida
            </label>
            <select
              id="goal-cat-input"
              value={category}
              onChange={(e) => setCategory(e.target.value as GoalCategory)}
              className="pill-input w-full min-w-0 px-3 py-2 text-sm cursor-pointer"
            >
              {GOAL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat} style={OPTION_STYLE}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {!isEditing ? (
            <div>
              <label
                htmlFor="goal-type-input"
                className="text-xs font-semibold mb-1.5 block"
                style={{ color: 'var(--text-muted)' }}
              >
                Como ela anda?
              </label>
              <select
                id="goal-type-input"
                value={type}
                onChange={(e) => setType(e.target.value as 'steps' | 'quantity')}
                className="pill-input w-full min-w-0 px-3 py-2 text-sm cursor-pointer"
              >
                <option value="steps" style={OPTION_STYLE}>
                  Passo a passo
                </option>
                <option value="quantity" style={OPTION_STYLE}>
                  Por quantidade
                </option>
              </select>
            </div>
          ) : null}
        </div>

        {type === 'quantity' ? (
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="goal-target-input"
                className="text-xs font-semibold mb-1.5 block"
                style={{ color: 'var(--text-muted)' }}
              >
                Meta numérica
              </label>
              <input
                id="goal-target-input"
                type="number"
                min={1}
                required
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                className="pill-input w-full min-w-0 px-3 py-2 text-sm tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="goal-unit-input"
                className="text-xs font-semibold mb-1.5 block"
                style={{ color: 'var(--text-muted)' }}
              >
                Unidade
              </label>
              <input
                id="goal-unit-input"
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="pill-input w-full min-w-0 px-3 py-2 text-sm"
                placeholder="livros, km, vezes..."
              />
            </div>
          </div>
        ) : !isEditing ? (
          <div className="flex flex-col gap-2.5">
            <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              Passos e até quando
            </span>

            <div className="flex flex-col gap-3">
              {stepRows.map((row, index) => (
                <div key={row.id} className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={row.text}
                      onChange={(e) => handleUpdateRow(row.id, { text: e.target.value })}
                      aria-label={`Passo ${index + 1}`}
                      placeholder="Um passo pequeno"
                      className="pill-input flex-1 min-w-0 px-3 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveRow(row.id)}
                      aria-label={`Remover passo ${index + 1}`}
                      title="Remover linha"
                      className="p-2 rounded-xl hover:bg-[var(--ring-track)] transition cursor-pointer shrink-0"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                  <input
                    type="date"
                    value={row.dueDate}
                    onChange={(e) => handleUpdateRow(row.id, { dueDate: e.target.value })}
                    aria-label="Prazo do passo"
                    className="pill-input w-full min-w-0 px-3 py-2 text-xs sm:text-sm tabular-nums"
                  />
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleAddRow}
              className="self-start inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-xl hover:bg-[var(--glass-bg-hover)] transition cursor-pointer"
              style={{ color: 'var(--text-main)' }}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Mais uma linha
            </button>
          </div>
        ) : null}

        <div className="flex items-center gap-2 pt-2">
          <button type="submit" className="btn-accent px-5 py-2.5 text-sm">
            Guardar
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-sm font-medium glass-sub cursor-pointer hover:brightness-110"
          >
            Cancelar
          </button>
        </div>
      </form>
    </Modal>
  );
}
