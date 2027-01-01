import { useSyncExternalStore } from "react";
import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";
import { DATA_CHANGED_EVENT, localRevision, readData, replaceData, type StoredData } from "./store";
import { mergeData, sameData } from "./sync-merge";
import { queryClient } from "./query-client";

/**
 * Sincronização em tempo real pelo Supabase.
 * O app continua salvando primeiro no aparelho (funciona sem internet). Cada conta tem uma linha
 * em `life_hub_state` com todos os dados; a cada mudança o aparelho junta (item a item) com o que
 * está na nuvem e envia. Os outros aparelhos abertos recebem um aviso na hora (Realtime) e buscam.
 * As regras do banco (RLS) só deixam cada conta ler e gravar a própria linha.
 */

// Endereço e chave pública do projeto (feitos para ficar no app; quem protege os dados é o RLS).
export const SUPABASE_URL: string =
  import.meta.env["VITE_SUPABASE_URL"] ?? "https://oqmxvlwbqwkersgylgtq.supabase.co";
const SUPABASE_KEY: string =
  import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ??
  "sb_publishable_e7ZIG_v5R71gTsQpeSdhtg_0xrP9V-f";

const TABLE = "life_hub_state";
const META_KEY = "life-hub:cloud";
const DEVICE_KEY = "life-hub:device";

/* ------------------------------ cliente ------------------------------ */

let client: SupabaseClient | null = null;
function sb(): SupabaseClient {
  client ??= createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: "life-hub:auth",
    },
  });
  return client;
}

function deviceId(): string {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

/* ------------------------------ estado salvo ------------------------------ */

interface SyncMeta {
  user_id: string | null;
  remote_version: number | null;
  /** Dados como estavam na última sincronização (base da junção). */
  base: StoredData | null;
  synced_rev: number;
  last_synced_at: string | null;
}
const EMPTY_META: SyncMeta = {
  user_id: null,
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

export type SyncStatus = "off" | "needs-login" | "syncing" | "ok" | "error";
export interface SyncState {
  status: SyncStatus;
  email: string | null;
  last_synced_at: string | null;
  error: string | null;
  /** Conectado ao tempo real (as mudanças dos outros aparelhos chegam sozinhas). */
  live: boolean;
}

let state: SyncState = {
  status: "off",
  email: null,
  last_synced_at: null,
  error: null,
  live: false,
};
const listeners = new Set<() => void>();
function setState(patch: Partial<SyncState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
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

let userId: string | null = null;

/* ------------------------------ sincronizar ------------------------------ */

const same = sameData;
let running: Promise<void> | null = null;
let again = false;

function fail(error: { message: string } | null): asserts error is null {
  if (error) throw new Error(error.message);
}

/** Última versão recebida pelo aviso em tempo real (já vem com os dados: evita buscar de novo). */
let pushed: { version: number; data: StoredData; updated_at: string } | null = null;

async function syncOnce(uid: string): Promise<void> {
  const db = sb();
  for (let attempt = 0; attempt < 4; attempt++) {
    const meta = readMeta();
    const { rev, modified_at } = localRevision();
    const local = readData();
    const now = () => new Date().toISOString();

    // Caminho rápido (1 ida ao servidor): só este aparelho mudou desde a última vez.
    if (!pushed && rev !== meta.synced_rev && meta.remote_version !== null && meta.base) {
      const up = await db
        .from(TABLE)
        .update({
          data: local,
          version: meta.remote_version + 1,
          updated_by: deviceId(),
          updated_at: now(),
        })
        .eq("user_id", uid)
        .eq("version", meta.remote_version)
        .select("version");
      fail(up.error);
      if (up.data?.length) {
        const version = Number(up.data[0]!.version);
        if (localRevision().rev !== rev) {
          writeMeta({ remote_version: version, base: local });
          continue;
        }
        writeMeta({ remote_version: version, base: local, synced_rev: rev, last_synced_at: now() });
        return;
      }
      // Outro aparelho gravou antes: segue pelo caminho completo (busca e junta).
    }

    // Caminho com aviso em tempo real: os dados novos já chegaram, sem precisar buscar.
    if (pushed && pushed.version > (meta.remote_version ?? -1)) {
      const remote = pushed;
      pushed = null;
      const preferLocal = meta.base !== null && modified_at >= Date.parse(remote.updated_at);
      const merged = mergeData(meta.base, local, remote.data, preferLocal);
      if (localRevision().rev !== rev) continue;
      let version = remote.version;
      if (!same(merged, remote.data)) {
        const up = await db
          .from(TABLE)
          .update({
            data: merged,
            version: remote.version + 1,
            updated_by: deviceId(),
            updated_at: now(),
          })
          .eq("user_id", uid)
          .eq("version", remote.version)
          .select("version");
        fail(up.error);
        if (!up.data?.length) continue;
        version = Number(up.data[0]!.version);
      }
      if (localRevision().rev !== rev) {
        writeMeta({ remote_version: version, base: merged });
        continue;
      }
      if (!same(merged, local)) {
        replaceData(merged);
        void queryClient.invalidateQueries();
      }
      writeMeta({ remote_version: version, base: merged, synced_rev: rev, last_synced_at: now() });
      return;
    }
    pushed = null;

    const head = await db
      .from(TABLE)
      .select("version, updated_at")
      .eq("user_id", uid)
      .maybeSingle();
    fail(head.error);

    if (!head.data) {
      // Primeira vez nesta conta: o que está neste aparelho vira a versão da nuvem.
      const ins = await db
        .from(TABLE)
        .insert({ user_id: uid, data: local, version: 1, updated_by: deviceId() });
      if (ins.error?.code === "23505") continue; // outro aparelho criou ao mesmo tempo
      fail(ins.error);
      if (localRevision().rev !== rev) continue;
      writeMeta({
        remote_version: 1,
        base: local,
        synced_rev: rev,
        last_synced_at: new Date().toISOString(),
      });
      return;
    }

    const remoteVersion = Number(head.data.version);
    const remoteChanged = remoteVersion !== meta.remote_version;
    const localChanged = rev !== meta.synced_rev;
    if (!remoteChanged && !localChanged) {
      writeMeta({ last_synced_at: new Date().toISOString() });
      return;
    }

    let merged = local;
    let remoteData: StoredData | null = null;
    if (remoteChanged) {
      const full = await db
        .from(TABLE)
        .select("data, version, updated_at")
        .eq("user_id", uid)
        .single();
      fail(full.error);
      if (Number(full.data.version) !== remoteVersion) continue;
      remoteData = full.data.data as StoredData;
      // Primeira vez neste aparelho (sem base): nas configurações vale o que já está na nuvem.
      const preferLocal =
        meta.base !== null && modified_at >= Date.parse(String(full.data.updated_at));
      merged = mergeData(meta.base, local, remoteData, preferLocal);
    }
    if (localRevision().rev !== rev) continue;

    let version = remoteVersion;
    if (!remoteData || !same(merged, remoteData)) {
      // Só grava se ninguém gravou no meio do caminho (versão igual à que lemos).
      const up = await db
        .from(TABLE)
        .update({
          data: merged,
          version: remoteVersion + 1,
          updated_by: deviceId(),
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", uid)
        .eq("version", remoteVersion)
        .select("version");
      fail(up.error);
      if (!up.data?.length) continue; // outro aparelho gravou antes: junta de novo
      version = Number(up.data[0]!.version);
    }
    if (localRevision().rev !== rev) {
      writeMeta({ remote_version: version, base: merged });
      continue;
    }
    if (!same(merged, local)) {
      replaceData(merged);
      void queryClient.invalidateQueries();
    }
    writeMeta({
      remote_version: version,
      base: merged,
      synced_rev: rev,
      last_synced_at: new Date().toISOString(),
    });
    return;
  }
}

/** Sincroniza agora (se tiver alguém conectado). Chamadas simultâneas são agrupadas. */
export function syncNow(): Promise<void> {
  const uid = userId;
  if (!uid) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  setState({ status: "syncing", error: null });
  running = (async () => {
    try {
      // Sessão expirada ou cancelada (ex.: senha trocada em outro aparelho): pedir para entrar de novo,
      // em vez de mandar pedidos sem conta (que o Supabase recusa com erro de segurança).
      const { data: auth } = await sb().auth.getSession();
      if (!auth.session || auth.session.user.id !== uid) throw new Error("auth: sessão expirada");
      do {
        again = false;
        await syncOnce(uid);
      } while (again);
      setState({ status: "ok", last_synced_at: readMeta().last_synced_at, error: null });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      if (/JWT|token|auth|row-level security/i.test(msg))
        setState({ status: "needs-login", error: null });
      else
        setState({
          status: "error",
          error: msg && !/fetch|network/i.test(msg) ? msg : "Sem conexão. Tentaremos de novo.",
        });
    } finally {
      running = null;
    }
  })();
  return running;
}

/* ------------------------------ tempo real ------------------------------ */

let channel: RealtimeChannel | null = null;
function subscribe(uid: string) {
  unsubscribe();
  channel = sb()
    .channel(`life-hub-${uid}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: TABLE, filter: `user_id=eq.${uid}` },
      (payload) => {
        const row = payload.new as
          | { updated_by?: string; version?: number; data?: StoredData; updated_at?: string }
          | undefined;
        if (row?.updated_by === deviceId()) return; // fui eu
        if (row?.version !== undefined && Number(row.version) <= (readMeta().remote_version ?? -1))
          return;
        if (row?.data && row.version !== undefined && row.updated_at)
          pushed = { version: Number(row.version), data: row.data, updated_at: row.updated_at };
        void syncNow();
      },
    )
    .subscribe((status) => {
      setState({ live: status === "SUBSCRIBED" });
      // Voltou a conexão: pode ter perdido avisos, então busca.
      if (status === "SUBSCRIBED") void syncNow();
    });
}
function unsubscribe() {
  if (channel) void sb().removeChannel(channel);
  channel = null;
  setState({ live: false });
}

/* ------------------------------ conta ------------------------------ */

function onSignedIn(uid: string, email: string | null) {
  if (readMeta().user_id !== uid) {
    // Outra conta neste aparelho: começa a junção do zero (nada é apagado daqui).
    localStorage.setItem(META_KEY, JSON.stringify({ ...EMPTY_META, user_id: uid }));
  }
  const changed = userId !== uid;
  userId = uid;
  setState({
    email,
    last_synced_at: readMeta().last_synced_at,
    status: state.status === "off" || state.status === "needs-login" ? "ok" : state.status,
  });
  if (changed || !channel) subscribe(uid);
  void syncNow();
}
function onSignedOut() {
  userId = null;
  unsubscribe();
  setState({ status: "off", email: null, error: null });
}

const authError = (message: string) => {
  if (/invalid login credentials/i.test(message)) return "E-mail ou senha incorretos.";
  if (/email not confirmed/i.test(message))
    return "Confirme o seu e-mail pelo link que enviamos e tente de novo.";
  if (/already registered|already exists/i.test(message))
    return "Esse e-mail já tem conta. Use Entrar.";
  if (/password should be at least/i.test(message))
    return "A senha precisa ter pelo menos 6 caracteres.";
  if (/rate limit/i.test(message)) return "Muitas tentativas. Espere um pouco e tente de novo.";
  if (/fetch|network/i.test(message)) return "Sem conexão com a internet.";
  return message;
};

export async function signIn(email: string, password: string): Promise<void> {
  const { data, error } = await sb().auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error(authError(error.message));
  onSignedIn(data.user.id, data.user.email ?? null);
}

/** Cria a conta. Devolve true se for preciso confirmar o e-mail antes de entrar. */
export async function signUp(email: string, password: string): Promise<boolean> {
  const redirect = `${window.location.origin}${import.meta.env.BASE_URL ?? "/"}configuracoes`;
  const { data, error } = await sb().auth.signUp({
    email: email.trim(),
    password,
    options: { emailRedirectTo: redirect },
  });
  if (error) throw new Error(authError(error.message));
  if (data.session && data.user) {
    onSignedIn(data.user.id, data.user.email ?? null);
    return false;
  }
  return true;
}

const siteUrl = (path: string) =>
  `${window.location.origin}${import.meta.env.BASE_URL ?? "/"}${path}`;

/** Entrar (ou criar conta) com o Google: vai ao Google e volta para a página /entrar. */
export async function signInWithGoogle(): Promise<void> {
  const { error } = await sb().auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: siteUrl("entrar"), queryParams: { prompt: "select_account" } },
  });
  if (error) throw new Error(authError(error.message));
}

/** Manda um e-mail com o link para criar uma senha nova (abre /entrar?nova-senha). */
export async function sendPasswordReset(email: string): Promise<void> {
  const { error } = await sb().auth.resetPasswordForEmail(email.trim(), {
    redirectTo: siteUrl("entrar?nova-senha=1"),
  });
  if (error) throw new Error(authError(error.message));
}

/** Troca a senha da conta conectada (não precisa da antiga: a sessão já prova quem é). */
export async function changePassword(password: string): Promise<void> {
  if (password.length < 6) throw new Error("A senha precisa ter pelo menos 6 caracteres.");
  const { error } = await sb().auth.updateUser({ password });
  if (error) throw new Error(authError(error.message));
}

export async function signOut(): Promise<void> {
  await sb().auth.signOut();
  onSignedOut();
}

/* ------------------------------ motor ------------------------------ */

/** Liga a sincronização: login salvo, tempo real, e envio logo depois de cada alteração. */
/** Cliente do Supabase e a conta conectada (usados pelas notificações no celular). */
export const supabaseClient = () => sb();
export const connectedUserId = () => userId;
export const SUPABASE_PUBLISHABLE_KEY = SUPABASE_KEY;

export function startSyncEngine(): () => void {
  const auth = sb().auth;
  const { data: sub } = auth.onAuthStateChange((event, session) => {
    // Os callbacks do Supabase não podem esperar outras chamadas: agenda para depois.
    setTimeout(() => {
      if (session?.user) onSignedIn(session.user.id, session.user.email ?? null);
      else if (event === "SIGNED_OUT") onSignedOut();
    }, 0);
  });
  let pushTimer: number | undefined;
  const onChange = () => {
    window.clearTimeout(pushTimer);
    pushTimer = window.setTimeout(() => void syncNow(), 250);
  };
  const onVisible = () => {
    if (document.visibilityState === "visible") void syncNow();
  };
  // Rede de segurança se algum aviso em tempo real se perder.
  const interval = window.setInterval(() => {
    if (document.visibilityState === "visible") void syncNow();
  }, 60_000);
  window.addEventListener(DATA_CHANGED_EVENT, onChange);
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("online", onVisible);
  return () => {
    sub.subscription.unsubscribe();
    window.clearTimeout(pushTimer);
    window.clearInterval(interval);
    window.removeEventListener(DATA_CHANGED_EVENT, onChange);
    document.removeEventListener("visibilitychange", onVisible);
    window.removeEventListener("online", onVisible);
    unsubscribe();
  };
}
