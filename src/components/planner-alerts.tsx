import { useEffect } from "react";
import { alertAt, expandItems, todayISO, addDays, DEFAULT_PLANNER_SETTINGS } from "@/lib/planner";
import { readData } from "@/lib/store";

/**
 * Avisos dos compromissos do planner. Funciona com o app aberto ou em segundo plano;
 * com o app totalmente fechado o navegador não roda nada (limitação sem servidor).
 */
const SENT_KEY = "life-hub:alerts-sent";
/** Um aviso atrasado ainda aparece se o app abrir até 15 minutos depois da hora. */
const LATE_MS = 15 * 60000;

function sent(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(SENT_KEY) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}
function remember(set: Set<string>) {
  // Guarda só os últimos para não crescer para sempre.
  localStorage.setItem(SENT_KEY, JSON.stringify([...set].slice(-300)));
}

export function notificationsSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

async function show(title: string, body: string, tag: string) {
  const icon = import.meta.env.BASE_URL + "icons/icon-192.png";
  try {
    // Sem resposta do service worker em 1,5 s, usa o aviso simples.
    const reg =
      navigator.serviceWorker?.controller &&
      (await Promise.race([
        navigator.serviceWorker.getRegistration(),
        new Promise<undefined>((r) => setTimeout(() => r(undefined), 1500)),
      ]));
    if (reg) return void (await reg.showNotification(title, { body, tag, icon, badge: icon }));
  } catch {
    /* cai para o aviso simples */
  }
  new Notification(title, { body, tag, icon });
}

/** Confere os avisos que já deveriam ter aparecido e mostra os que faltam. */
export function checkAlerts(now = Date.now()): number {
  const settings = { ...DEFAULT_PLANNER_SETTINGS, ...readData().planner_settings };
  if (
    !settings.alerts_enabled ||
    !notificationsSupported() ||
    Notification.permission !== "granted"
  )
    return 0;
  const today = todayISO();
  // Avisos podem ser até 2 dias antes, então olhamos de ontem até 3 dias à frente.
  const entries = expandItems(
    readData().planner_items ?? [],
    addDays(today, -1),
    addDays(today, 3),
  );
  const done = sent();
  let count = 0;
  for (const e of entries) {
    if (e.done) continue;
    const at = alertAt(e);
    if (at === null || at > now || now - at > LATE_MS) continue;
    const key = `${e.id}|${at}`;
    if (done.has(key)) continue;
    done.add(key);
    count++;
    const when =
      e.alert === 0
        ? "Agora"
        : e.time
          ? `${e.date === today ? "Hoje" : e.date.split("-").reverse().slice(0, 2).join("/")} às ${e.time}`
          : "Lembrete do planner";
    void show(e.title, e.notes ? `${when} · ${e.notes}` : when, key);
  }
  if (count) remember(done);
  return count;
}

/** Fica no app enquanto ele está aberto, conferindo os avisos a cada 20 segundos. */
export function PlannerAlerts() {
  useEffect(() => {
    const tick = () => checkAlerts();
    tick();
    const id = window.setInterval(tick, 20000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return null;
}
