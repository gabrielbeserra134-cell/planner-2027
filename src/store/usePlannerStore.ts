import { create } from 'zustand';
import type {
  BuiltinScreenPref,
  BuiltinTabId,
  CustomScreen,
  CustomScreenBlock,
  CustomScreenType,
  DailyLog,
  EnergyLevel,
  GoalCategory,
  GoalItem,
  HabitConfig,
  LocalIntegrations,
  MonthCursor,
  MonthlyReview,
  MoodId,
  NoSugarStatus,
  PlannerData,
  PlannerSettings,
  SupplementItem,
  SupplementShift,
  SyncStatus,
  TabId,
  TaskItem,
  ToastState,
} from '@/types/planner';
import {
  DEFAULT_SCREEN_PREFS,
  GOAL_CATEGORIES,
  INTEGRATIONS_STORAGE_KEY,
  LEGACY_STORAGE_KEY,
  LOCKED_VISIBLE_TABS,
  NAV_ITEMS,
  PALETTES,
  QUOTES,
  STORAGE_KEY,
} from '@/utils/constants';
import { addDays, calcSleepHours, formatMonthKey, parseDateKey, parseTaskInput, toDateKey, uid } from '@/utils/date';
import {
  computeDerivedBestNoSugarStreak,
  getDefaultDailyLog,
  getNoSugarStats,
  normalizeSupplementDays,
} from '@/utils/selectors';
import {
  createSeedState,
  getDefaultIntegrations,
  getDefaultSupplements,
  normalizeGeminiModel,
} from './seed';

type CloudPushHandler = (payload: PlannerData) => void;

let cloudPushHandler: CloudPushHandler | null = null;
let toastAutoHideTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Permite que o módulo firebaseSync.ts se registre para receber
 * notificações de persistência sem alterar o código da store.
 */
export function registerCloudPushHandler(handler: CloudPushHandler | null): void {
  cloudPushHandler = handler;
}

function normalizeSupplements(rawSupplements: unknown, fallback: SupplementItem[]): SupplementItem[] {
  if (!Array.isArray(rawSupplements)) return fallback;
  const validShifts = new Set<SupplementShift>(['manha', 'tarde', 'noite']);
  return rawSupplements
    .filter((item): item is SupplementItem => Boolean(item && typeof item === 'object' && typeof (item as SupplementItem).name === 'string'))
    .map((item) => {
      const name = item.name.trim();
      const shift = item.shift && validShifts.has(item.shift) ? item.shift : undefined;
      const time = typeof item.time === 'string' && /^\d{2}:\d{2}$/.test(item.time.trim()) ? item.time.trim() : undefined;
      const days = normalizeSupplementDays(item.days);
      return {
        id: typeof item.id === 'string' && item.id.trim() ? item.id : uid(),
        name: name || 'Suplemento',
        ...(shift ? { shift } : {}),
        ...(time ? { time } : {}),
        ...(days ? { days } : {}),
      };
    });
}

function normalizeHabits(
  rawHabits: unknown,
  fallback: HabitConfig[],
  supplementsCount: number
): HabitConfig[] {
  if (!Array.isArray(rawHabits) || !rawHabits.length) return fallback;

  const mapped = rawHabits
    .filter((item): item is HabitConfig => Boolean(item && typeof item === 'object' && typeof (item as HabitConfig).id === 'string'))
    .map((h) => {
      if (h.id === 'sono') return { ...h, type: 'sleep' as const };
      if (h.id === 'agua') return { ...h, type: 'water' as const };
      if (h.id === 'treino') return { ...h, type: 'workout' as const };
      if (h.id === 'suplementos') {
        return {
          ...h,
          type: 'supplements' as const,
          icon: 'pill',
          target: Math.max(1, supplementsCount),
          builtin: true,
        };
      }
      if (h.id === 'sem_acucar') {
        return {
          ...h,
          type: 'nosugar' as const,
          icon: 'candy-off',
          builtin: true,
        };
      }
      if (h.id === 'leitura') return { ...h, type: 'reading' as const };
      if (h.id === 'humor') return { ...h, type: 'mood' as const };
      return h;
    });

  // Injeção defensiva caso o usuário tenha salvo dados antes do upgrade (Suplementos e Sem açúcar)
  const existingIds = new Set(mapped.map((h) => h.id));
  const result = [...mapped];

  const injectAfter = (afterId: string, config: HabitConfig) => {
    if (existingIds.has(config.id)) return;
    const idx = result.findIndex((h) => h.id === afterId);
    if (idx >= 0) {
      result.splice(idx + 1, 0, config);
    } else {
      result.push(config);
    }
    existingIds.add(config.id);
  };

  const supSeed = fallback.find((h) => h.id === 'suplementos');
  if (supSeed) {
    injectAfter('treino', { ...supSeed, target: Math.max(1, supplementsCount) });
  }

  const noSugarSeed = fallback.find((h) => h.id === 'sem_acucar');
  if (noSugarSeed) {
    injectAfter('suplementos', { ...noSugarSeed });
  }

  return result;
}

function sanitizeCloudSettings(
  rawSettings: Record<string, unknown> | undefined,
  fallback: PlannerSettings
): PlannerSettings {
  const validPalettes = new Set(PALETTES.map((p) => p.id));
  const rawPalette = rawSettings?.palette;
  const palette =
    typeof rawPalette === 'string' && validPalettes.has(rawPalette as PlannerSettings['palette'])
      ? (rawPalette as PlannerSettings['palette'])
      : fallback.palette;

  return {
    name: typeof rawSettings?.name === 'string' && rawSettings.name.trim() ? rawSettings.name : fallback.name,
    style: rawSettings?.style === 'solido' ? 'solido' : 'vidro',
    tone: rawSettings?.tone === 'claro' ? 'claro' : 'escuro',
    autoDark: typeof rawSettings?.autoDark === 'boolean' ? rawSettings.autoDark : fallback.autoDark,
    palette,
    soundEnabled:
      typeof rawSettings?.soundEnabled === 'boolean'
        ? rawSettings.soundEnabled
        : fallback.soundEnabled ?? true,
    sleepStepMins: rawSettings?.sleepStepMins === 15 ? 15 : 10,
    animationsEnabled:
      typeof rawSettings?.animationsEnabled === 'boolean'
        ? rawSettings.animationsEnabled
        : fallback.animationsEnabled ?? true,
    lastSync: typeof rawSettings?.lastSync === 'string' ? rawSettings.lastSync : null,
  };
}

function sanitizeGoals(rawGoals: unknown, fallback: GoalItem[]): GoalItem[] {
  if (!Array.isArray(rawGoals)) return fallback;
  const allowed = new Set<string>(GOAL_CATEGORIES);
  return rawGoals
    .filter((g): g is GoalItem => Boolean(g && typeof g === 'object' && allowed.has((g as GoalItem).category)))
    .map((g) => ({
      ...g,
      steps: Array.isArray(g.steps) ? g.steps : [],
    }));
}

function sanitizeDailyLogs(rawLogs: unknown): Record<string, DailyLog> {
  if (!rawLogs || typeof rawLogs !== 'object') return {};
  const base = getDefaultDailyLog();
  const out: Record<string, DailyLog> = {};
  for (const [key, val] of Object.entries(rawLogs as Record<string, unknown>)) {
    if (!val || typeof val !== 'object') continue;
    const raw = val as Partial<DailyLog>;
    out[key] = {
      ...base,
      ...raw,
      sleepStart: typeof raw.sleepStart === 'number' ? raw.sleepStart : base.sleepStart,
      sleepWake: typeof raw.sleepWake === 'number' ? raw.sleepWake : base.sleepWake,
      suplementos:
        raw.suplementos && typeof raw.suplementos === 'object' && !Array.isArray(raw.suplementos)
          ? raw.suplementos
          : {},
      semAcucar: raw.semAcucar === 'ok' || raw.semAcucar === 'broke' ? raw.semAcucar : null,
      energia:
        raw.energia === 'baixa' || raw.energia === 'media' || raw.energia === 'alta'
          ? raw.energia
          : null,
      minimalMode: typeof raw.minimalMode === 'boolean' ? raw.minimalMode : false,
      dayHighlight: typeof raw.dayHighlight === 'string' ? raw.dayHighlight : '',
      dayClosed: typeof raw.dayClosed === 'boolean' ? raw.dayClosed : false,
    };
  }
  return out;
}

function sanitizeScreenPrefs(rawPrefs: unknown): Record<BuiltinTabId, BuiltinScreenPref> {
  const locked = new Set<BuiltinTabId>(LOCKED_VISIBLE_TABS);
  const out: Record<BuiltinTabId, BuiltinScreenPref> = { ...DEFAULT_SCREEN_PREFS };
  if (!rawPrefs || typeof rawPrefs !== 'object') return out;

  const parsed = rawPrefs as Partial<Record<BuiltinTabId, Partial<BuiltinScreenPref>>>;
  for (const item of NAV_ITEMS) {
    const entry = parsed[item.id];
    const def = DEFAULT_SCREEN_PREFS[item.id];
    out[item.id] = {
      label: typeof entry?.label === 'string' && entry.label.trim() ? entry.label.trim() : def.label,
      visible: locked.has(item.id) ? true : typeof entry?.visible === 'boolean' ? entry.visible : def.visible,
    };
  }
  return out;
}

function sanitizeCustomScreens(rawScreens: unknown): CustomScreen[] {
  if (!Array.isArray(rawScreens)) return [];
  return rawScreens
    .filter((s): s is CustomScreen => Boolean(s && typeof s === 'object' && typeof (s as CustomScreen).name === 'string'))
    .map((s) => {
      const type: CustomScreenType = s.type === 'notes' ? 'notes' : 'checklist';
      const blocks: CustomScreenBlock[] = Array.isArray(s.blocks)
        ? s.blocks
            .filter((b): b is CustomScreenBlock => Boolean(b && typeof b === 'object'))
            .map((b) => ({
              id: typeof b.id === 'string' && b.id ? b.id : uid(),
              title: typeof b.title === 'string' && b.title.trim() ? b.title.trim() : 'Bloco',
              ...(type === 'checklist'
                ? {
                    items: Array.isArray(b.items)
                      ? b.items
                          .filter((it) => Boolean(it && typeof it === 'object' && typeof it.text === 'string'))
                          .map((it) => ({
                            id: typeof it.id === 'string' && it.id ? it.id : uid(),
                            text: it.text,
                            done: Boolean(it.done),
                          }))
                      : [],
                  }
                : {
                    content: typeof b.content === 'string' ? b.content : '',
                  }),
            }))
        : [];

      return {
        id: typeof s.id === 'string' && s.id.trim() ? s.id : `scr_${uid()}`,
        name: s.name.trim() || 'Nova tela',
        type,
        visible: typeof s.visible === 'boolean' ? s.visible : true,
        blocks,
      };
    });
}

function hydratePlannerData(raw: unknown, seed: PlannerData): PlannerData {
  if (!raw || typeof raw !== 'object') return seed;
  const parsed = raw as Partial<PlannerData> & { settings?: Record<string, unknown> };
  const supplements = normalizeSupplements(parsed.supplements, seed.supplements);
  const dailyLogs = sanitizeDailyLogs(parsed.dailyLogs);
  const derivedBest = computeDerivedBestNoSugarStreak(dailyLogs);
  const rawRecord = typeof parsed.noSugarBestRecord === 'number' ? parsed.noSugarBestRecord : 0;

  return {
    settings: sanitizeCloudSettings(parsed.settings, seed.settings),
    habits: normalizeHabits(parsed.habits, seed.habits, supplements.length),
    supplements,
    noSugarBestRecord: Math.max(0, rawRecord, derivedBest),
    dailyLogs,
    tasks: Array.isArray(parsed.tasks)
      ? parsed.tasks
          .filter((t): t is TaskItem => Boolean(t && typeof t === 'object' && typeof t.text === 'string'))
          .map((t) => ({
            ...t,
            ...(typeof t.priority === 'boolean' ? { priority: t.priority } : {}),
          }))
      : [],
    goals: sanitizeGoals(parsed.goals, seed.goals),
    reviews: parsed.reviews && typeof parsed.reviews === 'object' ? parsed.reviews : {},
    screenPrefs: sanitizeScreenPrefs(parsed.screenPrefs),
    customScreens: sanitizeCustomScreens(parsed.customScreens),
    updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
  };
}

function loadInitialIntegrations(): LocalIntegrations {
  const def = getDefaultIntegrations();
  try {
    const raw = localStorage.getItem(INTEGRATIONS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalIntegrations>;
      const explicitlyDisabled = parsed.firebaseDisabled === true;
      const savedUrl = typeof parsed.firebaseUrl === 'string' ? parsed.firebaseUrl.trim() : '';
      const normalizedModel = normalizeGeminiModel(parsed.geminiModel);
      const loaded: LocalIntegrations = {
        firebaseUrl: explicitlyDisabled ? '' : savedUrl || def.firebaseUrl,
        firebasePath:
          typeof parsed.firebasePath === 'string' && parsed.firebasePath.trim()
            ? parsed.firebasePath
            : def.firebasePath,
        ...(explicitlyDisabled ? { firebaseDisabled: true } : {}),
        geminiApiKey: typeof parsed.geminiApiKey === 'string' ? parsed.geminiApiKey : def.geminiApiKey,
        geminiModel: normalizedModel,
      };
      if (parsed.geminiModel !== normalizedModel) {
        persistIntegrations(loaded);
      }
      return loaded;
    }

    const legacyRaw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw) as { settings?: Partial<LocalIntegrations> };
      const legacyUrl =
        typeof parsed?.settings?.firebaseUrl === 'string' ? parsed.settings.firebaseUrl.trim() : '';
      const migrated: LocalIntegrations = {
        firebaseUrl: legacyUrl || def.firebaseUrl,
        firebasePath:
          typeof parsed?.settings?.firebasePath === 'string' && parsed.settings.firebasePath.trim()
            ? parsed.settings.firebasePath
            : def.firebasePath,
        geminiApiKey: typeof parsed?.settings?.geminiApiKey === 'string' ? parsed.settings.geminiApiKey : def.geminiApiKey,
        geminiModel: normalizeGeminiModel(parsed?.settings?.geminiModel),
      };
      persistIntegrations(migrated);
      return migrated;
    }
  } catch {
    // fallback silencioso
  }
  return def;
}

function loadInitialData(): PlannerData {
  const seed = createSeedState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return seed;
    return hydratePlannerData(JSON.parse(raw), seed);
  } catch {
    return seed;
  }
}

function persistPlannerData(data: PlannerData, skipCloud = false): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // QuotaExceeded ou ambiente privado
  }
  if (!skipCloud && cloudPushHandler) {
    cloudPushHandler(data);
  }
}

function persistIntegrations(integrations: LocalIntegrations): void {
  try {
    localStorage.setItem(INTEGRATIONS_STORAGE_KEY, JSON.stringify(integrations));
  } catch {
    // fallback silencioso
  }
}

function ensureDailyLog(dailyLogs: Record<string, DailyLog>, dateKey: string): DailyLog {
  const existing = dailyLogs[dateKey];
  const base = getDefaultDailyLog();
  if (!existing) return base;
  return {
    ...base,
    ...existing,
    sleepStart: existing.sleepStart ?? base.sleepStart,
    sleepWake: existing.sleepWake ?? base.sleepWake,
    suplementos: existing.suplementos ? { ...existing.suplementos } : {},
    semAcucar: existing.semAcucar ?? null,
    energia: existing.energia ?? null,
    minimalMode: Boolean(existing.minimalMode),
    dayHighlight: typeof existing.dayHighlight === 'string' ? existing.dayHighlight : '',
    dayClosed: Boolean(existing.dayClosed),
  };
}

export interface AddTaskPayload {
  text: string;
  date: string;
  time?: string;
  repeatWeeks?: number;
}

export type GoalStepInput = string | { text: string; dueDate?: string };

export interface AddGoalPayload {
  title: string;
  category: GoalCategory;
  type: 'steps' | 'quantity';
  steps?: GoalStepInput[];
  target?: number;
  unit?: string;
}

export interface UpdateGoalPayload {
  title?: string;
  category?: GoalCategory;
  target?: number;
  unit?: string;
}

export interface AddCustomHabitPayload {
  name: string;
  target: number;
  unit: string;
  icon?: string;
}

export interface CustomHabitDraftInput {
  id?: string;
  name: string;
  target: number;
  unit: string;
}

export interface CreateCustomScreenPayload {
  name: string;
  type: CustomScreenType;
  blockTitle: string;
}

export interface CloseDayPayload {
  highlight: string;
  mood?: MoodId | null;
  energy?: EnergyLevel | null;
  movePendingToTomorrow: boolean;
}

export interface PlannerStoreState extends PlannerData {
  // Integrações locais (NUNCA sincronizadas com a nuvem)
  integrations: LocalIntegrations;

  // Estado de UI & Navegação
  activeTab: TabId;
  selectedDateKey: string;
  weekOffset: number;
  monthCursor: MonthCursor;
  reviewCursor: MonthCursor;
  selectedGoalCategory: GoalCategory | 'Todas';
  quoteIndex: number;
  isGeminiModalOpen: boolean;
  geminiAutoStartVoice: boolean;
  pendingGeminiPrompt: string | null;
  isFocusModalOpen: boolean;
  focusTaskId: string | null;
  isCloseDayOpen: boolean;
  syncStatus: SyncStatus;
  syncLabel: string;
  toast: ToastState | null;

  // Navegação & UI
  setActiveTab: (tab: TabId) => void;
  setSelectedDateKey: (dateKey: string) => void;
  shiftSelectedDate: (days: number) => void;
  goToToday: () => void;
  setWeekOffset: (offset: number) => void;
  shiftWeekOffset: (delta: number) => void;
  shiftMonthCursor: (deltaMonths: number) => void;
  shiftReviewCursor: (deltaMonths: number) => void;
  resetReviewCursor: () => void;
  setSelectedGoalCategory: (cat: GoalCategory | 'Todas') => void;
  jumpToGoalCategory: (cat: GoalCategory) => void;
  nextQuote: () => void;
  setGeminiModalOpen: (open: boolean) => void;
  openGeminiModal: (options?: { autoStartVoice?: boolean }) => void;
  openGeminiWithPrompt: (prompt: string) => void;
  clearPendingGeminiPrompt: () => void;
  openFocusMode: (taskId?: string | null) => void;
  closeFocusMode: () => void;
  setCloseDayOpen: (open: boolean) => void;
  setSyncStatus: (status: SyncStatus, label: string) => void;
  showToast: (message: string, options?: { undoLabel?: string; onUndo?: () => void; durationMs?: number }) => void;
  dismissToast: () => void;

  // Cuidados do dia (Hoje)
  adjustSleep: (dateKey: string, which: 'start' | 'wake', deltaMins: number) => void;
  setSleepHours: (dateKey: string, hours: number) => void;
  setSleepTimes: (dateKey: string, sleepStart: number, sleepWake: number) => void;
  addWater: (dateKey: string, deltaLiters: number) => void;
  setWaterLiters: (dateKey: string, liters: number, options?: { withUndo?: boolean; label?: string }) => void;
  toggleWorkout: (dateKey: string) => void;
  setWorkout: (dateKey: string, done: boolean) => void;
  toggleSupplementForDay: (dateKey: string, supplementId: string) => void;
  markAllSupplementsForDay: (dateKey: string, done: boolean) => void;
  markSupplementsByShift: (dateKey: string, shift: SupplementShift, done: boolean) => void;
  toggleNoSugarOk: (dateKey: string) => void;
  setNoSugarOk: (dateKey: string) => void;
  markNoSugarBroke: (dateKey: string) => void;
  setMood: (dateKey: string, mood: MoodId | null) => void;
  setEnergy: (dateKey: string, energy: EnergyLevel | null) => void;
  toggleMinimalMode: (dateKey: string, forced?: boolean) => void;
  closeDayRitual: (dateKey: string, payload: CloseDayPayload) => void;
  addReading: (dateKey: string, deltaPages: number) => void;
  toggleCustomHabit: (dateKey: string, habitId: string) => void;
  adjustCustomHabitNumber: (dateKey: string, habitId: string, delta: number) => void;

  // Tarefas (Hoje & Semana)
  addTaskFromRaw: (raw: string, dateKey: string) => void;
  addTask: (payload: AddTaskPayload) => void;
  toggleTask: (taskId: string) => void;
  toggleTaskPriority: (taskId: string, forced?: boolean) => void;
  moveTaskToDate: (taskId: string, targetDateKey: string) => void;
  deleteTask: (taskId: string) => void;
  bringTaskToToday: (taskId: string) => void;

  // Metas 2027
  addGoal: (payload: AddGoalPayload) => void;
  updateGoal: (goalId: string, patch: UpdateGoalPayload) => void;
  deleteGoal: (goalId: string) => void;
  toggleGoalStep: (goalId: string, stepId: string) => void;
  addGoalStep: (goalId: string, text: string, dueDate?: string) => void;
  updateGoalStep: (goalId: string, stepId: string, text: string, dueDate?: string) => void;
  deleteGoalStep: (goalId: string, stepId: string) => void;
  adjustGoalQuantity: (goalId: string, delta: number) => void;

  // Revisão do mês
  updateReview: (monthKey: string, patch: Partial<MonthlyReview>) => void;

  // Do seu jeito, Suplementos, Hábitos & Telas customizadas
  updateSettings: (patch: Partial<PlannerSettings>) => void;
  updateIntegrations: (patch: Partial<LocalIntegrations>) => void;
  toggleHabitActive: (habitId: string) => void;
  adjustHabitTarget: (habitId: string, delta: number) => void;
  addCustomHabit: (payload: AddCustomHabitPayload) => void;
  removeCustomHabit: (habitId: string) => void;
  saveCustomHabitsList: (items: CustomHabitDraftInput[]) => void;
  saveSupplementsList: (items: SupplementItem[]) => void;
  addSupplementItem: (payload: {
    name: string;
    shift?: SupplementShift;
    time?: string;
    days?: number[];
  }) => SupplementItem | null;
  removeSupplementByName: (name: string) => boolean;

  updateBuiltinScreen: (id: BuiltinTabId, patch: Partial<BuiltinScreenPref>) => void;
  createCustomScreen: (payload: CreateCustomScreenPayload) => string | null;
  updateCustomScreen: (id: string, patch: { name?: string; visible?: boolean }) => void;
  deleteCustomScreen: (id: string) => void;
  addCustomScreenBlock: (screenId: string, title: string) => void;
  renameCustomScreenBlock: (screenId: string, blockId: string, title: string) => void;
  deleteCustomScreenBlock: (screenId: string, blockId: string) => void;
  addChecklistItem: (screenId: string, blockId: string, text: string) => void;
  toggleChecklistItem: (screenId: string, blockId: string, itemId: string) => void;
  deleteChecklistItem: (screenId: string, blockId: string, itemId: string) => void;
  clearCompletedChecklistItems: (screenId: string, blockId: string) => void;
  updateNoteBlockContent: (screenId: string, blockId: string, content: string) => void;

  // Backup & Sync
  getCloudPayload: () => PlannerData;
  markSyncedAt: (isoTimestamp: string) => void;
  importBackupData: (raw: unknown) => boolean;
  mergeRemoteData: (remote: unknown) => boolean;
  resetToSeed: () => void;
}

function extractDomainData(state: PlannerStoreState, updatedAt: number): PlannerData {
  return {
    settings: {
      name: state.settings.name,
      style: state.settings.style,
      tone: state.settings.tone,
      autoDark: state.settings.autoDark,
      palette: state.settings.palette,
      soundEnabled: state.settings.soundEnabled ?? true,
      sleepStepMins: state.settings.sleepStepMins === 15 ? 15 : 10,
      animationsEnabled: state.settings.animationsEnabled !== false,
      lastSync: state.settings.lastSync,
    },
    habits: state.habits,
    supplements: state.supplements,
    noSugarBestRecord: state.noSugarBestRecord,
    dailyLogs: state.dailyLogs,
    tasks: state.tasks,
    goals: state.goals,
    reviews: state.reviews,
    screenPrefs: state.screenPrefs,
    customScreens: state.customScreens,
    updatedAt,
  };
}

const initialData = loadInitialData();
const initialIntegrations = loadInitialIntegrations();
const nowDate = new Date();

export const usePlannerStore = create<PlannerStoreState>((set, get) => {
  const commit = (
    updater: (state: PlannerStoreState) => Partial<PlannerData>,
    options?: { skipCloud?: boolean }
  ) => {
    set((state) => {
      const updatedAt = Math.max(Date.now(), state.updatedAt + 1);
      const partial = updater(state);
      const nextState = { ...state, ...partial, updatedAt };
      const domain = extractDomainData(nextState, updatedAt);
      persistPlannerData(domain, options?.skipCloud);
      return { ...partial, updatedAt };
    });
  };

  return {
    ...initialData,
    integrations: initialIntegrations,

    activeTab: 'hoje',
    selectedDateKey: toDateKey(nowDate),
    weekOffset: 0,
    monthCursor: { year: nowDate.getFullYear(), month: nowDate.getMonth() },
    reviewCursor: { year: nowDate.getFullYear(), month: nowDate.getMonth() },
    selectedGoalCategory: 'Todas',
    quoteIndex: 0,
    isGeminiModalOpen: false,
    geminiAutoStartVoice: false,
    pendingGeminiPrompt: null,
    isFocusModalOpen: false,
    focusTaskId: null,
    isCloseDayOpen: false,
    syncStatus: initialIntegrations.firebaseUrl ? 'ok' : 'local',
    syncLabel: initialIntegrations.firebaseUrl ? 'Nuvem pronta' : 'Salvo local',
    toast: null,

    // =========================================================================
    // NAVEGAÇÃO & UI
    // =========================================================================
    setActiveTab: (tab) => set({ activeTab: tab }),
    setSelectedDateKey: (dateKey) => set({ selectedDateKey: dateKey }),
    shiftSelectedDate: (days) =>
      set((state) => ({
        selectedDateKey: toDateKey(addDays(parseDateKey(state.selectedDateKey), days)),
      })),
    goToToday: () => set({ selectedDateKey: toDateKey(new Date()) }),
    setWeekOffset: (offset) => set({ weekOffset: offset }),
    shiftWeekOffset: (delta) => set((state) => ({ weekOffset: state.weekOffset + delta })),
    shiftMonthCursor: (deltaMonths) =>
      set((state) => {
        const d = new Date(state.monthCursor.year, state.monthCursor.month + deltaMonths, 1);
        return { monthCursor: { year: d.getFullYear(), month: d.getMonth() } };
      }),
    shiftReviewCursor: (deltaMonths) =>
      set((state) => {
        const d = new Date(state.reviewCursor.year, state.reviewCursor.month + deltaMonths, 1);
        return { reviewCursor: { year: d.getFullYear(), month: d.getMonth() } };
      }),
    resetReviewCursor: () => {
      const today = new Date();
      set({ reviewCursor: { year: today.getFullYear(), month: today.getMonth() } });
    },
    setSelectedGoalCategory: (cat) => set({ selectedGoalCategory: cat }),
    jumpToGoalCategory: (cat) => set({ selectedGoalCategory: cat, activeTab: 'metas' }),
    nextQuote: () => set((state) => ({ quoteIndex: (state.quoteIndex + 1) % QUOTES.length })),
    setGeminiModalOpen: (open) =>
      set({
        isGeminiModalOpen: open,
        ...(open ? {} : { geminiAutoStartVoice: false }),
      }),
    openGeminiModal: (options) =>
      set({
        isGeminiModalOpen: true,
        geminiAutoStartVoice: Boolean(options?.autoStartVoice),
      }),
    openGeminiWithPrompt: (prompt) =>
      set({
        isGeminiModalOpen: true,
        geminiAutoStartVoice: false,
        pendingGeminiPrompt: prompt,
      }),
    clearPendingGeminiPrompt: () => set({ pendingGeminiPrompt: null }),
    openFocusMode: (taskId = null) =>
      set({
        isFocusModalOpen: true,
        focusTaskId: taskId,
      }),
    closeFocusMode: () =>
      set({
        isFocusModalOpen: false,
        focusTaskId: null,
      }),
    setCloseDayOpen: (open) => set({ isCloseDayOpen: open }),
    setSyncStatus: (status, label) => set({ syncStatus: status, syncLabel: label }),

    showToast: (message, options) => {
      if (toastAutoHideTimer) clearTimeout(toastAutoHideTimer);
      const id = uid();
      set({
        toast: {
          id,
          message,
          undoLabel: options?.onUndo ? options.undoLabel ?? 'Desfazer' : undefined,
          onUndo: options?.onUndo,
        },
      });
      const duration = options?.durationMs ?? (options?.onUndo ? 5000 : 2600);
      toastAutoHideTimer = setTimeout(() => {
        if (get().toast?.id === id) {
          set({ toast: null });
        }
      }, duration);
    },

    dismissToast: () => {
      if (toastAutoHideTimer) clearTimeout(toastAutoHideTimer);
      set({ toast: null });
    },

    // =========================================================================
    // CUIDADOS DO DIA (HOJE)
    // =========================================================================
    adjustSleep: (dateKey, which, deltaMins) => {
      commit((state) => {
        const log = ensureDailyLog(state.dailyLogs, dateKey);
        const sleepStart =
          which === 'start' ? (((log.sleepStart + deltaMins) % 1440) + 1440) % 1440 : log.sleepStart;
        const sleepWake =
          which === 'wake' ? (((log.sleepWake + deltaMins) % 1440) + 1440) % 1440 : log.sleepWake;
        const sono = calcSleepHours(sleepStart, sleepWake);
        return {
          dailyLogs: {
            ...state.dailyLogs,
            [dateKey]: { ...log, sleepStart, sleepWake, sono },
          },
        };
      });
    },

    setSleepHours: (dateKey, hours) => {
      const clamped = Math.max(0, Math.min(24, Math.round(hours * 100) / 100));
      commit((state) => {
        const log = ensureDailyLog(state.dailyLogs, dateKey);
        return {
          dailyLogs: {
            ...state.dailyLogs,
            [dateKey]: { ...log, sono: clamped },
          },
        };
      });
    },

    setSleepTimes: (dateKey, sleepStart, sleepWake) => {
      const normStart = ((Math.round(sleepStart) % 1440) + 1440) % 1440;
      const normWake = ((Math.round(sleepWake) % 1440) + 1440) % 1440;
      const sono = calcSleepHours(normStart, normWake);
      commit((state) => {
        const log = ensureDailyLog(state.dailyLogs, dateKey);
        return {
          dailyLogs: {
            ...state.dailyLogs,
            [dateKey]: { ...log, sleepStart: normStart, sleepWake: normWake, sono },
          },
        };
      });
    },

    addWater: (dateKey, deltaLiters) => {
      commit((state) => {
        const log = ensureDailyLog(state.dailyLogs, dateKey);
        const agua = Math.max(0, Math.round((Number(log.agua || 0) + deltaLiters) * 100) / 100);
        return {
          dailyLogs: {
            ...state.dailyLogs,
            [dateKey]: { ...log, agua },
          },
        };
      });
    },

    setWaterLiters: (dateKey, liters, options) => {
      const prevLiters = Number(get().dailyLogs[dateKey]?.agua || 0);
      const nextLiters = Math.max(0, Math.round(liters * 100) / 100);
      if (prevLiters === nextLiters) return;

      commit((state) => {
        const log = ensureDailyLog(state.dailyLogs, dateKey);
        return {
          dailyLogs: {
            ...state.dailyLogs,
            [dateKey]: { ...log, agua: nextLiters },
          },
        };
      });

      if (options?.withUndo) {
        get().showToast(options.label ?? 'Água atualizada.', {
          onUndo: () => {
            commit((state) => {
              const log = ensureDailyLog(state.dailyLogs, dateKey);
              return {
                dailyLogs: {
                  ...state.dailyLogs,
                  [dateKey]: { ...log, agua: prevLiters },
                },
              };
            });
            get().showToast('Água restaurada.');
          },
        });
      }
    },

    toggleWorkout: (dateKey) => {
      commit((state) => {
        const log = ensureDailyLog(state.dailyLogs, dateKey);
        return {
          dailyLogs: {
            ...state.dailyLogs,
            [dateKey]: { ...log, treino: !log.treino },
          },
        };
      });
    },

    setWorkout: (dateKey, done) => {
      commit((state) => {
        const log = ensureDailyLog(state.dailyLogs, dateKey);
        return {
          dailyLogs: {
            ...state.dailyLogs,
            [dateKey]: { ...log, treino: done },
          },
        };
      });
    },

    toggleSupplementForDay: (dateKey, supplementId) => {
      commit((state) => {
        const log = ensureDailyLog(state.dailyLogs, dateKey);
        const currentMap = log.suplementos ?? {};
        return {
          dailyLogs: {
            ...state.dailyLogs,
            [dateKey]: {
              ...log,
              suplementos: {
                ...currentMap,
                [supplementId]: !currentMap[supplementId],
              },
            },
          },
        };
      });
    },

    markAllSupplementsForDay: (dateKey, done) => {
      commit((state) => {
        const log = ensureDailyLog(state.dailyLogs, dateKey);
        const nextMap: Record<string, boolean> = { ...(log.suplementos ?? {}) };
        for (const sup of state.supplements) {
          nextMap[sup.id] = done;
        }
        return {
          dailyLogs: {
            ...state.dailyLogs,
            [dateKey]: {
              ...log,
              suplementos: nextMap,
            },
          },
        };
      });
    },

    markSupplementsByShift: (dateKey, shift, done) => {
      const targetDay = parseDateKey(dateKey).getDay();
      commit((state) => {
        const log = ensureDailyLog(state.dailyLogs, dateKey);
        const nextMap: Record<string, boolean> = { ...(log.suplementos ?? {}) };
        for (const sup of state.supplements) {
          if (sup.shift !== shift) continue;
          const scheduled =
            !sup.days || sup.days.length === 0 || sup.days.length === 7 || sup.days.includes(targetDay);
          if (scheduled) {
            nextMap[sup.id] = done;
          }
        }
        return {
          dailyLogs: {
            ...state.dailyLogs,
            [dateKey]: {
              ...log,
              suplementos: nextMap,
            },
          },
        };
      });
    },

    toggleNoSugarOk: (dateKey) => {
      commit((state) => {
        const log = ensureDailyLog(state.dailyLogs, dateKey);
        const nextStatus: NoSugarStatus = log.semAcucar === 'ok' ? null : 'ok';
        const nextLogs = {
          ...state.dailyLogs,
          [dateKey]: { ...log, semAcucar: nextStatus },
        };
        const stats = getNoSugarStats(nextLogs, dateKey, state.noSugarBestRecord);
        return {
          dailyLogs: nextLogs,
          noSugarBestRecord: stats.bestRecord,
        };
      });
    },

    setNoSugarOk: (dateKey) => {
      commit((state) => {
        const log = ensureDailyLog(state.dailyLogs, dateKey);
        const nextLogs = {
          ...state.dailyLogs,
          [dateKey]: { ...log, semAcucar: 'ok' as const },
        };
        const stats = getNoSugarStats(nextLogs, dateKey, state.noSugarBestRecord);
        return {
          dailyLogs: nextLogs,
          noSugarBestRecord: stats.bestRecord,
        };
      });
    },

    markNoSugarBroke: (dateKey) => {
      const stateSnapshot = get();
      const prevLog = ensureDailyLog(stateSnapshot.dailyLogs, dateKey);
      const prevStatus: NoSugarStatus = prevLog.semAcucar ?? null;
      const prevRecord = Math.max(
        stateSnapshot.noSugarBestRecord,
        getNoSugarStats(stateSnapshot.dailyLogs, dateKey, stateSnapshot.noSugarBestRecord).bestRecord
      );

      commit((state) => {
        const log = ensureDailyLog(state.dailyLogs, dateKey);
        const nextLogs = {
          ...state.dailyLogs,
          [dateKey]: { ...log, semAcucar: 'broke' as const },
        };
        return {
          dailyLogs: nextLogs,
          noSugarBestRecord: prevRecord,
        };
      });

      get().showToast('Sequência zerada. Recorde mantido!', {
        onUndo: () => {
          commit((state) => {
            const log = ensureDailyLog(state.dailyLogs, dateKey);
            return {
              dailyLogs: {
                ...state.dailyLogs,
                [dateKey]: { ...log, semAcucar: prevStatus },
              },
              noSugarBestRecord: prevRecord,
            };
          });
          get().showToast('Registro de açúcar desfeito.');
        },
      });
    },

    setMood: (dateKey, mood) => {
      commit((state) => {
        const log = ensureDailyLog(state.dailyLogs, dateKey);
        return {
          dailyLogs: {
            ...state.dailyLogs,
            [dateKey]: { ...log, humor: mood },
          },
        };
      });
    },

    setEnergy: (dateKey, energy) => {
      commit((state) => {
        const log = ensureDailyLog(state.dailyLogs, dateKey);
        return {
          dailyLogs: {
            ...state.dailyLogs,
            [dateKey]: { ...log, energia: energy },
          },
        };
      });
    },

    toggleMinimalMode: (dateKey, forced) => {
      let enabled = false;
      commit((state) => {
        const log = ensureDailyLog(state.dailyLogs, dateKey);
        enabled = forced !== undefined ? forced : !log.minimalMode;
        return {
          dailyLogs: {
            ...state.dailyLogs,
            [dateKey]: { ...log, minimalMode: enabled },
          },
        };
      });
      get().showToast(
        enabled
          ? 'Dia leve ativado: metas ajustadas para manter a constância.'
          : 'Metas normais restauradas.'
      );
    },

    closeDayRitual: (dateKey, { highlight, mood, energy, movePendingToTomorrow }) => {
      const prevState = get();
      const prevLog = prevState.dailyLogs[dateKey]
        ? {
            ...ensureDailyLog(prevState.dailyLogs, dateKey),
            suplementos: { ...(prevState.dailyLogs[dateKey]?.suplementos ?? {}) },
          }
        : undefined;
      const dateObj = parseDateKey(dateKey);
      const tomorrowKey = toDateKey(addDays(dateObj, 1));
      const monthKey = formatMonthKey(dateObj.getFullYear(), dateObj.getMonth());
      const prevReview = prevState.reviews[monthKey]
        ? { ...prevState.reviews[monthKey] }
        : undefined;
      const movedTaskIds = movePendingToTomorrow
        ? prevState.tasks.filter((t) => t.date === dateKey && !t.done).map((t) => t.id)
        : [];
      const movedSet = new Set(movedTaskIds);
      const cleanHighlight = highlight.trim();
      const dd = String(dateObj.getDate()).padStart(2, '0');
      const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
      const line = cleanHighlight ? `${dd}/${mm}: ${cleanHighlight}` : '';

      commit((state) => {
        const log = ensureDailyLog(state.dailyLogs, dateKey);
        const nextLog: DailyLog = {
          ...log,
          dayClosed: true,
          dayHighlight: cleanHighlight,
          ...(mood !== undefined ? { humor: mood } : {}),
          ...(energy !== undefined ? { energia: energy } : {}),
        };

        const nextTasks =
          movedSet.size > 0
            ? state.tasks.map((t) => (movedSet.has(t.id) ? { ...t, date: tomorrowKey } : t))
            : state.tasks;

        let nextReviews = state.reviews;
        if (line) {
          const currentReview: MonthlyReview = state.reviews[monthKey] ?? {
            good: '',
            hard: '',
            next: '',
            rating: null,
          };
          const existingGood = currentReview.good ?? '';
          if (!existingGood.includes(line)) {
            const updatedGood = existingGood.trim()
              ? `${existingGood.trim()}\n${line}`
              : line;
            nextReviews = {
              ...state.reviews,
              [monthKey]: { ...currentReview, good: updatedGood },
            };
          }
        }

        return {
          dailyLogs: {
            ...state.dailyLogs,
            [dateKey]: nextLog,
          },
          tasks: nextTasks,
          reviews: nextReviews,
        };
      });

      const summary =
        movedTaskIds.length > 0
          ? `Dia fechado! ${movedTaskIds.length} ${
              movedTaskIds.length === 1 ? 'tarefa foi' : 'tarefas foram'
            } para amanhã.`
          : 'Dia fechado! Descanse bem.';

      get().showToast(summary, {
        onUndo: () => {
          commit((state) => {
            const nextLogs = { ...state.dailyLogs };
            if (prevLog) nextLogs[dateKey] = prevLog;
            else delete nextLogs[dateKey];

            const nextTasks =
              movedSet.size > 0
                ? state.tasks.map((t) => (movedSet.has(t.id) ? { ...t, date: dateKey } : t))
                : state.tasks;

            const nextReviews = { ...state.reviews };
            if (prevReview) nextReviews[monthKey] = prevReview;
            else delete nextReviews[monthKey];

            return {
              dailyLogs: nextLogs,
              tasks: nextTasks,
              reviews: nextReviews,
            };
          });
          get().showToast('Fechamento desfeito.');
        },
      });
    },

    addReading: (dateKey, deltaPages) => {
      commit((state) => {
        const log = ensureDailyLog(state.dailyLogs, dateKey);
        const leitura = Math.max(0, Math.round(Number(log.leitura || 0) + deltaPages));
        return {
          dailyLogs: {
            ...state.dailyLogs,
            [dateKey]: { ...log, leitura },
          },
        };
      });
    },

    toggleCustomHabit: (dateKey, habitId) => {
      commit((state) => {
        const log = ensureDailyLog(state.dailyLogs, dateKey);
        return {
          dailyLogs: {
            ...state.dailyLogs,
            [dateKey]: { ...log, [habitId]: !log[habitId] },
          },
        };
      });
    },

    adjustCustomHabitNumber: (dateKey, habitId, delta) => {
      commit((state) => {
        const log = ensureDailyLog(state.dailyLogs, dateKey);
        const nextVal = Math.max(0, Math.round((Number(log[habitId] || 0) + delta) * 100) / 100);
        return {
          dailyLogs: {
            ...state.dailyLogs,
            [dateKey]: { ...log, [habitId]: nextVal },
          },
        };
      });
    },

    // =========================================================================
    // TAREFAS (HOJE & SEMANA)
    // =========================================================================
    addTaskFromRaw: (raw, dateKey) => {
      const { time, text } = parseTaskInput(raw);
      if (!text) return;
      commit((state) => ({
        tasks: [...state.tasks, { id: uid(), date: dateKey, time, text, done: false }],
      }));
    },

    addTask: ({ text, date, time = '', repeatWeeks = 1 }) => {
      const cleanText = text.trim();
      if (!cleanText || !date) return;
      const baseDate = parseDateKey(date);
      const count = Math.max(1, Math.min(52, Math.floor(repeatWeeks)));
      const newTasks = Array.from({ length: count }, (_, idx) => ({
        id: uid(),
        date: toDateKey(addDays(baseDate, idx * 7)),
        time: time.trim(),
        text: cleanText,
        done: false,
      }));
      commit((state) => ({ tasks: [...state.tasks, ...newTasks] }));
      get().showToast(
        count > 1 ? `Adicionada nas próximas ${count} semanas!` : 'Tarefa adicionada!'
      );
    },

    toggleTask: (taskId) => {
      commit((state) => ({
        tasks: state.tasks.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t)),
      }));
    },

    toggleTaskPriority: (taskId, forced) => {
      const target = get().tasks.find((t) => t.id === taskId);
      if (!target) return;
      const nextVal = forced !== undefined ? forced : !target.priority;
      if (nextVal) {
        const currentPriorities = get().tasks.filter(
          (t) => t.date === target.date && t.priority && t.id !== taskId
        ).length;
        if (currentPriorities >= 3) {
          get().showToast('Limite de 3 prioridades por dia para manter o foco.');
          return;
        }
      }
      commit((state) => ({
        tasks: state.tasks.map((t) => (t.id === taskId ? { ...t, priority: nextVal } : t)),
      }));
    },

    moveTaskToDate: (taskId, targetDateKey) => {
      const target = get().tasks.find((t) => t.id === taskId);
      if (!target || target.date === targetDateKey) return;
      const oldDate = target.date;
      commit((state) => ({
        tasks: state.tasks.map((t) => (t.id === taskId ? { ...t, date: targetDateKey } : t)),
      }));
      const tomorrowKey = toDateKey(addDays(parseDateKey(oldDate), 1));
      get().showToast(targetDateKey === tomorrowKey ? 'Foi para amanhã.' : 'Tarefa reagendada.', {
        onUndo: () => {
          commit((state) => ({
            tasks: state.tasks.map((t) => (t.id === taskId ? { ...t, date: oldDate } : t)),
          }));
          get().showToast('Desfeito.');
        },
      });
    },

    deleteTask: (taskId) => {
      const removed = get().tasks.find((t) => t.id === taskId);
      if (!removed) return;
      commit((state) => ({
        tasks: state.tasks.filter((t) => t.id !== taskId),
      }));
      get().showToast('Tarefa removida.', {
        onUndo: () => {
          commit((state) => ({
            tasks: state.tasks.some((t) => t.id === removed.id)
              ? state.tasks
              : [...state.tasks, removed],
          }));
          get().showToast('Tarefa restaurada.');
        },
      });
    },

    bringTaskToToday: (taskId) => {
      const target = get().tasks.find((t) => t.id === taskId);
      if (!target) return;
      const oldDate = target.date;
      const todayKey = toDateKey(new Date());
      commit((state) => ({
        tasks: state.tasks.map((t) => (t.id === taskId ? { ...t, date: todayKey } : t)),
      }));
      get().showToast('Foi para hoje.', {
        onUndo: () => {
          commit((state) => ({
            tasks: state.tasks.map((t) => (t.id === taskId ? { ...t, date: oldDate } : t)),
          }));
          get().showToast('Desfeito.');
        },
      });
    },

    // =========================================================================
    // METAS 2027
    // =========================================================================
    addGoal: ({ title, category, type, steps = [], target = 10, unit = '' }) => {
      const cleanTitle = title.trim();
      if (!cleanTitle) return;
      const goal: GoalItem =
        type === 'quantity'
          ? {
              id: uid(),
              category,
              type: 'quantity',
              title: cleanTitle,
              current: 0,
              target: Math.max(1, Math.round(target)),
              unit: unit.trim(),
              steps: [],
            }
          : (() => {
              const normalizedSteps = steps
                .map((item) => {
                  const rawText = typeof item === 'string' ? item : item.text;
                  const cleanText = rawText.trim();
                  if (!cleanText) return null;
                  const rawDue = typeof item === 'string' ? undefined : item.dueDate;
                  const cleanDue =
                    rawDue && /^\d{4}-\d{2}-\d{2}$/.test(rawDue.trim()) ? rawDue.trim() : undefined;
                  return {
                    id: uid(),
                    text: cleanText,
                    done: false,
                    ...(cleanDue ? { dueDate: cleanDue } : {}),
                  };
                })
                .filter((step): step is NonNullable<typeof step> => step !== null);

              return {
                id: uid(),
                category,
                type: 'steps' as const,
                title: cleanTitle,
                steps:
                  normalizedSteps.length > 0
                    ? normalizedSteps
                    : [{ id: uid(), text: 'Primeiro passo', done: false }],
              };
            })();

      commit((state) => ({ goals: [...state.goals, goal] }));
      get().showToast('Meta criada!');
    },

    updateGoal: (goalId, patch) => {
      const targetGoal = get().goals.find((g) => g.id === goalId);
      if (!targetGoal) return;
      const allowedCats = new Set<GoalCategory>(GOAL_CATEGORIES);
      const nextTitle = patch.title !== undefined ? patch.title.trim() : targetGoal.title;
      if (!nextTitle) return;
      const nextCategory =
        patch.category && allowedCats.has(patch.category) ? patch.category : targetGoal.category;

      commit((state) => ({
        goals: state.goals.map((g) => {
          if (g.id !== goalId) return g;
          if (g.type === 'quantity') {
            const nextTarget =
              patch.target !== undefined && Number.isFinite(patch.target)
                ? Math.max(1, Math.round(patch.target))
                : Math.max(1, Number(g.target || 1));
            const nextCurrent = Math.min(Math.max(0, Number(g.current || 0)), nextTarget);
            const nextUnit = patch.unit !== undefined ? patch.unit.trim() : g.unit ?? '';
            return {
              ...g,
              title: nextTitle,
              category: nextCategory,
              target: nextTarget,
              current: nextCurrent,
              unit: nextUnit,
            };
          }
          return {
            ...g,
            title: nextTitle,
            category: nextCategory,
          };
        }),
      }));
      get().showToast('Meta atualizada!');
    },

    deleteGoal: (goalId) => {
      const removed = get().goals.find((g) => g.id === goalId);
      if (!removed) return;
      commit((state) => ({
        goals: state.goals.filter((g) => g.id !== goalId),
      }));
      get().showToast('Meta removida.', {
        onUndo: () => {
          commit((state) => ({
            goals: state.goals.some((g) => g.id === removed.id)
              ? state.goals
              : [...state.goals, removed],
          }));
          get().showToast('Meta restaurada.');
        },
      });
    },

    toggleGoalStep: (goalId, stepId) => {
      commit((state) => ({
        goals: state.goals.map((g) =>
          g.id === goalId
            ? {
                ...g,
                steps: g.steps.map((s) => (s.id === stepId ? { ...s, done: !s.done } : s)),
              }
            : g
        ),
      }));
    },

    addGoalStep: (goalId, text, dueDate) => {
      const clean = text.trim();
      if (!clean) return;
      const cleanDue = dueDate && /^\d{4}-\d{2}-\d{2}$/.test(dueDate.trim()) ? dueDate.trim() : undefined;
      commit((state) => ({
        goals: state.goals.map((g) =>
          g.id === goalId
            ? {
                ...g,
                steps: [
                  ...g.steps,
                  { id: uid(), text: clean, done: false, ...(cleanDue ? { dueDate: cleanDue } : {}) },
                ],
              }
            : g
        ),
      }));
    },

    updateGoalStep: (goalId, stepId, text, dueDate) => {
      const clean = text.trim();
      if (!clean) return;
      commit((state) => ({
        goals: state.goals.map((g) =>
          g.id === goalId
            ? {
                ...g,
                steps: g.steps.map((s) => {
                  if (s.id !== stepId) return s;
                  if (dueDate === undefined) return { ...s, text: clean };
                  const cleanDue = dueDate.trim();
                  if (/^\d{4}-\d{2}-\d{2}$/.test(cleanDue)) {
                    return { ...s, text: clean, dueDate: cleanDue };
                  }
                  const { dueDate: _removed, ...rest } = s;
                  return { ...rest, text: clean };
                }),
              }
            : g
        ),
      }));
      get().showToast('Passo atualizado!');
    },

    deleteGoalStep: (goalId, stepId) => {
      const targetGoal = get().goals.find((g) => g.id === goalId);
      if (!targetGoal) return;
      const removedIndex = targetGoal.steps.findIndex((s) => s.id === stepId);
      if (removedIndex < 0) return;
      const removedStep = targetGoal.steps[removedIndex];

      commit((state) => ({
        goals: state.goals.map((g) =>
          g.id === goalId
            ? { ...g, steps: g.steps.filter((s) => s.id !== stepId) }
            : g
        ),
      }));

      get().showToast('Passo removido.', {
        onUndo: () => {
          commit((state) => ({
            goals: state.goals.map((g) => {
              if (g.id !== goalId) return g;
              if (g.steps.some((s) => s.id === removedStep.id)) return g;
              const nextSteps = [...g.steps];
              nextSteps.splice(Math.min(removedIndex, nextSteps.length), 0, removedStep);
              return { ...g, steps: nextSteps };
            }),
          }));
          get().showToast('Passo restaurado.');
        },
      });
    },

    adjustGoalQuantity: (goalId, delta) => {
      commit((state) => ({
        goals: state.goals.map((g) => {
          if (g.id !== goalId || g.type !== 'quantity') return g;
          const maxTarget = Math.max(1, Number(g.target || 1));
          const next = Math.max(0, Math.min(maxTarget, Number(g.current || 0) + delta));
          return { ...g, current: next };
        }),
      }));
    },

    // =========================================================================
    // REVISÃO DO MÊS
    // =========================================================================
    updateReview: (monthKey, patch) => {
      commit((state) => {
        const current: MonthlyReview = state.reviews[monthKey] ?? {
          good: '',
          hard: '',
          next: '',
          rating: null,
        };
        return {
          reviews: {
            ...state.reviews,
            [monthKey]: { ...current, ...patch },
          },
        };
      });
    },

    // =========================================================================
    // DO SEU JEITO, SUPLEMENTOS, HÁBITOS & TELAS CUSTOMIZADAS
    // =========================================================================
    updateSettings: (patch) => {
      commit((state) => ({
        settings: { ...state.settings, ...patch },
      }));
    },

    updateIntegrations: (patch) => {
      set((state) => {
        const next: LocalIntegrations = {
          ...state.integrations,
          ...patch,
          ...(patch.geminiModel !== undefined
            ? { geminiModel: normalizeGeminiModel(patch.geminiModel) }
            : {}),
        };
        persistIntegrations(next);
        return { integrations: next };
      });
    },

    toggleHabitActive: (habitId) => {
      commit((state) => ({
        habits: state.habits.map((h) => (h.id === habitId ? { ...h, active: !h.active } : h)),
      }));
    },

    adjustHabitTarget: (habitId, delta) => {
      commit((state) => ({
        habits: state.habits.map((h) => {
          if (h.id !== habitId) return h;
          const nextTarget = Math.max(0.25, Math.round((Number(h.target || 1) + delta) * 100) / 100);
          return { ...h, target: nextTarget };
        }),
      }));
    },

    addCustomHabit: ({ name, target, unit, icon = 'check-circle' }) => {
      const cleanName = name.trim();
      if (!cleanName) return;
      const safeTarget = Math.max(1, Number(target || 1));
      const newHabit: HabitConfig = {
        id: uid(),
        name: cleanName,
        icon,
        type: safeTarget > 1 ? 'number' : 'toggle',
        target: safeTarget,
        step: safeTarget > 10 ? 5 : 1,
        unit: unit.trim(),
        active: true,
        builtin: false,
      };
      commit((state) => ({ habits: [...state.habits, newHabit] }));
      get().showToast(`Hábito "${cleanName}" adicionado!`);
    },

    removeCustomHabit: (habitId) => {
      const removed = get().habits.find((h) => h.id === habitId && !h.builtin);
      if (!removed) return;
      commit((state) => ({
        habits: state.habits.filter((h) => h.id !== habitId),
      }));
      get().showToast(`Hábito "${removed.name}" removido.`, {
        onUndo: () => {
          commit((state) => ({
            habits: state.habits.some((h) => h.id === removed.id)
              ? state.habits
              : [...state.habits, removed],
          }));
          get().showToast('Hábito restaurado.');
        },
      });
    },

    saveCustomHabitsList: (items) => {
      commit((state) => {
        const builtins = state.habits.filter((h) => h.builtin);
        const existingCustomMap = new Map(
          state.habits.filter((h) => !h.builtin).map((h) => [h.id, h])
        );

        const nextCustoms: HabitConfig[] = items
          .map((item) => ({
            ...item,
            name: item.name.trim(),
            unit: item.unit.trim(),
            target: Math.max(1, Number(item.target || 1)),
          }))
          .filter((item) => item.name.length > 0)
          .map((item) => {
            const existing = item.id ? existingCustomMap.get(item.id) : undefined;
            const type = item.target > 1 ? ('number' as const) : ('toggle' as const);
            return {
              id: existing?.id ?? uid(),
              name: item.name,
              icon: existing?.icon ?? 'check-circle',
              type,
              target: item.target,
              step: item.target > 10 ? 5 : 1,
              unit: item.unit,
              active: existing?.active ?? true,
              builtin: false,
            };
          });

        return { habits: [...builtins, ...nextCustoms] };
      });
      get().showToast('Hábitos personalizados salvos!');
    },

    saveSupplementsList: (items) => {
      const cleaned = items
        .map((item) => {
          const days = normalizeSupplementDays(item.days);
          return {
            id: item.id && item.id.trim() ? item.id : uid(),
            name: item.name.trim(),
            ...(item.shift ? { shift: item.shift } : {}),
            ...(item.time && /^\d{2}:\d{2}$/.test(item.time.trim()) ? { time: item.time.trim() } : {}),
            ...(days ? { days } : {}),
          };
        })
        .filter((item) => item.name.length > 0);

      commit((state) => ({
        supplements: cleaned,
        habits: state.habits.map((h) =>
          h.id === 'suplementos' ? { ...h, target: Math.max(1, cleaned.length) } : h
        ),
      }));
      get().showToast('Lista de suplementos salva!');
    },

    addSupplementItem: ({ name, shift, time, days }) => {
      const cleanName = name.trim();
      if (!cleanName) return null;
      const cleanTime = time && /^\d{2}:\d{2}$/.test(time.trim()) ? time.trim() : undefined;
      const cleanDays = normalizeSupplementDays(days);
      const normName = cleanName
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

      const prevSupplements = get().supplements;
      const existing = prevSupplements.find(
        (s) =>
          s.name
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '') === normName
      );

      let savedItem: SupplementItem;
      if (existing) {
        savedItem = {
          id: existing.id,
          name: cleanName,
          ...(shift ? { shift } : {}),
          ...(cleanTime ? { time: cleanTime } : {}),
          ...(cleanDays ? { days: cleanDays } : {}),
        };
      } else {
        savedItem = {
          id: uid(),
          name: cleanName,
          ...(shift ? { shift } : {}),
          ...(cleanTime ? { time: cleanTime } : {}),
          ...(cleanDays ? { days: cleanDays } : {}),
        };
      }

      commit((state) => {
        const nextList = existing
          ? state.supplements.map((s) => (s.id === existing.id ? savedItem : s))
          : [...state.supplements, savedItem];
        return {
          supplements: nextList,
          habits: state.habits.map((h) =>
            h.id === 'suplementos' ? { ...h, target: Math.max(1, nextList.length) } : h
          ),
        };
      });

      get().showToast(
        existing ? `Suplemento "${cleanName}" atualizado!` : `Suplemento "${cleanName}" adicionado!`,
        {
          onUndo: () => {
            commit((state) => ({
              supplements: prevSupplements,
              habits: state.habits.map((h) =>
                h.id === 'suplementos' ? { ...h, target: Math.max(1, prevSupplements.length) } : h
              ),
            }));
            get().showToast('Alteração desfeita.');
          },
        }
      );

      return savedItem;
    },

    removeSupplementByName: (name) => {
      const normTarget = name
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      if (!normTarget) return false;

      const prevSupplements = get().supplements;
      const target = prevSupplements.find((s) => {
        const sNorm = s.name
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '');
        return sNorm === normTarget || sNorm.includes(normTarget);
      });
      if (!target) return false;

      commit((state) => {
        const nextList = state.supplements.filter((s) => s.id !== target.id);
        return {
          supplements: nextList,
          habits: state.habits.map((h) =>
            h.id === 'suplementos' ? { ...h, target: Math.max(1, nextList.length) } : h
          ),
        };
      });

      get().showToast(`Suplemento "${target.name}" removido.`, {
        onUndo: () => {
          commit((state) => ({
            supplements: prevSupplements,
            habits: state.habits.map((h) =>
              h.id === 'suplementos' ? { ...h, target: Math.max(1, prevSupplements.length) } : h
            ),
          }));
          get().showToast('Suplemento restaurado.');
        },
      });
      return true;
    },

    updateBuiltinScreen: (id, patch) => {
      const isLocked = (LOCKED_VISIBLE_TABS as readonly BuiltinTabId[]).includes(id);
      commit((state) => {
        const current = state.screenPrefs[id] ?? DEFAULT_SCREEN_PREFS[id];
        const nextLabel =
          typeof patch.label === 'string' && patch.label.trim()
            ? patch.label.trim()
            : current.label;
        const nextVisible = isLocked
          ? true
          : typeof patch.visible === 'boolean'
            ? patch.visible
            : current.visible;

        return {
          screenPrefs: {
            ...state.screenPrefs,
            [id]: {
              label: nextLabel,
              visible: nextVisible,
            },
          },
        };
      });

      if (!isLocked && patch.visible === false && get().activeTab === id) {
        set({ activeTab: 'hoje' });
      }
    },

    createCustomScreen: ({ name, type, blockTitle }) => {
      const cleanName = name.trim();
      if (!cleanName) return null;
      const cleanBlock = blockTitle.trim() || (type === 'checklist' ? 'Itens' : 'Anotações');
      const newScreen: CustomScreen = {
        id: `scr_${uid()}`,
        name: cleanName,
        type,
        visible: true,
        blocks: [
          {
            id: uid(),
            title: cleanBlock,
            ...(type === 'checklist' ? { items: [] } : { content: '' }),
          },
        ],
      };

      commit((state) => ({
        customScreens: [...state.customScreens, newScreen],
      }));
      get().showToast(`Tela "${cleanName}" criada!`);
      return newScreen.id;
    },

    updateCustomScreen: (id, patch) => {
      commit((state) => ({
        customScreens: state.customScreens.map((scr) =>
          scr.id === id
            ? {
                ...scr,
                name: typeof patch.name === 'string' && patch.name.trim() ? patch.name.trim() : scr.name,
                visible: typeof patch.visible === 'boolean' ? patch.visible : scr.visible,
              }
            : scr
        ),
      }));
      if (patch.visible === false && get().activeTab === id) {
        set({ activeTab: 'hoje' });
      }
    },

    deleteCustomScreen: (id) => {
      const removed = get().customScreens.find((s) => s.id === id);
      if (!removed) return;
      const wasActive = get().activeTab === id;
      commit((state) => ({
        customScreens: state.customScreens.filter((s) => s.id !== id),
      }));
      if (wasActive) set({ activeTab: 'hoje' });

      get().showToast(`Tela "${removed.name}" removida.`, {
        onUndo: () => {
          commit((state) => ({
            customScreens: state.customScreens.some((s) => s.id === removed.id)
              ? state.customScreens
              : [...state.customScreens, removed],
          }));
          get().showToast('Tela restaurada.');
        },
      });
    },

    addCustomScreenBlock: (screenId, title) => {
      const clean = title.trim();
      if (!clean) return;
      commit((state) => ({
        customScreens: state.customScreens.map((scr) => {
          if (scr.id !== screenId) return scr;
          const newBlock: CustomScreenBlock = {
            id: uid(),
            title: clean,
            ...(scr.type === 'checklist' ? { items: [] } : { content: '' }),
          };
          return { ...scr, blocks: [...scr.blocks, newBlock] };
        }),
      }));
    },

    renameCustomScreenBlock: (screenId, blockId, title) => {
      const clean = title.trim();
      if (!clean) return;
      commit((state) => ({
        customScreens: state.customScreens.map((scr) =>
          scr.id === screenId
            ? {
                ...scr,
                blocks: scr.blocks.map((b) => (b.id === blockId ? { ...b, title: clean } : b)),
              }
            : scr
        ),
      }));
    },

    deleteCustomScreenBlock: (screenId, blockId) => {
      const targetScreen = get().customScreens.find((s) => s.id === screenId);
      const removedBlock = targetScreen?.blocks.find((b) => b.id === blockId);
      if (!targetScreen || !removedBlock) return;

      commit((state) => ({
        customScreens: state.customScreens.map((scr) =>
          scr.id === screenId
            ? { ...scr, blocks: scr.blocks.filter((b) => b.id !== blockId) }
            : scr
        ),
      }));

      get().showToast(`Bloco "${removedBlock.title}" removido.`, {
        onUndo: () => {
          commit((state) => ({
            customScreens: state.customScreens.map((scr) =>
              scr.id === screenId && !scr.blocks.some((b) => b.id === removedBlock.id)
                ? { ...scr, blocks: [...scr.blocks, removedBlock] }
                : scr
            ),
          }));
          get().showToast('Bloco restaurado.');
        },
      });
    },

    addChecklistItem: (screenId, blockId, text) => {
      const clean = text.trim();
      if (!clean) return;
      commit((state) => ({
        customScreens: state.customScreens.map((scr) =>
          scr.id === screenId
            ? {
                ...scr,
                blocks: scr.blocks.map((b) =>
                  b.id === blockId
                    ? { ...b, items: [...(b.items ?? []), { id: uid(), text: clean, done: false }] }
                    : b
                ),
              }
            : scr
        ),
      }));
    },

    toggleChecklistItem: (screenId, blockId, itemId) => {
      commit((state) => ({
        customScreens: state.customScreens.map((scr) =>
          scr.id === screenId
            ? {
                ...scr,
                blocks: scr.blocks.map((b) =>
                  b.id === blockId
                    ? {
                        ...b,
                        items: (b.items ?? []).map((it) =>
                          it.id === itemId ? { ...it, done: !it.done } : it
                        ),
                      }
                    : b
                ),
              }
            : scr
        ),
      }));
    },

    deleteChecklistItem: (screenId, blockId, itemId) => {
      commit((state) => ({
        customScreens: state.customScreens.map((scr) =>
          scr.id === screenId
            ? {
                ...scr,
                blocks: scr.blocks.map((b) =>
                  b.id === blockId
                    ? { ...b, items: (b.items ?? []).filter((it) => it.id !== itemId) }
                    : b
                ),
              }
            : scr
        ),
      }));
    },

    clearCompletedChecklistItems: (screenId, blockId) => {
      commit((state) => ({
        customScreens: state.customScreens.map((scr) =>
          scr.id === screenId
            ? {
                ...scr,
                blocks: scr.blocks.map((b) =>
                  b.id === blockId
                    ? { ...b, items: (b.items ?? []).filter((it) => !it.done) }
                    : b
                ),
              }
            : scr
        ),
      }));
      get().showToast('Concluídos removidos.');
    },

    updateNoteBlockContent: (screenId, blockId, content) => {
      commit((state) => ({
        customScreens: state.customScreens.map((scr) =>
          scr.id === screenId
            ? {
                ...scr,
                blocks: scr.blocks.map((b) => (b.id === blockId ? { ...b, content } : b)),
              }
            : scr
        ),
      }));
    },

    // =========================================================================
    // BACKUP & SYNC (ZERO CREDENCIAIS NO PAYLOAD DE NUVEM)
    // =========================================================================
    getCloudPayload: () => {
      const state = get();
      return extractDomainData(state, state.updatedAt);
    },

    markSyncedAt: (isoTimestamp) => {
      set((state) => {
        const nextSettings = { ...state.settings, lastSync: isoTimestamp };
        const nextState = { ...state, settings: nextSettings };
        const domain = extractDomainData(nextState, state.updatedAt);
        persistPlannerData(domain, true);
        return { settings: nextSettings };
      });
    },

    importBackupData: (raw) => {
      if (!raw || typeof raw !== 'object') return false;
      const hydrated = hydratePlannerData(raw, createSeedState());
      commit(() => hydrated);
      get().showToast('Cópia restaurada!');
      return true;
    },

    mergeRemoteData: (remote) => {
      if (!remote || typeof remote !== 'object') return false;
      const parsed = remote as Partial<PlannerData>;
      const remoteUpdatedAt = typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0;
      if (remoteUpdatedAt <= get().updatedAt) return false;
      const merged = hydratePlannerData(remote, createSeedState());
      merged.updatedAt = remoteUpdatedAt;
      if (!merged.settings.lastSync) {
        merged.settings = { ...merged.settings, lastSync: new Date().toISOString() };
      }
      persistPlannerData(merged, true);
      set(merged);
      return true;
    },

    resetToSeed: () => {
      const seed = createSeedState();
      persistPlannerData(seed, true);
      set(seed);
    },
  };
});

export { QUOTES, getDefaultSupplements };
