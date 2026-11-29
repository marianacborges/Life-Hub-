import { useSyncExternalStore } from "react";
import { DATA_CHANGED_EVENT, localRevision, readData, replaceData, type StoredData } from "./store";
import { mergeData } from "./sync-merge";
import { queryClient } from "./query-client";

/**
 * Sincronização pelo Google Drive da própria pessoa.
 * Os dados ficam num arquivo da pasta oculta "appDataFolder", que só este app enxerga.
 * O login usa o Google Identity Services (token de acesso de ~1 h, sem servidor).
 */

export const GOOGLE_CLIENT_ID: string = import.meta.env["VITE_GOOGLE_CLIENT_ID"] ?? "";
const SCOPE = "https://www.googleapis.com/auth/drive.appdata";
const FILE_NAME = "life-hub.json";
const META_KEY = "life-hub:sync";
const API = "https://www.googleapis.com";

/* ------------------------------ estado salvo ------------------------------ */

interface SyncMeta {
  enabled: boolean;
  token: string | null;
  expires_at: number;
  file_id: string | null;
  remote_version: string | null;
  /** Dados como estavam na última sincronização (base da junção). */
  base: StoredData | null;
  synced_rev: number;
  last_synced_at: string | null;
}

const EMPTY_META: SyncMeta = {
  enabled: false,
  token: null,
  expires_at: 0,
  file_id: null,
  remote_version: null,
  base: null,
  synced_rev: -1,
  last_synced_at: null,
};

function readMeta(): SyncMeta {
  try {
    return {
      ...EMPTY_META,
      ...(JSON.parse(localStorage.getItem(META_KEY) ?? "null") as Partial<SyncMeta> | null),
    };
  } catch {
    return { ...EMPTY_META };
  }
}
function writeMeta(patch: Partial<SyncMeta>) {
  localStorage.setItem(META_KEY, JSON.stringify({ ...readMeta(), ...patch }));
}

/* ------------------------------ estado da tela ------------------------------ */

export type SyncStatus = "unconfigured" | "off" | "needs-login" | "syncing" | "ok" | "error";
export interface SyncState {
  status: SyncStatus;
  last_synced_at: string | null;
  error: string | null;
}

let state: SyncState = { status: "off", last_synced_at: null, error: null };
const listeners = new Set<() => void>();
function setState(patch: Partial<SyncState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}
function initialState(): SyncState {
  if (!GOOGLE_CLIENT_ID) return { status: "unconfigured", last_synced_at: null, error: null };
  const m = readMeta();
  if (!m.enabled) return { status: "off", last_synced_at: m.last_synced_at, error: null };
  return {
    status: tokenValid(m) ? "ok" : "needs-login",
    last_synced_at: m.last_synced_at,
    error: null,
  };
}
export function useSyncState(): SyncState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

const tokenValid = (m: SyncMeta) => !!m.token && m.expires_at - Date.now() > 60_000;

/* ------------------------------ login Google ------------------------------ */

interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
}
interface TokenClient {
  requestAccessToken: (o?: { prompt?: string }) => void;
}
interface GoogleOAuth2 {
  initTokenClient: (cfg: {
    client_id: string;
    scope: string;
    callback: (r: TokenResponse) => void;
    error_callback?: (e: { type: string }) => void;
  }) => TokenClient;
  revoke: (token: string, done?: () => void) => void;
}
declare global {
  interface Window {
    google?: { accounts?: { oauth2?: GoogleOAuth2 } };
  }
}

let gisPromise: Promise<GoogleOAuth2> | null = null;
/** Carrega o script de login do Google (uma vez). */
export function loadGoogle(): Promise<GoogleOAuth2> {
  if (window.google?.accounts?.oauth2) return Promise.resolve(window.google.accounts.oauth2);
  gisPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () =>
      window.google?.accounts?.oauth2
        ? resolve(window.google.accounts.oauth2)
        : reject(new Error("Login do Google indisponível."));
    s.onerror = () => {
      gisPromise = null;
      reject(new Error("Não foi possível carregar o login do Google. Verifique a internet."));
    };
    document.head.appendChild(s);
  });
  return gisPromise;
}

/** Abre o login do Google. Precisa ser chamado a partir de um toque/clique. */
function requestToken(firstTime: boolean): Promise<void> {
  return loadGoogle().then(
    (oauth2) =>
      new Promise<void>((resolve, reject) => {
        const client = oauth2.initTokenClient({
          client_id: GOOGLE_CLIENT_ID,
          scope: SCOPE,
          callback: (r) => {
            if (r.error || !r.access_token)
              return reject(new Error("O Google não autorizou o acesso ao Drive."));
            writeMeta({
              token: r.access_token,
              expires_at: Date.now() + (r.expires_in ?? 3600) * 1000,
            });
            resolve();
          },
          error_callback: (e) =>
            reject(
              new Error(
                e.type === "popup_closed"
                  ? "A janela do Google foi fechada antes de terminar."
                  : "Não foi possível entrar no Google.",
              ),
            ),
        });
        client.requestAccessToken({ prompt: firstTime ? "consent" : "" });
      }),
  );
}

/* ------------------------------ Google Drive ------------------------------ */

class AuthError extends Error {}

async function drive(path: string, init: RequestInit = {}): Promise<Response> {
  const m = readMeta();
  if (!tokenValid(m)) throw new AuthError("login");
  const res = await fetch(API + path, {
    ...init,
    headers: { ...(init.headers ?? {}), Authorization: `Bearer ${m.token}` },
  });
  if (res.status === 401 || res.status === 403) throw new AuthError("login");
  if (!res.ok) throw new Error(`Google Drive respondeu ${res.status}.`);
  return res;
}

interface RemoteFile {
  id: string;
  version: string;
}
interface RemoteDoc {
  app: "life-hub";
  updated_at: number;
  data: StoredData;
}

async function findFile(): Promise<RemoteFile | null> {
  const q = encodeURIComponent(`name='${FILE_NAME}' and trashed=false`);
  const res = await drive(
    `/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,version)&orderBy=modifiedTime desc`,
  );
  const body = (await res.json()) as { files?: RemoteFile[] };
  return body.files?.[0] ?? null;
}

async function download(id: string): Promise<RemoteDoc> {
  const res = await drive(`/drive/v3/files/${id}?alt=media`);
  return (await res.json()) as RemoteDoc;
}

async function upload(doc: RemoteDoc, id: string | null): Promise<RemoteFile> {
  const body = JSON.stringify(doc);
  if (id) {
    const res = await drive(`/upload/drive/v3/files/${id}?uploadType=media&fields=id,version`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body,
    });
    return (await res.json()) as RemoteFile;
  }
  const boundary = "lifehub" + Math.random().toString(36).slice(2);
  const multipart =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
    JSON.stringify({ name: FILE_NAME, parents: ["appDataFolder"] }) +
    `\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${boundary}--`;
  const res = await drive(`/upload/drive/v3/files?uploadType=multipart&fields=id,version`, {
    method: "POST",
    headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
    body: multipart,
  });
  return (await res.json()) as RemoteFile;
}

/* ------------------------------ sincronizar ------------------------------ */

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
let running: Promise<void> | null = null;
let again = false;

async function syncOnce(): Promise<void> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const meta = readMeta();
    const { rev, modified_at } = localRevision();
    const local = readData();
    const remoteFile = await findFile();

    if (!remoteFile) {
      const created = await upload(
        { app: "life-hub", updated_at: modified_at || Date.now(), data: local },
        null,
      );
      if (localRevision().rev !== rev) continue;
      writeMeta({
        file_id: created.id,
        remote_version: created.version,
        base: local,
        synced_rev: rev,
        last_synced_at: new Date().toISOString(),
      });
      return;
    }

    const remoteChanged =
      remoteFile.version !== meta.remote_version || remoteFile.id !== meta.file_id;
    const localChanged = rev !== meta.synced_rev;
    if (!remoteChanged && !localChanged) {
      writeMeta({ last_synced_at: new Date().toISOString() });
      return;
    }

    let merged = local;
    let remoteData: StoredData | null = null;
    if (remoteChanged) {
      const doc = await download(remoteFile.id);
      remoteData = doc.data;
      // Primeira vez neste aparelho (sem base): nas configurações vale o que já está no Drive.
      const preferLocal = meta.base !== null && modified_at >= (doc.updated_at ?? 0);
      merged = mergeData(meta.base, local, doc.data, preferLocal);
    }
    // Alguém mexeu nos dados enquanto baixávamos: recomeça com a versão nova.
    if (localRevision().rev !== rev) continue;

    let version = remoteFile.version;
    if (!remoteData || !same(merged, remoteData)) {
      const saved = await upload(
        { app: "life-hub", updated_at: Math.max(modified_at, Date.now()), data: merged },
        remoteFile.id,
      );
      version = saved.version;
    }
    if (localRevision().rev !== rev) continue;
    if (!same(merged, local)) {
      replaceData(merged);
      void queryClient.invalidateQueries();
    }
    writeMeta({
      file_id: remoteFile.id,
      remote_version: version,
      base: merged,
      synced_rev: rev,
      last_synced_at: new Date().toISOString(),
    });
    return;
  }
}

/** Sincroniza agora (se estiver ligada e com login válido). Chamadas simultâneas são agrupadas. */
export function syncNow(): Promise<void> {
  const m = readMeta();
  if (!GOOGLE_CLIENT_ID || !m.enabled) return Promise.resolve();
  if (!tokenValid(m)) {
    setState({ status: "needs-login" });
    return Promise.resolve();
  }
  if (running) {
    again = true;
    return running;
  }
  setState({ status: "syncing", error: null });
  running = (async () => {
    try {
      do {
        again = false;
        await syncOnce();
      } while (again);
      setState({ status: "ok", last_synced_at: readMeta().last_synced_at, error: null });
    } catch (e) {
      if (e instanceof AuthError) {
        writeMeta({ token: null, expires_at: 0 });
        setState({ status: "needs-login" });
      } else {
        setState({
          status: "error",
          error:
            e instanceof Error && e.message !== "Failed to fetch"
              ? e.message
              : "Sem conexão. Tentaremos de novo.",
        });
      }
    } finally {
      running = null;
    }
  })();
  return running;
}

/** Liga a sincronização (primeira vez) ou reconecta quando o login expira. Chamar num clique. */
export async function connectDrive(): Promise<void> {
  const m = readMeta();
  await requestToken(!m.enabled);
  writeMeta({ enabled: true });
  await syncNow();
  if (state.status === "error") throw new Error(state.error ?? "Não foi possível sincronizar.");
}

export function disconnectDrive(): void {
  const m = readMeta();
  if (m.token) window.google?.accounts?.oauth2?.revoke(m.token);
  localStorage.setItem(
    META_KEY,
    JSON.stringify({ ...EMPTY_META, last_synced_at: m.last_synced_at }),
  );
  setState({ status: "off", error: null });
}

/** Liga os gatilhos: ao abrir, ao voltar para o app, a cada 30 s e logo depois de cada alteração. */
export function startSyncEngine(): () => void {
  state = initialState();
  listeners.forEach((l) => l());
  if (!GOOGLE_CLIENT_ID) return () => {};
  if (readMeta().enabled) void loadGoogle().catch(() => {});
  let pushTimer: number | undefined;
  const onChange = () => {
    window.clearTimeout(pushTimer);
    pushTimer = window.setTimeout(() => void syncNow(), 1500);
  };
  const onVisible = () => {
    if (document.visibilityState === "visible") void syncNow();
  };
  const interval = window.setInterval(() => {
    if (document.visibilityState === "visible") void syncNow();
  }, 30_000);
  window.addEventListener(DATA_CHANGED_EVENT, onChange);
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("focus", onVisible);
  window.addEventListener("online", onVisible);
  void syncNow();
  return () => {
    window.clearTimeout(pushTimer);
    window.clearInterval(interval);
    window.removeEventListener(DATA_CHANGED_EVENT, onChange);
    document.removeEventListener("visibilitychange", onVisible);
    window.removeEventListener("focus", onVisible);
    window.removeEventListener("online", onVisible);
  };
}
