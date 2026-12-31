import { type FormEvent, useEffect, useState } from 'react';
import { Modal } from '@/components/ui';

export interface RenameScreenModalProps {
  open: boolean;
  initialName: string;
  onClose: () => void;
  onConfirm: (nextName: string) => void;
}

export function RenameScreenModal({
  open,
  initialName,
  onClose,
  onConfirm,
}: RenameScreenModalProps) {
  const [name, setName] = useState(initialName);

  useEffect(() => {
    if (open) setName(initialName);
  }, [open, initialName]);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onConfirm(trimmed);
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Renomear tela" maxWidthClass="max-w-[420px]">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        <div>
          <label
            htmlFor="rename-screen-input"
            className="text-xs font-semibold mb-1 block"
            style={{ color: 'var(--text-muted)' }}
          >
            Novo nome no menu
          </label>
          <input
            id="rename-screen-input"
            type="text"
            required
            maxLength={30}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="pill-input w-full px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-medium glass-sub cursor-pointer"
          >
            Cancelar
          </button>
          <button type="submit" className="btn-accent px-4 py-2 text-xs">
            Salvar
          </button>
        </div>
      </form>
    </Modal>
  );
}
