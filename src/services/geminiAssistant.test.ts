import { beforeEach, describe, expect, it } from 'vitest';
import { usePlannerStore } from '@/store/usePlannerStore';
import { parseDateKey } from '@/utils/date';
import { countWeeklyWorkouts, getDayRatio } from '@/utils/selectors';
import { handleLocalCommand, runGeminiRequest } from './geminiAssistant';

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
      geminiModel: 'gemini-2.5-flash',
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
});
