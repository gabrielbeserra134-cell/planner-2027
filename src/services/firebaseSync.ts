import { registerCloudPushHandler, usePlannerStore } from '@/store/usePlannerStore';

const DEFAULT_FIREBASE_PATH = 'planner2027';
const PUSH_DEBOUNCE_MS = 400;
const FALLBACK_POLL_MS = 15_000;
const RECONNECT_BACKOFF_MS = [3_000, 6_000, 12_000, 20_000] as const;

let syncTimer: ReturnType<typeof setTimeout> | null = null;
let pullInFlight: Promise<boolean> | null = null;

// Estado do canal SSE (Server-Sent Events) em tempo real
let eventSource: EventSource | null = null;
let activeStreamEndpoint = '';
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let reconnectAttempt = 0;
let fallbackPollTimer: ReturnType<typeof setInterval> | null = null;

function sanitizeFirebasePath(rawPath?: string): string {
  const cleaned = (rawPath ?? '')
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .replace(/\.json$/i, '');
  return cleaned || DEFAULT_FIREBASE_PATH;
}

function isStreamOpen(): boolean {
  return Boolean(eventSource && eventSource.readyState === 1);
}

function setConnectedStatus(): void {
  usePlannerStore.getState().setSyncStatus('ok', isStreamOpen() ? 'Tempo real' : 'Nuvem ok');
}

function closeRealtimeStream(): void {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (eventSource) {
    try {
      eventSource.close();
    } catch {
      // ignora erro ao fechar stream já encerrado
    }
    eventSource = null;
  }
  activeStreamEndpoint = '';
}

/**
 * Monta o endpoint REST do Firebase Realtime Database.
 * Exige URL HTTPS válida e retorna string vazia quando não configurada.
 */
export function getFirebaseEndpoint(overrideUrl?: string, overridePath?: string): string {
  const { integrations } = usePlannerStore.getState();
  const rawUrl = (overrideUrl ?? integrations.firebaseUrl ?? '').trim().replace(/\/+$/, '');
  if (!rawUrl || !rawUrl.startsWith('https://')) {
    return '';
  }

  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' || !parsed.hostname) {
      return '';
    }
  } catch {
    return '';
  }

  const path = sanitizeFirebasePath(overridePath ?? integrations.firebasePath);
  return `${rawUrl}/${path}.json`;
}

/**
 * Envia o snapshot sincronizável da store para o Firebase RTDB via PUT.
 * Usa exclusivamente getCloudPayload(), garantindo que geminiApiKey e
 * credenciais locais NUNCA sejam enviadas para a nuvem.
 */
export async function pushToFirebase(): Promise<boolean> {
  const state = usePlannerStore.getState();
  const endpoint = getFirebaseEndpoint();

  if (!endpoint) {
    state.setSyncStatus('local', 'Salvo local');
    return false;
  }

  state.setSyncStatus('syncing', 'Sincronizando...');

  try {
    const syncedAt = new Date().toISOString();
    const cloudPayload = state.getCloudPayload();
    const payload = {
      ...cloudPayload,
      settings: {
        ...cloudPayload.settings,
        lastSync: syncedAt,
      },
    };

    const res = await fetch(endpoint, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const latestState = usePlannerStore.getState();
    latestState.markSyncedAt(syncedAt);
    setConnectedStatus();
    return true;
  } catch {
    usePlannerStore.getState().setSyncStatus('err', 'Offline / Erro');
    return false;
  }
}

/**
 * Baixa o snapshot remoto do Firebase RTDB via GET e mescla apenas se
 * remote.updatedAt for mais recente que o estado local, preservando
 * integralmente `integrations` locais.
 */
export async function pullFromFirebase(
  showFeedback = false,
  options?: { silent?: boolean }
): Promise<boolean> {
  if (pullInFlight) {
    return pullInFlight;
  }

  const run = async (): Promise<boolean> => {
    const state = usePlannerStore.getState();
    const endpoint = getFirebaseEndpoint();

    if (!endpoint) {
      state.setSyncStatus('local', 'Salvo local');
      if (showFeedback) {
        state.showToast('Configure uma URL HTTPS do Firebase em Do seu jeito.');
      }
      return false;
    }

    if (!options?.silent) {
      state.setSyncStatus('syncing', 'Baixando...');
    }

    try {
      const res = await fetch(endpoint, { method: 'GET' });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const remote: unknown = await res.json();
      const latestState = usePlannerStore.getState();
      const updated = latestState.mergeRemoteData(remote);

      if (updated && showFeedback) {
        latestState.showToast('Atualizado da nuvem!');
      } else if (showFeedback) {
        latestState.showToast(
          remote ? 'Já está na versão mais recente.' : 'Nenhum dado encontrado na nuvem ainda.'
        );
      }

      setConnectedStatus();
      return true;
    } catch {
      const latestState = usePlannerStore.getState();
      if (!options?.silent) {
        latestState.setSyncStatus('err', 'Erro no sync');
      }
      if (showFeedback) {
        latestState.showToast('Não foi possível conectar ao Firebase.');
      }
      return false;
    }
  };

  pullInFlight = run().finally(() => {
    pullInFlight = null;
  });

  return pullInFlight;
}

/**
 * Agenda envio automático com debounce curto após alterações locais.
 */
export function scheduleCloudPush(): void {
  if (syncTimer) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }

  const endpoint = getFirebaseEndpoint();
  if (!endpoint) {
    return;
  }

  usePlannerStore.getState().setSyncStatus('syncing', 'Sincronizando...');
  syncTimer = setTimeout(() => {
    syncTimer = null;
    void pushToFirebase();
  }, PUSH_DEBOUNCE_MS);
}

/**
 * Abre (ou mantém) um canal SSE (EventSource) nativo no Firebase RTDB.
 * Qualquer alteração feita em outro aparelho atualiza a tela instantaneamente sem F5.
 */
export function connectRealtimeStream(): void {
  const endpoint = getFirebaseEndpoint();
  if (!endpoint) {
    closeRealtimeStream();
    return;
  }

  if (typeof EventSource === 'undefined') {
    return;
  }

  // Já conectado ou conectando ao mesmo endpoint
  if (eventSource && activeStreamEndpoint === endpoint && eventSource.readyState !== 2) {
    return;
  }

  closeRealtimeStream();
  activeStreamEndpoint = endpoint;

  const es = new EventSource(endpoint);
  eventSource = es;

  es.onopen = () => {
    if (eventSource !== es) return;
    reconnectAttempt = 0;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    usePlannerStore.getState().setSyncStatus('ok', 'Tempo real');
  };

  es.addEventListener('put', (evt) => {
    if (eventSource !== es) return;
    try {
      const rawData = (evt as MessageEvent<string>).data;
      if (!rawData) return;
      const payload = JSON.parse(rawData) as { path?: string; data?: unknown };
      if (payload.path === '/' && payload.data && typeof payload.data === 'object') {
        usePlannerStore.getState().mergeRemoteData(payload.data);
        setConnectedStatus();
      } else if (payload.path && payload.path !== '/') {
        void pullFromFirebase(false, { silent: true });
      }
    } catch {
      // ignora payload malformado sem derrubar o stream
    }
  });

  es.addEventListener('patch', () => {
    if (eventSource !== es) return;
    void pullFromFirebase(false, { silent: true });
  });

  es.addEventListener('cancel', () => {
    if (eventSource !== es) return;
    closeRealtimeStream();
  });

  es.addEventListener('auth_revoked', () => {
    if (eventSource !== es) return;
    closeRealtimeStream();
  });

  es.onerror = () => {
    if (eventSource !== es) return;
    try {
      es.close();
    } catch {
      // ignora
    }
    eventSource = null;
    activeStreamEndpoint = '';

    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
    }

    const delay =
      RECONNECT_BACKOFF_MS[Math.min(reconnectAttempt, RECONNECT_BACKOFF_MS.length - 1)];
    reconnectAttempt += 1;

    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      if (getFirebaseEndpoint() === endpoint) {
        connectRealtimeStream();
      }
    }, delay);
  };
}

/**
 * Inicializa a sincronização automática em tempo real:
 * - push com debounce curto (400 ms)
 * - pull inicial + listener SSE nativo (EventSource)
 * - reconexão e catch-up quando a aba volta a ficar visível/online
 * - fallback de polling (15 s) somente se o stream SSE estiver fechado
 */
export function initFirebaseSync(): () => void {
  registerCloudPushHandler(() => {
    scheduleCloudPush();
  });

  let lastWatchedEndpoint = getFirebaseEndpoint();

  if (lastWatchedEndpoint) {
    void pullFromFirebase(false);
    connectRealtimeStream();
  } else {
    closeRealtimeStream();
    usePlannerStore.getState().setSyncStatus('local', 'Salvo local');
  }

  const unsubscribeStore = usePlannerStore.subscribe((state) => {
    const nextEndpoint = getFirebaseEndpoint(
      state.integrations.firebaseUrl,
      state.integrations.firebasePath
    );
    if (nextEndpoint === lastWatchedEndpoint) return;
    lastWatchedEndpoint = nextEndpoint;

    if (nextEndpoint) {
      reconnectAttempt = 0;
      void pullFromFirebase(false);
      connectRealtimeStream();
    } else {
      closeRealtimeStream();
      usePlannerStore.getState().setSyncStatus('local', 'Salvo local');
    }
  });

  const handleResume = () => {
    if (!getFirebaseEndpoint()) return;
    connectRealtimeStream();
    void pullFromFirebase(false, { silent: true });
  };

  const handleVisibilityChange = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      handleResume();
    }
  };

  const hasBrowserWindow = typeof window !== 'undefined' && typeof document !== 'undefined';
  if (hasBrowserWindow) {
    window.addEventListener('online', handleResume);
    window.addEventListener('focus', handleResume);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    fallbackPollTimer = setInterval(() => {
      if (
        document.visibilityState === 'visible' &&
        Boolean(getFirebaseEndpoint()) &&
        !isStreamOpen()
      ) {
        connectRealtimeStream();
        void pullFromFirebase(false, { silent: true });
      }
    }, FALLBACK_POLL_MS);
  }

  return () => {
    if (syncTimer) {
      clearTimeout(syncTimer);
      syncTimer = null;
    }
    if (fallbackPollTimer) {
      clearInterval(fallbackPollTimer);
      fallbackPollTimer = null;
    }
    if (hasBrowserWindow) {
      window.removeEventListener('online', handleResume);
      window.removeEventListener('focus', handleResume);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    }
    unsubscribeStore();
    closeRealtimeStream();
    registerCloudPushHandler(null);
  };
}
