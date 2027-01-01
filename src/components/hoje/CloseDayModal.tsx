import { useCallback, useEffect, useState } from 'react';
import { Loader2, Mic, MoonStar, Sparkles, Square } from 'lucide-react';
import { Modal, ToggleSwitch } from '@/components/ui';
import { useVoiceInput } from '@/hooks/useVoiceInput';
import {
  summarizeEveningAudioEntry,
  summarizeEveningVoiceEntry,
} from '@/services/geminiAssistant';
import { usePlannerStore } from '@/store/usePlannerStore';
import type { EnergyLevel, MoodId } from '@/types/planner';
import { MOODS } from '@/utils/constants';
import { formatLongDatePtBr } from '@/utils/date';
import { triggerHaptic } from '@/utils/haptics';
import { getDefaultDailyLog } from '@/utils/selectors';
import { playSoftTone } from '@/utils/sound';

const ENERGY_OPTIONS: ReadonlyArray<{ id: EnergyLevel; label: string }> = [
  { id: 'baixa', label: 'Baixa' },
  { id: 'media', label: 'Média' },
  { id: 'alta', label: 'Alta' },
] as const;

export function CloseDayModal() {
  const isCloseDayOpen = usePlannerStore((s) => s.isCloseDayOpen);
  const selectedDateKey = usePlannerStore((s) => s.selectedDateKey);
  const tasks = usePlannerStore((s) => s.tasks);
  const dailyLogs = usePlannerStore((s) => s.dailyLogs);
  const soundEnabled = usePlannerStore((s) => s.settings.soundEnabled !== false);
  const setCloseDayOpen = usePlannerStore((s) => s.setCloseDayOpen);
  const closeDayRitual = usePlannerStore((s) => s.closeDayRitual);
  const showToast = usePlannerStore((s) => s.showToast);

  const [highlight, setHighlight] = useState('');
  const [mood, setMood] = useState<MoodId | null>(null);
  const [energy, setEnergy] = useState<EnergyLevel | null>(null);
  const [movePendingToTomorrow, setMovePendingToTomorrow] = useState(false);
  const [isProcessingVoice, setIsProcessingVoice] = useState(false);
  const [voiceSuggested, setVoiceSuggested] = useState(false);

  const dayTasks = tasks.filter((t) => t.date === selectedDateKey);
  const pendingCount = dayTasks.filter((t) => !t.done).length;
  const doneCount = dayTasks.length - pendingCount;
  const isAlreadyClosed = Boolean(dailyLogs[selectedDateKey]?.dayClosed);

  const applyVoiceAnalysis = useCallback(
    (result: { highlight: string; mood: MoodId | null; energy: EnergyLevel | null }) => {
      if (result.highlight) {
        setHighlight(result.highlight);
      }
      if (result.mood) {
        setMood(result.mood);
      }
      if (result.energy) {
        setEnergy(result.energy);
      }
      if (result.highlight || result.mood || result.energy) {
        setVoiceSuggested(true);
        triggerHaptic('success');
        playSoftTone('check', soundEnabled);
      }
    },
    [soundEnabled]
  );

  const handleFinalTranscript = useCallback(
    async (transcript: string) => {
      setIsProcessingVoice(true);
      try {
        const result = await summarizeEveningVoiceEntry(transcript);
        applyVoiceAnalysis(result);
      } finally {
        setIsProcessingVoice(false);
      }
    },
    [applyVoiceAnalysis]
  );

  const handleAudioCaptured = useCallback(
    async (blob: Blob) => {
      setIsProcessingVoice(true);
      try {
        const hasKey = Boolean(usePlannerStore.getState().integrations.geminiApiKey.trim());
        if (!hasKey) {
          showToast('Salve sua chave Gemini em Do seu jeito para transcrever áudio neste navegador.');
          return;
        }
        const result = await summarizeEveningAudioEntry(blob);
        if (!result.highlight && !result.mood && !result.energy) {
          showToast('Não consegui resumir o áudio. Tente falar um pouco mais perto do microfone.');
          return;
        }
        applyVoiceAnalysis(result);
      } finally {
        setIsProcessingVoice(false);
      }
    },
    [applyVoiceAnalysis, showToast]
  );

  const voice = useVoiceInput({
    lang: 'pt-BR',
    onFinalTranscript: (transcript) => {
      void handleFinalTranscript(transcript);
    },
    onAudioCaptured: (blob) => {
      void handleAudioCaptured(blob);
    },
  });

  useEffect(() => {
    if (!isCloseDayOpen) {
      voice.stop();
      setIsProcessingVoice(false);
      setVoiceSuggested(false);
      return;
    }
    const state = usePlannerStore.getState();
    const dk = state.selectedDateKey;
    const rawLog = state.dailyLogs[dk];
    const currentLog = rawLog ? { ...getDefaultDailyLog(), ...rawLog } : getDefaultDailyLog();
    const pending = state.tasks.filter((t) => t.date === dk && !t.done).length;

    setHighlight(currentLog.dayHighlight ?? '');
    setMood(currentLog.humor ?? null);
    setEnergy(currentLog.energia ?? null);
    setMovePendingToTomorrow(pending > 0);
    setVoiceSuggested(false);
    voice.clearError();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCloseDayOpen]);

  const handleClose = () => {
    if (voice.isListening) voice.stop();
    setCloseDayOpen(false);
  };

  const handleVoiceToggle = () => {
    if (voice.isListening) {
      voice.stop();
    } else {
      voice.clearError();
      setVoiceSuggested(false);
      triggerHaptic('tap');
      void voice.start();
    }
  };

  const handleFinishDay = () => {
    if (voice.isListening) voice.stop();
    closeDayRitual(selectedDateKey, {
      highlight,
      mood,
      energy,
      movePendingToTomorrow: pendingCount > 0 && movePendingToTomorrow,
    });
    triggerHaptic('celebrate');
    playSoftTone('celebrate', soundEnabled);
    setCloseDayOpen(false);
  };

  const moveLabel =
    pendingCount === 0
      ? 'Nenhuma tarefa pendente para amanhã'
      : `Passar ${pendingCount} ${pendingCount === 1 ? 'pendente' : 'pendentes'} para amanhã`;

  return (
    <Modal
      open={isCloseDayOpen}
      onClose={handleClose}
      title="Fechar o dia"
      icon={<MoonStar className="w-4 h-4" style={{ color: 'var(--accent)' }} aria-hidden="true" />}
    >
      <p className="text-xs -mt-2 capitalize" style={{ color: 'var(--text-subtle)' }}>
        {formatLongDatePtBr(selectedDateKey)}
        {isAlreadyClosed ? ' • Já encerrado' : ''}
      </p>

      <div className="glass-sub p-3.5 flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold leading-snug">{moveLabel}</div>
          <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-subtle)' }}>
            {dayTasks.length === 0
              ? 'Nenhuma tarefa registrada neste dia.'
              : pendingCount === 0
                ? `${doneCount} de ${dayTasks.length} concluídas — tudo em dia!`
                : `${doneCount} de ${dayTasks.length} concluídas • ${pendingCount} em aberto`}
          </p>
        </div>

        <ToggleSwitch
          checked={pendingCount > 0 && movePendingToTomorrow}
          disabled={pendingCount === 0}
          label={moveLabel}
          onClick={() => {
            if (pendingCount === 0) return;
            setMovePendingToTomorrow((prev) => !prev);
            triggerHaptic('tap');
          }}
          className={pendingCount === 0 ? 'opacity-45 cursor-not-allowed' : ''}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <label htmlFor="close-day-highlight" className="text-sm font-semibold">
            Qual foi o ponto alto ou ganho de hoje?
          </label>

          {voice.isSupported ? (
            <button
              type="button"
              onClick={handleVoiceToggle}
              disabled={isProcessingVoice}
              aria-label={voice.isListening ? 'Parar gravação do diário' : 'Falar resumo do dia'}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 ${
                voice.isListening ? 'animate-pulse' : 'glass-sub hover:brightness-110'
              }`}
              style={
                voice.isListening
                  ? {
                      background: '#f43f5e',
                      border: '1px solid #f43f5e',
                      color: '#ffffff',
                    }
                  : {
                      color: 'var(--accent)',
                    }
              }
            >
              {isProcessingVoice ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                  <span>Resumindo...</span>
                </>
              ) : voice.isListening ? (
                <>
                  <Square className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                  <span>Parar</span>
                </>
              ) : (
                <>
                  <Mic className="w-3 h-3" aria-hidden="true" />
                  <span>Falar (30s)</span>
                </>
              )}
            </button>
          ) : null}
        </div>

        {voice.isListening ? (
          <div
            role="status"
            aria-live="polite"
            className="glass-sub px-3 py-2 text-xs flex items-center gap-2"
            style={{ borderColor: 'var(--accent)' }}
          >
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse shrink-0" />
            <span className="truncate font-medium">
              {voice.interimTranscript
                ? `"${voice.interimTranscript}"`
                : 'Conte como foi seu dia...'}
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

        <textarea
          id="close-day-highlight"
          rows={3}
          value={highlight}
          onChange={(e) => setHighlight(e.target.value)}
          placeholder="Ex: finalizei um projeto importante, treinei mesmo cansado, boa conversa..."
          className="pill-input w-full px-3.5 py-2.5 text-sm resize-none leading-relaxed"
        />

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[11px]" style={{ color: 'var(--text-subtle)' }}>
            Salvo automaticamente na Revisão do mês.
          </span>
          {voiceSuggested ? (
            <span
              className="text-[11px] font-medium inline-flex items-center gap-1"
              style={{ color: 'var(--accent)' }}
            >
              <Sparkles className="w-3 h-3" aria-hidden="true" />
              Sugerido pela sua fala — ajuste se quiser
            </span>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="text-sm font-semibold">Humor</div>
        <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label="Humor de fechamento">
          {MOODS.map((item) => {
            const selected = mood === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => {
                  setMood(selected ? null : item.id);
                  triggerHaptic('tap');
                }}
                className="flex flex-col items-center gap-1 py-1 transition cursor-pointer bg-transparent border-0 text-inherit active:scale-[0.96]"
              >
                <span
                  className="w-10 h-10 rounded-full flex items-center justify-center transition-all"
                  style={
                    selected
                      ? {
                          background: 'var(--accent-mood)',
                          color: 'var(--accent-ink)',
                          boxShadow: '0 0 0 2px var(--focus-ring)',
                        }
                      : {
                          background: 'var(--ring-track)',
                          color: 'var(--text-main)',
                        }
                  }
                >
                  <span className="text-xl leading-none" aria-hidden="true">
                    {item.emoji}
                  </span>
                </span>
                <span
                  className="text-[10px] font-semibold truncate max-w-full"
                  style={{ color: selected ? 'var(--text-main)' : 'var(--text-muted)' }}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="text-sm font-semibold">Energia física</div>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Energia física do dia">
          {ENERGY_OPTIONS.map((opt) => {
            const selected = energy === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => {
                  setEnergy(selected ? null : opt.id);
                  triggerHaptic('tap');
                }}
                className="py-2 px-3 rounded-xl text-xs font-semibold transition cursor-pointer active:scale-[0.97]"
                style={
                  selected
                    ? {
                        background: 'var(--accent)',
                        color: 'var(--accent-ink)',
                        border: '1px solid var(--accent)',
                      }
                    : {
                        background: 'var(--sub-bg)',
                        color: 'var(--text-main)',
                        border: '1px solid var(--glass-border)',
                      }
                }
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={handleFinishDay}
        disabled={isProcessingVoice}
        className="btn-accent w-full py-2.5 text-sm inline-flex items-center justify-center gap-2 mt-1"
      >
        <MoonStar className="w-4 h-4" aria-hidden="true" />
        <span>Encerrar meu dia</span>
      </button>
    </Modal>
  );
}
