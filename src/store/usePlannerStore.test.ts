import { beforeEach, describe, expect, it } from 'vitest';
import {
  formatSupplementDaysLabel,
  getGoalProgress,
  getNoSugarStats,
  getSupplementsForDate,
} from '@/utils/selectors';
import {
  DEFAULT_FIREBASE_PATH,
  DEFAULT_FIREBASE_URL,
  DEFAULT_GEMINI_MODEL,
  getDefaultIntegrations,
  normalizeGeminiModel,
} from './seed';
import { usePlannerStore } from './usePlannerStore';

// Mock minimal localStorage for Node test environment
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

describe('usePlannerStore', () => {
  beforeEach(() => {
    memoryStorage.clear();
    usePlannerStore.getState().resetToSeed();
    usePlannerStore.getState().updateIntegrations({
      firebaseUrl: '',
      firebasePath: 'planner2027',
      geminiApiKey: '',
      geminiModel: DEFAULT_GEMINI_MODEL,
    });
  });

  it('prevents negative values in water, reading, and quantity goals', () => {
    const store = usePlannerStore.getState();
    const dateKey = '2027-01-02';

    store.addWater(dateKey, -0.5);
    expect(usePlannerStore.getState().dailyLogs[dateKey].agua).toBe(0);

    store.addWater(dateKey, 0.5);
    store.addWater(dateKey, -0.25);
    expect(usePlannerStore.getState().dailyLogs[dateKey].agua).toBe(0.25);

    store.addReading(dateKey, -10);
    expect(usePlannerStore.getState().dailyLogs[dateKey].leitura).toBe(0);

    const qtyGoal = usePlannerStore.getState().goals.find((g) => g.type === 'quantity');
    expect(qtyGoal).toBeDefined();
    store.adjustGoalQuantity(qtyGoal!.id, -3);
    expect(usePlannerStore.getState().goals.find((g) => g.id === qtyGoal!.id)?.current).toBe(0);
  });

  it('creates 8 weekly recurring tasks when repeatWeeks=8', () => {
    const initialCount = usePlannerStore.getState().tasks.length;
    usePlannerStore.getState().addTask({
      text: 'Corrida de domingo',
      date: '2027-01-03',
      time: '07:30',
      repeatWeeks: 8,
    });
    const tasks = usePlannerStore.getState().tasks;
    expect(tasks.length).toBe(initialCount + 8);
    const created = tasks.filter((t) => t.text === 'Corrida de domingo');
    expect(created[0].date).toBe('2027-01-03');
    expect(created[7].date).toBe('2027-02-21');
  });

  it('supports Undo when deleting a task or bringing an overdue task to today', () => {
    const firstTask = usePlannerStore.getState().tasks[0];
    usePlannerStore.getState().deleteTask(firstTask.id);
    expect(usePlannerStore.getState().tasks.some((t) => t.id === firstTask.id)).toBe(false);

    const toast = usePlannerStore.getState().toast;
    expect(toast?.onUndo).toBeTypeOf('function');
    toast?.onUndo?.();
    expect(usePlannerStore.getState().tasks.some((t) => t.id === firstTask.id)).toBe(true);
  });

  it('never leaks geminiApiKey or firebaseUrl in getCloudPayload()', () => {
    usePlannerStore.getState().updateIntegrations({
      geminiApiKey: 'AIzaSecretKey12345',
      firebaseUrl: 'https://example-default-rtdb.firebaseio.com',
    });

    const payload = usePlannerStore.getState().getCloudPayload();
    const serialized = JSON.stringify(payload);
    expect(serialized).not.toContain('AIzaSecretKey12345');
    expect(serialized).not.toContain('firebaseio.com');
    expect((payload.settings as unknown as Record<string, unknown>).geminiApiKey).toBeUndefined();
  });

  it('contains zero finance categories in seed goals', () => {
    const categories = new Set(usePlannerStore.getState().goals.map((g) => g.category));
    expect(categories.has('Finanças' as never)).toBe(false);
    expect(categories.size).toBe(5);
  });

  it('tracks supplements per day and syncs target count when editing list', () => {
    const store = usePlannerStore.getState();
    const dateKey = '2027-03-05';
    expect(store.supplements.length).toBeGreaterThanOrEqual(4);

    const firstSup = store.supplements[0];
    store.toggleSupplementForDay(dateKey, firstSup.id);
    expect(usePlannerStore.getState().dailyLogs[dateKey].suplementos?.[firstSup.id]).toBe(true);

    store.saveSupplementsList([
      { id: 's1', name: 'Creatina', shift: 'manha', time: '08:00' },
      { id: 's2', name: 'Magnésio', shift: 'noite' },
    ]);
    const nextState = usePlannerStore.getState();
    expect(nextState.supplements).toHaveLength(2);
    expect(nextState.habits.find((h) => h.id === 'suplementos')?.target).toBe(2);
  });

  it('computes Sem açúcar streak, preserves record on Comi, and restores via Undo', () => {
    const store = usePlannerStore.getState();
    store.setNoSugarOk('2027-04-01');
    store.setNoSugarOk('2027-04-02');
    store.setNoSugarOk('2027-04-03');

    let stats = getNoSugarStats(
      usePlannerStore.getState().dailyLogs,
      '2027-04-03',
      usePlannerStore.getState().noSugarBestRecord
    );
    expect(stats.currentStreak).toBe(3);
    expect(stats.bestRecord).toBe(3);

    // Day 04 unmarked yet preserves streak up to yesterday
    const statsNextDay = getNoSugarStats(
      usePlannerStore.getState().dailyLogs,
      '2027-04-04',
      usePlannerStore.getState().noSugarBestRecord
    );
    expect(statsNextDay.currentStreak).toBe(3);

    // Mark "Comi" on 2027-04-03 -> zeroes streak, keeps record = 3, offers Undo
    store.markNoSugarBroke('2027-04-03');
    stats = getNoSugarStats(
      usePlannerStore.getState().dailyLogs,
      '2027-04-03',
      usePlannerStore.getState().noSugarBestRecord
    );
    expect(stats.currentStreak).toBe(0);
    expect(stats.bestRecord).toBe(3);

    usePlannerStore.getState().toast?.onUndo?.();
    stats = getNoSugarStats(
      usePlannerStore.getState().dailyLogs,
      '2027-04-03',
      usePlannerStore.getState().noSugarBestRecord
    );
    expect(stats.currentStreak).toBe(3);
    expect(stats.bestRecord).toBe(3);
  });

  it('hydrates legacy v2 backup data defensively without undefined errors and locks Hoje/Ajustes visibility', () => {
    const legacyBackup = {
      settings: { name: 'Gabriel', style: 'vidro', tone: 'escuro', autoDark: true, palette: 'vinho' },
      habits: [
        { id: 'sono', name: 'Sono', icon: 'moon', type: 'sleep', target: 8, step: 0.5, unit: 'h', active: true, builtin: true },
        { id: 'agua', name: 'Água', icon: 'droplets', type: 'water', target: 2.5, step: 0.25, unit: 'L', active: true, builtin: true },
        { id: 'treino', name: 'Treino', icon: 'dumbbell', type: 'workout', target: 6, step: 1, unit: 'x/sem', active: true, builtin: true },
        { id: 'leitura', name: 'Leitura', icon: 'book-open', type: 'reading', target: 20, step: 5, unit: 'pág', active: true, builtin: true },
        { id: 'humor', name: 'Humor', icon: 'smile', type: 'mood', target: 1, step: 1, unit: '', active: true, builtin: true },
      ],
      dailyLogs: {
        '2027-01-10': { sono: 7.5, agua: 2, treino: true, leitura: 15, humor: 'bem' },
      },
      tasks: [],
      goals: [],
      reviews: {},
      updatedAt: 1700000000000,
    };

    const ok = usePlannerStore.getState().importBackupData(legacyBackup);
    expect(ok).toBe(true);

    const state = usePlannerStore.getState();
    expect(state.supplements.length).toBeGreaterThan(0);
    expect(state.habits.some((h) => h.id === 'suplementos' && h.active)).toBe(true);
    expect(state.habits.some((h) => h.id === 'sem_acucar' && h.active)).toBe(true);
    expect(state.dailyLogs['2027-01-10'].suplementos).toEqual({});
    expect(state.dailyLogs['2027-01-10'].semAcucar).toBeNull();

    // Hoje and Ajustes must remain locked visible
    state.updateBuiltinScreen('hoje', { visible: false });
    state.updateBuiltinScreen('ajustes', { visible: false });
    expect(usePlannerStore.getState().screenPrefs.hoje.visible).toBe(true);
    expect(usePlannerStore.getState().screenPrefs.ajustes.visible).toBe(true);
  });

  it('supports creating custom screens with multiple checklist/notes blocks', () => {
    const store = usePlannerStore.getState();
    const screenId = store.createCustomScreen({
      name: 'Compras',
      type: 'checklist',
      blockTitle: 'Mercado',
    });
    expect(screenId).toBeTruthy();

    let screen = usePlannerStore.getState().customScreens.find((s) => s.id === screenId)!;
    const firstBlockId = screen.blocks[0].id;
    store.addChecklistItem(screenId!, firstBlockId, 'Café');
    store.addChecklistItem(screenId!, firstBlockId, 'Aveia');
    store.addCustomScreenBlock(screenId!, 'Farmácia');

    screen = usePlannerStore.getState().customScreens.find((s) => s.id === screenId)!;
    expect(screen.blocks).toHaveLength(2);
    const cafeId = screen.blocks[0].items![0].id;
    store.toggleChecklistItem(screenId!, firstBlockId, cafeId);
    store.clearCompletedChecklistItems(screenId!, firstBlockId);

    screen = usePlannerStore.getState().customScreens.find((s) => s.id === screenId)!;
    expect(screen.blocks[0].items?.map((i) => i.text)).toEqual(['Aveia']);
  });

  it('pre-configures default Firebase RTDB URL and /planner2027 path while keeping secrets local', () => {
    const defaults = getDefaultIntegrations();
    expect(defaults.firebaseUrl).toBe(DEFAULT_FIREBASE_URL);
    expect(defaults.firebasePath).toBe(DEFAULT_FIREBASE_PATH);
    expect(defaults.firebaseUrl).toBe('https://cerebro-dois-default-rtdb.firebaseio.com');
    expect(defaults.firebasePath).toBe('planner2027');

    usePlannerStore.getState().updateIntegrations({
      ...defaults,
      geminiApiKey: 'AIzaLocalOnlyKey',
    });

    const payload = usePlannerStore.getState().getCloudPayload();
    const serialized = JSON.stringify(payload);
    expect(serialized).not.toContain('AIzaLocalOnlyKey');
    expect(serialized).not.toContain('cerebro-dois-default-rtdb.firebaseio.com');
  });

  it('filters supplements by scheduled weekday (e.g. Seg–Sex)', () => {
    const store = usePlannerStore.getState();
    store.saveSupplementsList([
      { id: 'sup_wd', name: 'Ômega 3', shift: 'manha', days: [1, 2, 3, 4, 5] },
      { id: 'sup_all', name: 'Creatina', shift: 'manha' },
    ]);

    const allSup = usePlannerStore.getState().supplements;
    expect(formatSupplementDaysLabel(allSup[0].days)).toBe('Seg–Sex');

    // 2027-01-01 is Friday (day 5), 2027-01-02 is Saturday (day 6)
    const friList = getSupplementsForDate(allSup, '2027-01-01');
    const satList = getSupplementsForDate(allSup, '2027-01-02');
    expect(friList.map((s) => s.name)).toEqual(['Ômega 3', 'Creatina']);
    expect(satList.map((s) => s.name)).toEqual(['Creatina']);
  });

  it('auto-migrates deprecated gemini-2.5/2.0/1.5 model ids to gemini-3.5-flash-lite', () => {
    expect(normalizeGeminiModel('gemini-2.5-flash')).toBe('gemini-3.5-flash-lite');
    expect(normalizeGeminiModel('models/gemini-2.5-flash')).toBe('gemini-3.5-flash-lite');
    expect(normalizeGeminiModel('gemini-2.0-flash')).toBe('gemini-3.5-flash-lite');
    expect(normalizeGeminiModel('gemini-1.5-pro')).toBe('gemini-3.5-flash-lite');
    expect(normalizeGeminiModel('')).toBe('gemini-3.5-flash-lite');
    expect(normalizeGeminiModel('models/gemini-3.6-flash')).toBe('gemini-3.6-flash');

    usePlannerStore.getState().updateIntegrations({ geminiModel: 'gemini-2.5-flash' });
    expect(usePlannerStore.getState().integrations.geminiModel).toBe('gemini-3.5-flash-lite');
  });

  it('edits and deletes individual goal steps with undo restoration', () => {
    const store = usePlannerStore.getState();
    store.addGoal({
      title: 'Estudar para projetos',
      category: 'Carreira',
      type: 'steps',
      steps: ['Adquirir um curso', 'Estudar as aulas do curso'],
    });

    const goal = usePlannerStore.getState().goals.find((g) => g.title === 'Estudar para projetos')!;
    const [firstStep, secondStep] = goal.steps;

    store.updateGoalStep(goal.id, firstStep.id, '   ');
    expect(
      usePlannerStore.getState().goals.find((g) => g.id === goal.id)?.steps[0].text
    ).toBe('Adquirir um curso');

    store.updateGoalStep(goal.id, firstStep.id, 'Escolher curso avançado');
    expect(
      usePlannerStore.getState().goals.find((g) => g.id === goal.id)?.steps[0].text
    ).toBe('Escolher curso avançado');

    store.toggleGoalStep(goal.id, secondStep.id);
    expect(getGoalProgress(usePlannerStore.getState().goals.find((g) => g.id === goal.id)!)).toBe(50);

    store.deleteGoalStep(goal.id, firstStep.id);
    const afterDelete = usePlannerStore.getState().goals.find((g) => g.id === goal.id)!;
    expect(afterDelete.steps.map((s) => s.text)).toEqual(['Estudar as aulas do curso']);
    expect(getGoalProgress(afterDelete)).toBe(100);

    const toast = usePlannerStore.getState().toast;
    expect(toast?.onUndo).toBeTypeOf('function');
    toast?.onUndo?.();

    const afterUndo = usePlannerStore.getState().goals.find((g) => g.id === goal.id)!;
    expect(afterUndo.steps.map((s) => s.text)).toEqual([
      'Escolher curso avançado',
      'Estudar as aulas do curso',
    ]);
  });

  it('keeps updatedAt monotonic across future-clock remote merges and avoids bumping it on markSyncedAt', () => {
    const store = usePlannerStore.getState();
    const base = store.getCloudPayload();
    const futureTs = Date.now() + 60_000;

    const merged = store.mergeRemoteData({
      ...base,
      updatedAt: futureTs,
      settings: { ...base.settings, lastSync: null },
    });
    expect(merged).toBe(true);
    expect(usePlannerStore.getState().updatedAt).toBe(futureTs);
    expect(usePlannerStore.getState().settings.lastSync).toBeTruthy();

    const syncIso = '2027-01-01T12:00:00.000Z';
    usePlannerStore.getState().markSyncedAt(syncIso);
    expect(usePlannerStore.getState().settings.lastSync).toBe(syncIso);
    expect(usePlannerStore.getState().updatedAt).toBe(futureTs);

    usePlannerStore.getState().addTask({ text: 'Depois do merge', date: '2027-01-02' });
    expect(usePlannerStore.getState().updatedAt).toBe(futureTs + 1);
  });
});
