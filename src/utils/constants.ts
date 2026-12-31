import type {
  BuiltinScreenPref,
  BuiltinTabId,
  GoalCategory,
  HabitIconName,
  MoodOption,
  PaletteOption,
  SupplementShift,
} from '@/types/planner';

export const STORAGE_KEY = 'planner2027_gabriel_v2';
export const LEGACY_STORAGE_KEY = 'planner2027_gabriel_v1';
export const INTEGRATIONS_STORAGE_KEY = 'planner2027_gabriel_local_integrations_v1';

export const GOAL_CATEGORIES: readonly GoalCategory[] = [
  'Saúde',
  'Carreira',
  'Relações',
  'Aprender',
  'Lazer',
] as const;

export const CATEGORY_ICONS: Record<GoalCategory, HabitIconName> = {
  Saúde: 'heart-pulse',
  Carreira: 'briefcase',
  Relações: 'users',
  Aprender: 'graduation-cap',
  Lazer: 'gamepad-2',
};

export const CATEGORY_COLORS: Record<GoalCategory, string> = {
  Saúde: 'var(--cat-saude)',
  Carreira: 'var(--cat-carreira)',
  Relações: 'var(--cat-relacoes)',
  Aprender: 'var(--cat-aprender)',
  Lazer: 'var(--cat-lazer)',
};

export const MOODS: readonly MoodOption[] = [
  { id: 'dificil', label: 'Difícil', emoji: '😣', score: 1 },
  { id: 'baixo', label: 'Baixo', emoji: '😕', score: 2 },
  { id: 'normal', label: 'Normal', emoji: '😐', score: 3 },
  { id: 'bem', label: 'Bem', emoji: '🙂', score: 4 },
  { id: 'otimo', label: 'Ótimo', emoji: '😄', score: 5 },
] as const;

export const QUOTES: readonly string[] = [
  'Um dia comum bem cuidado já muda a semana.',
  'Hoje conta, mesmo quando é pouco.',
  'Uma coisa de cada vez ainda é o jeito mais rápido.',
  'Metade feita vale mais do que perfeita na cabeça.',
  'Descansar também é parte do plano.',
] as const;

export const PALETTES: readonly PaletteOption[] = [
  {
    id: 'vinho',
    name: 'Vinho',
    c1: '#3b193f',
    c2: '#702956',
    c3: '#f4a4b4',
    themeColorDark: '#3b193f',
    themeColorLight: '#fde2e8',
  },
  {
    id: 'amanhecer',
    name: 'Amanhecer',
    c1: '#0b63e5',
    c2: '#60a5fa',
    c3: '#e0f2fe',
    themeColorDark: '#0b63e5',
    themeColorLight: '#dbeafe',
  },
  {
    id: 'mare',
    name: 'Maré',
    c1: '#026e81',
    c2: '#22d3ee',
    c3: '#cffafe',
    themeColorDark: '#026e81',
    themeColorLight: '#cffafe',
  },
  {
    id: 'cerrado',
    name: 'Cerrado',
    c1: '#9a3412',
    c2: '#d97706',
    c3: '#fcd34d',
    themeColorDark: '#9a3412',
    themeColorLight: '#fef3c7',
  },
  {
    id: 'mata',
    name: 'Mata',
    c1: '#047857',
    c2: '#10b981',
    c3: '#d1fae5',
    themeColorDark: '#047857',
    themeColorLight: '#d1fae5',
  },
  {
    id: 'noite',
    name: 'Noite',
    c1: '#1e293b',
    c2: '#475569',
    c3: '#a5b4fc',
    themeColorDark: '#1e293b',
    themeColorLight: '#e2e8f0',
  },
  {
    id: 'vibrante',
    name: 'Vibrante',
    c1: '#7c3aed',
    c2: '#f43f5e',
    c3: '#10b981',
    themeColorDark: '#0f172a',
    themeColorLight: '#f8fafc',
  },
] as const;

export const NO_SUGAR_MILESTONES = [7, 14, 21, 30, 60, 100] as const;

export const SUPPLEMENT_SHIFTS: ReadonlyArray<{
  id: SupplementShift;
  label: string;
}> = [
  { id: 'manha', label: 'Manhã' },
  { id: 'tarde', label: 'Tarde' },
  { id: 'noite', label: 'Noite' },
] as const;

export const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

export const MONTH_SHORT = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
] as const;

export const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;
export const WEEKDAY_LETTER = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'] as const; // Seg..Dom
export const WEEKDAY_FULL = [
  'Domingo',
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
] as const;

export const NAV_ITEMS: ReadonlyArray<{
  id: BuiltinTabId;
  label: string;
  mobileLabel: string;
}> = [
  { id: 'hoje', label: 'Hoje', mobileLabel: 'Hoje' },
  { id: 'metas', label: 'Metas 2027', mobileLabel: 'Metas' },
  { id: 'semana', label: 'Semana', mobileLabel: 'Semana' },
  { id: 'mes', label: 'Mês', mobileLabel: 'Mês' },
  { id: 'revisao', label: 'Revisão do mês', mobileLabel: 'Revisão' },
  { id: 'ajustes', label: 'Do seu jeito', mobileLabel: 'Ajustes' },
] as const;

export const LOCKED_VISIBLE_TABS: readonly BuiltinTabId[] = ['hoje', 'ajustes'] as const;

export const DEFAULT_SCREEN_PREFS: Record<BuiltinTabId, BuiltinScreenPref> = {
  hoje: { label: 'Hoje', visible: true },
  metas: { label: 'Metas 2027', visible: true },
  semana: { label: 'Semana', visible: true },
  mes: { label: 'Mês', visible: true },
  revisao: { label: 'Revisão do mês', visible: true },
  ajustes: { label: 'Do seu jeito', visible: true },
};
