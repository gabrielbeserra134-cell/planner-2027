import { Plus, X } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { Modal } from '@/components/ui';
import type { CustomHabitDraftInput } from '@/store/usePlannerStore';
import type { HabitConfig } from '@/types/planner';
import { uid } from '@/utils/date';

export interface CustomHabitsModalProps {
  open: boolean;
  customHabits: HabitConfig[];
  onClose: () => void;
  onSave: (items: CustomHabitDraftInput[]) => void;
}

interface DraftHabitRow {
  tempId: string;
  id?: string;
  name: string;
  target: string;
  unit: string;
}

export function CustomHabitsModal({
  open,
  customHabits,
  onClose,
  onSave,
}: CustomHabitsModalProps) {
  const [rows, setRows] = useState<DraftHabitRow[]>([]);

  useEffect(() => {
    if (!open) return;
    setRows(
      customHabits.length
        ? customHabits.map((h) => ({
            tempId: h.id,
            id: h.id,
            name: h.name,
            target: String(h.target || 1),
            unit: h.unit || '',
          }))
        : [{ tempId: uid(), name: '', target: '1', unit: '' }]
    );
  }, [open, customHabits]);

  const handleAddRow = () => {
    setRows((prev) => [...prev, { tempId: uid(), name: '', target: '1', unit: '' }]);
  };

  const handleRemoveRow = (tempId: string) => {
    setRows((prev) => prev.filter((r) => r.tempId !== tempId));
  };

  const handleUpdateRow = (tempId: string, field: 'name' | 'target' | 'unit', val: string) => {
    setRows((prev) =>
      prev.map((r) => (r.tempId === tempId ? { ...r, [field]: val } : r))
    );
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSave(
      rows.map((r) => ({
        id: r.id,
        name: r.name,
        target: Math.max(1, Number(r.target) || 1),
        unit: r.unit,
      }))
    );
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Meus hábitos" maxWidthClass="max-w-[540px]">
      <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
        Crie hábitos extras para acompanhar todos os dias na aba Hoje. Meta 1 vira checkbox; acima
        de 1 vira contador.
      </p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="flex flex-col gap-2.5 max-h-[50vh] overflow-y-auto pr-1">
          {rows.map((row, idx) => (
            <div key={row.tempId} className="glass-sub p-3 flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={40}
                  value={row.name}
                  onChange={(e) => handleUpdateRow(row.tempId, 'name', e.target.value)}
                  placeholder={`Hábito ${idx + 1} (ex: Alongamento)`}
                  aria-label={`Nome do hábito ${idx + 1}`}
                  className="pill-input flex-1 min-w-0 px-3 py-2 text-xs font-medium"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveRow(row.tempId)}
                  aria-label={`Remover linha ${idx + 1}`}
                  className="p-1.5 rounded-lg hover:bg-rose-500/15 transition cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" style={{ color: 'var(--text-subtle)' }} />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] mb-1 block" style={{ color: 'var(--text-subtle)' }}>
                    Meta diária
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={row.target}
                    onChange={(e) => handleUpdateRow(row.tempId, 'target', e.target.value)}
                    className="pill-input w-full px-2.5 py-1.5 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-[10px] mb-1 block" style={{ color: 'var(--text-subtle)' }}>
                    Unidade (opcional)
                  </label>
                  <input
                    type="text"
                    maxLength={14}
                    value={row.unit}
                    onChange={(e) => handleUpdateRow(row.tempId, 'unit', e.target.value)}
                    placeholder="min, copos, vezes..."
                    className="pill-input w-full px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={handleAddRow}
          className="glass-sub py-2 px-3 text-xs font-semibold flex items-center justify-center gap-1.5 hover:brightness-110 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          Mais uma linha
        </button>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-medium glass-sub cursor-pointer"
          >
            Cancelar
          </button>
          <button type="submit" className="btn-accent px-4 py-2 text-xs">
            Guardar
          </button>
        </div>
      </form>
    </Modal>
  );
}
