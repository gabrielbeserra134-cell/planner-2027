import { Check, ListChecks, Pencil, Plus, StickyNote, Trash2, X } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { CheckCircle, GlassPanel, Modal } from '@/components/ui';
import { usePlannerStore } from '@/store/usePlannerStore';
import type { CustomScreenBlock } from '@/types/planner';

export interface CustomScreenViewProps {
  screenId: string;
}

interface ChecklistBlockCardProps {
  screenId: string;
  block: CustomScreenBlock;
  onAddItem: (text: string) => void;
  onToggleItem: (itemId: string) => void;
  onDeleteItem: (itemId: string) => void;
  onClearDone: () => void;
  onRenameBlock: () => void;
  onDeleteBlock: () => void;
}

function ChecklistBlockCard({
  block,
  onAddItem,
  onToggleItem,
  onDeleteItem,
  onClearDone,
  onRenameBlock,
  onDeleteBlock,
}: ChecklistBlockCardProps) {
  const [input, setInput] = useState('');
  const items = block.items ?? [];
  const doneCount = items.filter((i) => i.done).length;

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    onAddItem(trimmed);
    setInput('');
  };

  return (
    <GlassPanel as="article" className="p-5 flex flex-col gap-3.5 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-bold text-base truncate">{block.title}</h2>
          <p className="text-xs tabular-nums" style={{ color: 'var(--text-subtle)' }}>
            {doneCount} de {items.length} marcados
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {doneCount > 0 ? (
            <button
              type="button"
              onClick={onClearDone}
              className="px-2.5 py-1 rounded-lg glass-sub text-[11px] font-semibold hover:brightness-110 cursor-pointer"
            >
              Limpar concluídos
            </button>
          ) : null}
          <button
            type="button"
            onClick={onRenameBlock}
            aria-label={`Renomear bloco ${block.title}`}
            className="p-1.5 rounded-lg hover:bg-[var(--glass-bg-hover)] cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" style={{ color: 'var(--text-subtle)' }} />
          </button>
          <button
            type="button"
            onClick={onDeleteBlock}
            aria-label={`Remover bloco ${block.title}`}
            className="p-1.5 rounded-lg hover:bg-rose-500/15 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" style={{ color: 'var(--text-subtle)' }} />
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-1.5 flex-1">
        {items.length > 0 ? (
          items.map((item) => (
            <div
              key={item.id}
              className="flex items-center gap-2.5 glass-sub px-3 py-2 group"
            >
              <CheckCircle
                size="sm"
                checked={item.done}
                onClick={() => onToggleItem(item.id)}
                aria-label={item.done ? `Desmarcar "${item.text}"` : `Marcar "${item.text}"`}
              />
              <span
                className={`text-sm flex-1 min-w-0 break-words ${
                  item.done ? 'line-through opacity-60' : ''
                }`}
              >
                {item.text}
              </span>
              <button
                type="button"
                onClick={() => onDeleteItem(item.id)}
                aria-label={`Remover item "${item.text}"`}
                className="p-1 rounded-lg hover:bg-rose-500/15 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" style={{ color: 'var(--text-subtle)' }} />
              </button>
            </div>
          ))
        ) : (
          <div className="py-4 text-center text-xs" style={{ color: 'var(--text-subtle)' }}>
            Lista vazia. Adicione o primeiro item abaixo.
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2 pt-1">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Adicionar item..."
          aria-label={`Adicionar item em ${block.title}`}
          className="pill-input flex-1 min-w-0 px-3 py-2 text-sm"
        />
        <button type="submit" className="btn-accent px-3.5 py-2 text-xs shrink-0 flex items-center gap-1">
          <Check className="w-3.5 h-3.5" aria-hidden="true" />
          Ok
        </button>
      </form>
    </GlassPanel>
  );
}

interface NotesBlockCardProps {
  block: CustomScreenBlock;
  onChangeContent: (content: string) => void;
  onRenameBlock: () => void;
  onDeleteBlock: () => void;
}

function NotesBlockCard({
  block,
  onChangeContent,
  onRenameBlock,
  onDeleteBlock,
}: NotesBlockCardProps) {
  return (
    <GlassPanel as="article" className="p-5 flex flex-col gap-3 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold text-base truncate">{block.title}</h2>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onRenameBlock}
            aria-label={`Renomear bloco ${block.title}`}
            className="p-1.5 rounded-lg hover:bg-[var(--glass-bg-hover)] cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" style={{ color: 'var(--text-subtle)' }} />
          </button>
          <button
            type="button"
            onClick={onDeleteBlock}
            aria-label={`Remover bloco ${block.title}`}
            className="p-1.5 rounded-lg hover:bg-rose-500/15 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" style={{ color: 'var(--text-subtle)' }} />
          </button>
        </div>
      </div>

      <textarea
        rows={6}
        value={block.content ?? ''}
        onChange={(e) => onChangeContent(e.target.value)}
        placeholder="Escreva livremente... tudo é salvo automaticamente."
        aria-label={`Conteúdo de ${block.title}`}
        className="pill-input w-full px-3.5 py-2.5 text-sm resize-y min-h-[140px]"
      />
    </GlassPanel>
  );
}

export function CustomScreenView({ screenId }: CustomScreenViewProps) {
  const screen = usePlannerStore((s) => s.customScreens.find((scr) => scr.id === screenId));
  const addCustomScreenBlock = usePlannerStore((s) => s.addCustomScreenBlock);
  const renameCustomScreenBlock = usePlannerStore((s) => s.renameCustomScreenBlock);
  const deleteCustomScreenBlock = usePlannerStore((s) => s.deleteCustomScreenBlock);
  const addChecklistItem = usePlannerStore((s) => s.addChecklistItem);
  const toggleChecklistItem = usePlannerStore((s) => s.toggleChecklistItem);
  const deleteChecklistItem = usePlannerStore((s) => s.deleteChecklistItem);
  const clearCompletedChecklistItems = usePlannerStore((s) => s.clearCompletedChecklistItems);
  const updateNoteBlockContent = usePlannerStore((s) => s.updateNoteBlockContent);
  const setActiveTab = usePlannerStore((s) => s.setActiveTab);

  const [newBlockOpen, setNewBlockOpen] = useState(false);
  const [newBlockTitle, setNewBlockTitle] = useState('');
  const [renameBlock, setRenameBlock] = useState<{ id: string; title: string } | null>(null);

  if (!screen) {
    return (
      <GlassPanel className="p-6 flex flex-col gap-3">
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          Esta tela não foi encontrada.
        </p>
        <div>
          <button
            type="button"
            onClick={() => setActiveTab('hoje')}
            className="btn-accent px-4 py-2 text-xs"
          >
            Voltar para Hoje
          </button>
        </div>
      </GlassPanel>
    );
  }

  const handleCreateBlock = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!newBlockTitle.trim()) return;
    addCustomScreenBlock(screen.id, newBlockTitle.trim());
    setNewBlockTitle('');
    setNewBlockOpen(false);
  };

  const handleRenameBlockSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!renameBlock || !renameBlock.title.trim()) return;
    renameCustomScreenBlock(screen.id, renameBlock.id, renameBlock.title.trim());
    setRenameBlock(null);
  };

  return (
    <div className="flex flex-col gap-5 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-10 h-10 rounded-2xl glass-sub flex items-center justify-center shrink-0"
            style={{ color: 'var(--accent)' }}
          >
            {screen.type === 'checklist' ? (
              <ListChecks className="w-5 h-5" aria-hidden="true" />
            ) : (
              <StickyNote className="w-5 h-5" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight truncate">
              {screen.name}
            </h1>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
              {screen.type === 'checklist' ? 'Lista para marcar' : 'Notas livres'} • salvo
              automaticamente
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setNewBlockTitle('');
            setNewBlockOpen(true);
          }}
          className="btn-accent px-4 py-2 text-xs sm:text-sm flex items-center gap-1.5 shrink-0"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Novo bloco
        </button>
      </div>

      {screen.blocks.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {screen.blocks.map((block) =>
            screen.type === 'checklist' ? (
              <ChecklistBlockCard
                key={block.id}
                screenId={screen.id}
                block={block}
                onAddItem={(text) => addChecklistItem(screen.id, block.id, text)}
                onToggleItem={(itemId) => toggleChecklistItem(screen.id, block.id, itemId)}
                onDeleteItem={(itemId) => deleteChecklistItem(screen.id, block.id, itemId)}
                onClearDone={() => clearCompletedChecklistItems(screen.id, block.id)}
                onRenameBlock={() => setRenameBlock({ id: block.id, title: block.title })}
                onDeleteBlock={() => deleteCustomScreenBlock(screen.id, block.id)}
              />
            ) : (
              <NotesBlockCard
                key={block.id}
                block={block}
                onChangeContent={(content) => updateNoteBlockContent(screen.id, block.id, content)}
                onRenameBlock={() => setRenameBlock({ id: block.id, title: block.title })}
                onDeleteBlock={() => deleteCustomScreenBlock(screen.id, block.id)}
              />
            )
          )}
        </div>
      ) : (
        <GlassPanel className="p-8 text-center flex flex-col items-center gap-3">
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Nenhum bloco nesta tela ainda.
          </p>
          <button
            type="button"
            onClick={() => {
              setNewBlockTitle('');
              setNewBlockOpen(true);
            }}
            className="btn-accent px-4 py-2 text-xs"
          >
            + Criar primeiro bloco
          </button>
        </GlassPanel>
      )}

      <Modal
        open={newBlockOpen}
        onClose={() => setNewBlockOpen(false)}
        title="Novo bloco"
        maxWidthClass="max-w-[420px]"
      >
        <form onSubmit={handleCreateBlock} className="flex flex-col gap-3">
          <div>
            <label
              htmlFor="new-block-title"
              className="text-xs font-semibold mb-1 block"
              style={{ color: 'var(--text-muted)' }}
            >
              Nome do bloco
            </label>
            <input
              id="new-block-title"
              type="text"
              required
              maxLength={40}
              value={newBlockTitle}
              onChange={(e) => setNewBlockTitle(e.target.value)}
              placeholder={screen.type === 'checklist' ? 'Ex: Farmácia' : 'Ex: Ideias da semana'}
              className="pill-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setNewBlockOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-medium glass-sub cursor-pointer"
            >
              Cancelar
            </button>
            <button type="submit" className="btn-accent px-4 py-2 text-xs">
              Criar bloco
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(renameBlock)}
        onClose={() => setRenameBlock(null)}
        title="Renomear bloco"
        maxWidthClass="max-w-[420px]"
      >
        <form onSubmit={handleRenameBlockSubmit} className="flex flex-col gap-3">
          <input
            type="text"
            required
            maxLength={40}
            value={renameBlock?.title ?? ''}
            onChange={(e) =>
              setRenameBlock((prev) => (prev ? { ...prev, title: e.target.value } : null))
            }
            className="pill-input w-full px-3.5 py-2.5 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRenameBlock(null)}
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
    </div>
  );
}
