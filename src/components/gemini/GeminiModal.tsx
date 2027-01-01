import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, Check, Loader2, Mic, Send, Sparkles, Square, Trash2 } from 'lucide-react';
import { Modal } from '@/components/ui';
import { useVoiceInput } from '@/hooks/useVoiceInput';
import {
  runGeminiAudioRequest,
  runGeminiRequest,
  type ChatTurn,
} from '@/services/geminiAssistant';
import { normalizeGeminiModel } from '@/store/seed';
import { usePlannerStore } from '@/store/usePlannerStore';

const QUICK_CHIPS: ReadonlyArray<{ label: string; command: string }> = [
  {
    label: 'Briefing da manhã',
    command: 'Me dê meu briefing da manhã com foco no que importa hoje',
  },
  {
    label: 'Analisar padrões',
    command: 'Analise meus padrões de sono, humor, energia e hábitos',
  },
  {
    label: 'Creatina, ômega e água',
    command: 'Bom dia, Gemini! Tomei minha creatina e meu ômega e bebi um copo de água',
  },
  {
    label: 'Adicionar whey diário',
    command: 'Acabei de comprar whey. Adicione nos meus suplementos uma dose de whey diariamente',
  },
  {
    label: 'Nova meta viagem',
    command: 'Em metas, adicione a meta de uma viagem internacional',
  },
  { label: 'Treinei hoje', command: 'Treinei hoje' },
  { label: 'Hoje fiquei sem açúcar', command: 'Hoje fiquei sem açúcar' },
  { label: 'Marque 19h corrida leve', command: 'Marque 19h corrida leve' },
  {
    label: 'Técnicas de leitura',
    command: 'Me fale um pouco sobre técnicas de leitura para manter o foco',
  },
];

export function GeminiModal() {
  const open = usePlannerStore((s) => s.isGeminiModalOpen);
  const autoStartVoice = usePlannerStore((s) => s.geminiAutoStartVoice);
  const pendingGeminiPrompt = usePlannerStore((s) => s.pendingGeminiPrompt);
  const setOpen = usePlannerStore((s) => s.setGeminiModalOpen);
  const clearPendingGeminiPrompt = usePlannerStore((s) => s.clearPendingGeminiPrompt);
  const geminiApiKey = usePlannerStore((s) => s.integrations.geminiApiKey);
  const geminiModel = usePlannerStore((s) => s.integrations.geminiModel);

  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const messagesRef = useRef<ChatTurn[]>([]);
  const autoStartedRef = useRef(false);

  messagesRef.current = messages;

  const hasApiKey = Boolean(geminiApiKey.trim());
  const activeModel = normalizeGeminiModel(geminiModel);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isLoading]);

  const submitCommand = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    const historySnapshot = messagesRef.current;
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setInput('');
    setIsLoading(true);

    try {
      const result = await runGeminiRequest(trimmed, historySnapshot);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: result.reply,
          actions: result.actions,
          transcript: result.transcript,
          usedApi: result.usedApi,
          apiError: result.apiError,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const submitAudio = useCallback(async (audioBlob: Blob) => {
    const historySnapshot = messagesRef.current;
    setIsLoading(true);
    try {
      const result = await runGeminiAudioRequest(audioBlob, historySnapshot);
      setMessages((prev) => [
        ...prev,
        {
          role: 'user',
          text: result.transcript?.trim() || 'Áudio enviado',
          transcript: result.transcript,
        },
        {
          role: 'assistant',
          text: result.reply,
          actions: result.actions,
          usedApi: result.usedApi,
          apiError: result.apiError,
        },
      ]);
      setInput('');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const voice = useVoiceInput({
    lang: 'pt-BR',
    onFinalTranscript: (transcript) => {
      setInput(transcript);
      void submitCommand(transcript);
    },
    onAudioCaptured: (blob) => {
      void submitAudio(blob);
    },
  });

  useEffect(() => {
    if (open) {
      setIsLoading(false);
      voice.clearError();
      autoStartedRef.current = false;

      if (autoStartVoice && voice.isSupported) {
        const timer = setTimeout(() => {
          if (!autoStartedRef.current) {
            autoStartedRef.current = true;
            void voice.start();
          }
        }, 120);
        return () => clearTimeout(timer);
      }

      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 40);
      return () => clearTimeout(timer);
    } else {
      voice.stop();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, autoStartVoice]);

  useEffect(() => {
    if (open && pendingGeminiPrompt) {
      const promptToRun = pendingGeminiPrompt;
      clearPendingGeminiPrompt();
      void submitCommand(promptToRun);
    }
  }, [open, pendingGeminiPrompt, clearPendingGeminiPrompt, submitCommand]);

  const handleChipClick = (command: string) => {
    voice.clearError();
    setInput(command);
    inputRef.current?.focus();
  };

  const handleMicToggle = () => {
    if (voice.isListening) {
      voice.stop();
    } else {
      void voice.start();
    }
  };

  const handleClearChat = () => {
    setMessages([]);
    voice.clearError();
    inputRef.current?.focus();
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    if (voice.isListening) voice.stop();
    await submitCommand(input);
  };

  const handleClose = () => {
    if (voice.isListening) voice.stop();
    setOpen(false);
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Pedir ao Gemini"
      icon={<Sparkles className="w-5 h-5" style={{ color: 'var(--accent)' }} />}
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full glass-sub"
              style={{ color: hasApiKey ? 'var(--accent)' : 'var(--text-muted)' }}
            >
              {hasApiKey ? `API Gemini ativa (${activeModel})` : 'Modo local instantâneo (offline)'}
            </span>
            {voice.isSupported ? (
              <span
                className="text-[11px] font-medium px-2.5 py-0.5 rounded-full glass-sub"
                style={{ color: 'var(--text-subtle)' }}
              >
                {voice.mode === 'speech' ? 'Voz PT-BR pronta' : 'Gravação de áudio pronta'}
              </span>
            ) : null}
          </div>

          {messages.length > 0 ? (
            <button
              type="button"
              onClick={handleClearChat}
              disabled={isLoading}
              className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full glass-sub hover:brightness-110 transition cursor-pointer disabled:opacity-50"
              style={{ color: 'var(--text-muted)' }}
              title="Limpar conversa"
            >
              <Trash2 className="w-3 h-3" aria-hidden="true" />
              Limpar
            </button>
          ) : null}
        </div>

        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          {hasApiKey
            ? 'Converse normalmente ou fale vários registros de uma vez — suplementos, água, sono, treino, metas, tarefas, notas, revisão ou qualquer dúvida.'
            : 'Fale ou digite comandos diretos em português. Para conversa livre multi-turno e pedidos compostos com IA completa, salve sua chave em Do seu jeito → Gemini IA.'}
        </p>
      </div>

      {messages.length === 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {QUICK_CHIPS.map((chip) => (
            <button
              key={chip.command}
              type="button"
              disabled={isLoading || voice.isListening}
              onClick={() => handleChipClick(chip.command)}
              className="text-[11px] font-medium px-2.5 py-1.5 rounded-full glass-sub hover:brightness-105 transition cursor-pointer disabled:opacity-60"
            >
              {chip.label}
            </button>
          ))}
        </div>
      ) : (
        <div
          className="max-h-[42vh] overflow-y-auto flex flex-col gap-2.5 pr-1"
          role="log"
          aria-live="polite"
          aria-label="Conversa com o Gemini"
        >
          {messages.map((turn, idx) => {
            if (turn.role === 'user') {
              return (
                <div key={`user-${idx}`} className="flex justify-end">
                  <div
                    className="max-w-[86%] rounded-2xl rounded-br-sm px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap"
                    style={{
                      background: 'color-mix(in srgb, var(--accent) 18%, var(--glass-bg))',
                      border: '1px solid color-mix(in srgb, var(--accent) 34%, transparent)',
                      color: 'var(--text-main)',
                    }}
                  >
                    {turn.transcript ? (
                      <div className="text-[10px] italic mb-0.5" style={{ color: 'var(--text-subtle)' }}>
                        Voz transcrita
                      </div>
                    ) : null}
                    {turn.text}
                  </div>
                </div>
              );
            }

            const isError = Boolean(turn.apiError);
            return (
              <div key={`assistant-${idx}`} className="flex justify-start">
                <div
                  className="max-w-[92%] glass-sub rounded-2xl rounded-bl-sm px-3.5 py-2.5 flex flex-col gap-2 text-xs leading-relaxed"
                  style={
                    isError
                      ? {
                          borderColor: 'rgba(244, 63, 94, 0.45)',
                          background: 'rgba(244, 63, 94, 0.08)',
                        }
                      : undefined
                  }
                >
                  <div
                    className="flex items-center gap-1.5 font-semibold text-[11px]"
                    style={{ color: isError ? '#f43f5e' : 'var(--accent)' }}
                  >
                    {isError ? (
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    )}
                    {isError
                      ? 'Erro na API Gemini'
                      : turn.usedApi
                        ? 'Resposta do Gemini'
                        : 'Aplicado localmente'}
                  </div>

                  <p className="whitespace-pre-wrap" style={{ color: 'var(--text-main)' }}>
                    {turn.text}
                  </p>

                  {turn.actions && turn.actions.length > 0 ? (
                    <div
                      className="pt-2 border-t flex flex-wrap gap-1.5"
                      style={{ borderColor: 'var(--glass-border)' }}
                    >
                      {turn.actions.map((action, actionIdx) => (
                        <span
                          key={`${action}-${actionIdx}`}
                          className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full glass-sub"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <Check className="w-3 h-3 shrink-0" style={{ color: 'var(--accent)' }} />
                          {action}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}

          {isLoading ? (
            <div className="flex justify-start">
              <div
                className="glass-sub rounded-2xl rounded-bl-sm px-3.5 py-2.5 flex items-center gap-2 text-xs"
                style={{ color: 'var(--text-muted)' }}
              >
                <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: 'var(--accent)' }} />
                Pensando...
              </div>
            </div>
          ) : null}
          <div ref={scrollEndRef} />
        </div>
      )}

      {voice.isListening ? (
        <div
          role="status"
          aria-live="polite"
          className="glass-sub px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
          style={{ borderColor: 'var(--accent)' }}
        >
          <span className="flex items-center gap-2 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
            <span className="truncate font-medium">
              {voice.interimTranscript
                ? `"${voice.interimTranscript}"`
                : voice.mode === 'speech'
                  ? 'Ouvindo em português... pode falar!'
                  : 'Gravando áudio... toque no quadrado para enviar.'}
            </span>
          </span>
        </div>
      ) : null}

      {voice.error ? (
        <div
          role="alert"
          className="text-xs px-3 py-2 rounded-xl border"
          style={{
            borderColor: 'rgba(244, 63, 94, 0.45)',
            background: 'rgba(244, 63, 94, 0.10)',
            color: 'var(--text-main)',
          }}
        >
          {voice.error}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="flex gap-2 items-center">
        <button
          type="button"
          onClick={handleMicToggle}
          disabled={isLoading}
          aria-label={voice.isListening ? 'Parar gravação' : 'Falar comando pelo microfone'}
          title={voice.isListening ? 'Parar gravação' : 'Falar comando'}
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition cursor-pointer border disabled:opacity-50 ${
            voice.isListening ? 'animate-pulse' : 'glass-sub hover:brightness-110'
          }`}
          style={
            voice.isListening
              ? {
                  background: '#f43f5e',
                  borderColor: '#f43f5e',
                  color: '#ffffff',
                }
              : {
                  color: 'var(--accent)',
                }
          }
        >
          {voice.isListening ? (
            <Square className="w-4 h-4 fill-current" aria-hidden="true" />
          ) : (
            <Mic className="w-4 h-4" aria-hidden="true" />
          )}
        </button>

        <input
          ref={inputRef}
          type="text"
          value={input}
          disabled={isLoading}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            voice.isListening ? 'Ouvindo...' : 'Converse ou peça algo ao Gemini...'
          }
          aria-label="Comando para o Gemini"
          className="pill-input flex-1 min-w-0 px-3.5 py-2.5 text-sm"
        />

        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          className="btn-accent px-4 py-2.5 text-sm flex items-center justify-center gap-1.5 flex-shrink-0"
        >
          {isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <>
              <Send className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Enviar</span>
            </>
          )}
        </button>
      </form>
    </Modal>
  );
}
