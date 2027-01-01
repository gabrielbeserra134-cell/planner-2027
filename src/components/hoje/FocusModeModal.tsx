import { useEffect, useRef, useState } from 'react';
import { Check, CloudRain, Pause, Play, RotateCcw, Timer, VolumeX, Waves, Wind } from 'lucide-react';
import { Modal, ProgressRing } from '@/components/ui';
import { usePlannerStore } from '@/store/usePlannerStore';
import { triggerHaptic } from '@/utils/haptics';
import {
  playSoftTone,
  startFocusNoise,
  stopFocusNoise,
  type FocusNoiseMode,
} from '@/utils/sound';

type FocusTab = 'foco' | 'respirar';
type FocusDuration = 25 | 50;

const BREATH_TOTAL_SECONDS = 60;
const BREATH_PHASES = [
  { label: 'Inspire', hint: 'Encha os pulmões devagar' },
  { label: 'Segure', hint: 'Mantenha o ar com calma' },
  { label: 'Solte', hint: 'Relaxe os ombros ao expirar' },
] as const;

function formatTimer(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function FocusModeModal() {
  const isFocusModalOpen = usePlannerStore((s) => s.isFocusModalOpen);
  const focusTaskId = usePlannerStore((s) => s.focusTaskId);
  const tasks = usePlannerStore((s) => s.tasks);
  const closeFocusMode = usePlannerStore((s) => s.closeFocusMode);
  const toggleTask = usePlannerStore((s) => s.toggleTask);
  const showToast = usePlannerStore((s) => s.showToast);
  const soundEnabled = usePlannerStore((s) => s.settings.soundEnabled !== false);

  const [tab, setTab] = useState<FocusTab>('foco');
  const [durationMinutes, setDurationMinutes] = useState<FocusDuration>(25);
  const [focusSecondsLeft, setFocusSecondsLeft] = useState<number>(25 * 60);
  const [focusRunning, setFocusRunning] = useState(false);
  const [noiseMode, setNoiseMode] = useState<FocusNoiseMode>('off');

  const [breathSecondsLeft, setBreathSecondsLeft] = useState<number>(BREATH_TOTAL_SECONDS);
  const [breathRunning, setBreathRunning] = useState(false);

  const focusCompletedRef = useRef(false);
  const breathCompletedRef = useRef(false);

  const boundTask = focusTaskId ? tasks.find((t) => t.id === focusTaskId) ?? null : null;

  // Ao fechar o modal, pausa os cronômetros e prepara o estado inicial para a próxima sessão.
  useEffect(() => {
    if (!isFocusModalOpen) {
      setFocusRunning(false);
      setBreathRunning(false);
      setTab('foco');
      setFocusSecondsLeft(durationMinutes * 60);
      setBreathSecondsLeft(BREATH_TOTAL_SECONDS);
      focusCompletedRef.current = false;
      breathCompletedRef.current = false;
    }
  }, [isFocusModalOpen, durationMinutes]);

  // Cronômetro de Foco
  useEffect(() => {
    if (!isFocusModalOpen || tab !== 'foco' || !focusRunning) return;
    const id = window.setInterval(() => {
      setFocusSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [isFocusModalOpen, tab, focusRunning]);

  // Ruído ambiente suave (marrom ou chuva) durante sessão ativa de Foco
  useEffect(() => {
    if (isFocusModalOpen && tab === 'foco' && focusRunning && noiseMode !== 'off') {
      startFocusNoise(noiseMode);
    } else {
      stopFocusNoise();
    }
    return () => {
      stopFocusNoise();
    };
  }, [isFocusModalOpen, tab, focusRunning, noiseMode]);

  // Conclusão do ciclo de Foco
  useEffect(() => {
    if (isFocusModalOpen && focusRunning && focusSecondsLeft === 0 && !focusCompletedRef.current) {
      focusCompletedRef.current = true;
      setFocusRunning(false);
      triggerHaptic('celebrate');
      playSoftTone('chime', soundEnabled);
      showToast('Ciclo de foco concluído!');
    }
  }, [isFocusModalOpen, focusRunning, focusSecondsLeft, soundEnabled, showToast]);

  // Cronômetro de Respiração (1 min)
  useEffect(() => {
    if (!isFocusModalOpen || tab !== 'respirar' || !breathRunning) return;
    const id = window.setInterval(() => {
      setBreathSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [isFocusModalOpen, tab, breathRunning]);

  // Conclusão da respiração
  useEffect(() => {
    if (isFocusModalOpen && breathRunning && breathSecondsLeft === 0 && !breathCompletedRef.current) {
      breathCompletedRef.current = true;
      setBreathRunning(false);
      triggerHaptic('success');
      playSoftTone('check', soundEnabled);
      showToast('Respiração concluída. Hora de focar!');
    }
  }, [isFocusModalOpen, breathRunning, breathSecondsLeft, soundEnabled, showToast]);

  const handleSelectTab = (nextTab: FocusTab) => {
    setTab(nextTab);
    if (nextTab === 'foco') {
      setBreathRunning(false);
    } else {
      setFocusRunning(false);
    }
  };

  const handleSelectDuration = (mins: FocusDuration) => {
    setDurationMinutes(mins);
    setFocusSecondsLeft(mins * 60);
    setFocusRunning(false);
    focusCompletedRef.current = false;
  };

  const handleToggleFocus = () => {
    if (focusSecondsLeft === 0) {
      setFocusSecondsLeft(durationMinutes * 60);
      focusCompletedRef.current = false;
      setFocusRunning(true);
    } else {
      setFocusRunning((prev) => !prev);
    }
    triggerHaptic('tap');
  };

  const handleResetFocus = () => {
    setFocusRunning(false);
    setFocusSecondsLeft(durationMinutes * 60);
    focusCompletedRef.current = false;
    triggerHaptic('tap');
  };

  const handleToggleBreath = () => {
    if (breathSecondsLeft === 0) {
      setBreathSecondsLeft(BREATH_TOTAL_SECONDS);
      breathCompletedRef.current = false;
      setBreathRunning(true);
    } else {
      setBreathRunning((prev) => !prev);
    }
    triggerHaptic('tap');
  };

  const handleResetBreath = () => {
    setBreathRunning(false);
    setBreathSecondsLeft(BREATH_TOTAL_SECONDS);
    breathCompletedRef.current = false;
    triggerHaptic('tap');
  };

  const handleCompleteBoundTask = () => {
    if (!boundTask || boundTask.done) return;
    toggleTask(boundTask.id);
    triggerHaptic('celebrate');
    playSoftTone('celebrate', soundEnabled);
    showToast('Tarefa concluída em foco!');
    closeFocusMode();
  };

  const focusTotalSeconds = durationMinutes * 60;
  const focusProgress =
    focusTotalSeconds > 0 ? (focusTotalSeconds - focusSecondsLeft) / focusTotalSeconds : 0;

  const breathElapsed = BREATH_TOTAL_SECONDS - breathSecondsLeft;
  const breathPhaseIndex = Math.floor((breathElapsed % 12) / 4);
  const currentPhase = BREATH_PHASES[breathPhaseIndex];

  const focusStatusLabel =
    focusSecondsLeft === 0
      ? 'Ciclo concluído'
      : focusRunning
        ? 'Em foco'
        : focusSecondsLeft < focusTotalSeconds
          ? 'Pausado'
          : 'Pronto para começar';

  const breathLabel =
    breathSecondsLeft === 0
      ? 'Concluído'
      : breathRunning
        ? currentPhase.label
        : breathElapsed > 0
          ? 'Pausado'
          : '4 · 4 · 4';

  const breathHint =
    breathSecondsLeft === 0
      ? 'Mente mais calma para retomar o foco.'
      : breathRunning
        ? currentPhase.hint
        : 'Inspire por 4s, segure por 4s e solte por 4s.';

  return (
    <Modal
      open={isFocusModalOpen}
      onClose={closeFocusMode}
      title="Modo Foco"
      icon={<Timer className="w-4 h-4" style={{ color: 'var(--accent)' }} aria-hidden="true" />}
      maxWidthClass="max-w-[440px]"
    >
      <div
        className="grid grid-cols-2 gap-1 p-1 glass-sub rounded-2xl"
        role="tablist"
        aria-label="Modo de sessão"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'foco'}
          onClick={() => handleSelectTab('foco')}
          className="px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5"
          style={
            tab === 'foco'
              ? {
                  background: 'var(--accent)',
                  color: 'var(--accent-ink)',
                }
              : {
                  background: 'transparent',
                  color: 'var(--text-muted)',
                }
          }
        >
          <Timer className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Foco</span>
          <span className="opacity-75 font-medium hidden sm:inline">25 / 50 min</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === 'respirar'}
          onClick={() => handleSelectTab('respirar')}
          className="px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5"
          style={
            tab === 'respirar'
              ? {
                  background: 'var(--accent)',
                  color: 'var(--accent-ink)',
                }
              : {
                  background: 'transparent',
                  color: 'var(--text-muted)',
                }
          }
        >
          <Wind className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Respirar</span>
          <span className="opacity-75 font-medium hidden sm:inline">1 min</span>
        </button>
      </div>

      {boundTask ? (
        <div
          className="glass-sub px-3.5 py-2.5 flex items-start justify-between gap-2 min-w-0"
          style={{
            background: 'color-mix(in srgb, var(--accent) 10%, transparent)',
            borderColor: 'color-mix(in srgb, var(--accent) 34%, transparent)',
          }}
        >
          <div className="min-w-0 flex-1">
            <div
              className="text-[10px] font-semibold uppercase tracking-wide"
              style={{ color: 'var(--text-subtle)' }}
            >
              Tarefa em foco
            </div>
            <p
              className={`text-sm font-semibold leading-snug break-words mt-0.5 ${
                boundTask.done ? 'line-through opacity-65' : ''
              }`}
            >
              {boundTask.text}
            </p>
          </div>
          {boundTask.time ? (
            <span
              className="text-xs font-semibold tabular-nums shrink-0 mt-0.5"
              style={{ color: 'var(--text-muted)' }}
            >
              {boundTask.time}
            </span>
          ) : null}
        </div>
      ) : null}

      {tab === 'foco' ? (
        <div className="flex flex-col items-center gap-4 pt-1">
          <div className="flex items-center gap-2">
            {([25, 50] as const).map((mins) => {
              const active = durationMinutes === mins;
              return (
                <button
                  key={mins}
                  type="button"
                  onClick={() => handleSelectDuration(mins)}
                  className="px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer tabular-nums"
                  style={
                    active
                      ? {
                          background: 'var(--glass-strong)',
                          border: '1px solid var(--accent)',
                          color: 'var(--text-main)',
                        }
                      : {
                          background: 'var(--sub-bg)',
                          border: '1px solid var(--glass-border)',
                          color: 'var(--text-muted)',
                        }
                  }
                >
                  {mins} min
                </button>
              );
            })}
          </div>

          <div
            className="flex items-center justify-center gap-1.5 flex-wrap"
            role="group"
            aria-label="Som ambiente de foco"
          >
            {(
              [
                { id: 'off', label: 'Sem som', Icon: VolumeX },
                { id: 'brown', label: 'Ruído marrom', Icon: Waves },
                { id: 'rain', label: 'Chuva leve', Icon: CloudRain },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = noiseMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setNoiseMode(id);
                    triggerHaptic('tap');
                  }}
                  className="px-2.5 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
                  style={
                    active
                      ? {
                          background: 'color-mix(in srgb, var(--accent) 18%, transparent)',
                          border: '1px solid color-mix(in srgb, var(--accent) 55%, transparent)',
                          color: 'var(--text-main)',
                        }
                      : {
                          background: 'var(--sub-bg)',
                          border: '1px solid var(--glass-border)',
                          color: 'var(--text-subtle)',
                        }
                  }
                >
                  <Icon className="w-3 h-3" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <div className="py-1">
            <ProgressRing
              progress={focusProgress}
              size={196}
              strokeWidth={10}
              color="var(--accent)"
            >
              <div className="flex flex-col items-center text-center px-3">
                <span className="text-4xl font-extrabold tracking-tight tabular-nums leading-none">
                  {formatTimer(focusSecondsLeft)}
                </span>
                <span
                  className="text-xs font-medium mt-2"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {focusStatusLabel}
                </span>
              </div>
            </ProgressRing>
          </div>

          <div className="flex items-center justify-center gap-2.5 w-full flex-wrap">
            <button
              type="button"
              onClick={handleToggleFocus}
              className="btn-accent px-5 py-2.5 text-sm inline-flex items-center justify-center gap-2 min-w-[140px]"
            >
              {focusRunning ? (
                <>
                  <Pause className="w-4 h-4" aria-hidden="true" />
                  <span>Pausar</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" aria-hidden="true" />
                  <span>{focusSecondsLeft === 0 ? 'Recomeçar' : focusSecondsLeft < focusTotalSeconds ? 'Continuar' : 'Iniciar'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleResetFocus}
              aria-label="Reiniciar cronômetro"
              title="Reiniciar"
              className="glass-sub px-3.5 py-2.5 text-sm font-semibold inline-flex items-center gap-1.5 hover:brightness-110 transition cursor-pointer"
              style={{ color: 'var(--text-main)' }}
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Zerar</span>
            </button>
          </div>

          {boundTask && !boundTask.done ? (
            <button
              type="button"
              onClick={handleCompleteBoundTask}
              className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer hover:brightness-110"
              style={{
                background: 'color-mix(in srgb, var(--accent) 18%, transparent)',
                border: '1px solid color-mix(in srgb, var(--accent) 55%, transparent)',
                color: 'var(--text-main)',
              }}
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>Concluir tarefa</span>
            </button>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-4 pt-1">
          <div className="relative w-48 h-48 flex items-center justify-center my-1">
            <div
              className={`absolute inset-3 rounded-full transition-opacity ${
                breathRunning ? 'breathe-orb' : ''
              }`}
              style={{
                background:
                  'radial-gradient(circle, color-mix(in srgb, var(--accent) 56%, transparent) 0%, color-mix(in srgb, var(--accent) 18%, transparent) 66%, transparent 100%)',
                border: '1px solid color-mix(in srgb, var(--accent) 45%, transparent)',
                animationDuration: breathRunning ? '12s' : undefined,
              }}
              aria-hidden="true"
            />
            <div
              className="relative z-10 w-32 h-32 rounded-full flex flex-col items-center justify-center text-center px-3"
              style={{
                background: 'color-mix(in srgb, var(--modal-bg) 82%, transparent)',
                border: '1px solid var(--glass-border)',
                boxShadow: '0 8px 24px rgba(0, 0, 0, 0.16)',
              }}
            >
              <span className="text-lg font-extrabold leading-tight tracking-tight">
                {breathLabel}
              </span>
              <span
                className="text-sm font-semibold tabular-nums mt-1"
                style={{ color: 'var(--text-muted)' }}
              >
                {formatTimer(breathSecondsLeft)}
              </span>
            </div>
          </div>

          <p
            className="text-xs text-center max-w-[280px] leading-relaxed"
            style={{ color: 'var(--text-muted)' }}
          >
            {breathHint}
          </p>

          <div className="flex items-center justify-center gap-2.5 w-full flex-wrap">
            <button
              type="button"
              onClick={handleToggleBreath}
              className="btn-accent px-5 py-2.5 text-sm inline-flex items-center justify-center gap-2 min-w-[140px]"
            >
              {breathRunning ? (
                <>
                  <Pause className="w-4 h-4" aria-hidden="true" />
                  <span>Pausar</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" aria-hidden="true" />
                  <span>{breathSecondsLeft === 0 ? 'Recomeçar' : breathElapsed > 0 ? 'Continuar' : 'Iniciar'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleResetBreath}
              aria-label="Reiniciar respiração"
              title="Reiniciar"
              className="glass-sub px-3.5 py-2.5 text-sm font-semibold inline-flex items-center gap-1.5 hover:brightness-110 transition cursor-pointer"
              style={{ color: 'var(--text-main)' }}
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Zerar</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleSelectTab('foco')}
            className="w-full glass-sub py-2.5 px-4 text-sm font-semibold inline-flex items-center justify-center gap-2 hover:brightness-110 transition cursor-pointer"
            style={{ color: 'var(--text-main)' }}
          >
            <Timer className="w-4 h-4" aria-hidden="true" />
            <span>Ir para o foco</span>
          </button>
        </div>
      )}
    </Modal>
  );
}
