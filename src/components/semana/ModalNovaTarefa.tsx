import { useEffect, useState, type FormEvent } from 'react';
import { Modal } from '@/components/ui';
import { usePlannerStore } from '@/store/usePlannerStore';

export interface ModalNovaTarefaProps {
  open: boolean;
  initialDate: string;
  onClose: () => void;
}

const OPTION_STYLE = {
  background: 'var(--modal-bg)',
  color: 'var(--text-main)',
};

export function ModalNovaTarefa({ open, initialDate, onClose }: ModalNovaTarefaProps) {
  const addTask = usePlannerStore((s) => s.addTask);

  const [text, setText] = useState('');
  const [date, setDate] = useState(initialDate);
  const [time, setTime] = useState('');
  const [repeat, setRepeat] = useState<'nao' | 'sim'>('nao');

  useEffect(() => {
    if (!open) return;
    setText('');
    setDate(initialDate);
    setTime('');
    setRepeat('nao');
  }, [open, initialDate]);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanText = text.trim();
    if (!cleanText || !date) return;

    addTask({
      text: cleanText,
      date,
      time: time.trim(),
      repeatWeeks: repeat === 'sim' ? 8 : 1,
    });
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Nova tarefa">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div>
          <label
            htmlFor="week-task-text"
            className="text-xs font-medium mb-1 block"
            style={{ color: 'var(--text-muted)' }}
          >
            O que é para fazer?
          </label>
          <input
            id="week-task-text"
            type="text"
            required
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="pill-input w-full min-w-0 px-3 py-2.5 text-sm"
            placeholder="Ex: Corrida leve na rua"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor="week-task-date"
              className="text-xs font-medium mb-1 block"
              style={{ color: 'var(--text-muted)' }}
            >
              Dia
            </label>
            <input
              id="week-task-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="pill-input w-full min-w-0 px-3 py-2 text-sm tabular-nums"
            />
          </div>

          <div>
            <label
              htmlFor="week-task-time"
              className="text-xs font-medium mb-1 block"
              style={{ color: 'var(--text-muted)' }}
            >
              Hora, se tiver
            </label>
            <input
              id="week-task-time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="pill-input w-full min-w-0 px-3 py-2 text-sm tabular-nums"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="week-task-repeat"
            className="text-xs font-medium mb-1 block"
            style={{ color: 'var(--text-muted)' }}
          >
            Repetir toda semana?
          </label>
          <select
            id="week-task-repeat"
            value={repeat}
            onChange={(e) => setRepeat(e.target.value as 'nao' | 'sim')}
            className="pill-input w-full min-w-0 px-3 py-2 text-sm cursor-pointer"
          >
            <option value="nao" style={OPTION_STYLE}>
              Não
            </option>
            <option value="sim" style={OPTION_STYLE}>
              Sim (próximas 8 semanas)
            </option>
          </select>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-medium glass-sub cursor-pointer hover:brightness-110"
          >
            Cancelar
          </button>
          <button type="submit" className="btn-accent px-4 py-2 text-sm">
            Guardar
          </button>
        </div>
      </form>
    </Modal>
  );
}
