import type { LocalIntegrations, PlannerData, SupplementItem } from '@/types/planner';
import { DEFAULT_SCREEN_PREFS } from '@/utils/constants';
import { addDays, toDateKey, uid } from '@/utils/date';
import { getDefaultDailyLog } from '@/utils/selectors';

export const DEFAULT_FIREBASE_URL = 'https://cerebro-dois-default-rtdb.firebaseio.com';
export const DEFAULT_FIREBASE_PATH = 'planner2027';
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

const DEPRECATED_GEMINI_MODEL_RE = /^(?:gemini-1\.5|gemini-2\.0|gemini-2\.5)\b/i;

export function normalizeGeminiModel(raw?: string | null): string {
  const cleaned = typeof raw === 'string' ? raw.trim().replace(/^models\//i, '') : '';
  if (!cleaned || DEPRECATED_GEMINI_MODEL_RE.test(cleaned)) {
    return DEFAULT_GEMINI_MODEL;
  }
  return cleaned;
}

export function getDefaultIntegrations(): LocalIntegrations {
  return {
    firebaseUrl: DEFAULT_FIREBASE_URL,
    firebasePath: DEFAULT_FIREBASE_PATH,
    geminiApiKey: '',
    geminiModel: DEFAULT_GEMINI_MODEL,
  };
}

export function getDefaultSupplements(): SupplementItem[] {
  return [
    { id: 'sup_vit_d', name: 'Vitamina D', shift: 'manha', time: '07:30' },
    { id: 'sup_creatina', name: 'Creatina', shift: 'manha', time: '08:00' },
    { id: 'sup_omega_3', name: 'Ômega 3', shift: 'tarde', time: '12:30' },
    { id: 'sup_magnesio', name: 'Magnésio', shift: 'noite', time: '21:30' },
  ];
}

export function createSeedState(now: Date = new Date()): PlannerData {
  const todayKey = toDateKey(now);
  const yestKey = toDateKey(addDays(now, -1));
  const tomKey = toDateKey(addDays(now, 1));
  const defaultSupplements = getDefaultSupplements();

  return {
    settings: {
      name: 'Gabriel',
      style: 'vidro',
      tone: 'escuro',
      autoDark: true,
      palette: 'vinho',
      soundEnabled: true,
      sleepStepMins: 10,
      animationsEnabled: true,
      lastSync: null,
    },
    habits: [
      { id: 'sono', name: 'Sono', icon: 'moon', type: 'sleep', target: 8, step: 0.5, unit: 'h', active: true, builtin: true },
      { id: 'agua', name: 'Água', icon: 'droplets', type: 'water', target: 2.5, step: 0.25, unit: 'L', active: true, builtin: true },
      { id: 'treino', name: 'Treino', icon: 'dumbbell', type: 'workout', target: 6, step: 1, unit: 'x/sem', active: true, builtin: true },
      { id: 'suplementos', name: 'Suplementos', icon: 'pill', type: 'supplements', target: defaultSupplements.length, step: 1, unit: 'itens', active: true, builtin: true },
      { id: 'sem_acucar', name: 'Sem açúcar', icon: 'candy-off', type: 'nosugar', target: 1, step: 1, unit: 'dia', active: true, builtin: true },
      { id: 'leitura', name: 'Leitura', icon: 'book-open', type: 'reading', target: 20, step: 5, unit: 'pág', active: true, builtin: true },
      { id: 'humor', name: 'Humor', icon: 'smile', type: 'mood', target: 1, step: 1, unit: '', active: true, builtin: true },
    ],
    supplements: defaultSupplements,
    noSugarBestRecord: 0,
    dailyLogs: {
      [todayKey]: getDefaultDailyLog(),
    },
    tasks: [
      { id: uid(), date: todayKey, time: '07:00', text: 'Treino de fortalecimento na academia', done: false },
      { id: uid(), date: todayKey, time: '10:00', text: 'Revisar projetos em andamento', done: false },
      { id: uid(), date: todayKey, time: '19:00', text: 'Corrida leve na rua', done: false },
      { id: uid(), date: yestKey, time: '', text: 'Organizar anotações da semana', done: false },
      { id: uid(), date: tomKey, time: '08:00', text: 'Planejar compromissos da semana', done: false },
    ],
    goals: [
      {
        id: uid(),
        category: 'Saúde',
        type: 'steps',
        title: 'Consolidar rotina 4x academia + 2x corrida',
        steps: [
          { id: uid(), text: 'Definir horários fixos de manhã para academia', done: true },
          { id: uid(), text: 'Focar em fortalecimento articular nas primeiras 4 semanas', done: false },
          { id: uid(), text: 'Manter 2 corridas noturnas por semana', done: false },
          { id: uid(), text: 'Acompanhar ritmo e FC no smartwatch', done: false },
        ],
      },
      {
        id: uid(),
        category: 'Saúde',
        type: 'steps',
        title: 'Correr 5 km contínuos com ritmo confortável',
        steps: [
          { id: uid(), text: 'Completar rodagem leve sem pausas de 4 km', done: false },
          { id: uid(), text: 'Evoluir gradualmente até 5 km', done: false },
          { id: uid(), text: 'Fazer teste de ritmo no fim do trimestre', done: false },
        ],
      },
      {
        id: uid(),
        category: 'Carreira',
        type: 'steps',
        title: 'Elevar padrão dos projetos na marcenaria',
        steps: [
          { id: uid(), text: 'Padronizar apresentação visual dos orçamentos', done: true },
          { id: uid(), text: 'Otimizar lista de corte e acabamentos internos', done: false },
          { id: uid(), text: 'Organizar portfólio com melhores entregas', done: false },
        ],
      },
      {
        id: uid(),
        category: 'Relações',
        type: 'steps',
        title: 'Tempo de qualidade com família e amigos',
        steps: [
          { id: uid(), text: 'Garantir um programa fora da rotina por mês', done: false },
          { id: uid(), text: 'Reservar jantares em família sem telas', done: false },
        ],
      },
      {
        id: uid(),
        category: 'Aprender',
        type: 'quantity',
        title: 'Ler 12 livros em 2027',
        current: 0,
        target: 12,
        unit: 'livros',
        steps: [],
      },
      {
        id: uid(),
        category: 'Lazer',
        type: 'steps',
        title: 'Fim de semana em chalé na serra (Guaramiranga)',
        steps: [
          { id: uid(), text: 'Escolher datas de um fim de semana tranquilo', done: false },
          { id: uid(), text: 'Separar chalé com piscina e boa privacidade', done: false },
          { id: uid(), text: 'Levar livro para descansar sem pressa', done: false },
        ],
      },
      {
        id: uid(),
        category: 'Lazer',
        type: 'steps',
        title: 'Jantar especial em 3 etapas em Fortaleza',
        steps: [
          { id: uid(), text: 'Escolher restaurante (Cabaña del Primo, L’Ô ou Moleskine)', done: false },
          { id: uid(), text: 'Definir a data para o jantar', done: false },
          { id: uid(), text: 'Fazer reserva antecipada', done: false },
        ],
      },
    ],
    reviews: {},
    screenPrefs: { ...DEFAULT_SCREEN_PREFS },
    customScreens: [],
    updatedAt: Date.now(),
  };
}
