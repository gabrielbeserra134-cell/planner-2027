import { registerCloudPushHandler, usePlannerStore } from '@/store/usePlannerStore';

const DEFAULT_FIREBASE_PATH = 'planner2027';
const PUSH_DEBOUNCE_MS = 900;

let syncTimer: ReturnType<typeof setTimeout> | null = null;
let pullInFlight: Promise<boolean> | null = null;

function sanitizeFirebasePath(rawPath?: string): string {
  const cleaned = (rawPath ?? '')
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .replace(/\.json$/i, '');
  return cleaned || DEFAULT_FIREBASE_PATH;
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
    latestState.setSyncStatus('ok', 'Nuvem ok');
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
export async function pullFromFirebase(showFeedback = false): Promise<boolean> {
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

    state.setSyncStatus('syncing', 'Baixando...');

    try {
      const res = await fetch(endpoint, { method: 'GET' });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const remote: unknown = await res.json();
      const latestState = usePlannerStore.getState();
      const updated = latestState.mergeRemoteData(remote);

      if (updated) {
        latestState.markSyncedAt(new Date().toISOString());
        if (showFeedback) {
          latestState.showToast('Atualizado da nuvem!');
        }
      } else if (showFeedback) {
        latestState.showToast(
          remote ? 'Já está na versão mais recente.' : 'Nenhum dado encontrado na nuvem ainda.'
        );
      }

      usePlannerStore.getState().setSyncStatus('ok', 'Nuvem ok');
      return true;
    } catch {
      const latestState = usePlannerStore.getState();
      latestState.setSyncStatus('err', 'Erro no sync');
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
 * Agenda envio automático com debounce de 900ms após alterações locais.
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
 * Inicializa a sincronização automática conectando `scheduleCloudPush` à store
 * e executando um pull inicial silencioso caso exista URL configurada.
 * Retorna função de limpeza compatível com useEffect.
 */
export function initFirebaseSync(): () => void {
  registerCloudPushHandler(() => {
    scheduleCloudPush();
  });

  if (getFirebaseEndpoint()) {
    void pullFromFirebase(false);
  } else {
    usePlannerStore.getState().setSyncStatus('local', 'Salvo local');
  }

  return () => {
    if (syncTimer) {
      clearTimeout(syncTimer);
      syncTimer = null;
    }
    registerCloudPushHandler(null);
  };
}
