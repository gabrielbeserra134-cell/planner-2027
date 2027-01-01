import { normalizeGeminiModel } from '@/store/seed';
import { usePlannerStore } from '@/store/usePlannerStore';
import type {
  EnergyLevel,
  GoalCategory,
  GoalItem,
  MoodId,
  PaletteId,
  SupplementShift,
  SurfaceStyle,
  ToneMode,
} from '@/types/planner';
import { GOAL_CATEGORIES, MOODS, PALETTES, SUPPLEMENT_SHIFTS, WEEKDAY_FULL } from '@/utils/constants';
import { addDays, formatHoursHM, parseDateKey, parseTaskInput, toDateKey } from '@/utils/date';
import {
  analyzeBodyMindPatterns,
  buildMorningBriefing,
  formatInsightsSummaryText,
  formatMorningBriefingText,
} from '@/utils/insights';
import {
  formatSupplementDaysLabel,
  getDefaultDailyLog,
  getSleepWeeklyHealth,
} from '@/utils/selectors';

export interface LocalCommandResult {
  reply: string;
  actions: string[];
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
  actions?: string[];
  transcript?: string;
  usedApi?: boolean;
  apiError?: string;
}

export interface GeminiAssistantResponse {
  reply: string;
  actions: string[];
  usedApi: boolean;
  transcript?: string;
  apiError?: string;
}

interface GeminiResponsePart {
  text?: string;
  thought?: boolean;
}

interface GeminiGenerateResponse {
  candidates?: Array<{
    content?: { parts?: GeminiResponsePart[] };
  }>;
  error?: { message?: string };
}

function isConversationalQuery(trimmed: string, norm: string): boolean {
  if (trimmed.endsWith('?')) return true;
  if (
    /\b(?:me\s+explique|me\s+explica|explique\s+sobre|explica\s+sobre|me\s+fale\s+(?:um\s+pouco\s+)?sobre|fale\s+(?:um\s+pouco\s+)?sobre|fala\s+(?:um\s+pouco\s+)?sobre|me\s+conte\s+(?:um\s+pouco\s+)?sobre|conte\s+sobre|quero\s+(?:saber|entender)\s+sobre|tecnicas?\s+de|o\s+que\s+e|o\s+que\s+sao|o\s+que\s+significa|como\s+(?:posso|fazer|ter|melhorar|funciona|criar|manter|comecar)|me\s+de\s+(?:uma\s+)?dica|me\s+da\s+(?:uma\s+)?dica|dicas?\s+de|resuma|resumo\s+de|me\s+ajude\s+a\s+entender|quais\s+sao|qual\s+e|por\s+que)\b/.test(
      norm
    )
  ) {
    return true;
  }
  if (
    /^(?:oi|ola|bom\s+dia|boa\s+tarde|boa\s+noite|tudo\s+bem|obrigado|obrigada|valeu|e\s+ai|chat|gemini)[\s,!.]*$/.test(
      norm
    )
  ) {
    return true;
  }
  return false;
}

function extractCandidateText(data: GeminiGenerateResponse): string {
  const parts = data.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts) || !parts.length) return '';
  const nonThoughtTexts = parts
    .filter((p) => !p.thought && typeof p.text === 'string' && p.text.trim().length > 0)
    .map((p) => p.text!.trim());
  if (nonThoughtTexts.length > 0) {
    return nonThoughtTexts.join('\n').trim();
  }
  return parts
    .filter((p) => typeof p.text === 'string' && p.text.trim().length > 0)
    .map((p) => p.text!.trim())
    .join('\n')
    .trim();
}

export type GeminiStructuredAction =
  | { type: 'add_supplement'; name: string; shift?: SupplementShift; time?: string; days?: number[] }
  | { type: 'remove_supplement'; name: string }
  | { type: 'mark_supplement'; name?: string; names?: string[]; all?: boolean; done?: boolean }
  | { type: 'mark_supplement_shift'; shift: SupplementShift; done?: boolean }
  | { type: 'add_task'; text: string; date?: string; time?: string; repeatWeeks?: number }
  | { type: 'complete_task'; text: string; done?: boolean }
  | { type: 'delete_task'; text: string }
  | { type: 'bring_task_to_today'; text: string }
  | { type: 'move_task_tomorrow'; text: string }
  | { type: 'star_task_priority'; text: string; priority?: boolean }
  | { type: 'add_water'; liters: number }
  | { type: 'set_water'; liters: number }
  | { type: 'set_sleep'; hours?: number; startTime?: string; wakeTime?: string }
  | { type: 'set_workout'; done: boolean; date?: string }
  | { type: 'set_nosugar'; status: 'ok' | 'broke' }
  | { type: 'add_reading'; pages: number }
  | { type: 'set_reading'; pages: number }
  | { type: 'set_mood'; mood: MoodId | null }
  | { type: 'set_energy'; energy: EnergyLevel | null }
  | { type: 'toggle_minimal_mode'; enabled?: boolean }
  | { type: 'add_custom_habit'; name: string; target?: number; unit?: string }
  | { type: 'remove_custom_habit'; name: string }
  | { type: 'toggle_custom_habit'; name: string; delta?: number }
  | { type: 'toggle_habit_active'; name: string; active?: boolean }
  | { type: 'set_habit_target'; name: string; target: number }
  | { type: 'add_goal'; title: string; category?: GoalCategory | string; steps?: string[]; target?: number; unit?: string }
  | { type: 'update_goal'; goalId?: string; goalTitle?: string; title?: string; category?: GoalCategory | string; target?: number; unit?: string }
  | { type: 'delete_goal'; goalId?: string; title?: string; category?: GoalCategory | string }
  | { type: 'add_goal_step'; goalId?: string; goalTitle?: string; stepText: string; dueDate?: string }
  | { type: 'edit_goal_step'; goalId?: string; goalTitle?: string; stepText: string; newText: string; dueDate?: string }
  | { type: 'delete_goal_step'; goalId?: string; goalTitle?: string; stepText: string }
  | { type: 'complete_goal_step'; goalId?: string; goalTitle?: string; stepText: string; done?: boolean }
  | { type: 'adjust_goal_quantity'; goalId?: string; goalTitle?: string; delta: number }
  | { type: 'create_screen'; name: string; screenType: 'checklist' | 'notes'; blockTitle?: string }
  | { type: 'rename_screen'; screenName: string; newName: string }
  | { type: 'delete_screen'; screenName: string }
  | { type: 'add_checklist_item'; screenName: string; text: string }
  | { type: 'toggle_checklist_item'; screenName: string; text: string }
  | { type: 'delete_checklist_item'; screenName: string; text: string }
  | { type: 'clear_completed_checklist'; screenName: string }
  | { type: 'append_note'; screenName: string; text: string; blockTitle?: string }
  | { type: 'set_note'; screenName: string; text: string; blockTitle?: string }
  | { type: 'update_review'; field?: 'good' | 'hard' | 'next'; text?: string; rating?: number; monthKey?: string }
  | { type: 'set_theme'; palette?: PaletteId; tone?: ToneMode; style?: SurfaceStyle; autoDark?: boolean; userName?: string }
  | { type: 'navigate_tab'; tab: string }
  | { type: 'set_date'; date: string };

const SHIFT_LABEL_MAP = new Map(SUPPLEMENT_SHIFTS.map((s) => [s.id, s.label]));
const ALLOWED_PALETTES = new Set<string>(PALETTES.map((p) => p.id));
const ALLOWED_MOODS = new Set<string>(MOODS.map((m) => m.id));
const ALLOWED_SHIFTS = new Set<string>(['manha', 'tarde', 'noite']);
const ALLOWED_ENERGIES = new Set<string>(['baixa', 'media', 'alta']);
const ENERGY_LABEL_MAP: Record<EnergyLevel, string> = {
  baixa: 'Baixa',
  media: 'Média',
  alta: 'Alta',
};

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function normalizeSupplementSpeech(norm: string): string {
  return norm
    .replace(/\bvitamina\s+de\b/g, 'vitamina d')
    .replace(/\bvitamina\s+ce\b/g, 'vitamina c')
    .replace(/\bvitamina\s+be\b/g, 'vitamina b')
    .replace(/\bomega\s+tres\b/g, 'omega 3');
}

const GENERIC_SUPPLEMENT_HEADS = new Set([
  'vitamina',
  'complexo',
  'capsula',
  'dose',
  'suplemento',
  'acido',
  'oleo',
  'extrato',
]);

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getSupplementAliases(supName: string): string[] {
  const full = normalizeSupplementSpeech(normalizeText(supName));
  if (!full || full.length < 2) return [];
  const aliases = [full];
  const withoutTrailingNumber = full.replace(/\s+\d+$/, '').trim();
  if (
    withoutTrailingNumber !== full &&
    withoutTrailingNumber.length >= 4 &&
    !GENERIC_SUPPLEMENT_HEADS.has(withoutTrailingNumber)
  ) {
    aliases.push(withoutTrailingNumber);
  }
  return aliases;
}

function doesSupplementMatchSpeech(supName: string, speechNorm: string): boolean {
  const aliases = getSupplementAliases(supName);
  return aliases.some((alias) => new RegExp(`\\b${escapeRegExp(alias)}\\b`).test(speechNorm));
}

function findMatchingSupplements(
  rawName: string,
  supplements: ReadonlyArray<{ id: string; name: string }>
): Array<{ id: string; name: string }> {
  const parts = rawName
    .split(/\s*(?:,|;|\/|\be\b)\s*/i)
    .map((p) => normalizeSupplementSpeech(normalizeText(p)))
    .filter((p) => p.length >= 2);

  const matched = new Map<string, { id: string; name: string }>();
  for (const part of parts) {
    for (const sup of supplements) {
      const supNorm = normalizeSupplementSpeech(normalizeText(sup.name));
      const aliases = getSupplementAliases(sup.name);
      if (
        supNorm === part ||
        supNorm.includes(part) ||
        part.includes(supNorm) ||
        aliases.some((alias) => new RegExp(`\\b${escapeRegExp(alias)}\\b`).test(part))
      ) {
        matched.set(sup.id, sup);
      }
    }
  }
  return Array.from(matched.values());
}

function isFinancialText(raw: string): boolean {
  const norm = normalizeText(raw);
  return /\b(financ\w*|dinheiro|investiment\w*|orcamento|salario|despesa\w*|gasto\w*|economiz\w*\s+r\$|juntar\s+dinheiro|guardar\s+dinheiro)\b/.test(
    norm
  );
}

function resolveGoalCategory(rawCategory: string | undefined, title: string): GoalCategory | null {
  if (rawCategory && isFinancialText(rawCategory)) return null;
  if (isFinancialText(title)) return null;

  if (rawCategory) {
    const catNorm = normalizeText(rawCategory);
    for (const allowed of GOAL_CATEGORIES) {
      if (normalizeText(allowed) === catNorm) return allowed;
    }
    if (/\b(viag\w*|lazer|passei\w*|feria\w*|descans\w*|jantar|hobby|hobbies)\b/.test(catNorm)) return 'Lazer';
    if (/\b(estud\w*|livr\w*|curs\w*|idiom\w*|aprend\w*|leitur\w*|faculdade)\b/.test(catNorm)) return 'Aprender';
    if (/\b(trabalh\w*|carreir\w*|marcenari\w*|projet\w*|negoci\w*|profission\w*)\b/.test(catNorm)) return 'Carreira';
    if (/\b(famili\w*|amig\w*|relac\w*|namor\w*|casament\w*|social)\b/.test(catNorm)) return 'Relações';
    if (/\b(saud\w*|corrid\w*|academi\w*|trein\w*|peso|sono|alimentac\w*|bem[- ]estar|esport\w*)\b/.test(catNorm)) return 'Saúde';
  }

  const titleNorm = normalizeText(title);
  if (/\b(viag\w*|lazer|passei\w*|feria\w*|descans\w*|jantar|chale|praia|serra)\b/.test(titleNorm)) return 'Lazer';
  if (/\b(estud\w*|livr\w*|ler|curs\w*|idiom\w*|ingles|espanhol|aprender|certific\w*)\b/.test(titleNorm)) return 'Aprender';
  if (/\b(trabalh\w*|carreir\w*|marcenari\w*|projet\w*|portfoli\w*|client\w*|entreg\w*)\b/.test(titleNorm)) return 'Carreira';
  if (/\b(famili\w*|amig\w*|relac\w*|encontr\w*|visitar|jantar em familia)\b/.test(titleNorm)) return 'Relações';
  if (/\b(saud\w*|correr|corrid\w*|academi\w*|trein\w*|km|sono|agua|acucar|peso|medic\w*)\b/.test(titleNorm)) return 'Saúde';

  return 'Lazer';
}

const GOAL_STOPWORDS = new Set([
  'meta',
  'metas',
  'aba',
  'secao',
  'categoria',
  'relacionada',
  'relacionado',
  'sobre',
  'com',
  'para',
  'pra',
  'uma',
  'uns',
  'umas',
  'dos',
  'das',
  'que',
  'esta',
  'estao',
  'tem',
  'mim',
  'por',
  'favor',
  'remove',
  'remova',
  'remover',
  'apaga',
  'apague',
  'apagar',
  'exclui',
  'exclua',
  'excluir',
  'tira',
  'tire',
  'tirar',
  'deleta',
  'delete',
  'deletar',
  'essa',
  'esse',
  'aquela',
  'aquele',
  'carreira',
  'saude',
  'lazer',
  'aprender',
  'relacoes',
  '2027',
  'quero',
  'voce',
  'pode',
  'meu',
  'minha',
  'nos',
  'nas',
  'num',
  'numa',
  'aqui',
  'ali',
]);

function extractGoalCategoryMention(raw: string): GoalCategory | undefined {
  const norm = normalizeText(raw);
  if (/\bcarreir\w*\b/.test(norm)) return 'Carreira';
  if (/\bsaud\w*\b/.test(norm)) return 'Saúde';
  if (/\brelac\w*\b/.test(norm)) return 'Relações';
  if (/\baprend\w*\b/.test(norm)) return 'Aprender';
  if (/\blazer\b/.test(norm)) return 'Lazer';
  return undefined;
}

function tokenizeGoalText(raw: string): string[] {
  return normalizeText(raw)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((tok) => tok.length >= 3 && !GOAL_STOPWORDS.has(tok));
}

function findMatchingGoal(
  goals: ReadonlyArray<GoalItem>,
  query: { goalId?: string; title?: string; category?: GoalCategory | string }
): GoalItem | undefined {
  if (query.goalId?.trim()) {
    const byId = goals.find((g) => g.id === query.goalId!.trim());
    if (byId) return byId;
  }

  let candidates = goals;
  if (query.category?.trim()) {
    const resolved = resolveGoalCategory(query.category, '');
    if (resolved) {
      const byCat = goals.filter((g) => g.category === resolved);
      if (byCat.length > 0) candidates = byCat;
    }
  }

  const rawTitle = query.title?.trim() ?? '';
  if (rawTitle) {
    const qNorm = normalizeText(rawTitle);
    const exactOrSub = candidates.find((g) => {
      const gNorm = normalizeText(g.title);
      return gNorm === qNorm || gNorm.includes(qNorm) || qNorm.includes(gNorm);
    });
    if (exactOrSub) return exactOrSub;

    const queryTokens = new Set(tokenizeGoalText(rawTitle));
    if (queryTokens.size > 0) {
      let bestGoal: GoalItem | undefined;
      let bestScore = 0;
      for (const goal of candidates) {
        const goalTokens = tokenizeGoalText(goal.title);
        let score = 0;
        for (const tok of goalTokens) {
          if (queryTokens.has(tok)) score += 1;
        }
        if (score > bestScore) {
          bestScore = score;
          bestGoal = goal;
        }
      }
      if (bestGoal && bestScore > 0) return bestGoal;
    }
  }

  if (query.category?.trim() && candidates.length === 1) {
    return candidates[0];
  }

  return undefined;
}

function findHabitByName(name: string, includeBuiltin = true) {
  const hNorm = normalizeText(name);
  if (!hNorm) return undefined;
  return usePlannerStore.getState().habits.find((h) => {
    if (!includeBuiltin && h.builtin) return false;
    const nNorm = normalizeText(h.name);
    const idNorm = normalizeText(h.id);
    return nNorm === hNorm || idNorm === hNorm || nNorm.includes(hNorm) || hNorm.includes(nNorm);
  });
}

function parseDaysFromText(norm: string): number[] | undefined {
  if (/\b(todos os dias|todo dia|diario|diariamente)\b/.test(norm)) {
    return undefined;
  }
  if (/\b(segunda a sexta|seg a sex|dias uteis|dia util)\b/.test(norm)) {
    return [1, 2, 3, 4, 5];
  }
  if (/\b(fim de semana|finais de semana|fds|sabado e domingo)\b/.test(norm)) {
    return [0, 6];
  }

  const days = new Set<number>();
  if (/\b(domingo|dom)\b/.test(norm)) days.add(0);
  if (/\b(segunda|segunda-feira|seg)\b/.test(norm)) days.add(1);
  if (/\b(terca|terca-feira|ter)\b/.test(norm)) days.add(2);
  if (/\b(quarta|quarta-feira|qua)\b/.test(norm)) days.add(3);
  if (/\b(quinta|quinta-feira|qui)\b/.test(norm)) days.add(4);
  if (/\b(sexta|sexta-feira|sex)\b/.test(norm)) days.add(5);
  if (/\b(sabado|sab)\b/.test(norm)) days.add(6);

  if (days.size === 0 || days.size === 7) return undefined;
  return Array.from(days).sort((a, b) => a - b);
}

function parseShiftFromText(norm: string): SupplementShift | undefined {
  if (/\b(manha|pela manha|de manha|cedo)\b/.test(norm)) return 'manha';
  if (/\b(tarde|a tarde|de tarde|almoco)\b/.test(norm)) return 'tarde';
  if (/\b(noite|a noite|de noite|antes de dormir)\b/.test(norm)) return 'noite';
  return undefined;
}

function parseClockTimeMinutes(raw?: string | null): number | null {
  if (!raw) return null;
  const norm = normalizeText(raw);
  if (/\bmeia[- ]?noite\b/.test(norm)) return 0;
  if (/\bmeio[- ]?dia\b/.test(norm)) return 720;

  const wordHours: Record<string, number> = {
    uma: 1,
    um: 1,
    duas: 2,
    dois: 2,
    tres: 3,
    quatro: 4,
    cinco: 5,
    seis: 6,
    sete: 7,
    oito: 8,
    nove: 9,
    dez: 10,
    onze: 11,
    doze: 12,
  };

  const hm = norm.match(/\b(\d{1,2})\s*(?::|h)\s*(\d{2})?\b/);
  if (hm) {
    const h = Number(hm[1]);
    const m = hm[2] ? Number(hm[2]) : 0;
    if (Number.isFinite(h) && h >= 0 && h <= 23 && Number.isFinite(m) && m >= 0 && m <= 59) {
      return h * 60 + m;
    }
  }

  const numMeia = norm.match(/\b(\d{1,2})\s+e\s+meia\b/);
  if (numMeia) {
    const h = Number(numMeia[1]);
    if (Number.isFinite(h) && h >= 0 && h <= 23) return h * 60 + 30;
  }

  const wordMeia = norm.match(
    /\b(uma|um|duas|dois|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze)\s+e\s+meia\b/
  );
  if (wordMeia) {
    return (wordHours[wordMeia[1]] ?? 0) * 60 + 30;
  }

  const wordOnly = norm.match(
    /\b(uma|um|duas|dois|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze)\s*(?:horas?)?\b/
  );
  if (wordOnly) {
    return (wordHours[wordOnly[1]] ?? 0) * 60;
  }

  const intOnly = norm.match(/\b(\d{1,2})\b/);
  if (intOnly) {
    const h = Number(intOnly[1]);
    if (Number.isFinite(h) && h >= 0 && h <= 23) return h * 60;
  }

  return null;
}

function formatMinutesHHMM(mins: number): string {
  const norm = ((Math.round(mins) % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60);
  const m = norm % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function parseTimeFromText(norm: string): string | undefined {
  const m = norm.match(/(?:as|às|horario|hora)?\s*(\d{1,2})\s*(?:h|:)\s*(\d{2})?\b/);
  if (!m) return undefined;
  const h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  if (!Number.isFinite(h) || h < 0 || h > 23 || !Number.isFinite(min) || min < 0 || min > 59) {
    return undefined;
  }
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

function cleanSupplementName(raw: string): string {
  return raw
    .replace(
      /^(?:(?:a[ií]|la|aqui)\s+)?(?:(?:o|a|os|as|um|uma)\s+)?(?:(?:dose|capsula|comprimido|scoop|colher|gota|medida)s?\s+de\s+)?/i,
      ''
    )
    .replace(/^(?:o|a|os|as|um|uma)\s+/i, '')
    .replace(
      /\s+(?:diariamente|diario|de\s+segunda\s+a\s+sexta|seg\s+a\s+sex|todos\s+os\s+dias|todo\s+dia|nos?\s+dias?\s+uteis|no\s+fim\s+de\s+semana|sabado\s+e\s+domingo|pela\s+manha|de\s+manha|a\s+tarde|de\s+tarde|a\s+noite|de\s+noite|de\s+(?:segunda|terca|quarta|quinta|sexta|sabado|domingo)|as\s+\d{1,2}(?:[h:]\d{2})?|\d{1,2}[h:]\d{2}).*$/i,
      ''
    )
    .replace(/[.,;!?]+$/g, '')
    .trim();
}

function capitalizeFirst(text: string): string {
  if (!text) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function detectMood(norm: string): MoodId | null {
  const hasMoodCue =
    /\b(humor|sentindo|me sinto|sinto|estou|to|estado)\b/.test(norm) ||
    /^(otimo|bem|normal|baixo|dificil)$/.test(norm);

  if (!hasMoodCue) return null;

  if (/\b(otimo|otima|excelente|maravilhoso|maravilhosa|incrivel|muito bem|feliz|animado|animada)\b/.test(norm)) {
    return 'otimo';
  }
  if (/\b(dificil|pesado|pesada|ruim|pessimo|pessima|estressado|estressada)\b/.test(norm)) {
    return 'dificil';
  }
  if (/\b(baixo|baixa|cansado|cansada|desanimado|desanimada|triste|meio mal)\b/.test(norm)) {
    return 'baixo';
  }
  if (/\b(normal|neutro|neutra|mais ou menos|ok)\b/.test(norm)) {
    return 'normal';
  }
  if (/\b(bem|bom|boa|tranquilo|tranquila|disposto|disposta|leve)\b/.test(norm)) {
    return 'bem';
  }

  return null;
}

/**
 * Executa ações estruturadas (vindas do Gemini JSON ou parser local) diretamente na store.
 * Mantém a Regra nº 1 (ZERO finanças) ignorando categorias inválidas.
 */
export function executeStructuredActions(actions: GeminiStructuredAction[]): string[] {
  const store = usePlannerStore.getState();
  const dateKey = store.selectedDateKey;
  const summaries: string[] = [];

  for (const act of actions) {
    if (!act || typeof act !== 'object' || typeof act.type !== 'string') continue;

    switch (act.type) {
      case 'add_supplement': {
        if (!act.name?.trim()) break;
        const shift = act.shift && ALLOWED_SHIFTS.has(act.shift) ? act.shift : undefined;
        const saved = store.addSupplementItem({
          name: act.name.trim(),
          shift,
          time: act.time,
          days: act.days,
        });
        if (saved) {
          const meta: string[] = [];
          if (saved.shift) meta.push(SHIFT_LABEL_MAP.get(saved.shift) ?? saved.shift);
          if (saved.time) meta.push(saved.time);
          const daysLbl = formatSupplementDaysLabel(saved.days);
          if (daysLbl) meta.push(daysLbl);
          summaries.push(
            `Suplemento "${saved.name}" salvo${meta.length ? ` (${meta.join(' · ')})` : ''}!`
          );
        }
        break;
      }

      case 'remove_supplement': {
        if (!act.name?.trim()) break;
        const removed = store.removeSupplementByName(act.name);
        if (removed) {
          summaries.push(`Suplemento "${act.name.trim()}" removido.`);
        }
        break;
      }

      case 'mark_supplement': {
        const targetDone = act.done !== undefined ? Boolean(act.done) : true;
        if (act.all) {
          store.markAllSupplementsForDay(dateKey, targetDone);
          summaries.push(
            targetDone
              ? 'Todos os suplementos de hoje marcados!'
              : 'Suplementos de hoje desmarcados.'
          );
          break;
        }
        const rawCandidates = [
          ...(Array.isArray(act.names) ? act.names : []),
          ...(act.name ? [act.name] : []),
        ];
        const allSupplements = usePlannerStore.getState().supplements;
        const matched = new Map<string, { id: string; name: string }>();
        for (const candidate of rawCandidates) {
          for (const item of findMatchingSupplements(candidate, allSupplements)) {
            matched.set(item.id, item);
          }
        }
        for (const found of matched.values()) {
          const already = Boolean(
            usePlannerStore.getState().dailyLogs[dateKey]?.suplementos?.[found.id]
          );
          if (already !== targetDone) {
            store.toggleSupplementForDay(dateKey, found.id);
          }
          summaries.push(
            targetDone
              ? `Suplemento "${found.name}" marcado!`
              : `Suplemento "${found.name}" desmarcado.`
          );
        }
        break;
      }

      case 'mark_supplement_shift': {
        if (!act.shift || typeof act.shift !== 'string') break;
        const shiftNorm = normalizeText(act.shift);
        if (!ALLOWED_SHIFTS.has(shiftNorm)) break;
        const shift = shiftNorm as SupplementShift;
        const targetDone = act.done !== undefined ? Boolean(act.done) : true;
        store.markSupplementsByShift(dateKey, shift, targetDone);
        const shiftLabel = (SHIFT_LABEL_MAP.get(shift) ?? shift).toLowerCase();
        summaries.push(
          targetDone
            ? `Suplementos da ${shiftLabel} marcados!`
            : `Suplementos da ${shiftLabel} desmarcados.`
        );
        break;
      }

      case 'add_task': {
        if (!act.text?.trim()) break;
        const targetDate = act.date && /^\d{4}-\d{2}-\d{2}$/.test(act.date) ? act.date : dateKey;
        const repeatWeeks = Math.max(1, Math.min(12, Number(act.repeatWeeks || 1)));
        store.addTask({
          text: act.text.trim(),
          date: targetDate,
          time: act.time?.trim() || '',
          repeatWeeks,
        });
        const info = [act.time?.trim(), act.text.trim()].filter(Boolean).join(' — ');
        summaries.push(
          repeatWeeks > 1
            ? `Tarefa adicionada (${repeatWeeks} semanas): "${info}"`
            : `Anotado na agenda: "${info}"`
        );
        break;
      }

      case 'complete_task': {
        if (!act.text?.trim()) break;
        const targetDone = act.done !== undefined ? Boolean(act.done) : true;
        const queryNorm = normalizeText(act.text);
        const allTasks = usePlannerStore.getState().tasks;
        const match =
          allTasks.find(
            (t) =>
              t.date === dateKey &&
              (normalizeText(t.text).includes(queryNorm) || queryNorm.includes(normalizeText(t.text)))
          ) ??
          allTasks.find(
            (t) =>
              normalizeText(t.text).includes(queryNorm) || queryNorm.includes(normalizeText(t.text))
          );
        if (match) {
          if (match.done !== targetDone) {
            store.toggleTask(match.id);
          }
          summaries.push(
            targetDone
              ? `Tarefa "${match.text}" concluída!`
              : `Tarefa "${match.text}" reaberta.`
          );
        }
        break;
      }

      case 'delete_task': {
        if (!act.text?.trim()) break;
        const queryNorm = normalizeText(act.text);
        const allTasks = usePlannerStore.getState().tasks;
        const match =
          allTasks.find(
            (t) =>
              t.date === dateKey &&
              (normalizeText(t.text).includes(queryNorm) || queryNorm.includes(normalizeText(t.text)))
          ) ??
          allTasks.find(
            (t) =>
              normalizeText(t.text).includes(queryNorm) || queryNorm.includes(normalizeText(t.text))
          );
        if (match) {
          store.deleteTask(match.id);
          summaries.push(`Tarefa "${match.text}" removida.`);
        }
        break;
      }

      case 'bring_task_to_today': {
        if (!act.text?.trim()) break;
        const queryNorm = normalizeText(act.text);
        const allTasks = usePlannerStore.getState().tasks;
        const match =
          allTasks.find(
            (t) =>
              !t.done &&
              t.date < dateKey &&
              (normalizeText(t.text).includes(queryNorm) || queryNorm.includes(normalizeText(t.text)))
          ) ??
          allTasks.find(
            (t) =>
              !t.done &&
              (normalizeText(t.text).includes(queryNorm) || queryNorm.includes(normalizeText(t.text)))
          );
        if (match) {
          store.bringTaskToToday(match.id);
          summaries.push(`Tarefa "${match.text}" trazida para hoje!`);
        }
        break;
      }

      case 'move_task_tomorrow': {
        if (!act.text?.trim()) break;
        const queryNorm = normalizeText(act.text);
        const allTasks = usePlannerStore.getState().tasks;
        const match =
          allTasks.find(
            (t) => !t.done && t.date === dateKey && normalizeText(t.text) === queryNorm
          ) ??
          allTasks.find(
            (t) =>
              !t.done &&
              t.date === dateKey &&
              (normalizeText(t.text).includes(queryNorm) || queryNorm.includes(normalizeText(t.text)))
          ) ??
          allTasks.find(
            (t) =>
              !t.done &&
              (normalizeText(t.text).includes(queryNorm) || queryNorm.includes(normalizeText(t.text)))
          ) ??
          allTasks.find(
            (t) =>
              normalizeText(t.text).includes(queryNorm) || queryNorm.includes(normalizeText(t.text))
          );
        if (match) {
          const tomorrowKey = toDateKey(addDays(parseDateKey(dateKey), 1));
          store.moveTaskToDate(match.id, tomorrowKey);
          summaries.push(`Tarefa "${match.text}" movida para amanhã (${tomorrowKey})!`);
        }
        break;
      }

      case 'star_task_priority': {
        if (!act.text?.trim()) break;
        const queryNorm = normalizeText(act.text);
        const allTasks = usePlannerStore.getState().tasks;
        const match =
          allTasks.find(
            (t) => !t.done && t.date === dateKey && normalizeText(t.text) === queryNorm
          ) ??
          allTasks.find(
            (t) =>
              !t.done &&
              t.date === dateKey &&
              (normalizeText(t.text).includes(queryNorm) || queryNorm.includes(normalizeText(t.text)))
          ) ??
          allTasks.find(
            (t) =>
              !t.done &&
              (normalizeText(t.text).includes(queryNorm) || queryNorm.includes(normalizeText(t.text)))
          ) ??
          allTasks.find(
            (t) =>
              normalizeText(t.text).includes(queryNorm) || queryNorm.includes(normalizeText(t.text))
          );
        if (match) {
          const forced = typeof act.priority === 'boolean' ? act.priority : undefined;
          store.toggleTaskPriority(match.id, forced);
          const updated = usePlannerStore.getState().tasks.find((t) => t.id === match.id);
          summaries.push(
            updated?.priority
              ? `Tarefa "${match.text}" marcada como prioridade!`
              : `Prioridade removida de "${match.text}".`
          );
        }
        break;
      }

      case 'add_water': {
        const liters = Number(act.liters);
        if (Number.isFinite(liters) && liters !== 0) {
          store.addWater(dateKey, liters);
          const updated = usePlannerStore.getState().dailyLogs[dateKey]?.agua ?? 0;
          summaries.push(`Água atualizada para ${updated.toFixed(2).replace('.', ',')} L`);
        }
        break;
      }

      case 'set_water': {
        const liters = Number(act.liters);
        if (Number.isFinite(liters) && liters >= 0) {
          if (liters === 0) {
            store.setWaterLiters(dateKey, 0, { withUndo: true, label: 'Água zerada.' });
            summaries.push('Água zerada (0,00 L)');
          } else {
            store.setWaterLiters(dateKey, liters);
            const updated = usePlannerStore.getState().dailyLogs[dateKey]?.agua ?? liters;
            summaries.push(`Água definida em ${updated.toFixed(2).replace('.', ',')} L`);
          }
        }
        break;
      }

      case 'set_sleep': {
        const startMins = parseClockTimeMinutes(act.startTime);
        const wakeMins = parseClockTimeMinutes(act.wakeTime);
        if (startMins !== null && wakeMins !== null) {
          store.setSleepTimes(dateKey, startMins, wakeMins);
          const updated = usePlannerStore.getState().dailyLogs[dateKey]?.sono ?? 0;
          summaries.push(
            `Sono registrado: ${formatMinutesHHMM(startMins)} às ${formatMinutesHHMM(wakeMins)} (${formatHoursHM(updated)})`
          );
          break;
        }
        const hours = Number(act.hours);
        if (Number.isFinite(hours) && hours > 0) {
          store.setSleepHours(dateKey, hours);
          const updated = usePlannerStore.getState().dailyLogs[dateKey]?.sono ?? hours;
          summaries.push(`Sono registrado: ${formatHoursHM(updated)}`);
        }
        break;
      }

      case 'set_workout': {
        const targetDate = act.date && /^\d{4}-\d{2}-\d{2}$/.test(act.date) ? act.date : dateKey;
        store.setWorkout(targetDate, Boolean(act.done));
        summaries.push(act.done ? 'Treino marcado!' : 'Treino desmarcado.');
        break;
      }

      case 'set_nosugar': {
        if (act.status === 'ok') {
          store.setNoSugarOk(dateKey);
          summaries.push('Dia marcado como sem açúcar!');
        } else if (act.status === 'broke') {
          store.markNoSugarBroke(dateKey);
          summaries.push('Registro de açúcar marcado.');
        }
        break;
      }

      case 'add_reading': {
        const pages = Number(act.pages);
        if (Number.isFinite(pages) && pages !== 0) {
          store.addReading(dateKey, pages);
          const updated = usePlannerStore.getState().dailyLogs[dateKey]?.leitura ?? 0;
          summaries.push(`Leitura: ${updated} páginas`);
        }
        break;
      }

      case 'set_reading': {
        const pages = Number(act.pages);
        if (Number.isFinite(pages) && pages >= 0) {
          const currentPages = Number(usePlannerStore.getState().dailyLogs[dateKey]?.leitura ?? 0);
          const delta = Math.round(pages) - currentPages;
          store.addReading(dateKey, delta);
          const updated = usePlannerStore.getState().dailyLogs[dateKey]?.leitura ?? 0;
          summaries.push(`Leitura definida em ${updated} páginas`);
        }
        break;
      }

      case 'set_mood': {
        if (act.mood === null) {
          store.setMood(dateKey, null);
          summaries.push('Humor limpo.');
        } else if (ALLOWED_MOODS.has(act.mood)) {
          store.setMood(dateKey, act.mood);
          const moodLabel = MOODS.find((m) => m.id === act.mood)?.label ?? act.mood;
          summaries.push(`Humor registrado: ${moodLabel}`);
        }
        break;
      }

      case 'set_energy': {
        if (act.energy === null) {
          store.setEnergy(dateKey, null);
          summaries.push('Energia limpa.');
        } else if (typeof act.energy === 'string') {
          const energyNorm = normalizeText(act.energy);
          if (ALLOWED_ENERGIES.has(energyNorm)) {
            const energy = energyNorm as EnergyLevel;
            store.setEnergy(dateKey, energy);
            summaries.push(`Energia registrada: ${ENERGY_LABEL_MAP[energy]}`);
          }
        }
        break;
      }

      case 'toggle_minimal_mode': {
        const forced = typeof act.enabled === 'boolean' ? act.enabled : undefined;
        store.toggleMinimalMode(dateKey, forced);
        const enabledNow = Boolean(usePlannerStore.getState().dailyLogs[dateKey]?.minimalMode);
        summaries.push(
          enabledNow
            ? 'Dia leve ativado (metas reduzidas).'
            : 'Dia leve desativado (metas normais).'
        );
        break;
      }

      case 'add_custom_habit': {
        if (!act.name?.trim()) break;
        store.addCustomHabit({
          name: act.name.trim(),
          target: Math.max(1, Number(act.target || 1)),
          unit: (act.unit ?? '').trim(),
        });
        summaries.push(`Hábito "${act.name.trim()}" criado!`);
        break;
      }

      case 'remove_custom_habit': {
        if (!act.name?.trim()) break;
        const habit = findHabitByName(act.name, false);
        if (habit) {
          store.removeCustomHabit(habit.id);
          summaries.push(`Hábito "${habit.name}" removido.`);
        }
        break;
      }

      case 'toggle_custom_habit': {
        if (!act.name?.trim()) break;
        const habit = findHabitByName(act.name, false);
        if (habit) {
          if (habit.type === 'number' && typeof act.delta === 'number' && Number.isFinite(act.delta)) {
            store.adjustCustomHabitNumber(dateKey, habit.id, act.delta);
            const val = Number(usePlannerStore.getState().dailyLogs[dateKey]?.[habit.id] ?? 0);
            summaries.push(
              `Hábito "${habit.name}": ${val}${habit.unit ? ` ${habit.unit}` : ''}`
            );
          } else {
            store.toggleCustomHabit(dateKey, habit.id);
            const done = Boolean(usePlannerStore.getState().dailyLogs[dateKey]?.[habit.id]);
            summaries.push(
              done ? `Hábito "${habit.name}" marcado!` : `Hábito "${habit.name}" desmarcado.`
            );
          }
        }
        break;
      }

      case 'toggle_habit_active': {
        if (!act.name?.trim()) break;
        const habit = findHabitByName(act.name, true);
        if (habit) {
          if (act.active === undefined || habit.active !== Boolean(act.active)) {
            store.toggleHabitActive(habit.id);
          }
          const isActive =
            usePlannerStore.getState().habits.find((h) => h.id === habit.id)?.active ?? habit.active;
          summaries.push(
            isActive ? `Hábito "${habit.name}" ativado!` : `Hábito "${habit.name}" desativado.`
          );
        }
        break;
      }

      case 'set_habit_target': {
        if (!act.name?.trim()) break;
        const target = Number(act.target);
        if (!Number.isFinite(target) || target <= 0) break;
        const habit = findHabitByName(act.name, true);
        if (habit) {
          store.adjustHabitTarget(habit.id, target - habit.target);
          const updated = usePlannerStore.getState().habits.find((h) => h.id === habit.id);
          summaries.push(
            `Meta de "${habit.name}" ajustada para ${updated?.target ?? target}${
              habit.unit ? ` ${habit.unit}` : ''
            }`
          );
        }
        break;
      }

      case 'add_goal': {
        if (!act.title?.trim()) break;
        const resolvedCategory = resolveGoalCategory(act.category, act.title);
        if (!resolvedCategory) break;
        const isQty = typeof act.target === 'number' && act.target > 0 && !(act.steps?.length);
        store.addGoal({
          title: act.title.trim(),
          category: resolvedCategory,
          type: isQty ? 'quantity' : 'steps',
          steps: act.steps,
          target: act.target,
          unit: act.unit,
        });
        summaries.push(`Meta "${act.title.trim()}" adicionada em ${resolvedCategory}!`);
        break;
      }

      case 'update_goal': {
        const goal = findMatchingGoal(usePlannerStore.getState().goals, {
          goalId: act.goalId,
          title: act.goalTitle,
        });
        if (!goal) break;
        const patch: { title?: string; category?: GoalCategory; target?: number; unit?: string } = {};
        if (act.title?.trim()) {
          if (isFinancialText(act.title)) break;
          patch.title = act.title.trim();
        }
        if (act.category?.trim()) {
          const resolved = resolveGoalCategory(act.category, patch.title ?? goal.title);
          if (!resolved) break;
          patch.category = resolved;
        }
        if (goal.type === 'quantity') {
          if (typeof act.target === 'number' && Number.isFinite(act.target) && act.target > 0) {
            patch.target = Math.max(1, Math.round(act.target));
          }
          if (typeof act.unit === 'string') {
            patch.unit = act.unit.trim();
          }
        }
        if (Object.keys(patch).length > 0) {
          store.updateGoal(goal.id, patch);
          const updated = usePlannerStore.getState().goals.find((g) => g.id === goal.id);
          const meta =
            updated?.type === 'quantity'
              ? ` (${updated.current ?? 0}/${updated.target ?? 1}${updated.unit ? ` ${updated.unit}` : ''})`
              : '';
          summaries.push(`Meta "${updated?.title ?? goal.title}" atualizada${meta}!`);
        }
        break;
      }

      case 'delete_goal': {
        const goal = findMatchingGoal(usePlannerStore.getState().goals, {
          goalId: act.goalId,
          title: act.title,
          category: act.category,
        });
        if (goal) {
          store.deleteGoal(goal.id);
          summaries.push(`Meta "${goal.title}" removida (${goal.category}).`);
        }
        break;
      }

      case 'add_goal_step': {
        if (!act.stepText?.trim()) break;
        const goal = findMatchingGoal(usePlannerStore.getState().goals, {
          goalId: act.goalId,
          title: act.goalTitle,
        });
        if (goal) {
          store.addGoalStep(goal.id, act.stepText.trim(), act.dueDate);
          summaries.push(`Passo "${act.stepText.trim()}" adicionado em "${goal.title}"!`);
        }
        break;
      }

      case 'edit_goal_step': {
        if (!act.stepText?.trim() || !act.newText?.trim()) break;
        const stepNorm = normalizeText(act.stepText);
        const stepTokens = new Set(tokenizeGoalText(act.stepText));
        const allGoals = usePlannerStore.getState().goals;
        const matchedGoal =
          act.goalId || act.goalTitle
            ? findMatchingGoal(allGoals, { goalId: act.goalId, title: act.goalTitle })
            : undefined;
        const candidateGoals = matchedGoal ? [matchedGoal] : allGoals;
        for (const goal of candidateGoals) {
          const step =
            goal.steps.find((s) => {
              const sNorm = normalizeText(s.text);
              return sNorm === stepNorm || sNorm.includes(stepNorm) || stepNorm.includes(sNorm);
            }) ??
            goal.steps.find((s) =>
              tokenizeGoalText(s.text).some((tok) => stepTokens.has(tok))
            );
          if (step) {
            store.updateGoalStep(goal.id, step.id, act.newText.trim(), act.dueDate);
            summaries.push(`Passo atualizado para "${act.newText.trim()}" em "${goal.title}"!`);
            break;
          }
        }
        break;
      }

      case 'delete_goal_step': {
        if (!act.stepText?.trim()) break;
        const stepNorm = normalizeText(act.stepText);
        const stepTokens = new Set(tokenizeGoalText(act.stepText));
        const allGoals = usePlannerStore.getState().goals;
        const matchedGoal =
          act.goalId || act.goalTitle
            ? findMatchingGoal(allGoals, { goalId: act.goalId, title: act.goalTitle })
            : undefined;
        const candidateGoals = matchedGoal ? [matchedGoal] : allGoals;
        for (const goal of candidateGoals) {
          const step =
            goal.steps.find((s) => {
              const sNorm = normalizeText(s.text);
              return sNorm === stepNorm || sNorm.includes(stepNorm) || stepNorm.includes(sNorm);
            }) ??
            goal.steps.find((s) =>
              tokenizeGoalText(s.text).some((tok) => stepTokens.has(tok))
            );
          if (step) {
            store.deleteGoalStep(goal.id, step.id);
            summaries.push(`Passo "${step.text}" removido de "${goal.title}".`);
            break;
          }
        }
        break;
      }

      case 'complete_goal_step': {
        if (!act.stepText?.trim()) break;
        const targetDone = act.done !== undefined ? Boolean(act.done) : true;
        const stepNorm = normalizeText(act.stepText);
        const allGoals = usePlannerStore.getState().goals;
        const matchedGoal =
          act.goalId || act.goalTitle
            ? findMatchingGoal(allGoals, { goalId: act.goalId, title: act.goalTitle })
            : undefined;
        const candidateGoals = matchedGoal ? [matchedGoal] : allGoals;
        for (const goal of candidateGoals) {
          const step = goal.steps.find(
            (s) => normalizeText(s.text).includes(stepNorm) || stepNorm.includes(normalizeText(s.text))
          );
          if (step) {
            if (step.done !== targetDone) {
              store.toggleGoalStep(goal.id, step.id);
            }
            summaries.push(
              targetDone
                ? `Passo "${step.text}" concluído em "${goal.title}"!`
                : `Passo "${step.text}" reaberto em "${goal.title}".`
            );
            break;
          }
        }
        break;
      }

      case 'adjust_goal_quantity': {
        const delta = Number(act.delta);
        if (!Number.isFinite(delta) || delta === 0) break;
        const qtyGoals = usePlannerStore.getState().goals.filter((g) => g.type === 'quantity');
        const goal = findMatchingGoal(qtyGoals, {
          goalId: act.goalId,
          title: act.goalTitle,
        });
        if (goal) {
          store.adjustGoalQuantity(goal.id, delta);
          const updated = usePlannerStore.getState().goals.find((g) => g.id === goal.id);
          summaries.push(
            `Meta "${goal.title}": ${updated?.current ?? 0}/${updated?.target ?? 1}${
              updated?.unit ? ` ${updated.unit}` : ''
            }`
          );
        }
        break;
      }

      case 'create_screen': {
        if (!act.name?.trim() || isFinancialText(act.name)) break;
        const screenType = act.screenType === 'notes' ? 'notes' : 'checklist';
        const blockTitle =
          act.blockTitle?.trim() || (screenType === 'notes' ? 'Anotações' : 'Itens');
        const createdId = store.createCustomScreen({
          name: act.name.trim(),
          type: screenType,
          blockTitle,
        });
        if (createdId) {
          summaries.push(
            `Tela "${act.name.trim()}" (${screenType === 'notes' ? 'notas' : 'checklist'}) criada!`
          );
        }
        break;
      }

      case 'rename_screen': {
        if (!act.screenName?.trim() || !act.newName?.trim() || isFinancialText(act.newName)) break;
        const scrNorm = normalizeText(act.screenName);
        const screen = usePlannerStore
          .getState()
          .customScreens.find((s) => normalizeText(s.name).includes(scrNorm));
        if (screen) {
          store.updateCustomScreen(screen.id, { name: act.newName.trim() });
          summaries.push(`Tela "${screen.name}" renomeada para "${act.newName.trim()}".`);
        }
        break;
      }

      case 'delete_screen': {
        if (!act.screenName?.trim()) break;
        const scrNorm = normalizeText(act.screenName);
        const screen = usePlannerStore
          .getState()
          .customScreens.find((s) => normalizeText(s.name).includes(scrNorm));
        if (screen) {
          store.deleteCustomScreen(screen.id);
          summaries.push(`Tela "${screen.name}" removida.`);
        }
        break;
      }

      case 'add_checklist_item': {
        if (!act.text?.trim() || !act.screenName?.trim()) break;
        const scrNorm = normalizeText(act.screenName);
        const screen = usePlannerStore.getState().customScreens.find(
          (s) => s.type === 'checklist' && normalizeText(s.name).includes(scrNorm)
        );
        if (screen) {
          const blockId = screen.blocks[0]?.id;
          if (blockId) {
            store.addChecklistItem(screen.id, blockId, act.text.trim());
            summaries.push(`"${act.text.trim()}" adicionado em ${screen.name}!`);
          }
        }
        break;
      }

      case 'toggle_checklist_item': {
        if (!act.text?.trim() || !act.screenName?.trim()) break;
        const scrNorm = normalizeText(act.screenName);
        const itemNorm = normalizeText(act.text);
        const screen = usePlannerStore.getState().customScreens.find(
          (s) => s.type === 'checklist' && normalizeText(s.name).includes(scrNorm)
        );
        if (screen) {
          for (const block of screen.blocks) {
            const item = (block.items ?? []).find(
              (it) =>
                normalizeText(it.text).includes(itemNorm) || itemNorm.includes(normalizeText(it.text))
            );
            if (item) {
              store.toggleChecklistItem(screen.id, block.id, item.id);
              summaries.push(
                !item.done
                  ? `"${item.text}" marcado em ${screen.name}!`
                  : `"${item.text}" desmarcado em ${screen.name}.`
              );
              break;
            }
          }
        }
        break;
      }

      case 'delete_checklist_item': {
        if (!act.text?.trim() || !act.screenName?.trim()) break;
        const scrNorm = normalizeText(act.screenName);
        const itemNorm = normalizeText(act.text);
        const screen = usePlannerStore.getState().customScreens.find(
          (s) => s.type === 'checklist' && normalizeText(s.name).includes(scrNorm)
        );
        if (screen) {
          for (const block of screen.blocks) {
            const item = (block.items ?? []).find(
              (it) =>
                normalizeText(it.text).includes(itemNorm) || itemNorm.includes(normalizeText(it.text))
            );
            if (item) {
              store.deleteChecklistItem(screen.id, block.id, item.id);
              summaries.push(`"${item.text}" removido de ${screen.name}.`);
              break;
            }
          }
        }
        break;
      }

      case 'clear_completed_checklist': {
        if (!act.screenName?.trim()) break;
        const scrNorm = normalizeText(act.screenName);
        const screen = usePlannerStore.getState().customScreens.find(
          (s) => s.type === 'checklist' && normalizeText(s.name).includes(scrNorm)
        );
        if (screen) {
          for (const block of screen.blocks) {
            store.clearCompletedChecklistItems(screen.id, block.id);
          }
          summaries.push(`Itens concluídos limpos em ${screen.name}!`);
        }
        break;
      }

      case 'append_note': {
        if (!act.text?.trim() || !act.screenName?.trim()) break;
        const scrNorm = normalizeText(act.screenName);
        const screen = usePlannerStore.getState().customScreens.find(
          (s) => s.type === 'notes' && normalizeText(s.name).includes(scrNorm)
        );
        if (screen) {
          const targetBlock = act.blockTitle?.trim()
            ? screen.blocks.find((b) =>
                normalizeText(b.title).includes(normalizeText(act.blockTitle!))
              ) ?? screen.blocks[0]
            : screen.blocks[0];
          if (targetBlock) {
            const prev = (targetBlock.content ?? '').trim();
            const nextContent = prev ? `${prev}\n${act.text.trim()}` : act.text.trim();
            store.updateNoteBlockContent(screen.id, targetBlock.id, nextContent);
            summaries.push(`Nota salva em "${screen.name}"!`);
          }
        }
        break;
      }

      case 'set_note': {
        if (!act.screenName?.trim()) break;
        const scrNorm = normalizeText(act.screenName);
        const screen = usePlannerStore.getState().customScreens.find(
          (s) => s.type === 'notes' && normalizeText(s.name).includes(scrNorm)
        );
        if (screen) {
          const targetBlock = act.blockTitle?.trim()
            ? screen.blocks.find((b) =>
                normalizeText(b.title).includes(normalizeText(act.blockTitle!))
              ) ?? screen.blocks[0]
            : screen.blocks[0];
          if (targetBlock) {
            store.updateNoteBlockContent(screen.id, targetBlock.id, act.text ?? '');
            summaries.push(`Nota atualizada em "${screen.name}"!`);
          }
        }
        break;
      }

      case 'update_review': {
        const monthKey =
          act.monthKey && /^\d{4}-\d{2}$/.test(act.monthKey)
            ? act.monthKey
            : dateKey.slice(0, 7);
        const validFields = new Set(['good', 'hard', 'next']);
        const existing = usePlannerStore.getState().reviews[monthKey] ?? {
          good: '',
          hard: '',
          next: '',
          rating: null,
        };
        const cleanText = act.text?.trim() ?? '';
        const patch: { good?: string; hard?: string; next?: string; rating?: number } = {};
        if (act.field && validFields.has(act.field) && cleanText) {
          const prevText = existing[act.field]?.trim() ?? '';
          patch[act.field] = prevText ? `${prevText}\n${cleanText}` : cleanText;
        }
        if (typeof act.rating === 'number' && Number.isFinite(act.rating)) {
          patch.rating = Math.max(1, Math.min(10, Math.round(act.rating)));
        }
        if (Object.keys(patch).length > 0) {
          store.updateReview(monthKey, patch);
          const fieldLabels: Record<'good' | 'hard' | 'next', string> = {
            good: 'o que foi bom',
            hard: 'o que pesou',
            next: 'foco do próximo mês',
          };
          const desc =
            act.field && validFields.has(act.field) && cleanText
              ? fieldLabels[act.field]
              : `nota ${patch.rating}/10`;
          summaries.push(`Revisão de ${monthKey} atualizada (${desc})!`);
        }
        break;
      }

      case 'set_theme': {
        if (act.palette && ALLOWED_PALETTES.has(act.palette)) {
          if (act.palette === 'vibrante' && !act.tone) {
            store.updateSettings({ palette: 'vibrante', tone: 'claro', autoDark: false });
          } else {
            store.updateSettings({ palette: act.palette });
          }
          const pName = PALETTES.find((p) => p.id === act.palette)?.name ?? act.palette;
          summaries.push(`Cor alterada para ${pName}`);
        }
        if (act.tone === 'escuro' || act.tone === 'claro') {
          store.updateSettings({ tone: act.tone, autoDark: false });
          summaries.push(act.tone === 'escuro' ? 'Modo escuro ativado' : 'Modo claro ativado');
        }
        if (typeof act.autoDark === 'boolean') {
          store.updateSettings({ autoDark: act.autoDark });
          summaries.push(
            act.autoDark ? 'Escurece à noite ativado' : 'Escurece à noite desativado'
          );
        }
        if (act.style === 'vidro' || act.style === 'solido') {
          store.updateSettings({ style: act.style });
          summaries.push(
            act.style === 'vidro' ? 'Superfície Vidro ativada' : 'Superfície Sólido ativada'
          );
        }
        if (act.userName?.trim()) {
          store.updateSettings({ name: act.userName.trim() });
          summaries.push(`Nome atualizado para ${act.userName.trim()}`);
        }
        break;
      }

      case 'navigate_tab': {
        if (!act.tab?.trim() || isFinancialText(act.tab)) break;
        const tabNorm = normalizeText(act.tab);
        const builtinMap: Record<string, string> = {
          hoje: 'hoje',
          today: 'hoje',
          metas: 'metas',
          'metas 2027': 'metas',
          goals: 'metas',
          semana: 'semana',
          week: 'semana',
          mes: 'mes',
          month: 'mes',
          revisao: 'revisao',
          'revisao do mes': 'revisao',
          review: 'revisao',
          ajustes: 'ajustes',
          'do seu jeito': 'ajustes',
          configuracoes: 'ajustes',
          settings: 'ajustes',
        };
        const builtinId = builtinMap[tabNorm];
        if (builtinId) {
          store.setActiveTab(builtinId);
          summaries.push(`Aba aberta: ${act.tab.trim()}`);
          break;
        }
        const customScreen = usePlannerStore
          .getState()
          .customScreens.find((s) => normalizeText(s.name).includes(tabNorm));
        if (customScreen) {
          store.setActiveTab(customScreen.id);
          summaries.push(`Tela aberta: ${customScreen.name}`);
        }
        break;
      }

      case 'set_date': {
        if (!act.date?.trim()) break;
        const dNorm = normalizeText(act.date);
        if (dNorm === 'today' || dNorm === 'hoje') {
          store.goToToday();
          summaries.push('Data voltou para hoje.');
        } else if (/^\d{4}-\d{2}-\d{2}$/.test(act.date.trim())) {
          store.setSelectedDateKey(act.date.trim());
          summaries.push(`Data alterada para ${act.date.trim()}.`);
        }
        break;
      }
    }
  }

  return summaries;
}

/**
 * Interpretador local PT-BR 100% offline.
 * Executa ações diretamente na usePlannerStore e retorna resumo das mudanças.
 */
export function handleLocalCommand(raw: string): LocalCommandResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      reply:
        'Digite ou fale um pedido como "Adicione suplemento Ômega 3 de segunda a sexta pela manhã", "Bebi 500ml de água", "Treinei hoje" ou "Marque 19h corrida leve".',
      actions: [],
    };
  }

  const norm = normalizeText(trimmed);
  const speechNorm = normalizeSupplementSpeech(norm);
  const store = usePlannerStore.getState();
  const dateKey = store.selectedDateKey;
  const actions: string[] = [];

  const mentionsRegisteredSupplement = store.supplements.some((sup) =>
    doesSupplementMatchSpeech(sup.name, speechNorm)
  );
  const mentionsMetaOrHabit =
    /\b(suplemento\w*|tomad[ao]s?|meta\w*|treino|treinei|agua|sem\s+acucar|energia|bateria|dia\s+leve|modo\s+leve|modo\s+minimo)\b/.test(
      speechNorm
    ) || mentionsRegisteredSupplement;

  const isExplicitTaskCommand =
    !mentionsMetaOrHabit &&
    /^(marque|marcar|agende|agendar|anote|anotar|lembre(?:-me)?(?:\s+de)?|lembrar(?:\s+de)?)\s+/i.test(
      norm
    );

  // Perguntas abertas/conversacionais puras não devem disparar leitura/água/sono/agenda no modo offline
  const looksLikePureConversation = isConversationalQuery(trimmed, norm);

  // 0. Briefing da manhã & Análise de padrões/insights (100% leitura offline)
  if (/\b(briefing|resumo\s+do\s+dia|plano\s+do\s+dia|como\s+esta\s+(?:o\s+)?meu\s+dia)\b/.test(norm)) {
    const briefing = buildMorningBriefing(
      {
        settings: store.settings,
        dailyLogs: store.dailyLogs,
        tasks: store.tasks,
        habits: store.habits,
        goals: store.goals,
      },
      dateKey
    );
    return { reply: formatMorningBriefingText(briefing), actions: [] };
  }

  if (
    /\b(analis\w*[\s\S]*padro\w*|analis\w*[\s\S]*semana|analis\w*[\s\S]*mes|padroes\s+de\s+sono|insights?)\b/.test(
      norm
    )
  ) {
    const insights = analyzeBodyMindPatterns(
      {
        dailyLogs: store.dailyLogs,
        tasks: store.tasks,
        habits: store.habits,
        goals: store.goals,
      },
      dateKey,
      30
    );
    return { reply: formatInsightsSummaryText(insights), actions: [] };
  }

  // 0.1 Mover tarefa para amanhã ("mover/passar/adiar <texto> para amanhã")
  const moveTomorrowMatch =
    !looksLikePureConversation &&
    trimmed.match(
      /\b(?:mov(?:a|e|er)|pass(?:a|e|ar)|adi(?:a|e|ar))\s+(?:a\s+tarefa\s+)?(.+?)\s+(?:para|pra)\s+amanh[aã][.,;!?]*$/i
    );
  if (moveTomorrowMatch) {
    const taskText = moveTomorrowMatch[1].replace(/^["'“”]|["'“”]$/g, '').trim();
    if (taskText.length >= 2) {
      const done = executeStructuredActions([{ type: 'move_task_tomorrow', text: taskText }]);
      if (done.length) return { reply: done.join(' • '), actions: done };
      return {
        reply: `Não encontrei nenhuma tarefa correspondente a "${taskText}" para mover para amanhã.`,
        actions: [],
      };
    }
  }

  // 0A. Adicionar ou remover suplemento ("adicione o suplemento X", "em suplementos, adicione X", "adicione aí nos meus suplementos uma dose de whey diariamente")
  const addSupMatch =
    trimmed.match(
      /(?:adicion[ae]|coloc[ae]|cadastr[ae]|cri[ae]|inclui[ra]?)\s+(?:a[ií]\s+)?(?:o\s+|a\s+)?suplemento\s+(.+)/i
    ) ??
    trimmed.match(
      /(?:adicion[ae]|coloc[ae]|cadastr[ae]|cri[ae]|inclui[ra]?)\s+(?:a[ií]\s+)?(?:nos?|em)\s+(?:meus\s+)?suplementos?\s*,?\s*(.+)/i
    ) ??
    trimmed.match(
      /em\s+suplementos?\s*,?\s*(?:adicion[ae]|coloc[ae]|cadastr[ae]|cri[ae]|inclui[ra]?)\s+(?:a[ií]\s+)?(?:o\s+|a\s+)?(.+)/i
    );
  if (addSupMatch) {
    const rawRest = addSupMatch[1];
    const cleanName = cleanSupplementName(rawRest);
    const shift = parseShiftFromText(norm);
    const time = parseTimeFromText(norm);
    const days = parseDaysFromText(norm);

    if (cleanName.length >= 2) {
      const done = executeStructuredActions([
        {
          type: 'add_supplement',
          name: capitalizeFirst(cleanName),
          shift,
          time,
          days,
        },
      ]);
      if (done.length) return { reply: done.join(' • '), actions: done };
    }
  }

  // 0A2. Adicionar nova meta em Metas 2027 ("em metas, adicione a meta de uma viagem internacional")
  const addGoalMatch =
    trimmed.match(
      /(?:em\s+metas?\s*,?\s*)?(?:adicion[ae]|cri[ae]|coloc[ae]|cadastr[ae]|inclui[ra]?)\s+(?:a\s+|uma\s+)?(?:nova\s+)?meta\s+(?:de\s+|para\s+)?(.+)/i
    ) ??
    trimmed.match(
      /em\s+metas?\s*,?\s*(?:adicion[ae]|cri[ae]|coloc[ae]|cadastr[ae]|inclui[ra]?)\s+(.+)/i
    ) ??
    trimmed.match(/^nova\s+meta\s*:?\s+(.+)/i);

  if (addGoalMatch) {
    const cleanTitle = addGoalMatch[1]
      .replace(/^(?:de\s+|para\s+|a\s+|o\s+|uma\s+|um\s+)/i, '')
      .replace(/[.,;!?]+$/g, '')
      .trim();

    if (cleanTitle.length >= 2) {
      const category = resolveGoalCategory(undefined, cleanTitle);
      if (!category) {
        return {
          reply: 'O Planner 2027 não inclui metas financeiras. Posso adicionar em Saúde, Carreira, Relações, Aprender ou Lazer!',
          actions: [],
        };
      }
      const done = executeStructuredActions([
        {
          type: 'add_goal',
          title: capitalizeFirst(cleanTitle),
          category,
        },
      ]);
      if (done.length) return { reply: done.join(' • '), actions: done };
    }
  }

  // 0A3. Excluir um passo específico dentro de uma meta (antes da exclusão da meta inteira!)
  const isStepDeleteIntent =
    !/\b(como\s+|por\s+que|o\s+que|me\s+explique|me\s+fale)\b/.test(norm) &&
    /\b(?:remov[ae](?:r)?|apag[ae](?:r)?|exclu[ia](?:r)?|tir[ae](?:r)?|delet[ae](?:r)?)\s+(?:o\s+|esse\s+|este\s+|aquele\s+)?passo\b/i.test(
      norm
    );
  if (isStepDeleteIntent) {
    const stepFromQuotes = trimmed.match(
      /passo\s+["'“”]([^"'“”]+)["'“”](?:\s+(?:da|na|de)\s+meta\s+["'“”]?([^"'“”]+)["'“”]?)?/i
    );
    const stepFromPlain = trimmed.match(
      /passo\s+(.+?)\s+(?:da|na|de)\s+meta\s+(.+?)(?:[.,;!?]+)?$/i
    );
    const stepOnly = trimmed.match(/passo\s+(.+?)(?:[.,;!?]+)?$/i);
    const stepText = (stepFromQuotes?.[1] ?? stepFromPlain?.[1] ?? stepOnly?.[1] ?? '')
      .replace(/^["'“”]|["'“”]$/g, '')
      .trim();
    const goalTitle =
      (stepFromQuotes?.[2] ?? stepFromPlain?.[2] ?? '')
        .replace(/^["'“”]|["'“”]$/g, '')
        .trim() || undefined;
    if (stepText.length >= 2) {
      const done = executeStructuredActions([
        {
          type: 'delete_goal_step',
          goalTitle,
          stepText,
        },
      ]);
      if (done.length) {
        return {
          reply: `${done.join(' • ')} (Você pode clicar em Desfazer se quiser restaurar.)`,
          actions: done,
        };
      }
    }
  }

  // 0A4. Remover meta em Metas 2027 ("remove a meta da aba carreira relacionada a projetos")
  const isGoalDeleteIntent =
    !isStepDeleteIntent &&
    !/\b(como\s+|por\s+que|o\s+que|me\s+explique|me\s+fale)\b/.test(norm) &&
    (/(?:remov[ae](?:r)?|apag[ae](?:r)?|exclu[ia](?:r)?|tir[ae](?:r)?|delet[ae](?:r)?)\s+(?:a\s+|essa\s+|aquela\s+|esta\s+)?meta\b/i.test(
      norm
    ) ||
      /\bmeta\b[\s\S]*\b(?:remov[ae](?:r)?|apag[ae](?:r)?|exclu[ia](?:r)?|delet[ae](?:r)?)\b/i.test(
        norm
      ));
  if (isGoalDeleteIntent) {
    const category = extractGoalCategoryMention(trimmed);
    const done = executeStructuredActions([
      {
        type: 'delete_goal',
        title: trimmed,
        category,
      },
    ]);
    if (done.length) return { reply: `${done.join(' • ')} (Você pode clicar em Desfazer se quiser restaurar.)`, actions: done };
  }

  const removeSupMatch = trimmed.match(
    /(?:remov[ae]|apag[ae]|exclu[ia]|tir[ae])\s+(?:o\s+|a\s+)?suplemento\s+(.+)/i
  );
  if (removeSupMatch) {
    const name = removeSupMatch[1].replace(/[.,;!?]+$/g, '').trim();
    const done = executeStructuredActions([{ type: 'remove_supplement', name }]);
    if (done.length) return { reply: done.join(' • '), actions: done };
  }

  // 0B. Adicionar item em tela de checklist customizada ("Adicione café na lista Compras")
  const listMatch = trimmed.match(
    /(?:adicion[ae]|coloc[ae])\s+(.+?)\s+(?:na|no)\s+(?:lista|tela)\s+(.+)/i
  );
  if (listMatch) {
    const itemText = listMatch[1].trim();
    const screenName = listMatch[2].replace(/[.,;!?]+$/g, '').trim();
    const done = executeStructuredActions([
      { type: 'add_checklist_item', screenName, text: itemText },
    ]);
    if (done.length) return { reply: done.join(' • '), actions: done };
  }

  // 0C. Adicionar hábito personalizado ("Crie o hábito alongamento")
  const habitMatch = trimmed.match(
    /(?:cri[ae]|adicion[ae])\s+(?:o\s+|um\s+)?habito\s+(.+)/i
  );
  if (habitMatch) {
    const name = habitMatch[1].replace(/[.,;!?]+$/g, '').trim();
    if (name.length >= 2) {
      const done = executeStructuredActions([
        { type: 'add_custom_habit', name: capitalizeFirst(name), target: 1, unit: '' },
      ]);
      if (done.length) return { reply: done.join(' • '), actions: done };
    }
  }

  // 0D. Marcar suplementos tomados (suporta turno, múltiplos e nome-base, ex: "creatina e meu ômega")
  let matchedSupplement = false;
  if (!isExplicitTaskCommand && !looksLikePureConversation) {
    const shiftTakenMatch = speechNorm.match(
      /\btomei\s+(?:todos\s+)?(?:os\s+)?(?:suplementos?\s+)?da\s+(manha|tarde|noite)\b/
    );
    if (shiftTakenMatch) {
      const shift = shiftTakenMatch[1] as SupplementShift;
      store.markSupplementsByShift(dateKey, shift, true);
      const shiftLabel = (SHIFT_LABEL_MAP.get(shift) ?? shift).toLowerCase();
      actions.push(`Suplementos da ${shiftLabel} marcados!`);
      matchedSupplement = true;
    } else if (/\btodos\s+(?:os\s+)?suplementos\b/.test(speechNorm)) {
      store.markAllSupplementsForDay(dateKey, true);
      actions.push('Todos os suplementos de hoje marcados!');
      matchedSupplement = true;
    } else {
      const matchedItems = store.supplements.filter((sup) =>
        doesSupplementMatchSpeech(sup.name, speechNorm)
      );
      if (matchedItems.length > 0) {
        for (const sup of matchedItems) {
          const already = Boolean(usePlannerStore.getState().dailyLogs[dateKey]?.suplementos?.[sup.id]);
          if (!already) {
            store.toggleSupplementForDay(dateKey, sup.id);
          }
          actions.push(`Suplemento "${sup.name}" marcado!`);
        }
        matchedSupplement = true;
      }
    }
  }

  // 0E. Desafio Sem açúcar
  if (!isExplicitTaskCommand && !looksLikePureConversation && /\bsem\s+acucar\b/.test(norm)) {
    store.setNoSugarOk(dateKey);
    actions.push('Dia marcado como sem açúcar!');
  } else if (!isExplicitTaskCommand && !looksLikePureConversation && /\bcomi\s+acucar\b/.test(norm)) {
    store.markNoSugarBroke(dateKey);
    actions.push('Registro de açúcar marcado.');
  }

  // 1. Água (reset, preencher meta, definir valor absoluto, subtrair ou somar — inclusive em frases compostas com suplementos)
  const isWaterSubject = /\b(agua|copos?|hidrat\w*)\b/.test(norm);
  const isInformationalQuestion =
    /\b(como\s+|por\s+que|o\s+que|me\s+explique|me\s+fale)\b/.test(norm);
  const isWaterReset =
    !isExplicitTaskCommand &&
    !isInformationalQuestion &&
    isWaterSubject &&
    (/\b(zer[ae](?:r)?|reset[ae](?:r)?|limp[ae](?:r)?|esvazi[ae](?:r)?|apag[ae](?:r)?|desmarc[ae](?:r)?)\b/.test(
      norm
    ) ||
      /\b(?:em|para|pra|no|a)\s+(?:0|zero)\b/.test(norm) ||
      /\b0(?:[.,]0+)?\s*(?:ml|l|litros?)\b/.test(norm));
  const isWaterFill =
    !isExplicitTaskCommand &&
    !isInformationalQuestion &&
    /\bagua\b/.test(norm) &&
    /\b(ench[ae](?:r)?|complet[ae](?:r)?|bat[ae](?:r)?\s+(?:a\s+)?meta)\b/.test(norm);
  const hasExplicitWaterCue =
    /\b(agua|bebi|beber|hidratei|garrafinha|copos?|ml|litros?)\b/.test(norm);
  const hasWaterCue = hasExplicitWaterCue || (!matchedSupplement && /\btomei\b/.test(norm));

  if (isWaterReset) {
    store.setWaterLiters(dateKey, 0, { withUndo: true, label: 'Água zerada.' });
    actions.push('Água zerada (0,00 L)');
  } else if (isWaterFill) {
    const waterTarget = store.habits.find((h) => h.id === 'agua')?.target ?? 2.5;
    store.setWaterLiters(dateKey, waterTarget);
    const updatedWater = usePlannerStore.getState().dailyLogs[dateKey]?.agua ?? waterTarget;
    actions.push(`Água definida em ${updatedWater.toFixed(2).replace('.', ',')} L`);
  } else if (!isExplicitTaskCommand && !looksLikePureConversation && hasWaterCue) {
    const mlMatch = norm.match(/(\d+(?:[.,]\d+)?)\s*ml\b/);
    const literMatch = norm.match(/(\d+(?:[.,]\d+)?)\s*(?:l|litros?)\b/);
    const cupMatch = norm.match(/(\d+)\s*copos?\b/);
    const wordCupMatch = norm.match(/\b(dois|duas|tres|quatro)\s*copos?\b/);

    let deltaLiters = 0.25;
    if (mlMatch) {
      deltaLiters = Number(mlMatch[1].replace(',', '.')) / 1000;
    } else if (literMatch) {
      deltaLiters = Number(literMatch[1].replace(',', '.'));
    } else if (cupMatch) {
      deltaLiters = Number(cupMatch[1]) * 0.25;
    } else if (wordCupMatch) {
      const wordMap: Record<string, number> = { dois: 2, duas: 2, tres: 3, quatro: 4 };
      deltaLiters = (wordMap[wordCupMatch[1]] ?? 1) * 0.25;
    } else if (norm.includes('garrafinha')) {
      deltaLiters = 0.5;
    }

    const isWaterAbsoluteSet =
      Boolean(mlMatch || literMatch) &&
      /\b(defin[ae](?:r)?|coloc[ae](?:r)?|deix[ae](?:r)?|ajust[ae](?:r)?|mud[ae](?:r)?)\b/.test(
        norm
      );
    const isWaterSubtract =
      /\b(tir[ae](?:r)?|remov[ae](?:r)?|subtra[ia](?:r)?|diminu[ia](?:r)?|descont[ae](?:r)?)\b/.test(
        norm
      );

    if (Number.isFinite(deltaLiters) && deltaLiters > 0) {
      if (isWaterAbsoluteSet) {
        store.setWaterLiters(dateKey, deltaLiters);
        const updatedWater = usePlannerStore.getState().dailyLogs[dateKey]?.agua ?? deltaLiters;
        actions.push(`Água definida em ${updatedWater.toFixed(2).replace('.', ',')} L`);
      } else if (isWaterSubtract) {
        store.addWater(dateKey, -deltaLiters);
        const updatedWater = usePlannerStore.getState().dailyLogs[dateKey]?.agua ?? 0;
        actions.push(`Água atualizada para ${updatedWater.toFixed(2).replace('.', ',')} L`);
      } else {
        store.addWater(dateKey, deltaLiters);
        const updatedWater = usePlannerStore.getState().dailyLogs[dateKey]?.agua ?? 0;
        actions.push(`Água atualizada para ${updatedWater.toFixed(2).replace('.', ',')} L`);
      }
    }
  }

  // 2. Sono (suporta intervalo exato "fui dormir meia-noite e acordei 6:30" ou duração "dormi 7h30")
  if (!isExplicitTaskCommand && !looksLikePureConversation && /\b(dormi|dormir|deitei|acordei|sono)\b/.test(norm)) {
    const startClauseMatch = norm.match(
      /(?:fui\s+dormir|dormi|deitei)(?:\s+(?:as|por\s+volta\s+das|perto\s+das|la\s+pelas?))?\s+([^.,;]+?)(?=\s+(?:e\s+)?(?:acordei|levantei|despertei)|$)/
    );
    const wakeClauseMatch = norm.match(
      /(?:acordei|levantei|despertei)(?:\s+(?:as|por\s+volta\s+das|perto\s+das|la\s+pelas?))?\s+([^.,;]+)/
    );
    const parsedStart = startClauseMatch ? parseClockTimeMinutes(startClauseMatch[1]) : null;
    const parsedWake = wakeClauseMatch ? parseClockTimeMinutes(wakeClauseMatch[1]) : null;

    if (parsedStart !== null && parsedWake !== null) {
      store.setSleepTimes(dateKey, parsedStart, parsedWake);
      const updatedSleep = usePlannerStore.getState().dailyLogs[dateKey]?.sono ?? 0;
      actions.push(
        `Sono registrado: ${formatMinutesHHMM(parsedStart)} às ${formatMinutesHHMM(parsedWake)} (${formatHoursHM(updatedSleep)})`
      );
    } else if (/\b(dormi|sono)\b/.test(norm)) {
      const decMatch = norm.match(/(\d+[.,]\d+)\s*(?:h|horas?)\b/);
      const hmMatch = norm.match(/(\d{1,2})\s*[h:]\s*(\d{1,2})?/);
      const intHoursMatch = norm.match(/(\d{1,2})\s*horas?\b/);

      let hours: number | null = null;
      if (decMatch) {
        hours = Number(decMatch[1].replace(',', '.'));
      } else if (hmMatch) {
        const h = Number(hmMatch[1]);
        const m = hmMatch[2] ? Number(hmMatch[2]) : 0;
        hours = h + m / 60;
      } else if (intHoursMatch) {
        hours = Number(intHoursMatch[1]);
      }

      if (hours !== null && Number.isFinite(hours) && hours > 0) {
        store.setSleepHours(dateKey, hours);
        const updatedSleep = usePlannerStore.getState().dailyLogs[dateKey]?.sono ?? hours;
        actions.push(`Sono registrado: ${formatHoursHM(updatedSleep)}`);
      }
    }
  }

  // 3. Treino
  if (
    !isExplicitTaskCommand &&
    !looksLikePureConversation &&
    (/\b(treinei|malhei|corri|academia)\b/.test(norm) ||
      /\bfiz\s+(?:o\s+)?(?:treino|academia|corrida)\b/.test(norm) ||
      /\b(?:desmarcar|nao\s+treinei)\b/.test(norm))
  ) {
    const shouldUnmark = /\b(nao\s+treinei|desmarcar\s+treino|remover\s+treino)\b/.test(norm);
    store.setWorkout(dateKey, !shouldUnmark);
    actions.push(shouldUnmark ? 'Treino desmarcado.' : 'Treino de hoje marcado!');
  }

  // 4. Leitura
  if (
    !isExplicitTaskCommand &&
    !looksLikePureConversation &&
    (/(?:^|\s)li\s+\d+/.test(norm) || /\b(pag|pags|pagina|paginas|leitura)\b/.test(norm))
  ) {
    const pagesMatch = norm.match(/(\d+)/);
    const addPages = pagesMatch ? Number(pagesMatch[1]) : 10;
    if (Number.isFinite(addPages) && addPages > 0) {
      store.addReading(dateKey, addPages);
      const updatedReading = usePlannerStore.getState().dailyLogs[dateKey]?.leitura ?? addPages;
      actions.push(`Leitura: ${updatedReading} páginas`);
    }
  }

  // 5. Energia & Dia leve
  let matchedEnergy = false;
  let matchedMinimalMode = false;
  if (!isExplicitTaskCommand && !looksLikePureConversation) {
    const energyMatch = norm.match(
      /\b(?:energia|bateria)(?:\s+(?:fisica|mental))?(?:\s+hoje)?[\s:]+(?:(?:esta|ta|e|em|ficou|no\s+nivel|nivel)\s+)?(alta|media|baixa)\b/
    );
    if (energyMatch) {
      const level = energyMatch[1] as EnergyLevel;
      store.setEnergy(dateKey, level);
      actions.push(`Energia registrada: ${ENERGY_LABEL_MAP[level]}`);
      matchedEnergy = true;
    }

    const disableMinimal =
      /\b(?:desativar|desligar|sair\s+do|encerrar|cancelar|tirar)\s+(?:o\s+)?(?:dia\s+leve|modo\s+leve|modo\s+minimo)\b/.test(
        norm
      ) ||
      /\b(?:dia\s+leve|modo\s+leve|modo\s+minimo)\s+(?:off|desativado|desligado)\b/.test(norm) ||
      /\bvoltar\s+(?:as\s+|para\s+(?:as\s+)?)?metas?\s+normais\b/.test(norm);
    const enableMinimal =
      !disableMinimal && /\b(?:dia\s+leve|modo\s+leve|modo\s+minimo)\b/.test(norm);

    if (disableMinimal) {
      store.toggleMinimalMode(dateKey, false);
      actions.push('Dia leve desativado (metas normais).');
      matchedMinimalMode = true;
    } else if (enableMinimal) {
      store.toggleMinimalMode(dateKey, true);
      actions.push('Dia leve ativado (metas reduzidas).');
      matchedMinimalMode = true;
    }
  }

  // 5B. Humor (evita confundir "energia baixa" ou "modo leve" com humor quando não há menção explícita de humor)
  const hasExplicitMoodCue = /\b(humor|sentindo|me sinto|sinto)\b/.test(norm);
  if (
    !isExplicitTaskCommand &&
    !looksLikePureConversation &&
    ((!matchedEnergy && !matchedMinimalMode) || hasExplicitMoodCue)
  ) {
    const moodId = detectMood(norm);
    if (moodId) {
      store.setMood(dateKey, moodId);
      const moodLabel = MOODS.find((m) => m.id === moodId)?.label ?? moodId;
      actions.push(`Humor registrado: ${moodLabel}`);
    }
  }

  // 6. Tema, paleta e superfície
  if (!isExplicitTaskCommand && !looksLikePureConversation) {
    const hasAppearanceCue =
      /\b(tema|cor|cores|paleta|modo|estilo|superficie|deixe|deixa|mude|muda|troque|troca|coloque|coloca|usar|use)\b/.test(
        norm
      );

    for (const palette of PALETTES) {
      const normPaletteName = normalizeText(palette.name);
      const matchesPalette =
        new RegExp(`\\b${palette.id}\\b`).test(norm) ||
        new RegExp(`\\b${normPaletteName}\\b`).test(norm);

      if (!matchesPalette) continue;

      if (palette.id === 'noite' && !hasAppearanceCue && norm !== 'noite') {
        continue;
      }

      if (palette.id === 'vibrante') {
        usePlannerStore.getState().updateSettings({
          palette: 'vibrante',
          tone: 'claro',
          autoDark: false,
        });
      } else {
        usePlannerStore.getState().updateSettings({ palette: palette.id });
      }
      actions.push(`Cor alterada para ${palette.name}`);
    }

    if (/\b(escuro|dark)\b/.test(norm)) {
      usePlannerStore.getState().updateSettings({ tone: 'escuro', autoDark: false });
      actions.push('Modo escuro ativado');
    } else if (/\b(claro|light)\b/.test(norm)) {
      usePlannerStore.getState().updateSettings({ tone: 'claro', autoDark: false });
      actions.push('Modo claro ativado');
    }

    if (/\b(vidro|glass)\b/.test(norm)) {
      usePlannerStore.getState().updateSettings({ style: 'vidro' });
      actions.push('Superfície Vidro ativada');
    } else if (/\b(solido)\b/.test(norm)) {
      usePlannerStore.getState().updateSettings({ style: 'solido' });
      actions.push('Superfície Sólido ativada');
    }
  }

  // 7. Fallback: tarefa na agenda do dia selecionado (NUNCA transforma perguntas abertas em tarefas)
  if (!actions.length) {
    if (isConversationalQuery(trimmed, norm)) {
      return {
        reply:
          'Essa parece uma pergunta aberta! Para receber explicações e dicas da IA, confira sua chave do Gemini em Do seu jeito → Gemini IA.',
        actions: [],
      };
    }

    const cleaned = trimmed
      .replace(
        /^(?:marque|marcar|agende|agendar|anote|anotar|adicione|adicionar|lembre(?:-me)?(?:\s+de)?|lembrar(?:\s+de)?)\s+/i,
        ''
      )
      .trim();

    if (cleaned.length >= 2) {
      const parsed = parseTaskInput(cleaned);
      store.addTaskFromRaw(cleaned, dateKey);
      const formatted = parsed.time ? `${parsed.time} — ${parsed.text}` : parsed.text;
      actions.push(`Anotado na agenda: "${formatted}"`);
    }
  }

  const reply = actions.length
    ? actions.join(' • ')
    : 'Tente "Adicione suplemento Ômega 3 de segunda a sexta pela manhã", "Bebi 500ml de água", "Treinei hoje" ou "Marque 19h corrida leve".';

  return { reply, actions };
}

function buildGeminiSystemPrompt(): string {
  const state = usePlannerStore.getState();
  const dateObj = parseDateKey(state.selectedDateKey);
  const weekdayName = WEEKDAY_FULL[dateObj.getDay()];
  const dayLog = state.dailyLogs[state.selectedDateKey] ?? getDefaultDailyLog();
  const userName = state.settings.name.trim() || 'Gabriel';
  const supplementsSummary = state.supplements
    .map((s) => {
      const taken = dayLog.suplementos?.[s.id] ? 'tomado' : 'pendente';
      const meta = [
        s.shift ? SHIFT_LABEL_MAP.get(s.shift) ?? s.shift : '',
        s.time ?? '',
        formatSupplementDaysLabel(s.days) ?? 'todos os dias',
      ]
        .filter(Boolean)
        .join(' · ');
      return `${s.name} [${taken}${meta ? `, ${meta}` : ''}]`;
    })
    .join('; ');
  const allHabitsSummary = state.habits
    .map((h) => {
      const statusLabel = h.active ? 'ativo' : 'desativado';
      if (h.type === 'water') return `${h.name} [${statusLabel}]: ${dayLog.agua}/${h.target}L`;
      if (h.type === 'sleep') return `${h.name} [${statusLabel}]: ${dayLog.sono}/${h.target}h`;
      if (h.type === 'reading') return `${h.name} [${statusLabel}]: ${dayLog.leitura}/${h.target}pág`;
      if (h.type === 'workout') return `${h.name} [${statusLabel}]: ${dayLog.treino ? 'feito' : 'pendente'}`;
      if (h.type === 'nosugar') return `${h.name} [${statusLabel}]: ${dayLog.semAcucar ?? 'pendente'}`;
      if (h.type === 'mood') return `${h.name} [${statusLabel}]: ${dayLog.humor ?? 'pendente'}`;
      if (h.type === 'supplements') return `${h.name} [${statusLabel}]`;
      const raw = dayLog[h.id];
      return `${h.name} [custom ${h.type}, ${statusLabel}]: ${String(raw ?? (h.type === 'number' ? 0 : false))}/${h.target}${h.unit ? ` ${h.unit}` : ''}`;
    })
    .join(' | ');
  const pendingTasksToday = state.tasks
    .filter((t) => t.date === state.selectedDateKey && !t.done)
    .map((t) => `${t.priority ? '★ ' : ''}${t.time ? `${t.time} ${t.text}` : t.text}`);
  const priorityTasksToday = state.tasks
    .filter((t) => t.date === state.selectedDateKey && !t.done && t.priority)
    .map((t) => (t.time ? `${t.time} ${t.text}` : t.text));
  const sleepTarget = state.habits.find((h) => h.id === 'sono')?.target ?? 8;
  const sleepHealth = getSleepWeeklyHealth(state.dailyLogs, state.selectedDateKey, sleepTarget);
  const sleepHealthLine =
    sleepHealth.loggedDays > 0
      ? `${sleepHealth.loggedDays} dia(s) registrados na semana, média ${formatHoursHM(sleepHealth.avgHours ?? 0)} (meta ${String(sleepTarget).replace('.', ',')}h), dívida ${formatHoursHM(sleepHealth.debtHours)}${sleepHealth.regularityLabel ? `, regularidade ${sleepHealth.regularityLabel}${sleepHealth.bedtimeSpreadMins !== null ? ` (±${sleepHealth.bedtimeSpreadMins} min)` : ''}` : ''}`
      : 'sem registros nos últimos 7 dias';
  const energyLabel = dayLog.energia ? ENERGY_LABEL_MAP[dayLog.energia] : 'não registrada';
  const insightsSummary = analyzeBodyMindPatterns(
    {
      dailyLogs: state.dailyLogs,
      tasks: state.tasks,
      habits: state.habits,
      goals: state.goals,
    },
    state.selectedDateKey,
    30
  )
    .map((item) => `${item.title} (${item.detail})`)
    .join(' | ');
  const briefingSummary = formatMorningBriefingText(
    buildMorningBriefing(
      {
        settings: state.settings,
        dailyLogs: state.dailyLogs,
        tasks: state.tasks,
        habits: state.habits,
        goals: state.goals,
      },
      state.selectedDateKey
    )
  ).replace(/\n/g, ' | ');
  const overdueTasks = state.tasks
    .filter((t) => t.date < state.selectedDateKey && !t.done)
    .slice(0, 10)
    .map((t) => `${t.date}: ${t.text}`);
  const goalsSummary = state.goals
    .slice(0, 30)
    .map((g) => {
      if (g.type === 'quantity') {
        return `[id=${g.id}] "${g.title}" (${g.category}, quantidade ${g.current ?? 0}/${g.target ?? 1}${g.unit ? ` ${g.unit}` : ''})`;
      }
      const doneSteps = g.steps.filter((s) => s.done).length;
      const stepsList = g.steps.map((s) => `${s.done ? '✓' : '○'} ${s.text}`).join(', ');
      return `[id=${g.id}] "${g.title}" (${g.category}, passos ${doneSteps}/${g.steps.length}: ${stepsList})`;
    })
    .join(' | ');
  const screensSummary = state.customScreens
    .map((s) => {
      if (s.type === 'notes') {
        return `${s.name} (notas, ${s.blocks.length} bloco(s))`;
      }
      const totalItems = s.blocks.reduce((acc, b) => acc + (b.items?.length ?? 0), 0);
      return `${s.name} (checklist, ${totalItems} item(ns))`;
    })
    .join(', ');

  return `Você é o assistente Gemini interativo integrado ao Planner 2027 do ${userName} (REGRA ABSOLUTA: ZERO finanças/dinheiro).
Você tem acesso completo e direto (LER, CRIAR, EDITAR e REMOVER) a todas as funções não financeiras do planner E também conversa normalmente como uma IA útil quando o usuário faz perguntas abertas ou bate papo.

SNAPSHOT ATUAL DO PLANNER:
- Hoje selecionado: ${state.selectedDateKey} (${weekdayName})
- Aba aberta: ${state.activeTab}
- Energia hoje: ${energyLabel} | Modo Dia leve: ${dayLog.minimalMode ? 'ativado' : 'desativado'}
- Saúde do sono (7 dias): ${sleepHealthLine}
- Suplementos cadastrados: ${supplementsSummary || 'nenhum'}
- Hábitos (ativos e desativados): ${allHabitsSummary || 'nenhum'}
- Prioridades de hoje (${priorityTasksToday.length}): ${priorityTasksToday.join(' | ') || 'nenhuma marcada'}
- Tarefas pendentes hoje na Agenda: ${pendingTasksToday.join(' | ') || 'nenhuma'}
- Tarefas atrasadas ("Ficou para trás"): ${overdueTasks.join(' | ') || 'nenhuma'}
- Metas 2027: ${goalsSummary || 'nenhuma'}
- Telas customizadas: ${screensSummary || 'nenhuma'}
- Briefing do dia: ${briefingSummary}
- Padrões detectados (30 dias): ${insightsSummary}

Responda APENAS um JSON válido neste formato:
{
  "transcript": "texto transcrito se houver áudio, senão omita",
  "reply": "resposta natural, útil e amigável em PT-BR (para perguntas/explicações, dê uma resposta completa de 2 a 6 frases claras; para ações executadas, confirme cada uma de forma breve)",
  "actions": [ ... ]
}

Tipos de ação permitidos em "actions" (pode combinar VÁRIAS ações na mesma resposta!):
- {"type":"add_supplement","name":"Whey","shift":"manha"|"tarde"|"noite","time":"08:00","days":[1,2,3,4,5]} (0=Dom..6=Sáb; omita "days" para todos os dias)
- {"type":"remove_supplement","name":"..."}
- {"type":"mark_supplement","names":["Creatina","Ômega 3"],"done":true} ou {"type":"mark_supplement","name":"Creatina"} ou {"type":"mark_supplement","all":true}
- {"type":"mark_supplement_shift","shift":"manha"|"tarde"|"noite","done":true|false}
- {"type":"add_task","text":"...","date":"YYYY-MM-DD","time":"HH:MM","repeatWeeks":1}
- {"type":"complete_task","text":"...","done":true}
- {"type":"delete_task","text":"..."}
- {"type":"bring_task_to_today","text":"..."}
- {"type":"move_task_tomorrow","text":"..."}
- {"type":"star_task_priority","text":"...","priority":true|false}
- {"type":"add_water","liters":0.25} (1 copo = 0.25L, 1 garrafinha = 0.5L; aceita negativo para subtrair)
- {"type":"set_water","liters":0} (use liters: 0 para zerar/limpar/resetar a água do dia, ou um valor absoluto como 2.0)
- {"type":"set_sleep","startTime":"00:00","wakeTime":"06:30"} ou {"type":"set_sleep","hours":7.5}
- {"type":"set_workout","done":true,"date":"YYYY-MM-DD"}
- {"type":"set_nosugar","status":"ok"|"broke"}
- {"type":"add_reading","pages":20} (aceita negativo para corrigir)
- {"type":"set_reading","pages":0}
- {"type":"set_mood","mood":"dificil"|"baixo"|"normal"|"bem"|"otimo"|null}
- {"type":"set_energy","energy":"baixa"|"media"|"alta"|null}
- {"type":"toggle_minimal_mode","enabled":true|false}
- {"type":"add_custom_habit","name":"...","target":1,"unit":""}
- {"type":"remove_custom_habit","name":"..."}
- {"type":"toggle_custom_habit","name":"...","delta":1}
- {"type":"toggle_habit_active","name":"...","active":true|false}
- {"type":"set_habit_target","name":"...","target":3}
- {"type":"add_goal","title":"...","category":"Saúde"|"Carreira"|"Relações"|"Aprender"|"Lazer","steps":["..."],"target":12,"unit":"livros"}
- {"type":"update_goal","goalId":"<id_do_snapshot>","goalTitle":"...","title":"...","category":"...","target":15,"unit":"livros"}
- {"type":"delete_goal","goalId":"<id_do_snapshot>","title":"...","category":"Carreira"}
- {"type":"add_goal_step","goalId":"<id_do_snapshot>","goalTitle":"...","stepText":"...","dueDate":"YYYY-MM-DD"}
- {"type":"edit_goal_step","goalId":"<id_do_snapshot>","goalTitle":"...","stepText":"...","newText":"...","dueDate":"YYYY-MM-DD"}
- {"type":"delete_goal_step","goalId":"<id_do_snapshot>","goalTitle":"...","stepText":"..."}
- {"type":"complete_goal_step","goalId":"<id_do_snapshot>","goalTitle":"...","stepText":"...","done":true}
- {"type":"adjust_goal_quantity","goalId":"<id_do_snapshot>","goalTitle":"...","delta":1}
- {"type":"create_screen","name":"Compras","screenType":"checklist"|"notes","blockTitle":"Itens"}
- {"type":"rename_screen","screenName":"Compras","newName":"Mercado"}
- {"type":"delete_screen","screenName":"Compras"}
- {"type":"add_checklist_item","screenName":"Compras","text":"Café"}
- {"type":"toggle_checklist_item","screenName":"Compras","text":"Café"}
- {"type":"delete_checklist_item","screenName":"Compras","text":"Café"}
- {"type":"clear_completed_checklist","screenName":"Compras"}
- {"type":"append_note","screenName":"Ideias","text":"...","blockTitle":"Notas"}
- {"type":"set_note","screenName":"Ideias","text":"...","blockTitle":"Notas"}
- {"type":"update_review","field":"good"|"hard"|"next","text":"...","rating":8,"monthKey":"YYYY-MM"}
- {"type":"set_theme","palette":"vinho"|"amanhecer"|"mare"|"cerrado"|"mata"|"noite"|"vibrante","tone":"claro"|"escuro","style":"vidro"|"solido","autoDark":false,"userName":"Gabriel"}
- {"type":"navigate_tab","tab":"hoje"|"metas"|"semana"|"mes"|"revisao"|"ajustes"|"<nome_tela_custom>"}
- {"type":"set_date","date":"today"|"YYYY-MM-DD"}

EXEMPLOS OBRIGATÓRIOS (SIGA EXATAMENTE):
- "Bom dia, Gemini! Olha, acabei de tomar a minha creatina e o meu ômega e acabei de beber um copo de água" → {"reply":"Bom dia! Marquei Creatina e Ômega 3 como tomados e adicionei 250 ml de água.","actions":[{"type":"mark_supplement","names":["Creatina","Ômega 3"],"done":true},{"type":"add_water","liters":0.25}]}
- "Acabei de comprar whey. Então eu quero que você adicione aí nos meus suplementos uma dose de whey diariamente" → {"reply":"Boa! Adicionei Whey aos seus suplementos diários.","actions":[{"type":"add_supplement","name":"Whey"}]}
- "Zere a água de hoje, por favor" → {"reply":"Pronto! Zerei a água de hoje para 0,00 L.","actions":[{"type":"set_water","liters":0}]}
- "Fui dormir meia-noite e acordei 6:30" → {"reply":"Sono ajustado para 00:00 às 06:30 (6h30)!","actions":[{"type":"set_sleep","startTime":"00:00","wakeTime":"06:30"}]}
- "Remove a meta da aba Carreira relacionada a projetos na marcenaria" → {"reply":"Pronto! Removi a meta 'Elevar padrão dos projetos na marcenaria' da categoria Carreira (você pode clicar em Desfazer se quiser restaurar).","actions":[{"type":"delete_goal","goalId":"<id_do_snapshot>","title":"Elevar padrão dos projetos na marcenaria","category":"Carreira"}]}
- "A vitamina D e a creatina já foram tomadas" → {"reply":"Marquei Vitamina D e Creatina como tomados hoje!","actions":[{"type":"mark_supplement","names":["Vitamina D","Creatina"],"done":true}]}
- "Em metas, adicione a meta de uma viagem internacional" → {"reply":"Criei a meta Viagem internacional na categoria Lazer!","actions":[{"type":"add_goal","title":"Viagem internacional","category":"Lazer"}]}
- "Chat, me fale um pouco sobre técnicas de leitura para manter o foco" → {"reply":"Para manter o foco na leitura, vale experimentar três técnicas simples: ...","actions":[]}
- "Vamos lá, chat, vou fazer o teste mais uma vez: eu quero que você me explique sobre disciplina" → {"reply":"Disciplina é manter consistência mesmo nos dias sem motivação. ...","actions":[]}
- "Analise meus padrões de sono, humor, energia e hábitos dos últimos 30 dias e me dê 3 recomendações práticas" → {"reply":"Com base nos seus últimos 30 dias, aqui estão os principais padrões e 3 ações práticas: 1) ... 2) ... 3) ...","actions":[]}
- "Hoje acordei com bateria baixa, ativa o dia leve e marca os suplementos da manhã" → {"reply":"Pronto! Registrei energia baixa, ativei o Dia leve (metas reduzidas) e marquei os suplementos da manhã.","actions":[{"type":"set_energy","energy":"baixa"},{"type":"toggle_minimal_mode","enabled":true},{"type":"mark_supplement_shift","shift":"manha","done":true}]}

REGRAS CRÍTICAS:
- VOCÊ TEM ACESSO TOTAL E DIRETO AO PLANNER (ler, criar, editar e remover). NUNCA responda "como sou um assistente de texto, não consigo visualizar a tela ou apagar metas/itens". Use o SNAPSHOT acima para identificar o item exato (mesmo com erros de ditado por voz, ex: "maçã de projetos" = "projetos na marcenaria") e emita a ação correspondente em "actions".
- Nunca invente ações financeiras.
- Combine múltiplas ações em "actions" sempre que o usuário relatar mais de uma coisa na mesma fala (ex: creatina + ômega + água).
- Quando o usuário pedir para zerar, limpar, esvaziar ou resetar a água, use SEMPRE {"type":"set_water","liters":0} — NUNCA use "add_water".
- NUNCA use "add_task" para marcar suplementos já tomados (use "mark_supplement"), NUNCA para registrar água/treino/sono/leitura/humor/hábitos, NUNCA para adicionar/remover metas (use "add_goal" / "delete_goal"), NUNCA para concluir/remover tarefas existentes (use "complete_task" / "delete_task"), e NUNCA para responder perguntas ou conversar (use "actions": []).
- Use "add_task" SOMENTE quando o usuário pedir explicitamente para agendar, anotar, marcar ou lembrar uma NOVA tarefa/compromisso na Agenda.`;
}

function parseGeminiJsonResponse(rawText: string): {
  transcript?: string;
  reply?: string;
  actions?: GeminiStructuredAction[];
} | null {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const tryParse = (candidate: string) => {
    const parsed = JSON.parse(candidate) as {
      transcript?: unknown;
      reply?: unknown;
      actions?: unknown;
    };
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return {
      transcript: typeof parsed.transcript === 'string' ? parsed.transcript.trim() : undefined,
      reply: typeof parsed.reply === 'string' ? parsed.reply.trim() : undefined,
      actions: Array.isArray(parsed.actions)
        ? (parsed.actions as GeminiStructuredAction[])
        : undefined,
    };
  };

  try {
    return tryParse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      try {
        return tryParse(cleaned.slice(firstBrace, lastBrace + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result ?? '');
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Falha ao ler áudio'));
    reader.readAsDataURL(blob);
  });
}

interface GeminiContentEntry {
  role: 'user' | 'model';
  parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>;
}

function buildHistoryContents(history: ChatTurn[]): GeminiContentEntry[] {
  const recent = history
    .filter((t) => !t.apiError && typeof t.text === 'string' && t.text.trim().length > 0)
    .slice(-8);

  const merged: GeminiContentEntry[] = [];
  for (const turn of recent) {
    const role: 'user' | 'model' = turn.role === 'assistant' ? 'model' : 'user';
    const text =
      turn.role === 'assistant' && turn.actions?.length
        ? `${turn.text.trim()}\n[Ações já executadas: ${turn.actions.join('; ')}]`
        : turn.text.trim();
    const last = merged[merged.length - 1];
    if (last && last.role === role) {
      const firstPart = last.parts[0];
      if ('text' in firstPart) {
        firstPart.text = `${firstPart.text}\n${text}`;
      }
    } else {
      merged.push({ role, parts: [{ text }] });
    }
  }
  return merged;
}

/**
 * Executa o comando em texto com suporte a histórico multi-turno.
 * - Sem chave Gemini API: usa 100% o interpretador local PT-BR offline.
 * - Com chave Gemini API: envia ao Gemini (JSON estruturado) com contexto completo do planner
 *   e histórico recente da conversa, com fallback local seguro.
 */
export async function runGeminiRequest(
  raw: string,
  history: ChatTurn[] = []
): Promise<GeminiAssistantResponse> {
  const state = usePlannerStore.getState();
  const apiKey = state.integrations.geminiApiKey.trim();

  if (!apiKey) {
    const localResult = handleLocalCommand(raw);
    return {
      reply: localResult.reply,
      actions: localResult.actions,
      usedApi: false,
    };
  }

  const norm = normalizeText(raw);
  const conversational = isConversationalQuery(raw.trim(), norm);

  try {
    const model = normalizeGeminiModel(state.integrations.geminiModel);
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const contents: GeminiContentEntry[] = [
      ...buildHistoryContents(history),
      {
        role: 'user',
        parts: [{ text: raw }],
      },
    ];

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: buildGeminiSystemPrompt() }],
        },
        contents,
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.3,
        },
      }),
    });

    if (!res.ok) {
      let apiMsg = '';
      try {
        const errData = (await res.json()) as GeminiGenerateResponse;
        apiMsg = errData?.error?.message?.trim() ?? '';
      } catch {
        // ignore body parse failure
      }
      const errSummary = `HTTP ${res.status}${apiMsg ? `: ${apiMsg}` : ''}`;

      if (conversational) {
        return {
          reply: `A API do Gemini retornou erro (${errSummary}). Verifique a chave ou o modelo em Do seu jeito → Gemini IA.`,
          actions: [],
          usedApi: false,
          apiError: errSummary,
        };
      }

      const localFallback = handleLocalCommand(raw);
      return {
        reply: localFallback.actions.length
          ? localFallback.reply
          : `A API do Gemini retornou erro (${errSummary}). Verifique a chave ou o modelo em Do seu jeito → Gemini IA.`,
        actions: localFallback.actions,
        usedApi: false,
        apiError: errSummary,
      };
    }

    const data = (await res.json()) as GeminiGenerateResponse;
    const rawText = extractCandidateText(data);
    const parsed = parseGeminiJsonResponse(rawText);

    if (!parsed) {
      return {
        reply: rawText || 'Não recebi uma resposta de texto do Gemini. Tente novamente.',
        actions: [],
        usedApi: true,
      };
    }

    const executed = parsed.actions?.length ? executeStructuredActions(parsed.actions) : [];
    return {
      reply: parsed.reply || executed.join(' • ') || 'Feito!',
      actions: executed,
      usedApi: true,
    };
  } catch {
    if (conversational) {
      return {
        reply: 'Não consegui conectar à API do Gemini agora. Confira sua internet ou a chave em Do seu jeito → Gemini IA.',
        actions: [],
        usedApi: false,
        apiError: 'Falha de rede',
      };
    }
    const localFallback = handleLocalCommand(raw);
    return {
      reply: localFallback.reply,
      actions: localFallback.actions,
      usedApi: false,
    };
  }
}

/**
 * Fallback de áudio nativo (MediaRecorder -> Gemini inlineData).
 * Ideal para Safari/iOS ou navegadores sem Web Speech API.
 */
export async function runGeminiAudioRequest(
  audioBlob: Blob,
  history: ChatTurn[] = []
): Promise<GeminiAssistantResponse> {
  const state = usePlannerStore.getState();
  const apiKey = state.integrations.geminiApiKey.trim();

  if (!apiKey) {
    return {
      reply:
        'Para transcrever áudio neste navegador, adicione sua chave gratuita do Google AI Studio em Do seu jeito → Gemini IA (ou use o Chrome/Android para ditado offline).',
      actions: [],
      usedApi: false,
    };
  }

  try {
    const base64Data = await blobToBase64(audioBlob);
    const mimeType = (audioBlob.type || 'audio/webm').split(';')[0];
    const model = normalizeGeminiModel(state.integrations.geminiModel);
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const contents: GeminiContentEntry[] = [
      ...buildHistoryContents(history),
      {
        role: 'user',
        parts: [
          {
            text: 'Transcreva exatamente o áudio em português no campo "transcript", responda em "reply" e preencha "actions" somente se houver ação explícita (pode combinar várias ações na mesma fala).',
          },
          {
            inlineData: {
              mimeType,
              data: base64Data,
            },
          },
        ],
      },
    ];

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: buildGeminiSystemPrompt() }],
        },
        contents,
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.3,
        },
      }),
    });

    if (!res.ok) {
      let apiMsg = '';
      try {
        const errData = (await res.json()) as GeminiGenerateResponse;
        apiMsg = errData?.error?.message?.trim() ?? '';
      } catch {
        // ignore
      }
      const errSummary = `HTTP ${res.status}${apiMsg ? `: ${apiMsg}` : ''}`;
      return {
        reply: `A API do Gemini retornou erro (${errSummary}) ao processar o áudio. Verifique sua chave ou modelo.`,
        actions: [],
        usedApi: false,
        apiError: errSummary,
      };
    }

    const data = (await res.json()) as GeminiGenerateResponse;
    const rawText = extractCandidateText(data);
    const parsed = parseGeminiJsonResponse(rawText);

    if (!parsed) {
      return {
        reply: 'Não consegui interpretar o áudio. Tente falar um pouco mais perto do microfone.',
        actions: [],
        usedApi: true,
      };
    }

    const executed = parsed.actions?.length ? executeStructuredActions(parsed.actions) : [];

    return {
      transcript: parsed.transcript,
      reply: parsed.reply || executed.join(' • ') || 'Feito!',
      actions: executed,
      usedApi: true,
    };
  } catch {
    return {
      reply: 'Falha ao enviar o áudio para o Gemini. Verifique sua chave ou conexão.',
      actions: [],
      usedApi: false,
    };
  }
}

export interface EveningJournalAnalysis {
  highlight: string;
  mood: MoodId | null;
  energy: EnergyLevel | null;
  transcript?: string;
  usedApi: boolean;
}

function cleanVoiceJournalText(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^(?:bom[,.\s]+|olha[,.\s]+|entao[,.\s]+|então[,.\s]+|bem[,.\s]+)/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  const capitalized = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  if (capitalized.length <= 220) return capitalized;
  return `${capitalized.slice(0, 217).trimEnd()}...`;
}

export function analyzeEveningJournalLocal(transcript: string): EveningJournalAnalysis {
  const norm = normalizeText(transcript);
  const highlight = cleanVoiceJournalText(transcript);

  let mood: MoodId | null = null;
  if (
    /\b(otimo|otima|incrivel|maravilhos\w*|excelente|muito\s+feliz|perfeito|sensacional|show)\b/.test(
      norm
    )
  ) {
    mood = 'otimo';
  } else if (
    /\b(dificil|pessim\w*|estress\w*|horrivel|terrivel|pesad\w*|muito\s+ruim|exaustiv\w*)\b/.test(
      norm
    )
  ) {
    mood = 'dificil';
  } else if (/\b(desanimad\w*|triste|chatead\w*|baixo|pra\s+baixo|ruim|irritad\w*)\b/.test(norm)) {
    mood = 'baixo';
  } else if (/\b(normal|mais\s+ou\s+menos|tranquilo\s+ate|ok|razoavel|comum)\b/.test(norm)) {
    mood = 'normal';
  } else if (/\b(bem|bom|boa|produtiv\w*|feliz|legal|tranquil\w*|satisfeit\w*|grato|grata)\b/.test(norm)) {
    mood = 'bem';
  }

  let energy: EnergyLevel | null = null;
  if (
    /\b(muita\s+energia|cheio\s+de\s+energia|energia\s+alta|super\s+dispost\w*|dispost\w*|animad\w*|bateria\s+cheia|energizad\w*)\b/.test(
      norm
    )
  ) {
    energy = 'alta';
  } else if (
    /\b(sem\s+energia|energia\s+baixa|bateria\s+baixa|exaust\w*|esgotad\w*|acabado|acabada|cansad\w*|morto\s+de\s+cansaco|fatigad\w*)\b/.test(
      norm
    )
  ) {
    energy = 'baixa';
  } else if (/\b(energia\s+media|bateria\s+media|energia\s+ok|moderad\w*)\b/.test(norm)) {
    energy = 'media';
  }

  return {
    highlight,
    mood,
    energy,
    transcript: transcript.trim(),
    usedApi: false,
  };
}

function parseEveningJson(
  rawText: string,
  fallbackTranscript: string
): EveningJournalAnalysis | null {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const tryParse = (candidate: string) => {
    const parsed = JSON.parse(candidate) as {
      transcript?: unknown;
      highlight?: unknown;
      mood?: unknown;
      energy?: unknown;
    };
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const moodVal =
      typeof parsed.mood === 'string' && ALLOWED_MOODS.has(parsed.mood)
        ? (parsed.mood as MoodId)
        : null;
    const energyVal =
      typeof parsed.energy === 'string' && ALLOWED_ENERGIES.has(parsed.energy)
        ? (parsed.energy as EnergyLevel)
        : null;
    const transcriptVal =
      typeof parsed.transcript === 'string' && parsed.transcript.trim()
        ? parsed.transcript.trim()
        : fallbackTranscript;
    const highlightVal =
      typeof parsed.highlight === 'string' && parsed.highlight.trim()
        ? parsed.highlight.trim()
        : cleanVoiceJournalText(transcriptVal);
    return {
      highlight: highlightVal,
      mood: moodVal,
      energy: energyVal,
      transcript: transcriptVal,
      usedApi: true,
    };
  };

  try {
    return tryParse(cleaned);
  } catch {
    const first = cleaned.indexOf('{');
    const last = cleaned.lastIndexOf('}');
    if (first >= 0 && last > first) {
      try {
        return tryParse(cleaned.slice(first, last + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function summarizeEveningVoiceEntry(
  transcript: string
): Promise<EveningJournalAnalysis> {
  const trimmed = transcript.trim();
  const local = analyzeEveningJournalLocal(trimmed);
  const state = usePlannerStore.getState();
  const apiKey = state.integrations.geminiApiKey.trim();
  if (!apiKey || !trimmed) {
    return local;
  }

  try {
    const model = normalizeGeminiModel(state.integrations.geminiModel);
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Resuma este relato curto de fim de dia em português (máximo 1 frase clara e honesta em primeira pessoa para salvar na Revisão do mês). Sugira humor e energia física somente se houver pistas no texto.\nResponda APENAS JSON válido: {"highlight":"...","mood":"dificil"|"baixo"|"normal"|"bem"|"otimo"|null,"energy":"baixa"|"media"|"alta"|null}\n\nRelato: "${trimmed}"`,
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.25,
        },
      }),
    });

    if (!res.ok) return local;
    const data = (await res.json()) as GeminiGenerateResponse;
    const rawText = extractCandidateText(data);
    return parseEveningJson(rawText, trimmed) ?? local;
  } catch {
    return local;
  }
}

export async function summarizeEveningAudioEntry(
  audioBlob: Blob
): Promise<EveningJournalAnalysis> {
  const state = usePlannerStore.getState();
  const apiKey = state.integrations.geminiApiKey.trim();
  if (!apiKey) {
    return {
      highlight: '',
      mood: null,
      energy: null,
      transcript: '',
      usedApi: false,
    };
  }

  try {
    const base64Data = await blobToBase64(audioBlob);
    const mimeType = (audioBlob.type || 'audio/webm').split(';')[0];
    const model = normalizeGeminiModel(state.integrations.geminiModel);
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: 'Transcreva exatamente o áudio de fim de dia em português no campo "transcript", resuma o ponto alto do dia em 1 frase curta em primeira pessoa em "highlight", e sugira "mood" e "energy". Responda APENAS JSON válido: {"transcript":"...","highlight":"...","mood":"dificil"|"baixo"|"normal"|"bem"|"otimo"|null,"energy":"baixa"|"media"|"alta"|null}',
              },
              {
                inlineData: {
                  mimeType,
                  data: base64Data,
                },
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.25,
        },
      }),
    });

    if (!res.ok) {
      return { highlight: '', mood: null, energy: null, transcript: '', usedApi: false };
    }
    const data = (await res.json()) as GeminiGenerateResponse;
    const rawText = extractCandidateText(data);
    return (
      parseEveningJson(rawText, '') ?? {
        highlight: '',
        mood: null,
        energy: null,
        transcript: '',
        usedApi: false,
      }
    );
  } catch {
    return { highlight: '', mood: null, energy: null, transcript: '', usedApi: false };
  }
}
