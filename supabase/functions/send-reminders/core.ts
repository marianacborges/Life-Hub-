/**
 * Lembretes do planner, do lado do servidor (Edge Function `send-reminders`).
 *
 * Mesmas regras do app (src/lib/planner.ts: occursOn, expandItems, alertAt) e o mesmo `tag`
 * da notificação (`<id do dia>|<hora do aviso em ms>`), para que o aviso mandado pelo servidor
 * e o aviso do app aberto se substituam em vez de aparecer duas vezes.
 * Puro (sem Deno nem rede), para ser testado no Vitest: src/test/reminders-core.test.ts.
 */

export type RepeatFreq = "daily" | "weekdays" | "weekly" | "biweekly" | "monthly" | "yearly";
export interface PlannerItem {
  id: string;
  date: string;
  title: string;
  time: string | null;
  notes: string;
  done: boolean;
  repeat?:
    | {
        freq: RepeatFreq;
        days?: number[] | undefined;
        until?: string | null | undefined;
      }
    | null
    | undefined;
  done_dates?: string[] | undefined;
  skip_dates?: string[] | undefined;
  alert?: number | null | undefined;
}
export interface Reminder {
  tag: string;
  at: number;
  title: string;
  body: string;
}

const DAY = 86_400_000;
const utcOf = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
const isoOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const addDays = (iso: string, n: number) => isoOf(utcOf(iso) + n * DAY);
const weekday = (iso: string) => new Date(utcOf(iso)).getUTCDay();
const startOfWeek = (iso: string) => addDays(iso, -weekday(iso));

export function occursOn(it: PlannerItem, date: string): boolean {
  if (date < it.date) return false;
  const r = it.repeat;
  if (!r) return date === it.date;
  if (r.until && date > r.until) return false;
  if (it.skip_dates?.includes(date)) return false;
  const dow = weekday(date);
  const days = r.days?.length ? r.days : [weekday(it.date)];
  switch (r.freq) {
    case "daily":
      return true;
    case "weekdays":
      return dow >= 1 && dow <= 5;
    case "weekly":
      return days.includes(dow);
    case "biweekly": {
      const weeks = Math.round(
        (utcOf(startOfWeek(date)) - utcOf(startOfWeek(it.date))) / (7 * DAY),
      );
      return weeks % 2 === 0 && days.includes(dow);
    }
    case "monthly":
      return date.slice(8, 10) === it.date.slice(8, 10);
    case "yearly":
      return date.slice(5, 10) === it.date.slice(5, 10);
  }
  return false;
}

/** Formatadores de data por fuso (criar um é caro; o servidor chama milhares de vezes). */
const formatters = new Map<string, Intl.DateTimeFormat>();
const formatter = (tz: string, kind: "full" | "day") => {
  const key = `${kind}|${tz}`;
  let f = formatters.get(key);
  if (!f) {
    f =
      kind === "full"
        ? new Intl.DateTimeFormat("en-US", {
            timeZone: tz,
            hourCycle: "h23",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })
        : new Intl.DateTimeFormat("en-CA", {
            timeZone: tz,
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
          });
    formatters.set(key, f);
  }
  return f;
};

/** Diferença (ms) entre a hora local do fuso e UTC naquele instante. */
function tzOffset(epoch: number, tz: string): number {
  const parts = formatter(tz, "full").formatToParts(new Date(epoch));
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return (
    Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"), n("second")) -
    Math.floor(epoch / 1000) * 1000
  );
}

/** Instante (ms) de "AAAA-MM-DD HH:MM" no fuso dado. */
export function zonedTime(date: string, time: string, tz: string): number {
  const wall = utcOf(date) + (+time.slice(0, 2) * 60 + +time.slice(3, 5)) * 60_000;
  let at = wall - tzOffset(wall, tz);
  at = wall - tzOffset(at, tz); // ajuste no dia de mudança de horário
  return at;
}

/** Data de hoje (AAAA-MM-DD) no fuso dado. */
export function todayIn(tz: string, now: number): string {
  return formatter(tz, "day").format(new Date(now));
}

/** Avisos cuja hora já chegou há no máximo `windowMs` (e ainda não passou da hora). */
export function dueReminders(
  items: PlannerItem[],
  opts: { alertsEnabled: boolean; tz: string; now: number; windowMs: number },
): Reminder[] {
  if (!opts.alertsEnabled) return [];
  const today = todayIn(opts.tz, opts.now);
  const out: Reminder[] = [];
  // Avisos podem ser até 2 dias antes: olha de ontem até 3 dias à frente, como o app.
  for (let day = addDays(today, -1); day <= addDays(today, 3); day = addDays(day, 1)) {
    for (const it of items) {
      if (it.alert === null || it.alert === undefined || !occursOn(it, day)) continue;
      const done = it.repeat ? !!it.done_dates?.includes(day) : it.done;
      if (done) continue;
      const at = zonedTime(day, it.time ?? "09:00", opts.tz) - it.alert * 60_000;
      if (at > opts.now || opts.now - at > opts.windowMs) continue;
      const id = it.repeat ? `${it.id}@${day}` : it.id;
      const when =
        it.alert === 0
          ? "Agora"
          : it.time
            ? `${day === today ? "Hoje" : day.split("-").reverse().slice(0, 2).join("/")} às ${it.time}`
            : "Lembrete do planner";
      out.push({
        tag: `${id}|${at}`,
        at,
        title: it.title,
        body: it.notes ? `${when} · ${it.notes}` : when,
      });
    }
  }
  return out;
}
