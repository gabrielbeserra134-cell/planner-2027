import { ListChecks, StickyNote } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { Modal } from '@/components/ui';
import type { CustomScreenType } from '@/types/planner';

export interface CreateScreenModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (payload: { name: string; type: CustomScreenType; blockTitle: string }) => void;
}

export function CreateScreenModal({ open, onClose, onCreate }: CreateScreenModalProps) {
  const [name, setName] = useState('');
  const [type, setType] = useState<CustomScreenType>('checklist');
  const [blockTitle, setBlockTitle] = useState('');

  useEffect(() => {
    if (!open) return;
    setName('');
    setType('checklist');
    setBlockTitle('');
  }, [open]);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreate({
      name: name.trim(),
      type,
      blockTitle: blockTitle.trim() || (type === 'checklist' ? 'Itens' : 'Notas'),
    });
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Criar uma tela">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        <div>
          <label
            htmlFor="custom-screen-name"
            className="text-xs font-semibold mb-1 block"
            style={{ color: 'var(--text-muted)' }}
          >
            Nome da tela
          </label>
          <input
            id="custom-screen-name"
            type="text"
            required
            maxLength={30}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex: Compras, Ideias, Viagens..."
            className="pill-input w-full px-3.5 py-2.5 text-sm"
          />
        </div>

        <div>
          <span
            className="text-xs font-semibold mb-1.5 block"
            style={{ color: 'var(--text-muted)' }}
          >
            Tipo de tela
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setType('checklist')}
              className="p-3 rounded-xl glass-sub flex flex-col items-center gap-1.5 text-xs font-semibold cursor-pointer transition"
              style={
                type === 'checklist'
                  ? { borderColor: 'var(--accent)', boxShadow: '0 0 0 2px var(--accent)' }
                  : undefined
              }
            >
              <ListChecks className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              Lista para marcar
            </button>

            <button
              type="button"
              onClick={() => setType('notes')}
              className="p-3 rounded-xl glass-sub flex flex-col items-center gap-1.5 text-xs font-semibold cursor-pointer transition"
              style={
                type === 'notes'
                  ? { borderColor: 'var(--accent)', boxShadow: '0 0 0 2px var(--accent)' }
                  : undefined
              }
            >
              <StickyNote className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              Notas livres
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="custom-screen-block"
            className="text-xs font-semibold mb-1 block"
            style={{ color: 'var(--text-muted)' }}
          >
            Nome do primeiro bloco
          </label>
          <input
            id="custom-screen-block"
            type="text"
            maxLength={40}
            value={blockTitle}
            onChange={(e) => setBlockTitle(e.target.value)}
            placeholder={type === 'checklist' ? 'Ex: Mercado da semana' : 'Ex: Rascunhos rápidos'}
            className="pill-input w-full px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-medium glass-sub cursor-pointer"
          >
            Cancelar
          </button>
          <button type="submit" className="btn-accent px-4 py-2 text-xs">
            Criar tela
          </button>
        </div>
      </form>
    </Modal>
  );
}
