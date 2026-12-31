import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePlannerStore } from '@/store/usePlannerStore';
import { initFirebaseSync } from './firebaseSync';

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

type Listener = (evt: MessageEvent<string>) => void;

class MockEventSource {
  static instances: MockEventSource[] = [];
  readonly url: string;
  readyState = 0; // CONNECTING
  closed = false;
  onopen: (() => void) | null = null;
  onerror: (() => void) | null = null;
  private listeners = new Map<string, Listener[]>();

  constructor(url: string) {
    this.url = url;
    MockEventSource.instances.push(this);
  }

  addEventListener(type: string, cb: Listener): void {
    const list = this.listeners.get(type) ?? [];
    list.push(cb);
    this.listeners.set(type, list);
  }

  close(): void {
    this.readyState = 2; // CLOSED
    this.closed = true;
  }

  triggerOpen(): void {
    this.readyState = 1; // OPEN
    this.onopen?.();
  }

  emit(type: string, data: unknown): void {
    const evt = { data: JSON.stringify(data) } as MessageEvent<string>;
    for (const cb of this.listeners.get(type) ?? []) {
      cb(evt);
    }
  }
}

describe('firebaseSync realtime SSE', () => {
  const ORIGINAL_ES = globalThis.EventSource;
  let fetchSpy: { mockRestore: () => void };

  beforeEach(() => {
    memoryStorage.clear();
    MockEventSource.instances = [];
    Object.defineProperty(globalThis, 'EventSource', {
      value: MockEventSource,
      configurable: true,
      writable: true,
    });

    fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(null), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const store = usePlannerStore.getState();
    store.resetToSeed();
    store.updateIntegrations({
      firebaseUrl: 'https://example-rtdb.firebaseio.com',
      firebasePath: 'planner2027',
      firebaseDisabled: false,
      geminiApiKey: 'local-secret-key',
      geminiModel: 'gemini-3.5-flash-lite',
    });
  });

  afterEach(() => {
    fetchSpy.mockRestore();
    Object.defineProperty(globalThis, 'EventSource', {
      value: ORIGINAL_ES,
      configurable: true,
      writable: true,
    });
  });

  it('connects SSE EventSource, sets Tempo real status on open, and closes on cleanup', () => {
    const cleanup = initFirebaseSync();

    expect(MockEventSource.instances).toHaveLength(1);
    const es = MockEventSource.instances[0];
    expect(es.url).toBe('https://example-rtdb.firebaseio.com/planner2027.json');

    es.triggerOpen();
    expect(usePlannerStore.getState().syncStatus).toBe('ok');
    expect(usePlannerStore.getState().syncLabel).toBe('Tempo real');

    cleanup();
    expect(es.closed).toBe(true);
  });

  it('applies newer remote SSE put events live without clobbering local geminiApiKey', () => {
    const cleanup = initFirebaseSync();
    const es = MockEventSource.instances[0];
    es.triggerOpen();

    const basePayload = usePlannerStore.getState().getCloudPayload();
    const remoteTask = {
      id: 'remote-task-1',
      date: '2027-02-10',
      time: '16:30',
      text: 'Adicionada no celular',
      done: false,
    };

    es.emit('put', {
      path: '/',
      data: {
        ...basePayload,
        updatedAt: basePayload.updatedAt + 5000,
        tasks: [...basePayload.tasks, remoteTask],
      },
    });

    const state = usePlannerStore.getState();
    expect(state.tasks.some((t) => t.id === 'remote-task-1' && t.text === 'Adicionada no celular')).toBe(
      true
    );
    expect(state.integrations.geminiApiKey).toBe('local-secret-key');

    cleanup();
  });

  it('ignores stale SSE put events with older updatedAt', () => {
    const cleanup = initFirebaseSync();
    const es = MockEventSource.instances[0];
    es.triggerOpen();

    usePlannerStore.getState().addTask({
      text: 'Tarefa local mais nova',
      date: '2027-02-10',
      time: '09:00',
    });
    const currentPayload = usePlannerStore.getState().getCloudPayload();

    es.emit('put', {
      path: '/',
      data: {
        ...currentPayload,
        updatedAt: currentPayload.updatedAt - 1000,
        tasks: [],
      },
    });

    expect(
      usePlannerStore.getState().tasks.some((t) => t.text === 'Tarefa local mais nova')
    ).toBe(true);

    cleanup();
  });

  it('reconnects SSE when firebaseUrl/path changes and closes when disabled', () => {
    const cleanup = initFirebaseSync();
    expect(MockEventSource.instances).toHaveLength(1);
    const first = MockEventSource.instances[0];

    usePlannerStore.getState().updateIntegrations({
      firebasePath: 'planner2027_alt',
    });
    expect(first.closed).toBe(true);
    expect(MockEventSource.instances).toHaveLength(2);
    const second = MockEventSource.instances[1];
    expect(second.url).toBe('https://example-rtdb.firebaseio.com/planner2027_alt.json');

    usePlannerStore.getState().updateIntegrations({
      firebaseUrl: '',
      firebaseDisabled: true,
    });
    expect(second.closed).toBe(true);
    expect(usePlannerStore.getState().syncStatus).toBe('local');
    expect(usePlannerStore.getState().syncLabel).toBe('Salvo local');

    cleanup();
  });
});
