import { Plus, X } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { Modal } from '@/components/ui';
import type { SupplementItem, SupplementShift } from '@/types/planner';
import { SUPPLEMENT_SHIFTS } from '@/utils/constants';
import { uid } from '@/utils/date';

export interface SupplementsModalProps {
  open: boolean;
  initialSupplements: SupplementItem[];
  onClose: () => void;
  onSave: (items: SupplementItem[]) => void;
}

export function SupplementsModal({
  open,
  initialSupplements,
  onClose,
  onSave,
}: SupplementsModalProps) {
  const [drafts, setDrafts] = useState<SupplementItem[]>([]);

  useEffect(() => {
    if (!open) return;
    setDrafts(
      initialSupplements.length
        ? initialSupplements.map((s) => ({ ...s }))
        : [{ id: uid(), name: '', shift: 'manha', time: '' }]
    );
  }, [open, initialSupplements]);

  const handleAddRow = () => {
    setDrafts((prev) => [...prev, { id: uid(), name: '', shift: 'manha', time: '' }]);
  };

  const handleRemoveRow = (id: string) => {
    setDrafts((prev) => prev.filter((item) => item.id !== id));
  };

  const handleToggleShift = (id: string, shift: SupplementShift) => {
    setDrafts((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, shift: item.shift === shift ? undefined : shift }
          : item
      )
    );
  };

  const handleChangeField = (id: string, field: 'name' | 'time', value: string) => {
    setDrafts((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSave(drafts);
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Suplementos" maxWidthClass="max-w-[540px]">
      <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
        Defina o nome e escolha um turno (Manhã, Tarde, Noite), um horário específico, ou ambos.
      </p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="flex flex-col gap-2.5 max-h-[50vh] overflow-y-auto pr-1">
          {drafts.map((item, idx) => (
            <div key={item.id} className="glass-sub p-3 flex flex-col gap-2.5">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={40}
                  value={item.name}
                  onChange={(e) => handleChangeField(item.id, 'name', e.target.value)}
                  placeholder={`Suplemento ${idx + 1} (ex: Creatina)`}
                  aria-label={`Nome do suplemento ${idx + 1}`}
                  className="pill-input flex-1 min-w-0 px-3 py-2 text-xs font-medium"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveRow(item.id)}
                  aria-label={`Remover linha ${idx + 1}`}
                  className="p-1.5 rounded-lg hover:bg-rose-500/15 transition cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" style={{ color: 'var(--text-subtle)' }} />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5" role="group" aria-label="Turno">
                  {SUPPLEMENT_SHIFTS.map((shiftOpt) => {
                    const active = item.shift === shiftOpt.id;
                    return (
                      <button
                        key={shiftOpt.id}
                        type="button"
                        onClick={() => handleToggleShift(item.id, shiftOpt.id)}
                        aria-pressed={active}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer border"
                        style={
                          active
                            ? {
                                background: 'var(--accent)',
                                borderColor: 'var(--accent)',
                                color: 'var(--accent-ink)',
                              }
                            : {
                                background: 'var(--input-bg)',
                                borderColor: 'var(--glass-border)',
                                color: 'var(--text-muted)',
                              }
                        }
                      >
                        {shiftOpt.label}
                      </button>
                    );
                  })}
                </div>

                <input
                  type="time"
                  value={item.time ?? ''}
                  onChange={(e) => handleChangeField(item.id, 'time', e.target.value)}
                  aria-label={`Horário do suplemento ${idx + 1}`}
                  className="pill-input px-2.5 py-1 text-xs tabular-nums"
                />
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
