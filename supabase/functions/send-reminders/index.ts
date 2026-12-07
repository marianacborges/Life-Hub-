// Edge Function `send-reminders` do Life Hub.
// - Chamada a cada minuto pelo pg_cron (cabeçalho x-cron-secret): manda as notificações dos
//   avisos do planner que chegaram na hora, para os celulares registrados de cada conta.
// - Chamada pelo app com { action: "public-key" }: devolve a chave pública VAPID.
// - Chamada pelo app com o login da pessoa e { action: "test" }: manda uma notificação de teste.
// As chaves ficam no Vault do banco (lidas pela função `life_hub_secret`, só para o service_role).
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import webpush from "npm:web-push@3.6.7";
import { dueReminders, type PlannerItem } from "./core.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY =
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default;
const db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

const WINDOW_MS = 5 * 60_000; // um aviso atrasado (cron perdido) ainda sai até 5 min depois
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

let secrets: Promise<{ cron: string; publicKey: string }> | null = null;
async function getSecret(name: string): Promise<string | null> {
  const { data, error } = await db.rpc("life_hub_secret", { secret_name: name });
  if (error) throw new Error(`segredo ${name} indisponível`);
  return (data as string | null) ?? null;
}
/** Lê as chaves do Vault. Na primeira vez, gera o par VAPID aqui mesmo (a chave privada nunca sai do servidor). */
function loadSecrets() {
  secrets ??= (async () => {
    let [pub, priv] = await Promise.all([getSecret("life_hub_vapid_public"), getSecret("life_hub_vapid_private")]);
    if (!pub || !priv) {
      const keys = webpush.generateVAPIDKeys();
      // Se duas chamadas gerarem ao mesmo tempo, fica a primeira gravada (set não sobrescreve).
      await db.rpc("life_hub_set_secret", { secret_name: "life_hub_vapid_private", secret_value: keys.privateKey });
      await db.rpc("life_hub_set_secret", { secret_name: "life_hub_vapid_public", secret_value: keys.publicKey });
      [pub, priv] = await Promise.all([getSecret("life_hub_vapid_public"), getSecret("life_hub_vapid_private")]);
    }
    const cron = await getSecret("life_hub_cron_secret");
    if (!pub || !priv || !cron) throw new Error("chaves indisponíveis");
    webpush.setVapidDetails("mailto:notificacoes@life-hub.invalid", pub, priv);
    return { cron, publicKey: pub };
  })().catch((e) => {
    secrets = null;
    throw e;
  });
  return secrets;
}

interface Sub {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  tz: string;
}

/** Manda para um celular; apaga o registro se o celular não existir mais. */
async function push(sub: Sub, payload: Record<string, unknown>): Promise<boolean> {
  try {
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify(payload),
      { TTL: 60 * 60, urgency: "high" },
    );
    return true;
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode;
    if (status === 404 || status === 410) await db.from("push_subscriptions").delete().eq("id", sub.id);
    else console.error("push falhou", status, (e as Error).message);
    return false;
  }
}

async function runCron() {
  const now = Date.now();
  const { data: subs, error } = await db.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth, tz");
  if (error) throw error;
  if (!subs?.length) return { users: 0, sent: 0 };
  const byUser = new Map<string, Sub[]>();
  for (const s of subs as Sub[]) byUser.set(s.user_id, [...(byUser.get(s.user_id) ?? []), s]);

  const { data: states, error: e2 } = await db
    .from("life_hub_state")
    .select("user_id, items:data->planner_items, settings:data->planner_settings")
    .in("user_id", [...byUser.keys()]);
  if (e2) throw e2;

  let sent = 0;
  for (const st of states ?? []) {
    const userSubs = byUser.get(st.user_id) ?? [];
    const items = (st.items ?? []) as unknown as PlannerItem[];
    const alertsEnabled = !!(st.settings as unknown as { alerts_enabled?: boolean } | null)?.alerts_enabled;
    // Cada celular recebe pelo fuso em que foi registrado.
    for (const tz of new Set(userSubs.map((s) => s.tz))) {
      for (const r of dueReminders(items, { alertsEnabled, tz, now, windowMs: WINDOW_MS })) {
        // Marca antes de mandar: se já existe, outro minuto do cron já mandou.
        const { error: dup } = await db.from("push_sent").insert({ user_id: st.user_id, tag: `${tz}|${r.tag}` });
        if (dup) continue;
        for (const s of userSubs.filter((x) => x.tz === tz))
          if (await push(s, { title: r.title, body: r.body, tag: r.tag })) sent++;
      }
    }
  }
  // Limpeza: marcas com mais de 3 dias não servem mais.
  if (new Date(now).getUTCMinutes() === 0)
    await db.from("push_sent").delete().lt("sent_at", new Date(now - 3 * 86_400_000).toISOString());
  return { users: states?.length ?? 0, sent };
}

async function runTest(req: Request) {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return json({ error: "Entre na sua conta para testar." }, 401);
  const { data: subs } = await db
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth, tz")
    .eq("user_id", data.user.id);
  if (!subs?.length) return json({ error: "Nenhum celular com notificações ativadas nesta conta." }, 404);
  let sent = 0;
  for (const s of subs as Sub[])
    if (await push(s, { title: "Life Hub", body: "Notificações funcionando! 🎉", tag: `teste-${Date.now()}` })) sent++;
  return json({ sent, devices: subs.length });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);
  try {
    const { cron, publicKey } = await loadSecrets();
    const given = req.headers.get("x-cron-secret");
    if (given) {
      if (given !== cron) return json({ error: "não autorizado" }, 401);
      return json(await runCron());
    }
    const body = await req.json().catch(() => ({}));
    // Chave pública (não é segredo): o app usa para registrar o celular.
    if (body?.action === "public-key") return json({ publicKey });
    if (body?.action === "test") return await runTest(req);
    return json({ error: "Ação desconhecida." }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: "Erro ao enviar as notificações." }, 500);
  }
});
