import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, Loader2, Send, Sparkles } from 'lucide-react';
import { Modal } from '@/components/ui';
import { runGeminiRequest, type GeminiAssistantResponse } from '@/services/geminiAssistant';
import { usePlannerStore } from '@/store/usePlannerStore';

const QUICK_CHIPS: ReadonlyArray<{ label: string; command: string }> = [
  { label: 'Bebi 500ml de água', command: 'Bebi 500ml de água' },
  { label: 'Tomei creatina', command: 'Tomei creatina' },
  { label: 'Hoje fiquei sem açúcar', command: 'Hoje fiquei sem açúcar' },
  { label: 'Treinei hoje', command: 'Treinei hoje' },
  { label: 'Dormi 7h30', command: 'Dormi 7h30' },
  { label: 'Marque 19h corrida leve', command: 'Marque 19h corrida leve' },
  { label: 'Tema Vibrante', command: 'Tema vibrante' },
  { label: 'Li 20 páginas', command: 'Li 20 páginas' },
];

export function GeminiModal() {
  const open = usePlannerStore((s) => s.isGeminiModalOpen);
  const setOpen = usePlannerStore((s) => s.setGeminiModalOpen);
  const geminiApiKey = usePlannerStore((s) => s.integrations.geminiApiKey);
  const geminiModel = usePlannerStore((s) => s.integrations.geminiModel);

  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [response, setResponse] = useState<GeminiAssistantResponse | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const hasApiKey = Boolean(geminiApiKey.trim());
  const activeModel = geminiModel.trim() || 'gemini-2.5-flash';

  useEffect(() => {
    if (open) {
      setResponse(null);
      setIsLoading(false);
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 40);
      return () => clearTimeout(timer);
    }
  }, [open]);

  const handleChipClick = (command: string) => {
    setInput(command);
    inputRef.current?.focus();
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;

    setIsLoading(true);
    try {
      const result = await runGeminiRequest(trimmed);
      setResponse(result);
      setInput('');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => setOpen(false)}
      title="Pedir ao Gemini"
      icon={<Sparkles className="w-5 h-5" style={{ color: 'var(--accent)' }} />}
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full glass-sub"
            style={{ color: hasApiKey ? 'var(--accent)' : 'var(--text-muted)' }}
          >
            {hasApiKey ? `API Gemini ativa (${activeModel})` : 'Modo local instantâneo (offline)'}
          </span>
        </div>

        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          {hasApiKey
            ? 'Seus comandos atualizam hábitos, tarefas e cores imediatamente e recebem uma resposta curta do Gemini.'
            : 'Peça mudanças em linguagem natural — funciona offline agora mesmo para hábitos, tarefas e temas. Se quiser IA completa, adicione sua chave em Do seu jeito.'}
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {QUICK_CHIPS.map((chip) => (
          <button
            key={chip.command}
            type="button"
            disabled={isLoading}
            onClick={() => handleChipClick(chip.command)}
            className="text-[11px] font-medium px-2.5 py-1.5 rounded-full glass-sub hover:brightness-105 transition cursor-pointer disabled:opacity-60"
          >
            {chip.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          ref={inputRef}
          type="text"
          value={input}
          disabled={isLoading}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Escreva o que você quer mudar..."
          aria-label="Comando para o Gemini"
          className="pill-input flex-1 min-w-0 px-3.5 py-2.5 text-sm"
        />
        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          className="btn-accent px-4 py-2.5 text-sm flex items-center justify-center gap-1.5 flex-shrink-0"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="hidden sm:inline">Enviando</span>
            </>
          ) : (
            <>
              <Send className="w-3.5 h-3.5" />
              <span>Enviar</span>
            </>
          )}
        </button>
      </form>

      {response && (
        <div
          className="glass-sub p-3.5 flex flex-col gap-2 text-xs leading-relaxed"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="font-semibold flex items-center gap-1.5"
              style={{ color: 'var(--accent)' }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {response.usedApi ? 'Resposta do Gemini' : 'Aplicado localmente'}
            </span>
          </div>

          <p className="whitespace-pre-wrap" style={{ color: 'var(--text-main)' }}>
            {response.reply}
          </p>

          {response.usedApi && response.actions.length > 0 && (
            <div
              className="pt-2 border-t flex flex-wrap gap-1.5"
              style={{ borderColor: 'var(--glass-border)' }}
            >
              {response.actions.map((action, idx) => (
                <span
                  key={`${action}-${idx}`}
                  className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full glass-sub"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <Check className="w-3 h-3" style={{ color: 'var(--accent)' }} />
                  {action}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
