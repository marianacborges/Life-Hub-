import {
  SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_URL,
  connectedUserId,
  supabaseClient,
} from "./cloud-sync";

/**
 * Notificações no celular mesmo com o app fechado (Web Push).
 * O celular se registra na conta (tabela `push_subscriptions`) e a Edge Function
 * `send-reminders`, chamada a cada minuto, manda os avisos do planner na hora.
 */
const FN = `${SUPABASE_URL}/functions/v1/send-reminders`;

export function pushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

async function registration(): Promise<ServiceWorkerRegistration> {
  const reg = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<null>((r) => setTimeout(() => r(null), 8000)),
  ]);
  if (!reg) throw new Error("O app ainda está se preparando. Recarregue a página e tente de novo.");
  return reg;
}

async function callFunction(body: Record<string, unknown>, token?: string) {
  const res = await fetch(FN, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_PUBLISHABLE_KEY,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok)
    throw new Error(
      typeof data["error"] === "string" ? data["error"] : "Não foi possível falar com o servidor.",
    );
  return data;
}

const toBytes = (b64url: string) => {
  const b64 = (b64url + "=".repeat((4 - (b64url.length % 4)) % 4))
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
};

/** Este aparelho está registrado para receber notificações? */
export async function pushEnabledHere(): Promise<boolean> {
  if (!pushSupported()) return false;
  const reg = await navigator.serviceWorker.getRegistration();
  return !!(await reg?.pushManager.getSubscription());
}

/** Pede permissão, registra este aparelho na conta e guarda o fuso para a hora certa. */
export async function enablePush(): Promise<void> {
  if (!pushSupported())
    throw new Error("Este navegador não recebe notificações. No celular, use o Chrome.");
  if (!connectedUserId())
    throw new Error("Entre na sua conta em Configurações → Sincronização antes de ativar.");
  const perm =
    Notification.permission === "default"
      ? await Notification.requestPermission()
      : Notification.permission;
  if (perm !== "granted")
    throw new Error(
      "As notificações foram bloqueadas. Libere nas configurações do site no navegador.",
    );
  const { publicKey } = (await callFunction({ action: "public-key" })) as { publicKey: string };
  const reg = await registration();
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: toBytes(publicKey),
    }));
  const j = sub.toJSON() as { endpoint: string; keys?: { p256dh?: string; auth?: string } };
  if (!j.keys?.p256dh || !j.keys.auth)
    throw new Error("O navegador não entregou as chaves de notificação.");
  const { error } = await supabaseClient()
    .from("push_subscriptions")
    .upsert(
      {
        endpoint: j.endpoint,
        p256dh: j.keys.p256dh,
        auth: j.keys.auth,
        tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Sao_Paulo",
      },
      { onConflict: "endpoint" },
    );
  if (error) throw new Error("Não foi possível registrar este aparelho. Tente de novo.");
}

/** Tira este aparelho da lista (os outros continuam recebendo). */
export async function disablePush(): Promise<void> {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await supabaseClient().from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  await sub.unsubscribe();
}

/** Pede ao servidor uma notificação de teste para os aparelhos desta conta. */
export async function sendTestPush(): Promise<number> {
  const { data } = await supabaseClient().auth.getSession();
  if (!data.session) throw new Error("Entre na sua conta para testar.");
  const r = (await callFunction({ action: "test" }, data.session.access_token)) as {
    sent?: number;
  };
  return r.sent ?? 0;
}
