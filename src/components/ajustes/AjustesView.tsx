import {
  Cloud,
  Download,
  DownloadCloud,
  Eye,
  EyeOff,
  LayoutGrid,
  Moon,
  Pencil,
  Pill,
  Plus,
  Sparkles,
  Square,
  Sun,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { type ChangeEvent, useEffect, useState } from 'react';
import { GlassPanel, HabitIcon, ToggleSwitch } from '@/components/ui';
import { pullFromFirebase, pushToFirebase } from '@/services/firebaseSync';
import { DEFAULT_GEMINI_MODEL, normalizeGeminiModel } from '@/store/seed';
import { usePlannerStore } from '@/store/usePlannerStore';
import type { BuiltinTabId } from '@/types/planner';
import {
  LOCKED_VISIBLE_TABS,
  NAV_ITEMS,
  PALETTES,
  SUPPLEMENT_SHIFTS,
} from '@/utils/constants';
import { toDateKey } from '@/utils/date';
import { formatSupplementDaysLabel } from '@/utils/selectors';
import { triggerFeedback } from '@/utils/feedback';
import { CreateScreenModal } from './CreateScreenModal';
import { CustomHabitsModal } from './CustomHabitsModal';
import { RenameScreenModal } from './RenameScreenModal';
import { SupplementsModal } from './SupplementsModal';

const SHIFT_LABEL = new Map(SUPPLEMENT_SHIFTS.map((s) => [s.id, s.label]));

function formatHabitTarget(target: number): string {
  return Number.isInteger(target)
    ? String(target)
    : String(Number(target.toFixed(2))).replace('.', ',');
}

function formatSyncTimestamp(iso: string | null): string {
  if (!iso) return 'Ainda não sincronizado';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Sincronizado';
  return `Último sync: ${date.toLocaleDateString('pt-BR')} às ${date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

export function AjustesView() {
  const settings = usePlannerStore((s) => s.settings);
  const integrations = usePlannerStore((s) => s.integrations);
  const habits = usePlannerStore((s) => s.habits);
  const supplements = usePlannerStore((s) => s.supplements);
  const screenPrefs = usePlannerStore((s) => s.screenPrefs);
  const customScreens = usePlannerStore((s) => s.customScreens);
  const syncStatus = usePlannerStore((s) => s.syncStatus);
  const syncLabel = usePlannerStore((s) => s.syncLabel);

  const updateSettings = usePlannerStore((s) => s.updateSettings);
  const updateIntegrations = usePlannerStore((s) => s.updateIntegrations);
  const toggleHabitActive = usePlannerStore((s) => s.toggleHabitActive);
  const adjustHabitTarget = usePlannerStore((s) => s.adjustHabitTarget);
  const saveCustomHabitsList = usePlannerStore((s) => s.saveCustomHabitsList);
  const saveSupplementsList = usePlannerStore((s) => s.saveSupplementsList);
  const updateBuiltinScreen = usePlannerStore((s) => s.updateBuiltinScreen);
  const createCustomScreen = usePlannerStore((s) => s.createCustomScreen);
  const updateCustomScreen = usePlannerStore((s) => s.updateCustomScreen);
  const deleteCustomScreen = usePlannerStore((s) => s.deleteCustomScreen);
  const setActiveTab = usePlannerStore((s) => s.setActiveTab);
  const getCloudPayload = usePlannerStore((s) => s.getCloudPayload);
  const importBackupData = usePlannerStore((s) => s.importBackupData);
  const showToast = usePlannerStore((s) => s.showToast);

  const [nameInput, setNameInput] = useState(settings.name);
  const [geminiKeyInput, setGeminiKeyInput] = useState(integrations.geminiApiKey);
  const [geminiModelInput, setGeminiModelInput] = useState(integrations.geminiModel);
  const [showGeminiKey, setShowGeminiKey] = useState(false);

  const [firebaseUrlInput, setFirebaseUrlInput] = useState(integrations.firebaseUrl);
  const [firebasePathInput, setFirebasePathInput] = useState(integrations.firebasePath);
  const [isSyncingNow, setIsSyncingNow] = useState(false);
  const [isPulling, setIsPulling] = useState(false);

  const [supModalOpen, setSupModalOpen] = useState(false);
  const [habitsModalOpen, setHabitsModalOpen] = useState(false);
  const [createScreenOpen, setCreateScreenOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<
    | { kind: 'builtin'; id: BuiltinTabId; name: string }
    | { kind: 'custom'; id: string; name: string }
    | null
  >(null);

  useEffect(() => {
    setNameInput(settings.name);
  }, [settings.name]);

  useEffect(() => {
    setGeminiKeyInput(integrations.geminiApiKey);
    setGeminiModelInput(integrations.geminiModel);
    setFirebaseUrlInput(integrations.firebaseUrl);
    setFirebasePathInput(integrations.firebasePath);
  }, [
    integrations.geminiApiKey,
    integrations.geminiModel,
    integrations.firebaseUrl,
    integrations.firebasePath,
  ]);

  const builtinHabits = habits.filter((h) => h.builtin);
  const customHabits = habits.filter((h) => !h.builtin);

  const handleNameChange = (value: string) => {
    setNameInput(value);
    const trimmed = value.trim();
    if (trimmed) {
      updateSettings({ name: trimmed });
    }
  };

  const handleNameBlur = () => {
    const trimmed = nameInput.trim();
    if (!trimmed) {
      setNameInput(settings.name);
    }
  };

  const handleSelectPalette = (paletteId: typeof settings.palette) => {
    if (paletteId === 'vibrante') {
      updateSettings({ palette: 'vibrante', tone: 'claro', autoDark: false });
      return;
    }
    updateSettings({ palette: paletteId });
  };

  const handleSaveGemini = () => {
    const cleanKey = geminiKeyInput.trim();
    const cleanModel = normalizeGeminiModel(geminiModelInput);
    updateIntegrations({
      geminiApiKey: cleanKey,
      geminiModel: cleanModel,
    });
    setGeminiModelInput(cleanModel);
    showToast(cleanKey ? 'Chave Gemini salva localmente!' : 'Chave removida (modo local ativo).');
  };

  const handleSaveAndSyncFirebase = async () => {
    const cleanUrl = firebaseUrlInput.trim().replace(/\/+$/, '');
    const cleanPath =
      firebasePathInput.trim().replace(/^\/+|\/+$/g, '').replace(/\.json$/i, '') || 'planner2027';

    if (cleanUrl && !cleanUrl.startsWith('https://')) {
      showToast('A URL do Firebase precisa começar com https://');
      return;
    }

    updateIntegrations({
      firebaseUrl: cleanUrl,
      firebasePath: cleanPath,
      firebaseDisabled: !cleanUrl,
    });
    setFirebaseUrlInput(cleanUrl);
    setFirebasePathInput(cleanPath);

    if (!cleanUrl) {
      usePlannerStore.getState().setSyncStatus('local', 'Salvo local');
      showToast('Modo local ativado.');
      return;
    }

    setIsSyncingNow(true);
    const ok = await pushToFirebase();
    setIsSyncingNow(false);
    showToast(ok ? 'Salvo e sincronizado com a nuvem!' : 'Configuração salva, mas falhou o sync.');
  };

  const handlePullFirebase = async () => {
    const cleanUrl = firebaseUrlInput.trim().replace(/\/+$/, '');
    const cleanPath =
      firebasePathInput.trim().replace(/^\/+|\/+$/g, '').replace(/\.json$/i, '') || 'planner2027';

    if (cleanUrl && !cleanUrl.startsWith('https://')) {
      showToast('A URL do Firebase precisa começar com https://');
      return;
    }

    if (cleanUrl !== integrations.firebaseUrl || cleanPath !== integrations.firebasePath) {
      updateIntegrations({
        firebaseUrl: cleanUrl,
        firebasePath: cleanPath,
        firebaseDisabled: !cleanUrl,
      });
    }

    setIsPulling(true);
    await pullFromFirebase(true);
    setIsPulling(false);
  };

  const handleExportBackup = () => {
    const payload = getCloudPayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `planner-2027-backup-${toDateKey(new Date())}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Cópia exportada (.json) sem credenciais locais.');
  };

  const handleImportBackup = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed: unknown = JSON.parse(String(reader.result ?? ''));
        const ok = importBackupData(parsed);
        if (!ok) {
          showToast('Arquivo de backup inválido.');
        }
      } catch {
        showToast('Não foi possível ler o arquivo JSON.');
      }
    };
    reader.onerror = () => {
      showToast('Erro ao abrir o arquivo selecionado.');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const syncDotClass =
    syncStatus === 'ok'
      ? 'bg-emerald-400'
      : syncStatus === 'syncing'
        ? 'bg-amber-400 animate-pulse'
        : syncStatus === 'err'
          ? 'bg-rose-400'
          : 'bg-sky-400';

  const activeSelectionStyle = (selected: boolean) =>
    selected
      ? {
          borderColor: 'var(--accent)',
          boxShadow: '0 0 0 2px var(--accent)',
        }
      : undefined;

  const hasGeminiKey = Boolean(integrations.geminiApiKey.trim());
  const lockedSet = new Set<BuiltinTabId>(LOCKED_VISIBLE_TABS);

  return (
    <div className="flex flex-col gap-5 min-w-0">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Do seu jeito</h1>
        <p className="text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
          A sua cor, o seu nome, seus hábitos, suplementos, telas e integração com o Gemini.
        </p>
      </div>

      <div className="stagger-children grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Card 1: Estilo e cores (com 7ª paleta Vibrante) */}
        <GlassPanel as="section" className="xl:col-span-6 p-5 sm:p-6 flex flex-col gap-5 min-w-0">
          <div>
            <h2 className="font-bold text-base">Estilo e cores</h2>
            <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>
              Muda em todas as telas e atualiza a cor do aplicativo
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="settings-name-input"
              className="text-xs font-semibold flex items-center gap-1.5"
              style={{ color: 'var(--text-muted)' }}
            >
              <User className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              Seu nome na saudação
            </label>
            <input
              id="settings-name-input"
              type="text"
              maxLength={40}
              value={nameInput}
              onChange={(e) => handleNameChange(e.target.value)}
              onBlur={handleNameBlur}
              placeholder="Gabriel"
              className="pill-input w-full px-3.5 py-2.5 text-sm font-medium"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => updateSettings({ style: 'vidro' })}
              style={activeSelectionStyle(settings.style === 'vidro')}
              className="p-3.5 rounded-2xl glass-sub flex flex-col items-center gap-1.5 cursor-pointer hover:brightness-105"
            >
              <Sparkles className="w-5 h-5" />
              <span className="text-xs font-semibold">Vidro</span>
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ style: 'solido' })}
              style={activeSelectionStyle(settings.style === 'solido')}
              className="p-3.5 rounded-2xl glass-sub flex flex-col items-center gap-1.5 cursor-pointer hover:brightness-105"
            >
              <Square className="w-5 h-5" />
              <span className="text-xs font-semibold">Sólido</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => updateSettings({ tone: 'claro', autoDark: false })}
              style={activeSelectionStyle(settings.tone === 'claro' && !settings.autoDark)}
              className="py-2.5 rounded-xl glass-sub text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer hover:brightness-105"
            >
              <Sun className="w-4 h-4" />
              Claro
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ tone: 'escuro', autoDark: false })}
              style={activeSelectionStyle(settings.tone === 'escuro' && !settings.autoDark)}
              className="py-2.5 rounded-xl glass-sub text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer hover:brightness-105"
            >
              <Moon className="w-4 h-4" />
              Escuro
            </button>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-semibold">Escurece à noite</div>
              <div className="text-[11px]" style={{ color: 'var(--text-subtle)' }}>
                Claro de dia e Escuro automaticamente entre 18h e 06h
              </div>
            </div>
            <ToggleSwitch
              checked={settings.autoDark}
              label="Escurece à noite"
              onClick={() => updateSettings({ autoDark: !settings.autoDark })}
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-semibold">Sons suaves</div>
              <div className="text-[11px]" style={{ color: 'var(--text-subtle)' }}>
                Toque leve ao concluir foco e celebrar o dia
              </div>
            </div>
            <ToggleSwitch
              checked={settings.soundEnabled !== false}
              label="Sons suaves"
              onClick={() => updateSettings({ soundEnabled: settings.soundEnabled === false })}
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-semibold">Animações fluidas</div>
              <div className="text-[11px]" style={{ color: 'var(--text-subtle)' }}>
                Transições de página, barra deslizante e vibração tátil
              </div>
            </div>
            <ToggleSwitch
              checked={settings.animationsEnabled !== false}
              label="Animações fluidas"
              onClick={() =>
                updateSettings({ animationsEnabled: settings.animationsEnabled === false })
              }
            />
          </div>

          <div>
            <div className="text-xs font-semibold mb-2">Cores</div>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {PALETTES.map((palette) => {
                const selected = settings.palette === palette.id;
                return (
                  <button
                    key={palette.id}
                    type="button"
                    onClick={() => handleSelectPalette(palette.id)}
                    style={activeSelectionStyle(selected)}
                    className="flex flex-col items-center gap-2 p-2.5 rounded-2xl glass-sub transition cursor-pointer hover:brightness-105"
                  >
                    <div className="flex gap-1">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15"
                        style={{ background: palette.c1 }}
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15"
                        style={{ background: palette.c2 }}
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15"
                        style={{ background: palette.c3 }}
                      />
                    </div>
                    <span className="text-[11px] font-medium">{palette.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </GlassPanel>

        {/* Card 2: Cuidados do dia (7 cuidados nativos) */}
        <GlassPanel as="section" className="xl:col-span-6 p-5 sm:p-6 flex flex-col gap-4 min-w-0">
          <div>
            <h2 className="font-bold text-base">Cuidados do dia</h2>
            <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>
              Ligue, desligue ou ajuste a meta de cada cuidado diário
            </p>
          </div>

          <div className="flex flex-col">
            {builtinHabits.map((habit) => {
              const step = habit.step || 1;
              const hasNumericTarget =
                habit.type === 'sleep' ||
                habit.type === 'water' ||
                habit.type === 'workout' ||
                habit.type === 'reading';

              const subText =
                habit.type === 'mood'
                  ? 'Diário'
                  : habit.type === 'nosugar'
                    ? 'Desafio diário com marcos'
                    : habit.type === 'supplements'
                      ? `${supplements.length} ${supplements.length === 1 ? 'item' : 'itens'} na lista`
                      : `Meta: ${formatHabitTarget(habit.target)}${habit.unit ? ` ${habit.unit}` : ''}`;

              return (
                <div key={habit.id}>
                <div
                  className="flex items-center justify-between gap-2 py-2.5 border-b last:border-b-0"
                  style={{ borderColor: 'var(--glass-border)' }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl glass-sub flex items-center justify-center flex-shrink-0">
                      <HabitIcon name={habit.icon || 'check-circle'} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-semibold truncate">{habit.name}</div>
                      <div className="text-[11px] tabular-nums" style={{ color: 'var(--text-subtle)' }}>
                        {subText}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
                    {hasNumericTarget ? (
                      <div className="flex items-center gap-1 glass-sub px-1.5 py-0.5 !rounded-lg">
                        <button
                          type="button"
                          onClick={() => adjustHabitTarget(habit.id, -step)}
                          aria-label={`Diminuir meta de ${habit.name}`}
                          className="w-6 h-6 text-xs font-bold flex items-center justify-center rounded-md hover:bg-[var(--glass-bg-hover)] cursor-pointer"
                        >
                          −
                        </button>
                        <span className="text-[11px] font-semibold tabular-nums min-w-[26px] text-center">
                          {formatHabitTarget(habit.target)}
                        </span>
                        <button
                          type="button"
                          onClick={() => adjustHabitTarget(habit.id, step)}
                          aria-label={`Aumentar meta de ${habit.name}`}
                          className="w-6 h-6 text-xs font-bold flex items-center justify-center rounded-md hover:bg-[var(--glass-bg-hover)] cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    ) : null}

                    <ToggleSwitch
                      checked={habit.active}
                      label={`Ativar ou desativar ${habit.name}`}
                      onClick={() => toggleHabitActive(habit.id)}
                    />
                  </div>
                </div>
                {habit.type === 'sleep' ? (
                  <div
                    className="flex items-center justify-between gap-2 pb-2.5 -mt-0.5 pl-10 border-b"
                    style={{ borderColor: 'var(--glass-border)' }}
                  >
                    <span className="text-[11px]" style={{ color: 'var(--text-subtle)' }}>
                      Ajuste dos botões − e +
                    </span>
                    <div
                      className="flex items-center gap-1 glass-sub p-0.5 !rounded-lg"
                      role="group"
                      aria-label="Intervalo de ajuste do sono"
                    >
                      {([10, 15] as const).map((stepOpt) => {
                        const selected = (settings.sleepStepMins ?? 10) === stepOpt;
                        return (
                          <button
                            key={stepOpt}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => {
                              triggerFeedback(selected ? 'nav' : 'toggle-on');
                              updateSettings({ sleepStepMins: stepOpt });
                            }}
                            className="px-2.5 py-1 rounded-md text-[11px] font-bold tabular-nums transition cursor-pointer"
                            style={
                              selected
                                ? {
                                    background: 'var(--accent)',
                                    color: 'var(--accent-ink)',
                                  }
                                : {
                                    color: 'var(--text-muted)',
                                  }
                            }
                          >
                            {stepOpt} min
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </div>
              );
            })}
          </div>
        </GlassPanel>

        {/* Card 3: Gestão de Suplementos */}
        <GlassPanel as="section" className="xl:col-span-6 p-5 sm:p-6 flex flex-col gap-4 min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-9 h-9 rounded-xl glass-sub flex items-center justify-center shrink-0"
                style={{ color: 'var(--accent-supplements)' }}
              >
                <Pill className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="font-bold text-base leading-tight">Suplementos</h2>
                <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>
                  Edite itens, turno (Manhã/Tarde/Noite) ou horário
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSupModalOpen(true)}
              aria-label="Editar lista de suplementos"
              className="glass-sub px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 hover:brightness-110 cursor-pointer shrink-0"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              Editar
            </button>
          </div>

          {supplements.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {supplements.map((sup) => {
                const parts: string[] = [];
                const shiftText = sup.shift ? SHIFT_LABEL.get(sup.shift) : undefined;
                if (shiftText) parts.push(shiftText);
                if (sup.time) parts.push(sup.time);
                const daysLabel = formatSupplementDaysLabel(sup.days);
                if (daysLabel) parts.push(daysLabel);
                const badge = parts.length ? parts.join(' · ') : 'Diário';
                return (
                  <div
                    key={sup.id}
                    className="glass-sub px-3 py-2 flex items-center justify-between gap-2 min-w-0"
                  >
                    <span className="text-xs font-semibold truncate">{sup.name}</span>
                    <span
                      className="text-[10px] font-medium tabular-nums shrink-0"
                      style={{ color: 'var(--text-subtle)' }}
                    >
                      {badge}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="glass-sub p-4 text-center text-xs" style={{ color: 'var(--text-subtle)' }}>
              Nenhum suplemento cadastrado. Toque em Editar para adicionar.
            </div>
          )}
        </GlassPanel>

        {/* Card 4: Meus hábitos personalizados */}
        <GlassPanel as="section" className="xl:col-span-6 p-5 sm:p-6 flex flex-col gap-4 min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-9 h-9 rounded-xl glass-sub flex items-center justify-center shrink-0"
                style={{ color: 'var(--accent)' }}
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="font-bold text-base leading-tight">Meus hábitos</h2>
                <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>
                  Hábitos extras sincronizados com a aba Hoje
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setHabitsModalOpen(true)}
              aria-label="Editar meus hábitos personalizados"
              className="glass-sub px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 hover:brightness-110 cursor-pointer shrink-0"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              Editar
            </button>
          </div>

          {customHabits.length > 0 ? (
            <div className="flex flex-col gap-2">
              {customHabits.map((habit) => (
                <div
                  key={habit.id}
                  className="glass-sub px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{habit.name}</div>
                    <div className="text-[10px] tabular-nums" style={{ color: 'var(--text-subtle)' }}>
                      {habit.type === 'toggle'
                        ? 'Checklist diário'
                        : `Meta: ${formatHabitTarget(habit.target)} ${habit.unit}`.trim()}
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={habit.active}
                    label={`Ativar ou desativar ${habit.name}`}
                    onClick={() => toggleHabitActive(habit.id)}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="glass-sub p-4 text-center text-xs" style={{ color: 'var(--text-subtle)' }}>
              Você ainda não criou hábitos extras. Toque em Editar para adicionar.
            </div>
          )}
        </GlassPanel>

        {/* Card 5: Telas do app + Telas personalizadas */}
        <GlassPanel as="section" className="xl:col-span-12 p-5 sm:p-6 flex flex-col gap-4 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-9 h-9 rounded-xl glass-sub flex items-center justify-center shrink-0"
                style={{ color: 'var(--accent)' }}
              >
                <LayoutGrid className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="font-bold text-base leading-tight">Telas</h2>
                <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>
                  Renomeie, mostre/oculte no menu ou crie telas novas de listas e notas
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setCreateScreenOpen(true)}
              className="btn-accent px-3.5 py-2 text-xs flex items-center gap-1.5 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Criar uma tela
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {NAV_ITEMS.map((item) => {
              const pref = screenPrefs[item.id];
              const isLocked = lockedSet.has(item.id);
              return (
                <div
                  key={item.id}
                  className="glass-sub px-3.5 py-2.5 flex items-center justify-between gap-2 min-w-0"
                >
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-semibold truncate">
                      {pref?.label ?? item.label}
                    </div>
                    <div className="text-[10px]" style={{ color: 'var(--text-subtle)' }}>
                      {isLocked ? 'Tela principal fixa' : 'Tela padrão'}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setRenameTarget({
                          kind: 'builtin',
                          id: item.id,
                          name: pref?.label ?? item.label,
                        })
                      }
                      aria-label={`Renomear ${pref?.label ?? item.label}`}
                      className="p-1.5 rounded-lg hover:bg-[var(--glass-bg-hover)] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" style={{ color: 'var(--text-subtle)' }} />
                    </button>

                    <ToggleSwitch
                      checked={isLocked ? true : Boolean(pref?.visible)}
                      disabled={isLocked}
                      label={`Mostrar ${pref?.label ?? item.label} no menu`}
                      onClick={() => {
                        if (!isLocked) {
                          updateBuiltinScreen(item.id, { visible: !pref?.visible });
                        }
                      }}
                      className={isLocked ? 'opacity-60 cursor-not-allowed' : ''}
                    />
                  </div>
                </div>
              );
            })}

            {customScreens.map((scr) => (
              <div
                key={scr.id}
                className="glass-sub px-3.5 py-2.5 flex items-center justify-between gap-2 min-w-0"
              >
                <button
                  type="button"
                  onClick={() => setActiveTab(scr.id)}
                  className="min-w-0 text-left cursor-pointer flex-1"
                >
                  <div className="text-xs sm:text-sm font-semibold truncate">{scr.name}</div>
                  <div className="text-[10px]" style={{ color: 'var(--text-subtle)' }}>
                    {scr.type === 'checklist' ? 'Lista para marcar' : 'Notas livres'} •{' '}
                    {scr.blocks.length} {scr.blocks.length === 1 ? 'bloco' : 'blocos'}
                  </div>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setRenameTarget({ kind: 'custom', id: scr.id, name: scr.name })
                    }
                    aria-label={`Renomear tela ${scr.name}`}
                    className="p-1.5 rounded-lg hover:bg-[var(--glass-bg-hover)] cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" style={{ color: 'var(--text-subtle)' }} />
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteCustomScreen(scr.id)}
                    aria-label={`Remover tela ${scr.name}`}
                    className="p-1.5 rounded-lg hover:bg-rose-500/15 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" style={{ color: 'var(--text-subtle)' }} />
                  </button>

                  <ToggleSwitch
                    checked={scr.visible}
                    label={`Mostrar tela ${scr.name} no menu`}
                    onClick={() => updateCustomScreen(scr.id, { visible: !scr.visible })}
                  />
                </div>
              </div>
            ))}
          </div>
        </GlassPanel>

        {/* Card 6: Gemini IA + Firebase & Cópia de segurança */}
        <GlassPanel as="section" className="xl:col-span-12 p-5 sm:p-6 flex flex-col gap-5 min-w-0">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <h2 className="font-bold text-base flex items-center gap-2">
                <Sparkles className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                Gemini IA (opcional)
              </h2>
              <span className="text-[11px] font-medium px-2.5 py-1 rounded-full glass-sub">
                {hasGeminiKey ? 'API Gemini ativa' : 'Modo local offline'}
              </span>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-subtle)' }}>
              O botão <strong>Pedir ao Gemini</strong> já funciona offline para água, sono, treino,
              suplementos, sem açúcar, leitura, tarefas e cores. Se quiser respostas enriquecidas
              com IA, cole sua chave do Google AI Studio.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-6">
              <label
                htmlFor="gm-key"
                className="text-xs font-medium mb-1 block"
                style={{ color: 'var(--text-muted)' }}
              >
                Chave Gemini API (salva só no seu aparelho, nunca vai para a nuvem)
              </label>
              <div className="relative">
                <input
                  id="gm-key"
                  type={showGeminiKey ? 'text' : 'password'}
                  value={geminiKeyInput}
                  onChange={(e) => setGeminiKeyInput(e.target.value)}
                  placeholder="AIza..."
                  autoComplete="off"
                  className="pill-input w-full pl-3.5 pr-10 py-2.5 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowGeminiKey((v) => !v)}
                  aria-label={showGeminiKey ? 'Ocultar chave Gemini' : 'Mostrar chave Gemini'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg hover:bg-[var(--glass-bg-hover)] cursor-pointer"
                >
                  {showGeminiKey ? (
                    <EyeOff className="w-4 h-4" style={{ color: 'var(--text-subtle)' }} />
                  ) : (
                    <Eye className="w-4 h-4" style={{ color: 'var(--text-subtle)' }} />
                  )}
                </button>
              </div>
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="gm-model"
                className="text-xs font-medium mb-1 block"
                style={{ color: 'var(--text-muted)' }}
              >
                Modelo
              </label>
              <input
                id="gm-model"
                type="text"
                value={geminiModelInput}
                onChange={(e) => setGeminiModelInput(e.target.value)}
                placeholder={DEFAULT_GEMINI_MODEL}
                className="pill-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="md:col-span-3">
              <button
                type="button"
                onClick={handleSaveGemini}
                className="btn-accent w-full py-2.5 px-4 text-xs"
              >
                Salvar chave Gemini
              </button>
            </div>
          </div>

          <div className="pt-4 border-t" style={{ borderColor: 'var(--glass-border)' }}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <h2 className="font-bold text-base flex items-center gap-2">
                <Cloud className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                Firebase &amp; Cópia de segurança
              </h2>

              <div className="flex items-center gap-2 text-xs px-2.5 py-1 rounded-full glass-sub">
                <span className={`w-2 h-2 rounded-full ${syncDotClass}`} />
                <span className="font-medium">{syncLabel}</span>
              </div>
            </div>

            <p className="text-xs mb-3 leading-relaxed" style={{ color: 'var(--text-subtle)' }}>
              Conecte seu Firebase Realtime Database em um nó separado (padrão{' '}
              <code>/planner2027</code>). Suas chaves locais nunca são enviadas na sincronização.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-6">
                <label
                  htmlFor="fb-url"
                  className="text-xs font-medium mb-1 block"
                  style={{ color: 'var(--text-muted)' }}
                >
                  URL do Realtime Database
                </label>
                <input
                  id="fb-url"
                  type="url"
                  value={firebaseUrlInput}
                  onChange={(e) => setFirebaseUrlInput(e.target.value)}
                  placeholder="https://cerebro-dois-default-rtdb.firebaseio.com"
                  className="pill-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="md:col-span-3">
                <label
                  htmlFor="fb-path"
                  className="text-xs font-medium mb-1 block"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Caminho do nó
                </label>
                <input
                  id="fb-path"
                  type="text"
                  value={firebasePathInput}
                  onChange={(e) => setFirebasePathInput(e.target.value)}
                  placeholder="planner2027"
                  className="pill-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="md:col-span-3 flex gap-2">
                <button
                  type="button"
                  onClick={handleSaveAndSyncFirebase}
                  disabled={isSyncingNow}
                  className="btn-accent flex-1 py-2.5 px-3 text-xs"
                >
                  {isSyncingNow ? 'Salvando...' : 'Salvar e sync'}
                </button>
                <button
                  type="button"
                  onClick={handlePullFirebase}
                  disabled={isPulling}
                  title="Baixar da nuvem"
                  aria-label="Baixar dados do Firebase"
                  className="glass-sub px-3 py-2.5 text-xs hover:brightness-110 cursor-pointer disabled:opacity-50"
                >
                  <DownloadCloud className={`w-4 h-4 ${isPulling ? 'animate-bounce' : ''}`} />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 mt-4">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="glass-sub px-3.5 py-2 text-xs font-medium flex items-center gap-1.5 hover:brightness-110 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Exportar cópia (.json)
                </button>

                <label className="glass-sub px-3.5 py-2 text-xs font-medium flex items-center gap-1.5 hover:brightness-110 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Restaurar cópia
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={handleImportBackup}
                    className="hidden"
                  />
                </label>
              </div>

              <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-subtle)' }}>
                {formatSyncTimestamp(settings.lastSync)}
              </span>
            </div>
          </div>
        </GlassPanel>
      </div>

      {/* Modais limpos */}
      <SupplementsModal
        open={supModalOpen}
        initialSupplements={supplements}
        onClose={() => setSupModalOpen(false)}
        onSave={saveSupplementsList}
      />

      <CustomHabitsModal
        open={habitsModalOpen}
        customHabits={customHabits}
        onClose={() => setHabitsModalOpen(false)}
        onSave={saveCustomHabitsList}
      />

      <CreateScreenModal
        open={createScreenOpen}
        onClose={() => setCreateScreenOpen(false)}
        onCreate={(payload) => {
          const id = createCustomScreen(payload);
          if (id) setActiveTab(id);
        }}
      />

      <RenameScreenModal
        open={Boolean(renameTarget)}
        initialName={renameTarget?.name ?? ''}
        onClose={() => setRenameTarget(null)}
        onConfirm={(nextName) => {
          if (!renameTarget) return;
          if (renameTarget.kind === 'builtin') {
            updateBuiltinScreen(renameTarget.id, { label: nextName });
          } else {
            updateCustomScreen(renameTarget.id, { name: nextName });
          }
          showToast('Nome atualizado!');
        }}
      />
    </div>
  );
}
