export type BuiltinTabId = 'hoje' | 'metas' | 'semana' | 'mes' | 'revisao' | 'ajustes';

export type TabId = BuiltinTabId | (string & {});

export type SurfaceStyle = 'vidro' | 'solido';
export type ToneMode = 'claro' | 'escuro';
export type SleepStepMins = 10 | 15;
export type PaletteId =
  | 'vinho'
  | 'amanhecer'
  | 'mare'
  | 'cerrado'
  | 'mata'
  | 'noite'
  | 'vibrante';

/**
 * Regra nº 1: ZERO categorias financeiras.
 */
export type GoalCategory = 'Saúde' | 'Carreira' | 'Relações' | 'Aprender' | 'Lazer';

export type MoodId = 'dificil' | 'baixo' | 'normal' | 'bem' | 'otimo';

export type EnergyLevel = 'baixa' | 'media' | 'alta';

export type HabitType =
  | 'sleep'
  | 'water'
  | 'workout'
  | 'supplements'
  | 'nosugar'
  | 'reading'
  | 'mood'
  | 'toggle'
  | 'number';

export type HabitIconName =
  | 'moon'
  | 'droplets'
  | 'dumbbell'
  | 'pill'
  | 'candy-off'
  | 'shield-check'
  | 'flame'
  | 'book-open'
  | 'smile'
  | 'check-circle'
  | 'sparkles'
  | 'heart-pulse'
  | 'briefcase'
  | 'users'
  | 'graduation-cap'
  | 'gamepad-2'
  | 'sun'
  | 'flag'
  | 'target'
  | 'list-checks'
  | 'sticky-note'
  | 'layout-grid';

export type SyncStatus = 'local' | 'syncing' | 'ok' | 'err';

export type SupplementShift = 'manha' | 'tarde' | 'noite';

export interface SupplementItem {
  id: string;
  name: string;
  shift?: SupplementShift;
  time?: string; // HH:MM
  /** Dias da semana (0 = Dom .. 6 = Sáb). Omitido/vazio = todos os dias. */
  days?: number[];
}

export type NoSugarStatus = 'ok' | 'broke' | null;

export interface HabitConfig {
  id: string;
  name: string;
  icon: HabitIconName | string;
  type: HabitType;
  target: number;
  step: number;
  unit: string;
  active: boolean;
  builtin: boolean;
}

export interface DailyLog {
  sono: number;
  sleepStart: number; // minutos a partir de 00:00 (ex: 1410 = 23:30)
  sleepWake: number;  // minutos a partir de 00:00 (ex: 420 = 07:00)
  agua: number;       // litros
  treino: boolean;
  suplementos?: Record<string, boolean>;
  semAcucar?: NoSugarStatus;
  leitura: number;    // páginas
  humor: MoodId | null;
  energia?: EnergyLevel | null;
  minimalMode?: boolean;
  dayHighlight?: string;
  dayClosed?: boolean;
  [customHabitId: string]:
    | number
    | boolean
    | string
    | null
    | undefined
    | Record<string, boolean>;
}

export interface TaskItem {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM ou ""
  text: string;
  done: boolean;
  priority?: boolean;
}

export interface GoalStep {
  id: string;
  text: string;
  done: boolean;
  dueDate?: string; // YYYY-MM-DD (opcional)
}

export interface GoalItem {
  id: string;
  category: GoalCategory;
  type: 'steps' | 'quantity';
  title: string;
  steps: GoalStep[];
  current?: number;
  target?: number;
  unit?: string;
}

export interface MonthlyReview {
  good: string;
  hard: string;
  next: string;
  rating: number | null;
}

export interface BuiltinScreenPref {
  label: string;
  visible: boolean;
}

export type CustomScreenType = 'checklist' | 'notes';

export interface CustomChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface CustomScreenBlock {
  id: string;
  title: string;
  items?: CustomChecklistItem[];
  content?: string;
}

export interface CustomScreen {
  id: string;
  name: string;
  type: CustomScreenType;
  visible: boolean;
  blocks: CustomScreenBlock[];
}

/**
 * Preferências sincronizáveis (sem chaves secretas ou credenciais).
 */
export interface PlannerSettings {
  name: string;
  style: SurfaceStyle;
  tone: ToneMode;
  autoDark: boolean;
  palette: PaletteId;
  soundEnabled?: boolean;
  sleepStepMins?: SleepStepMins;
  animationsEnabled?: boolean;
  lastSync: string | null;
}

/**
 * Integrações estritamente locais (NUNCA enviadas ao Firebase RTDB).
 */
export interface LocalIntegrations {
  firebaseUrl: string;
  firebasePath: string;
  firebaseDisabled?: boolean;
  geminiApiKey: string;
  geminiModel: string;
}

export interface PlannerData {
  settings: PlannerSettings;
  habits: HabitConfig[];
  supplements: SupplementItem[];
  noSugarBestRecord: number;
  dailyLogs: Record<string, DailyLog>;
  tasks: TaskItem[];
  goals: GoalItem[];
  reviews: Record<string, MonthlyReview>;
  screenPrefs: Record<BuiltinTabId, BuiltinScreenPref>;
  customScreens: CustomScreen[];
  updatedAt: number;
}

export interface MonthCursor {
  year: number;
  month: number; // 0-indexed (0 = Jan, 11 = Dez)
}

export interface ToastState {
  id: string;
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
}

export interface MoodOption {
  id: MoodId;
  label: string;
  emoji: string;
  score: number;
}

export interface PaletteOption {
  id: PaletteId;
  name: string;
  c1: string;
  c2: string;
  c3: string;
  themeColorDark: string;
  themeColorLight: string;
}
