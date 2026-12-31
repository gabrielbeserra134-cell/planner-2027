import { usePlannerStore } from '@/store/usePlannerStore';
import type { MoodId } from '@/types/planner';
import { MOODS, PALETTES } from '@/utils/constants';
import { formatHoursHM, parseTaskInput } from '@/utils/date';
import { getDefaultDailyLog } from '@/utils/selectors';

export interface LocalCommandResult {
  reply: string;
  actions: string[];
}

export interface GeminiAssistantResponse {
  reply: string;
  actions: string[];
  usedApi: boolean;
}

const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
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
 * Interpretador local PT-BR 100% offline.
 * Executa ações diretamente na usePlannerStore e retorna resumo das mudanças.
 */
export function handleLocalCommand(raw: string): LocalCommandResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      reply:
        'Digite um pedido como "Bebi 500ml de água", "Treinei hoje", "Dormi 7h30" ou "Marque 19h corrida leve".',
      actions: [],
    };
  }

  const norm = normalizeText(trimmed);
  const store = usePlannerStore.getState();
  const dateKey = store.selectedDateKey;
  const actions: string[] = [];

  const isExplicitTaskCommand =
    /^(marque|marcar|agende|agendar|anote|anotar|adicione|adicionar|lembre(?:-me)?(?:\s+de)?|lembrar(?:\s+de)?)\s+/i.test(
      norm
    );

  // 0A. Suplementos (avaliado ANTES de água para "Tomei creatina" não somar água)
  let matchedSupplement = false;
  if (!isExplicitTaskCommand) {
    if (/\btodos\s+(?:os\s+)?suplementos\b/.test(norm)) {
      store.markAllSupplementsForDay(dateKey, true);
      actions.push('Todos os suplementos de hoje marcados!');
      matchedSupplement = true;
    } else {
      const matchedItems = store.supplements.filter((sup) => {
        const supNorm = normalizeText(sup.name);
        return supNorm.length >= 2 && norm.includes(supNorm);
      });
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

  // 0B. Desafio Sem açúcar
  if (!isExplicitTaskCommand && /\bsem\s+acucar\b/.test(norm)) {
    store.setNoSugarOk(dateKey);
    actions.push('Dia marcado como sem açúcar!');
  } else if (!isExplicitTaskCommand && /\bcomi\s+acucar\b/.test(norm)) {
    store.markNoSugarBroke(dateKey);
    actions.push('Registro de açúcar marcado.');
  }

  // 1. Água (apenas se não foi comando de suplemento sem menção explícita a água)
  if (
    !isExplicitTaskCommand &&
    !matchedSupplement &&
    /\b(agua|bebi|tomei|hidratei|garrafinha|copos?)\b/.test(norm)
  ) {
    const mlMatch = norm.match(/(\d+(?:[.,]\d+)?)\s*ml\b/);
    const literMatch = norm.match(/(\d+(?:[.,]\d+)?)\s*(?:l|litros?)\b/);
    const cupMatch = norm.match(/(\d+)\s*copos?\b/);

    let deltaLiters = 0.25;
    if (mlMatch) {
      deltaLiters = Number(mlMatch[1].replace(',', '.')) / 1000;
    } else if (literMatch) {
      deltaLiters = Number(literMatch[1].replace(',', '.'));
    } else if (cupMatch) {
      deltaLiters = Number(cupMatch[1]) * 0.25;
    } else if (norm.includes('garrafinha')) {
      deltaLiters = 0.5;
    }

    if (Number.isFinite(deltaLiters) && deltaLiters > 0) {
      store.addWater(dateKey, deltaLiters);
      const updatedWater = usePlannerStore.getState().dailyLogs[dateKey]?.agua ?? 0;
      actions.push(`Água atualizada para ${updatedWater.toFixed(2).replace('.', ',')} L`);
    }
  }

  // 2. Sono
  if (!isExplicitTaskCommand && /\b(dormi|sono)\b/.test(norm)) {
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

  // 3. Treino (com fronteira de palavra para não confundir "corri" com "corrida leve")
  if (
    !isExplicitTaskCommand &&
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

  // 5. Humor
  if (!isExplicitTaskCommand) {
    const moodId = detectMood(norm);
    if (moodId) {
      store.setMood(dateKey, moodId);
      const moodLabel = MOODS.find((m) => m.id === moodId)?.label ?? moodId;
      actions.push(`Humor registrado: ${moodLabel}`);
    }
  }

  // 6. Tema, paleta e superfície
  if (!isExplicitTaskCommand) {
    const hasAppearanceCue = /\b(tema|cor|cores|paleta|modo|estilo|superficie|deixe|deixa|mude|muda|troque|troca|coloque|coloca|usar|use)\b/.test(
      norm
    );

    for (const palette of PALETTES) {
      const normPaletteName = normalizeText(palette.name);
      const matchesPalette =
        new RegExp(`\\b${palette.id}\\b`).test(norm) ||
        new RegExp(`\\b${normPaletteName}\\b`).test(norm);

      if (!matchesPalette) continue;

      // Evita interpretar "boa noite" ou "à noite" como paleta Noite sem intenção de tema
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

  // 7. Fallback: tarefa na agenda do dia selecionado
  if (!actions.length) {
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
    : 'Tente "Bebi 500ml de água", "Treinei hoje", "Dormi 7h30", "Deixe no modo escuro com Maré" ou "Marque 19h corrida leve".';

  return { reply, actions };
}

/**
 * Executa o comando localmente e, quando houver chave da API do Gemini configurada,
 * enriquece a confirmação via Gemini REST API com fallback gracioso para o resultado local.
 */
export async function runGeminiRequest(raw: string): Promise<GeminiAssistantResponse> {
  const localResult = handleLocalCommand(raw);
  const state = usePlannerStore.getState();
  const apiKey = state.integrations.geminiApiKey.trim();

  if (!apiKey) {
    return {
      reply: localResult.reply,
      actions: localResult.actions,
      usedApi: false,
    };
  }

  try {
    const model = state.integrations.geminiModel.trim() || DEFAULT_GEMINI_MODEL;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const dayLog = state.dailyLogs[state.selectedDateKey] ?? getDefaultDailyLog();
    const userName = state.settings.name.trim() || 'Gabriel';
    const context = [
      `Você é o assistente integrado ao Planner 2027 de ${userName}.`,
      'Foco exclusivo em rotina, hábitos, agenda e metas pessoais.',
      `Ação local já aplicada: "${localResult.reply}".`,
      `Resumo do dia selecionado (${state.selectedDateKey}): ${JSON.stringify(dayLog)}.`,
      'Responda em 1 ou 2 frases curtas, diretas e acolhedoras em português do Brasil confirmando a mudança ou dando uma dica prática.',
    ].join(' ');

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: `${context}\n\nPedido do usuário: ${raw.trim()}` }],
          },
        ],
      }),
    });

    if (!res.ok) {
      return {
        reply: localResult.reply,
        actions: localResult.actions,
        usedApi: false,
      };
    }

    const data = (await res.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };

    const apiText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!apiText) {
      return {
        reply: localResult.reply,
        actions: localResult.actions,
        usedApi: false,
      };
    }

    return {
      reply: apiText,
      actions: localResult.actions,
      usedApi: true,
    };
  } catch {
    return {
      reply: localResult.reply,
      actions: localResult.actions,
      usedApi: false,
    };
  }
}
