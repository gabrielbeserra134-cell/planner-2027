import { Plus, X } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { Modal } from '@/components/ui';
import type { SupplementItem, SupplementShift } from '@/types/planner';
import { SUPPLEMENT_SHIFTS } from '@/utils/constants';
import { uid } from '@/utils/date';
import { normalizeSupplementDays } from '@/utils/selectors';

export interface SupplementsModalProps {
  open: boolean;
  initialSupplements: SupplementItem[];
  onClose: () => void;
  onSave: (items: SupplementItem[]) => void;
}

const DAY_PILLS: ReadonlyArray<{ day: number; label: string; title: string }> = [
  { day: 0, label: 'D', title: 'Domingo' },
  { day: 1, label: 'S', title: 'Segunda' },
  { day: 2, label: 'T', title: 'Terça' },
  { day: 3, label: 'Q', title: 'Quarta' },
  { day: 4, label: 'Q', title: 'Quinta' },
  { day: 5, label: 'S', title: 'Sexta' },
  { day: 6, label: 'S', title: 'Sábado' },
];

const WEEKDAYS_ONLY = [1, 2, 3, 4, 5];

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
        ? initialSupplements.map((s) => ({
            ...s,
            days: s.days ? [...s.days] : undefined,
          }))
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

  const handleToggleDay = (id: string, day: number) => {
    setDrafts((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const current = normalizeSupplementDays(item.days) ?? [0, 1, 2, 3, 4, 5, 6];
        const exists = current.includes(day);
        if (exists && current.length === 1) {
          return item; // mantém pelo menos 1 dia selecionado
        }
        const next = exists ? current.filter((d) => d !== day) : [...current, day];
        return { ...item, days: normalizeSupplementDays(next) };
      })
    );
  };

  const handleSetDaysPreset = (id: string, preset: 'all' | 'weekdays') => {
    setDrafts((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, days: preset === 'all' ? undefined : [...WEEKDAYS_ONLY] }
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
    <Modal open={open} onClose={onClose} title="Suplementos" maxWidthClass="max-w-[560px]">
      <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
        Defina o nome, turno (Manhã/Tarde/Noite), horário e em quais dias da semana tomar.
      </p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="flex flex-col gap-2.5 max-h-[54vh] overflow-y-auto pr-1">
          {drafts.map((item, idx) => {
            const normDays = normalizeSupplementDays(item.days);
            const isAllDays = !normDays;
            const isWeekdays = normDays?.join(',') === '1,2,3,4,5';

            return (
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

                {/* Dias da semana */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t" style={{ borderColor: 'var(--glass-border)' }}>
                  <div className="flex items-center gap-1" role="group" aria-label="Dias da semana">
                    {DAY_PILLS.map((pill) => {
                      const selected = isAllDays || Boolean(normDays?.includes(pill.day));
                      return (
                        <button
                          key={pill.day}
                          type="button"
                          title={pill.title}
                          aria-label={pill.title}
                          aria-pressed={selected}
                          onClick={() => handleToggleDay(item.id, pill.day)}
                          className="w-6 h-6 rounded-md text-[10px] font-bold transition cursor-pointer border"
                          style={
                            selected
                              ? {
                                  background: 'var(--accent-supplements)',
                                  borderColor: 'var(--accent-supplements)',
                                  color: 'var(--accent-ink)',
                                }
                              : {
                                  background: 'transparent',
                                  borderColor: 'var(--glass-border)',
                                  color: 'var(--text-subtle)',
                                }
                          }
                        >
                          {pill.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleSetDaysPreset(item.id, 'all')}
                      className="px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer border transition"
                      style={
                        isAllDays
                          ? {
                              background: 'var(--glass-strong)',
                              borderColor: 'var(--accent)',
                              color: 'var(--text-main)',
                            }
                          : {
                              background: 'transparent',
                              borderColor: 'var(--glass-border)',
                              color: 'var(--text-subtle)',
                            }
                      }
                    >
                      Todos
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetDaysPreset(item.id, 'weekdays')}
                      className="px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer border transition"
                      style={
                        isWeekdays
                          ? {
                              background: 'var(--glass-strong)',
                              borderColor: 'var(--accent)',
                              color: 'var(--text-main)',
                            }
                          : {
                              background: 'transparent',
                              borderColor: 'var(--glass-border)',
                              color: 'var(--text-subtle)',
                            }
                      }
                    >
                      Seg–Sex
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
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
