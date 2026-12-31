import { useEffect, useState, type FormEvent } from 'react';
import { Modal } from '@/components/ui';
import { usePlannerStore } from '@/store/usePlannerStore';
import type { GoalCategory } from '@/types/planner';
import { GOAL_CATEGORIES } from '@/utils/constants';

export interface ModalNovaMetaProps {
  open: boolean;
  defaultCategory?: GoalCategory;
  onClose: () => void;
}

const OPTION_STYLE = {
  background: 'var(--modal-bg)',
  color: 'var(--text-main)',
};

export function ModalNovaMeta({
  open,
  defaultCategory = 'Saúde',
  onClose,
}: ModalNovaMetaProps) {
  const addGoal = usePlannerStore((s) => s.addGoal);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<GoalCategory>(defaultCategory);
  const [type, setType] = useState<'steps' | 'quantity'>('steps');
  const [target, setTarget] = useState('12');
  const [unit, setUnit] = useState('livros');
  const [stepsText, setStepsText] = useState('');

  useEffect(() => {
    if (!open) return;
    setTitle('');
    setCategory(defaultCategory);
    setType('steps');
    setTarget('12');
    setUnit('livros');
    setStepsText('');
  }, [open, defaultCategory]);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;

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
      const steps = stepsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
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
    <Modal open={open} onClose={onClose} title="Nova meta 2027">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div>
          <label
            htmlFor="goal-title-input"
            className="text-xs font-medium mb-1 block"
            style={{ color: 'var(--text-muted)' }}
          >
            Título da meta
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor="goal-cat-input"
              className="text-xs font-medium mb-1 block"
              style={{ color: 'var(--text-muted)' }}
            >
              Categoria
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

          <div>
            <label
              htmlFor="goal-type-input"
              className="text-xs font-medium mb-1 block"
              style={{ color: 'var(--text-muted)' }}
            >
              Tipo
            </label>
            <select
              id="goal-type-input"
              value={type}
              onChange={(e) => setType(e.target.value as 'steps' | 'quantity')}
              className="pill-input w-full min-w-0 px-3 py-2 text-sm cursor-pointer"
            >
              <option value="steps" style={OPTION_STYLE}>
                Em passos (checklist)
              </option>
              <option value="quantity" style={OPTION_STYLE}>
                Por quantidade (ex: 12 livros)
              </option>
            </select>
          </div>
        </div>

        {type === 'quantity' ? (
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="goal-target-input"
                className="text-xs font-medium mb-1 block"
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
                className="text-xs font-medium mb-1 block"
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
        ) : (
          <div>
            <label
              htmlFor="goal-steps-input"
              className="text-xs font-medium mb-1 block"
              style={{ color: 'var(--text-muted)' }}
            >
              Passos iniciais (um por linha)
            </label>
            <textarea
              id="goal-steps-input"
              rows={3}
              value={stepsText}
              onChange={(e) => setStepsText(e.target.value)}
              className="pill-input w-full min-w-0 px-3 py-2 text-sm resize-y"
              placeholder={'Definir rotina\nManter consistência\nRevisar progresso'}
            />
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-medium glass-sub cursor-pointer hover:brightness-110"
          >
            Cancelar
          </button>
          <button type="submit" className="btn-accent px-4 py-2 text-sm">
            Salvar meta
          </button>
        </div>
      </form>
    </Modal>
  );
}
