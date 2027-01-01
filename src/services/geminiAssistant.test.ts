import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usePlannerStore } from '@/store/usePlannerStore';
import { parseDateKey } from '@/utils/date';
import { countWeeklyWorkouts, getDayRatio } from '@/utils/selectors';
import {
  analyzeEveningJournalLocal,
  executeStructuredActions,
  handleLocalCommand,
  runGeminiRequest,
  summarizeEveningVoiceEntry,
} from './geminiAssistant';

const memoryStorage = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (key: string) => memoryStorage.get(key) ?? null,
    setItem: (key: string, value: string) => memoryStorage.set(key, value),
    removeItem: (key: string) => memoryStorage.delete(key),
    clear: () => memoryStorage.clear(),
  },
  configurable: true,
});

describe('geminiAssistant PT-BR local commands & store sync', () => {
  const TEST_DATE = '2027-02-10';

  beforeEach(() => {
    memoryStorage.clear();
    const store = usePlannerStore.getState();
    store.resetToSeed();
    store.setSelectedDateKey(TEST_DATE);
    store.updateIntegrations({
      firebaseUrl: '',
      firebasePath: 'planner2027',
      geminiApiKey: '',
      geminiModel: 'gemini-3.5-flash-lite',
    });
  });

  it('handles "Bebi 500ml de água" and syncs dailyLogs', () => {
    const res = handleLocalCommand('Bebi 500ml de água');

    expect(res.actions).toHaveLength(1);
    expect(res.reply).toContain('0,50 L');
    expect(usePlannerStore.getState().dailyLogs[TEST_DATE]?.agua).toBe(0.5);

    const res2 = handleLocalCommand('Bebi 1L de água');
    expect(res2.reply).toContain('1,50 L');
    expect(usePlannerStore.getState().dailyLogs[TEST_DATE]?.agua).toBe(1.5);
  });

  it('handles "Tomei creatina" without adding water and marks supplement', () => {
    const res = handleLocalCommand('Tomei creatina');

    expect(res.reply).toContain('Creatina');
    const log = usePlannerStore.getState().dailyLogs[TEST_DATE];
    expect(log?.agua ?? 0).toBe(0);
    expect(log?.suplementos?.sup_creatina).toBe(true);
  });

  it('handles "Tomei todos os suplementos"', () => {
    const res = handleLocalCommand('Tomei todos os suplementos');

    expect(res.reply).toContain('Todos os suplementos');
    const state = usePlannerStore.getState();
    const log = state.dailyLogs[TEST_DATE];
    for (const sup of state.supplements) {
      expect(log?.suplementos?.[sup.id]).toBe(true);
    }
  });

  it('handles "Hoje fiquei sem açúcar" idempotently', () => {
    const res1 = handleLocalCommand('Hoje fiquei sem açúcar');
    const res2 = handleLocalCommand('Hoje fiquei sem açúcar');

    expect(res1.reply).toContain('sem açúcar');
    expect(res2.reply).toContain('sem açúcar');
    expect(usePlannerStore.getState().dailyLogs[TEST_DATE]?.semAcucar).toBe('ok');
  });

  it('handles "Tema vibrante" switching to Vibrante clear visual', () => {
    const res = handleLocalCommand('Tema vibrante');

    expect(res.actions).toContain('Cor alterada para Vibrante');
    const { settings } = usePlannerStore.getState();
    expect(settings.palette).toBe('vibrante');
    expect(settings.tone).toBe('claro');
    expect(settings.autoDark).toBe(false);
  });

  it('handles "Treinei hoje" and updates weekly workout count', () => {
    const res = handleLocalCommand('Treinei hoje');

    expect(res.actions).toContain('Treino de hoje marcado!');
    const state = usePlannerStore.getState();
    expect(state.dailyLogs[TEST_DATE]?.treino).toBe(true);
    expect(countWeeklyWorkouts(state.dailyLogs, parseDateKey(TEST_DATE))).toBeGreaterThanOrEqual(1);
  });

  it('handles "Dormi 7h30" and updates sleep hours', () => {
    const res = handleLocalCommand('Dormi 7h30');

    expect(res.reply).toContain('7h30');
    expect(usePlannerStore.getState().dailyLogs[TEST_DATE]?.sono).toBe(7.5);
  });

  it('handles "Marque 19h corrida leve" as a scheduled task without marking workout', () => {
    const beforeCount = usePlannerStore.getState().tasks.length;
    const res = handleLocalCommand('Marque 19h corrida leve');

    expect(res.reply).toContain('19:00');
    expect(res.reply).toContain('corrida leve');

    const state = usePlannerStore.getState();
    expect(state.tasks.length).toBe(beforeCount + 1);
    const created = state.tasks[state.tasks.length - 1];
    expect(created).toMatchObject({
      date: TEST_DATE,
      time: '19:00',
      text: 'corrida leve',
      done: false,
    });
    expect(Boolean(state.dailyLogs[TEST_DATE]?.treino)).toBe(false);
  });

  it('handles "Deixe no modo escuro com Maré" and updates theme settings', () => {
    usePlannerStore.getState().updateSettings({
      tone: 'claro',
      autoDark: true,
      palette: 'vinho',
    });

    const res = handleLocalCommand('Deixe no modo escuro com Maré');

    expect(res.actions).toContain('Cor alterada para Maré');
    expect(res.actions).toContain('Modo escuro ativado');

    const { settings } = usePlannerStore.getState();
    expect(settings.palette).toBe('mare');
    expect(settings.tone).toBe('escuro');
    expect(settings.autoDark).toBe(false);
  });

  it('handles "Li 20 páginas" and increments reading progress', () => {
    const res = handleLocalCommand('Li 20 páginas');

    expect(res.reply).toContain('20 páginas');
    expect(usePlannerStore.getState().dailyLogs[TEST_DATE]?.leitura).toBe(20);
  });

  it('updates day completion ratio across views after multiple local commands', () => {
    handleLocalCommand('Dormi 8h');
    handleLocalCommand('Bebi 2,5L de água');
    handleLocalCommand('Treinei hoje');
    handleLocalCommand('Tomei todos os suplementos');
    handleLocalCommand('Hoje fiquei sem açúcar');
    handleLocalCommand('Li 20 páginas');
    handleLocalCommand('Estou me sentindo ótimo');

    const state = usePlannerStore.getState();
    expect(state.dailyLogs[TEST_DATE]?.humor).toBe('otimo');
    expect(getDayRatio(state.habits, state.dailyLogs, TEST_DATE, state.supplements)).toBe(1);
  });

  it('does not hijack explicit task commands containing palette names', () => {
    usePlannerStore.getState().updateSettings({ palette: 'mare' });
    const beforeCount = usePlannerStore.getState().tasks.length;

    const res = handleLocalCommand('Marque 20h jantar com vinho');

    const state = usePlannerStore.getState();
    expect(state.settings.palette).toBe('mare');
    expect(state.tasks.length).toBe(beforeCount + 1);
    expect(state.tasks[state.tasks.length - 1]).toMatchObject({
      date: TEST_DATE,
      time: '20:00',
      text: 'jantar com vinho',
    });
    expect(res.reply).toContain('20:00');
  });

  it('runs offline via runGeminiRequest when geminiApiKey is empty', async () => {
    const res = await runGeminiRequest('Bebi 500ml de água');
    expect(res.usedApi).toBe(false);
    expect(res.reply).toContain('0,50 L');
    expect(usePlannerStore.getState().dailyLogs[TEST_DATE]?.agua).toBe(0.5);
  });

  it('adds a supplement with Seg–Sex schedule and shift via PT-BR command', () => {
    const res = handleLocalCommand('Adicione o suplemento Vitamina C de segunda a sexta pela manhã');

    expect(res.reply).toContain('Vitamina C');
    expect(res.reply).toContain('Manhã');
    expect(res.reply).toContain('Seg–Sex');

    const created = usePlannerStore.getState().supplements.find((s) => s.name === 'Vitamina C');
    expect(created).toBeDefined();
    expect(created?.shift).toBe('manha');
    expect(created?.days).toEqual([1, 2, 3, 4, 5]);
  });

  it('executes structured Gemini actions and rejects financial categories', () => {
    const store = usePlannerStore.getState();
    const screenId = store.createCustomScreen({
      name: 'Compras',
      type: 'checklist',
      blockTitle: 'Mercado',
    })!;

    const summaries = executeStructuredActions([
      {
        type: 'add_supplement',
        name: 'Zinco',
        shift: 'noite',
        time: '21:00',
        days: [1, 3, 5],
      },
      {
        type: 'add_checklist_item',
        screenName: 'Compras',
        text: 'Aveia',
      },
      {
        type: 'add_goal',
        title: 'Guardar dinheiro',
        category: 'Finanças' as never,
      },
    ]);

    expect(summaries).toHaveLength(2);
    const state = usePlannerStore.getState();
    expect(state.supplements.some((s) => s.name === 'Zinco' && s.time === '21:00')).toBe(true);
    expect(
      state.customScreens.find((s) => s.id === screenId)?.blocks[0].items?.map((i) => i.text)
    ).toContain('Aveia');
    expect(state.goals.some((g) => g.title === 'Guardar dinheiro')).toBe(false);
  });

  it('does not add conversational questions like "Me explique sobre disciplina" to Agenda offline', () => {
    const beforeCount = usePlannerStore.getState().tasks.length;
    const res = handleLocalCommand('Me explique sobre disciplina');

    expect(res.actions).toHaveLength(0);
    expect(usePlannerStore.getState().tasks.length).toBe(beforeCount);
    expect(res.reply).toContain('pergunta aberta');
  });

  it('filters out thought parts and returns conversational reply without adding a task', async () => {
    usePlannerStore.getState().updateIntegrations({
      geminiApiKey: 'test-key-local',
      geminiModel: 'gemini-3.5-flash-lite',
    });
    const beforeCount = usePlannerStore.getState().tasks.length;

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  { thought: true, text: 'raciocínio interno' },
                  {
                    text: JSON.stringify({
                      reply: 'Disciplina é fazer o que precisa ser feito mesmo sem vontade.',
                      actions: [],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    try {
      const res = await runGeminiRequest('Me explique sobre disciplina');
      expect(res.usedApi).toBe(true);
      expect(res.actions).toHaveLength(0);
      expect(res.reply).toBe('Disciplina é fazer o que precisa ser feito mesmo sem vontade.');
      expect(usePlannerStore.getState().tasks.length).toBe(beforeCount);
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('surfaces Gemini HTTP errors clearly without dumping conversational prompts into Agenda', async () => {
    usePlannerStore.getState().updateIntegrations({
      geminiApiKey: 'invalid-key',
      geminiModel: 'gemini-3.5-flash-lite',
    });
    const beforeCount = usePlannerStore.getState().tasks.length;

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: { message: 'API key not valid.' },
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    );

    try {
      const res = await runGeminiRequest('Me explique sobre disciplina');
      expect(res.usedApi).toBe(false);
      expect(res.actions).toHaveLength(0);
      expect(res.reply).toContain('HTTP 400');
      expect(res.reply).toContain('API key not valid.');
      expect(usePlannerStore.getState().tasks.length).toBe(beforeCount);
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('marks multiple supplements as taken for "A vitamina D e a creatina já foram tomadas" without creating tasks', () => {
    const beforeTasks = usePlannerStore.getState().tasks.length;
    const res = handleLocalCommand('A vitamina D e a creatina já foram tomadas');

    expect(res.reply).toContain('Vitamina D');
    expect(res.reply).toContain('Creatina');
    const state = usePlannerStore.getState();
    expect(state.dailyLogs[TEST_DATE]?.suplementos?.sup_vit_d).toBe(true);
    expect(state.dailyLogs[TEST_DATE]?.suplementos?.sup_creatina).toBe(true);
    expect(state.tasks.length).toBe(beforeTasks);
  });

  it('handles "Em suplementos, adicione glutamina" without creating Agenda tasks', () => {
    const beforeTasks = usePlannerStore.getState().tasks.length;
    const res = handleLocalCommand('Em suplementos, adicione glutamina');

    expect(res.reply).toContain('Glutamina');
    const state = usePlannerStore.getState();
    expect(state.supplements.some((s) => s.name === 'Glutamina')).toBe(true);
    expect(state.tasks.length).toBe(beforeTasks);
  });

  it('adds goal "Viagem internacional" in Lazer for "Em metas, adicione a meta de uma viagem internacional"', () => {
    const beforeTasks = usePlannerStore.getState().tasks.length;
    const res = handleLocalCommand('Em metas, adicione a meta de uma viagem internacional');

    expect(res.reply).toContain('Viagem internacional');
    expect(res.reply).toContain('Lazer');
    const state = usePlannerStore.getState();
    expect(
      state.goals.some((g) => g.title === 'Viagem internacional' && g.category === 'Lazer')
    ).toBe(true);
    expect(state.tasks.length).toBe(beforeTasks);
  });

  it('executes compound mark_supplement, goal category alias, and complete_task structured actions', () => {
    const store = usePlannerStore.getState();
    store.addTask({ text: 'Revisar projeto da sala', date: TEST_DATE, time: '14:00' });

    const summaries = executeStructuredActions([
      { type: 'mark_supplement', names: ['Vitamina D', 'Creatina'] },
      { type: 'add_goal', title: 'Conhecer o Japão', category: 'Viagens' },
      { type: 'complete_task', text: 'Revisar projeto da sala', done: true },
    ]);

    expect(summaries.length).toBe(4);
    const state = usePlannerStore.getState();
    expect(state.dailyLogs[TEST_DATE]?.suplementos?.sup_vit_d).toBe(true);
    expect(state.dailyLogs[TEST_DATE]?.suplementos?.sup_creatina).toBe(true);
    expect(state.goals.some((g) => g.title === 'Conhecer o Japão' && g.category === 'Lazer')).toBe(true);
    expect(state.tasks.find((t) => t.text === 'Revisar projeto da sala')?.done).toBe(true);
  });

  it('handles compound morning log "Bom dia, Gemini! Olha, acabei de tomar a minha creatina e o meu ômega e acabei de beber um copo de água" without creating tasks', () => {
    const beforeTasks = usePlannerStore.getState().tasks.length;
    const res = handleLocalCommand(
      'Bom dia, Gemini! Olha, acabei de tomar a minha creatina e o meu ômega e acabei de beber um copo de água'
    );

    expect(res.reply).toContain('Creatina');
    expect(res.reply).toContain('Ômega 3');
    expect(res.reply).toContain('0,25 L');
    const state = usePlannerStore.getState();
    expect(state.dailyLogs[TEST_DATE]?.suplementos?.sup_creatina).toBe(true);
    expect(state.dailyLogs[TEST_DATE]?.suplementos?.sup_omega_3).toBe(true);
    expect(state.dailyLogs[TEST_DATE]?.agua).toBe(0.25);
    expect(state.tasks.length).toBe(beforeTasks);
  });

  it('handles natural supplement phrasing "Acabei de comprar whey. Então eu quero que você adicione aí nos meus suplementos uma dose de whey diariamente" without creating tasks', () => {
    const beforeTasks = usePlannerStore.getState().tasks.length;
    const res = handleLocalCommand(
      'Acabei de comprar whey. Então eu quero que você adicione aí nos meus suplementos uma dose de whey diariamente'
    );

    expect(res.reply).toContain('Whey');
    const state = usePlannerStore.getState();
    expect(state.supplements.some((s) => s.name === 'Whey' && !s.days)).toBe(true);
    expect(state.tasks.length).toBe(beforeTasks);
  });

  it('does not turn mid-sentence conversational prompt about disciplina into an Agenda task', () => {
    const beforeTasks = usePlannerStore.getState().tasks.length;
    const res = handleLocalCommand(
      'Vamos lá, chat, vou fazer o teste mais uma vez: eu quero que você me explique sobre disciplina'
    );

    expect(res.actions).toHaveLength(0);
    expect(res.reply).toContain('pergunta aberta');
    expect(usePlannerStore.getState().tasks.length).toBe(beforeTasks);
  });

  it('does not add reading pages or Agenda tasks for "Chat, me fale um pouco sobre técnicas de leitura para manter o foco"', () => {
    const beforeTasks = usePlannerStore.getState().tasks.length;
    const beforeReading = usePlannerStore.getState().dailyLogs[TEST_DATE]?.leitura ?? 0;
    const res = handleLocalCommand(
      'Chat, me fale um pouco sobre técnicas de leitura para manter o foco'
    );

    expect(res.actions).toHaveLength(0);
    expect(res.reply).toContain('pergunta aberta');
    const state = usePlannerStore.getState();
    expect(state.dailyLogs[TEST_DATE]?.leitura ?? 0).toBe(beforeReading);
    expect(state.tasks.length).toBe(beforeTasks);
  });

  it('executes new full-access structured actions and forwards multi-turn history', async () => {
    const store = usePlannerStore.getState();
    store.addGoal({
      title: 'Livros 2027',
      category: 'Aprender',
      type: 'quantity',
      target: 12,
      unit: 'livros',
    });
    store.addTask({ text: 'Ligação antiga', date: TEST_DATE, time: '10:00' });

    const summaries = executeStructuredActions([
      { type: 'adjust_goal_quantity', goalTitle: 'Livros 2027', delta: 2 },
      { type: 'create_screen', name: 'Ideias', screenType: 'notes', blockTitle: 'Rascunhos' },
      { type: 'append_note', screenName: 'Ideias', text: 'Focar em leitura matinal' },
      { type: 'update_review', field: 'good', text: 'Constância nos treinos', rating: 9 },
      { type: 'delete_task', text: 'Ligação antiga' },
    ]);

    expect(summaries).toHaveLength(5);
    const state = usePlannerStore.getState();
    expect(state.goals.find((g) => g.title === 'Livros 2027')?.current).toBe(2);
    const ideas = state.customScreens.find((s) => s.name === 'Ideias');
    expect(ideas?.type).toBe('notes');
    expect(ideas?.blocks[0].content).toContain('Focar em leitura matinal');
    const monthKey = TEST_DATE.slice(0, 7);
    expect(state.reviews[monthKey]?.good).toContain('Constância nos treinos');
    expect(state.reviews[monthKey]?.rating).toBe(9);
    expect(state.tasks.some((t) => t.text === 'Ligação antiga')).toBe(false);

    // Multi-turn history forwarded to Gemini API
    store.updateIntegrations({
      geminiApiKey: 'test-key-local',
      geminiModel: 'gemini-3.5-flash-lite',
    });
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ text: JSON.stringify({ reply: 'Ótimo progresso!', actions: [] }) }],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    try {
      const apiRes = await runGeminiRequest('E agora, o que você sugere?', [
        { role: 'user', text: 'Tomei creatina' },
        { role: 'assistant', text: 'Marquei Creatina!', actions: ['Suplemento "Creatina" marcado!'] },
      ]);
      expect(apiRes.usedApi).toBe(true);
      const sentBody = JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body));
      expect(sentBody.contents).toHaveLength(3);
      expect(sentBody.contents[0].role).toBe('user');
      expect(sentBody.contents[1].role).toBe('model');
      expect(sentBody.contents[2].role).toBe('user');
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('resets daily water to 0 for reset commands instead of adding volume or tasks', () => {
    const beforeTasks = usePlannerStore.getState().tasks.length;
    const phrases = ['Zerar a água, por favor', 'Pode zerar a água?', 'Limpar água'];

    for (const phrase of phrases) {
      handleLocalCommand('Bebi 1L de água');
      expect(usePlannerStore.getState().dailyLogs[TEST_DATE]?.agua).toBe(1);

      const res = handleLocalCommand(phrase);
      expect(usePlannerStore.getState().dailyLogs[TEST_DATE]?.agua).toBe(0);
      expect(res.reply).toContain('0,00 L');
      expect(res.reply.toLowerCase()).toContain('zerada');
      expect(usePlannerStore.getState().tasks.length).toBe(beforeTasks);
    }
  });

  it('handles structured set_water 0 reset and negative add_water subtraction safely', () => {
    handleLocalCommand('Bebi 1L de água');
    expect(usePlannerStore.getState().dailyLogs[TEST_DATE]?.agua).toBe(1);

    const resetSummary = executeStructuredActions([{ type: 'set_water', liters: 0 }]);
    expect(resetSummary).toEqual(['Água zerada (0,00 L)']);
    expect(usePlannerStore.getState().dailyLogs[TEST_DATE]?.agua).toBe(0);

    // Subtração segura sem ficar negativo
    const underflowSummary = executeStructuredActions([{ type: 'add_water', liters: -0.25 }]);
    expect(underflowSummary).toEqual(['Água atualizada para 0,00 L']);
    expect(usePlannerStore.getState().dailyLogs[TEST_DATE]?.agua).toBe(0);

    handleLocalCommand('Bebi 1L de água');
    const subSummary = executeStructuredActions([{ type: 'add_water', liters: -0.25 }]);
    expect(subSummary).toEqual(['Água atualizada para 0,75 L']);
    expect(usePlannerStore.getState().dailyLogs[TEST_DATE]?.agua).toBe(0.75);
  });

  it('removes matching Carreira goal even with noisy voice phrasing without creating Agenda tasks', () => {
    const beforeTasks = usePlannerStore.getState().tasks.length;
    const beforeGoals = usePlannerStore.getState().goals.length;
    expect(
      usePlannerStore.getState().goals.some((g) => g.title === 'Elevar padrão dos projetos na marcenaria')
    ).toBe(true);

    const res = handleLocalCommand(
      'Remove a meta que está na aba Metas 2027, tem a aba Carreira e lá tem uma meta relacionada com a maçã de projetos. Remove essa meta para mim'
    );

    expect(res.reply).toContain('Elevar padrão dos projetos na marcenaria');
    expect(res.reply).toContain('Carreira');
    const state = usePlannerStore.getState();
    expect(state.goals.length).toBe(beforeGoals - 1);
    expect(state.goals.some((g) => g.title === 'Elevar padrão dos projetos na marcenaria')).toBe(false);
    expect(state.tasks.length).toBe(beforeTasks);
  });

  it('executes full CRUD structured actions across goals, habits, reading, tasks, screens, and navigation', async () => {
    const store = usePlannerStore.getState();
    const targetGoal = store.goals.find((g) => g.category === 'Carreira')!;
    store.addCustomHabit({ name: 'Alongamento', target: 1, unit: '' });
    store.addTask({ text: 'Tarefa atrasada', date: '2027-02-01', time: '' });
    store.addReading(TEST_DATE, 15);
    const listScreenId = store.createCustomScreen({
      name: 'Compras',
      type: 'checklist',
      blockTitle: 'Mercado',
    })!;
    const blockId = usePlannerStore
      .getState()
      .customScreens.find((s) => s.id === listScreenId)!.blocks[0].id;
    store.addChecklistItem(listScreenId, blockId, 'Café');
    store.addChecklistItem(listScreenId, blockId, 'Leite');
    const leiteId = usePlannerStore
      .getState()
      .customScreens.find((s) => s.id === listScreenId)!
      .blocks[0].items!.find((i) => i.text === 'Leite')!.id;
    store.toggleChecklistItem(listScreenId, blockId, leiteId);

    const summaries = executeStructuredActions([
      { type: 'add_goal_step', goalId: targetGoal.id, stepText: 'Atualizar catálogo' },
      { type: 'delete_goal', goalId: targetGoal.id },
      { type: 'toggle_habit_active', name: 'Sem açúcar', active: false },
      { type: 'set_habit_target', name: 'Água', target: 3 },
      { type: 'remove_custom_habit', name: 'Alongamento' },
      { type: 'set_reading', pages: 0 },
      { type: 'bring_task_to_today', text: 'Tarefa atrasada' },
      { type: 'clear_completed_checklist', screenName: 'Compras' },
      { type: 'delete_checklist_item', screenName: 'Compras', text: 'Café' },
      { type: 'rename_screen', screenName: 'Compras', newName: 'Mercado' },
      { type: 'create_screen', name: 'Rascunhos', screenType: 'notes', blockTitle: 'Geral' },
      { type: 'set_note', screenName: 'Rascunhos', text: 'Texto substituído' },
      { type: 'delete_screen', screenName: 'Rascunhos' },
      { type: 'navigate_tab', tab: 'Metas 2027' },
      { type: 'set_date', date: '2027-03-15' },
    ]);

    expect(summaries.length).toBe(15);
    const state = usePlannerStore.getState();
    expect(state.goals.some((g) => g.id === targetGoal.id)).toBe(false);
    expect(state.habits.find((h) => h.id === 'sem_acucar')?.active).toBe(false);
    expect(state.habits.find((h) => h.id === 'agua')?.target).toBe(3);
    expect(state.habits.some((h) => h.name === 'Alongamento')).toBe(false);
    expect(state.dailyLogs[TEST_DATE]?.leitura).toBe(0);
    expect(state.customScreens.find((s) => s.id === listScreenId)?.name).toBe('Mercado');
    expect(state.customScreens.find((s) => s.id === listScreenId)?.blocks[0].items).toEqual([]);
    expect(state.customScreens.some((s) => s.name === 'Rascunhos')).toBe(false);
    expect(state.activeTab).toBe('metas');
    expect(state.selectedDateKey).toBe('2027-03-15');

    // Verify systemInstruction contains goal IDs, delete_goal, and anti-refusal rule
    store.updateIntegrations({
      geminiApiKey: 'test-key-local',
      geminiModel: 'gemini-3.5-flash-lite',
    });
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ text: JSON.stringify({ reply: 'Pronto!', actions: [] }) }],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    try {
      await runGeminiRequest('Oi');
      const sentBody = JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body));
      const sysText = String(sentBody.systemInstruction?.parts?.[0]?.text ?? '');
      expect(sysText).toContain('delete_goal');
      expect(sysText).toContain('[id=');
      expect(sysText).toContain('NUNCA responda "como sou um assistente de texto');
      expect(sysText).toContain('Correr 5 km contínuos com ritmo confortável');
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('edits and deletes individual goal steps via structured actions and offline command without deleting the goal', () => {
    const store = usePlannerStore.getState();
    store.addGoal({
      title: 'Estudar para projetos',
      category: 'Carreira',
      type: 'steps',
      steps: ['Primeiro passo', 'Adquirir um curso', 'Estudar as aulas do curso'],
    });
    const beforeTasks = usePlannerStore.getState().tasks.length;
    const goal = usePlannerStore.getState().goals.find((g) => g.title === 'Estudar para projetos')!;

    const editSummary = executeStructuredActions([
      {
        type: 'edit_goal_step',
        goalId: goal.id,
        stepText: 'Adquirir um curso',
        newText: 'Comprar curso de projetos',
      },
    ]);
    expect(editSummary).toEqual([
      'Passo atualizado para "Comprar curso de projetos" em "Estudar para projetos"!',
    ]);
    expect(
      usePlannerStore
        .getState()
        .goals.find((g) => g.id === goal.id)
        ?.steps.map((s) => s.text)
    ).toContain('Comprar curso de projetos');

    const delRes = handleLocalCommand("Exclua o passo 'Primeiro passo' da meta 'Estudar para projetos'");
    expect(delRes.reply).toContain('Primeiro passo');
    expect(delRes.reply).toContain('Estudar para projetos');

    const state = usePlannerStore.getState();
    const updatedGoal = state.goals.find((g) => g.id === goal.id);
    expect(updatedGoal).toBeDefined();
    expect(updatedGoal?.steps.map((s) => s.text)).toEqual([
      'Comprar curso de projetos',
      'Estudar as aulas do curso',
    ]);
    expect(state.tasks.length).toBe(beforeTasks);
  });

  it('updates goal target and title via update_goal structured action', () => {
    const booksGoal = usePlannerStore
      .getState()
      .goals.find((g) => g.title === 'Ler 12 livros em 2027')!;

    const summary = executeStructuredActions([
      {
        type: 'update_goal',
        goalId: booksGoal.id,
        title: 'Ler 15 livros em 2027',
        target: 15,
      },
    ]);

    expect(summary).toHaveLength(1);
    const updated = usePlannerStore.getState().goals.find((g) => g.id === booksGoal.id)!;
    expect(updated.title).toBe('Ler 15 livros em 2027');
    expect(updated.target).toBe(15);
  });

  it('parses exact bedtime and wake-up times for "Fui dormir meia-noite e acordei 6:30"', () => {
    const beforeTasks = usePlannerStore.getState().tasks.length;
    const res = handleLocalCommand(
      'Ajuste o horário que eu fui dormir: fui dormir meia-noite e acordei 6:30'
    );

    expect(res.reply).toContain('00:00');
    expect(res.reply).toContain('06:30');
    expect(res.reply).toContain('6h30');
    const state = usePlannerStore.getState();
    expect(state.dailyLogs[TEST_DATE]?.sleepStart).toBe(0);
    expect(state.dailyLogs[TEST_DATE]?.sleepWake).toBe(390);
    expect(state.dailyLogs[TEST_DATE]?.sono).toBe(6.5);
    expect(state.tasks.length).toBe(beforeTasks);

    const summary = executeStructuredActions([
      { type: 'set_sleep', startTime: '23:30', wakeTime: '07:00' },
    ]);
    expect(summary).toEqual(['Sono registrado: 23:30 às 07:00 (7h30)']);
    expect(usePlannerStore.getState().dailyLogs[TEST_DATE]?.sleepStart).toBe(1410);
    expect(usePlannerStore.getState().dailyLogs[TEST_DATE]?.sleepWake).toBe(420);
    expect(usePlannerStore.getState().dailyLogs[TEST_DATE]?.sono).toBe(7.5);
  });

  it('handles morning briefing, pattern analysis, energy, minimalMode, shift supplements and move-to-tomorrow', () => {
    const store = usePlannerStore.getState();
    store.addTask({ text: 'Preparar proposta', date: TEST_DATE, time: '10:00' });
    const propTask = usePlannerStore.getState().tasks.find((t) => t.text === 'Preparar proposta')!;
    store.toggleTaskPriority(propTask.id, true);

    store.saveSupplementsList([
      { id: 'sup_m1', name: 'Creatina', shift: 'manha' },
      { id: 'sup_m2', name: 'Ômega 3', shift: 'manha' },
      { id: 'sup_n1', name: 'Magnésio', shift: 'noite' },
    ]);

    const briefingRes = handleLocalCommand('Me dê meu briefing da manhã');
    expect(briefingRes.reply).toContain('Preparar proposta');
    expect(briefingRes.actions).toEqual([]);

    const insightsRes = handleLocalCommand('Analise meus padrões de sono, humor e hábitos');
    expect(insightsRes.reply).toContain('Padrões detectados');
    expect(insightsRes.actions).toEqual([]);

    const energyRes = handleLocalCommand('Estou com energia baixa hoje');
    expect(usePlannerStore.getState().dailyLogs[TEST_DATE]?.energia).toBe('baixa');
    expect(usePlannerStore.getState().dailyLogs[TEST_DATE]?.humor).toBeNull();
    expect(energyRes.actions.length).toBeGreaterThan(0);

    handleLocalCommand('Ativar dia leve');
    expect(usePlannerStore.getState().dailyLogs[TEST_DATE]?.minimalMode).toBe(true);

    handleLocalCommand('Tomei os suplementos da manhã');
    const supMap = usePlannerStore.getState().dailyLogs[TEST_DATE]?.suplementos ?? {};
    expect(supMap.sup_m1).toBe(true);
    expect(supMap.sup_m2).toBe(true);
    expect(supMap.sup_n1).toBeUndefined();

    handleLocalCommand('Passar preparar proposta para amanhã');
    const moved = usePlannerStore.getState().tasks.find((t) => t.id === propTask.id)!;
    expect(moved.date).not.toBe(TEST_DATE);

    const structSummary = executeStructuredActions([
      { type: 'set_energy', energy: 'alta' },
      { type: 'toggle_minimal_mode', enabled: false },
      { type: 'mark_supplement_shift', shift: 'noite', done: true },
    ]);
    expect(structSummary.length).toBe(3);
    expect(usePlannerStore.getState().dailyLogs[TEST_DATE]?.energia).toBe('alta');
    expect(usePlannerStore.getState().dailyLogs[TEST_DATE]?.minimalMode).toBe(false);
    expect(usePlannerStore.getState().dailyLogs[TEST_DATE]?.suplementos?.sup_n1).toBe(true);
  });

  it('summarizes evening voice journal locally and via mocked Gemini API', async () => {
    const local = analyzeEveningJournalLocal(
      'Olha, hoje foi um dia produtivo e treinei bem, mas terminei cansado'
    );
    expect(local.usedApi).toBe(false);
    expect(local.highlight).toContain('Hoje foi um dia produtivo');
    expect(local.mood).toBe('bem');
    expect(local.energy).toBe('baixa');

    // Sem chave: fallback local imediato
    const offline = await summarizeEveningVoiceEntry('Dia ótimo com muita energia no treino');
    expect(offline.usedApi).toBe(false);
    expect(offline.mood).toBe('otimo');
    expect(offline.energy).toBe('alta');

    // Com chave: usa resposta JSON do Gemini
    usePlannerStore.getState().updateIntegrations({
      geminiApiKey: 'test-key-local',
      geminiModel: 'gemini-3.5-flash-lite',
    });
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      highlight: 'Concluí o orçamento principal e treinei com foco.',
                      mood: 'otimo',
                      energy: 'media',
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    try {
      const apiRes = await summarizeEveningVoiceEntry('fiz tudo que precisava');
      expect(apiRes.usedApi).toBe(true);
      expect(apiRes.highlight).toBe('Concluí o orçamento principal e treinei com foco.');
      expect(apiRes.mood).toBe('otimo');
      expect(apiRes.energy).toBe('media');
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
