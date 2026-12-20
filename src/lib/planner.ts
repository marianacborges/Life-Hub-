import { isPriority, priorityRank, type Priority } from "./priority";
import { queryOptions } from "@tanstack/react-query";
import { toISODate } from "./dates";
import { newId, nowISO, readData, writeData, type StoredData } from "./store";
import { queryClient } from "./query-client";

/* ------------------------------ tipos ------------------------------ */

/** Compromisso (com horário) ou tarefa (sem horário) de um dia do planner. */
export interface PlannerItem {
  id: string;
  date: string; // AAAA-MM-DD
  title: string;
  time: string | null; // HH:MM
  notes: string;
  /** Área da vida (define a cor). Opcional. */
  area: string | null;
  done: boolean;
  created_at: string;
  /** Repetição (sem ela, acontece só em `date`). */
  repeat?: Repeat | null | undefined;
  /** Dias em que a repetição foi marcada como feita / pulada (adiada ou apagada só naquele dia). */
  done_dates?: string[] | undefined;
  skip_dates?: string[] | undefined;
  /** Aviso: minutos antes (0 = na hora). null/ausente = sem aviso. */
  alert?: number | null | undefined;
  /** Dias em que este item foi a "opção escolhida" do seu horário (quando há mais de uma). */
  chosen_dates?: string[] | undefined;
  /** Prioridade: 1 = Alta, 2 = Média, 3 = Baixa. Ausente = sem prioridade. */
  priority?: Priority | null | undefined;
}

export type RepeatFreq = "daily" | "weekdays" | "weekly" | "biweekly" | "monthly" | "yearly";
export interface Repeat {
  freq: RepeatFreq;
  /** Dias da semana (0 = dom) para semanal / a cada 2 semanas. */
  days?: number[] | undefined;
  /** Último dia (AAAA-MM-DD), opcional. */
  until?: string | null | undefined;
}

export const REPEAT_OPTIONS: { id: RepeatFreq | "none"; label: string }[] = [
  { id: "none", label: "Não repete" },
  { id: "daily", label: "Todo dia" },
  { id: "weekdays", label: "Dias úteis (seg a sex)" },
  { id: "weekly", label: "Toda semana" },
  { id: "biweekly", label: "A cada 2 semanas" },
  { id: "monthly", label: "Todo mês" },
  { id: "yearly", label: "Todo ano" },
];

export const ALERT_OPTIONS: { minutes: number | null; label: string }[] = [
  { minutes: null, label: "Sem aviso" },
  { minutes: 0, label: "Na hora" },
  { minutes: 5, label: "5 minutos antes" },
  { minutes: 10, label: "10 minutos antes" },
  { minutes: 15, label: "15 minutos antes" },
  { minutes: 30, label: "30 minutos antes" },
  { minutes: 60, label: "1 hora antes" },
  { minutes: 120, label: "2 horas antes" },
  { minutes: 1440, label: "1 dia antes" },
  { minutes: 2880, label: "2 dias antes" },
];

/** Um dia de um item: o próprio item ou uma repetição dele (id = "serie@data"). */
export interface PlannerEntry extends PlannerItem {
  series_id: string;
  recurring: boolean;
  /** Foi a opção escolhida do horário neste dia. */
  chosen: boolean;
}

export interface PlannerSettings {
  alerts_enabled: boolean;
  default_alert: number | null;
}
export const DEFAULT_PLANNER_SETTINGS: PlannerSettings = {
  alerts_enabled: false,
  default_alert: 10,
};

/** Nota do dia; o id é a própria data, para a sincronização juntar dia a dia. */
export interface PlannerNote {
  id: string; // AAAA-MM-DD (nota do dia), semana-AAAA-MM-DD (nota da semana, pelo domingo) ou mes-AAAA-MM (meta do mês)
  text: string;
  updated_at: string;
}

export type PlannerView = "ano" | "mes" | "semana" | "dia";
export const VIEWS: { id: PlannerView; label: string }[] = [
  { id: "ano", label: "Ano" },
  { id: "mes", label: "Mês" },
  { id: "semana", label: "Semana" },
  { id: "dia", label: "Dia" },
];

export const MONTHS = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];
export const WEEKDAYS_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
export const WEEKDAYS_LONG = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
];

/* ------------------------------ datas ------------------------------ */

export function isISODate(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  return toISODate(parseISO(v)) === v;
}

/** Data local (meio-dia, para não sofrer com horário de verão). */
export function parseISO(iso: string): Date {
  const [y = 1970, m = 1, d = 1] = iso.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
}

export function addDays(iso: string, n: number): string {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

export function addMonths(iso: string, n: number): string {
  const d = parseISO(iso);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return toISODate(d);
}

/** Semanas começam no domingo, como no resto do app. */
export function startOfWeek(iso: string): string {
  return addDays(iso, -parseISO(iso).getDay());
}

/** Número da semana no ano: a semana (dom–sáb) que contém 1º de janeiro é a 1. */
export function weekNumber(iso: string): number {
  const start = startOfWeek(iso);
  const year = parseISO(addDays(start, 6)).getFullYear();
  const first = startOfWeek(`${year}-01-01`);
  return Math.round((parseISO(start).getTime() - parseISO(first).getTime()) / (7 * 86400000)) + 1;
}

export function weekDays(iso: string): string[] {
  const start = startOfWeek(iso);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/** Semanas do mês (domingo a sábado); dias de fora do mês vêm como null. */
export function monthMatrix(year: number, month: number): (string | null)[][] {
  const first = `${year}-${String(month + 1).padStart(2, "0")}-01`;
  const weeks: (string | null)[][] = [];
  let cursor = startOfWeek(first);
  do {
    weeks.push(
      Array.from({ length: 7 }, (_, i) => {
        const d = addDays(cursor, i);
        return parseISO(d).getMonth() === month ? d : null;
      }),
    );
    cursor = addDays(cursor, 7);
  } while (parseISO(cursor).getMonth() === month && parseISO(cursor).getFullYear() === year);
  return weeks;
}

export function daysInMonth(year: number, month: number): string[] {
  const n = new Date(year, month + 1, 0).getDate();
  return Array.from(
    { length: n },
    (_, i) => `${year}-${String(month + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`,
  );
}

/** Navegação: anterior/próximo conforme a visão. */
export function shift(view: PlannerView, iso: string, dir: -1 | 1): string {
  if (view === "ano") return addMonths(iso, 12 * dir);
  if (view === "mes") return addMonths(iso, dir);
  if (view === "semana") return addDays(iso, 7 * dir);
  return addDays(iso, dir);
}

/* ------------------------------ itens ------------------------------ */

/** Compromissos por horário (no mesmo horário, a prioridade decide); tarefas sem horário por prioridade. */
export function sortItems<T extends PlannerItem>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    if (a.time && b.time)
      return a.time.localeCompare(b.time) || priorityRank(a.priority) - priorityRank(b.priority);
    if (a.time) return -1;
    if (b.time) return 1;
    return (
      priorityRank(a.priority) - priorityRank(b.priority) ||
      a.created_at.localeCompare(b.created_at)
    );
  });
}

/** O item acontece neste dia? */
export function occursOn(it: PlannerItem, date: string): boolean {
  if (date < it.date) return false;
  const r = it.repeat;
  if (!r) return date === it.date;
  if (r.until && date > r.until) return false;
  if (it.skip_dates?.includes(date)) return false;
  const d = parseISO(date);
  const start = parseISO(it.date);
  const days = r.days?.length ? r.days : [start.getDay()];
  switch (r.freq) {
    case "daily":
      return true;
    case "weekdays":
      return d.getDay() >= 1 && d.getDay() <= 5;
    case "weekly":
      return days.includes(d.getDay());
    case "biweekly": {
      const weeks = Math.round(
        (parseISO(startOfWeek(date)).getTime() - parseISO(startOfWeek(it.date)).getTime()) /
          (7 * 86400000),
      );
      return weeks % 2 === 0 && days.includes(d.getDay());
    }
    case "monthly":
      return d.getDate() === start.getDate();
    case "yearly":
      return d.getDate() === start.getDate() && d.getMonth() === start.getMonth();
  }
}

/** Todos os dias de cada item entre `from` e `to` (inclusive), com as repetições. */
export function expandItems(items: PlannerItem[], from: string, to: string): PlannerEntry[] {
  const out: PlannerEntry[] = [];
  for (const it of items) {
    if (!it.repeat) {
      if (it.date >= from && it.date <= to)
        out.push({
          ...it,
          series_id: it.id,
          recurring: false,
          chosen: !!it.chosen_dates?.includes(it.date),
        });
      continue;
    }
    for (let day = it.date > from ? it.date : from; day <= to; day = addDays(day, 1)) {
      if (it.repeat.until && day > it.repeat.until) break;
      if (occursOn(it, day))
        out.push({
          ...it,
          id: `${it.id}@${day}`,
          date: day,
          done: !!it.done_dates?.includes(day),
          series_id: it.id,
          recurring: true,
          chosen: !!it.chosen_dates?.includes(day),
        });
    }
  }
  return out;
}

export function itemsByDate(
  items: PlannerItem[],
  from: string,
  to: string,
): Map<string, PlannerEntry[]> {
  const map = new Map<string, PlannerEntry[]>();
  for (const it of sortItems(expandItems(items, from, to))) {
    const list = map.get(it.date) ?? [];
    list.push(it);
    map.set(it.date, list);
  }
  return map;
}

export type PlannerItemInput = {
  id?: string | undefined;
  date: string;
  title: string;
  time: string | null;
  notes: string;
  area: string | null;
  repeat?: Repeat | null | undefined;
  alert?: number | null | undefined;
  /** Ausente = não mexe na prioridade que o item já tem. */
  priority?: Priority | null | undefined;
};

function clean(input: PlannerItemInput) {
  const title = input.title.trim();
  if (!title) throw new Error("Escreva o que é o compromisso ou a tarefa.");
  if (!isISODate(input.date)) throw new Error("Escolha uma data válida.");
  const time = input.time?.trim() || null;
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))
    throw new Error("Use um horário válido (ex.: 14:30).");
  let repeat: Repeat | null = null;
  if (input.repeat) {
    const until = input.repeat.until || null;
    if (until && (!isISODate(until) || until < input.date))
      throw new Error("O fim da repetição precisa ser depois do início.");
    const days =
      input.repeat.freq === "weekly" || input.repeat.freq === "biweekly"
        ? [...new Set(input.repeat.days ?? [])].filter((n) => n >= 0 && n <= 6).sort()
        : undefined;
    if (days && days.length === 0) throw new Error("Escolha pelo menos um dia da semana.");
    repeat = { freq: input.repeat.freq, ...(days ? { days } : {}), until };
  }
  const alert =
    input.alert === undefined || input.alert === null ? null : Math.max(0, Math.round(input.alert));
  return {
    title,
    date: input.date,
    time,
    notes: input.notes.trim(),
    area: input.area || null,
    repeat,
    alert,
    ...(input.priority === undefined
      ? {}
      : { priority: isPriority(input.priority) ? input.priority : null }),
  };
}

/** "serie@data" → ["serie", "data"]; id simples → [id, null]. */
export function splitEntryId(id: string): [string, string | null] {
  const at = id.indexOf("@");
  return at < 0 ? [id, null] : [id.slice(0, at), id.slice(at + 1)];
}

export function upsertItem(d: StoredData, input: PlannerItemInput): string {
  const value = clean(input);
  d.planner_items ??= [];
  const existing = input.id ? d.planner_items.find((i) => i.id === input.id) : undefined;
  if (existing) {
    Object.assign(existing, value);
    return existing.id;
  }
  const id = newId();
  d.planner_items.push({ id, ...value, done: false, created_at: nowISO() });
  return id;
}

/** Apaga o item (ou toda a repetição). */
export function removeItem(d: StoredData, id: string): void {
  const [series] = splitEntryId(id);
  d.planner_items = (d.planner_items ?? []).filter((i) => i.id !== series);
}

/** Apaga só um dia de uma repetição. */
export function removeOccurrence(d: StoredData, id: string): void {
  const [series, day] = splitEntryId(id);
  const it = (d.planner_items ?? []).find((i) => i.id === series);
  if (!it) return;
  if (!day || !it.repeat) return removeItem(d, series);
  it.skip_dates = [...new Set([...(it.skip_dates ?? []), day])];
}

export function flipItem(d: StoredData, id: string): boolean {
  const [series, day] = splitEntryId(id);
  const it = (d.planner_items ?? []).find((i) => i.id === series);
  if (!it) return false;
  if (day && it.repeat) {
    const set = new Set(it.done_dates ?? []);
    const now = !set.has(day);
    if (now) set.add(day);
    else set.delete(day);
    it.done_dates = [...set];
    return now;
  }
  it.done = !it.done;
  return it.done;
}

/**
 * Leva um dia do item para outra data. Item simples: muda a data (e desmarca).
 * Repetição: pula aquele dia e cria uma cópia avulsa na nova data.
 */
export function moveEntry(d: StoredData, id: string, to: string): void {
  if (!isISODate(to)) throw new Error("Data inválida.");
  const [series, day] = splitEntryId(id);
  const it = (d.planner_items ?? []).find((i) => i.id === series);
  if (!it) return;
  if (!day || !it.repeat) {
    it.date = to;
    it.done = false;
    return;
  }
  it.skip_dates = [...new Set([...(it.skip_dates ?? []), day])];
  d.planner_items!.push({
    id: newId(),
    date: to,
    title: it.title,
    time: it.time,
    notes: it.notes,
    area: it.area,
    alert: it.alert ?? null,
    done: false,
    created_at: nowISO(),
  });
}

export function writeNote(d: StoredData, date: string, text: string): void {
  const valid = /^mes-\d{4}-(0[1-9]|1[0-2])$/.test(date) || isISODate(date.replace(/^semana-/, ""));
  if (!valid) throw new Error("Data inválida.");
  d.planner_notes ??= [];
  const t = text.trim();
  const existing = d.planner_notes.find((n) => n.id === date);
  if (!t) {
    d.planner_notes = d.planner_notes.filter((n) => n.id !== date);
    return;
  }
  if (existing) Object.assign(existing, { text: t, updated_at: nowISO() });
  else d.planner_notes.push({ id: date, text: t, updated_at: nowISO() });
}

/* ----------------------- consultas e gravações ----------------------- */

export function plannerItemsQueryOptions() {
  return queryOptions({
    queryKey: ["planner-items"],
    queryFn: async () => readData().planner_items ?? [],
  });
}
export function plannerNotesQueryOptions() {
  return queryOptions({
    queryKey: ["planner-notes"],
    queryFn: async () => readData().planner_notes ?? [],
  });
}

async function run<T>(key: string, fn: (d: StoredData) => T): Promise<T> {
  let thrown: unknown;
  let out: T | undefined;
  writeData((d) => {
    try {
      out = fn(d);
    } catch (e) {
      thrown = e;
    }
  });
  if (thrown) throw thrown;
  await queryClient.invalidateQueries({ queryKey: [key] });
  return out as T;
}

export const savePlannerItem = (input: PlannerItemInput) =>
  run("planner-items", (d) => upsertItem(d, input));
export const deletePlannerItem = (id: string) => run("planner-items", (d) => removeItem(d, id));
export const deletePlannerOccurrence = (id: string) =>
  run("planner-items", (d) => removeOccurrence(d, id));
export const movePlannerEntry = (id: string, to: string) =>
  run("planner-items", (d) => moveEntry(d, id, to));
/** Adiar para o dia seguinte ao dia do item. */
export const postponePlannerEntry = (entry: { id: string; date: string }) =>
  movePlannerEntry(entry.id, addDays(entry.date, 1));

export function plannerSettingsQueryOptions() {
  return queryOptions({
    queryKey: ["planner-settings"],
    queryFn: async (): Promise<PlannerSettings> => ({
      ...DEFAULT_PLANNER_SETTINGS,
      ...readData().planner_settings,
    }),
  });
}
export const savePlannerSettings = (patch: Partial<PlannerSettings>) =>
  run("planner-settings", (d) => {
    d.planner_settings = { ...DEFAULT_PLANNER_SETTINGS, ...d.planner_settings, ...patch };
  });

/** Horário em que o aviso de um dia do item deve aparecer (sem horário, conta 9h). */
export function alertAt(entry: Pick<PlannerItem, "date" | "time" | "alert">): number | null {
  if (entry.alert === null || entry.alert === undefined) return null;
  const [y = 1970, m = 1, day = 1] = entry.date.split("-").map(Number);
  const [h = 9, min = 0] = (entry.time ?? "09:00").split(":").map(Number);
  return new Date(y, m - 1, day, h, min).getTime() - entry.alert * 60000;
}
export const togglePlannerItem = (id: string) => run("planner-items", (d) => flipItem(d, id));

/**
 * Marca `entryId` como a opção escolhida do seu horário em `date` (e desmarca as outras opções
 * do mesmo horário). Tocar de novo na escolhida desmarca. Devolve se ficou escolhida.
 */
export function chooseOption(
  d: StoredData,
  entryId: string,
  date: string,
  optionIds: string[],
): boolean {
  const items = d.planner_items ?? [];
  const find = (id: string) => items.find((i) => i.id === splitEntryId(id)[0]);
  const target = find(entryId);
  if (!target) return false;
  const was = !!target.chosen_dates?.includes(date);
  for (const id of new Set([...optionIds, entryId])) {
    const it = find(id);
    if (!it?.chosen_dates) continue;
    it.chosen_dates = it.chosen_dates.filter((x) => x !== date);
    if (!it.chosen_dates.length) delete it.chosen_dates;
  }
  if (!was) target.chosen_dates = [...(target.chosen_dates ?? []), date];
  return !was;
}
export const choosePlannerOption = (entryId: string, date: string, optionIds: string[]) =>
  run("planner-items", (d) => chooseOption(d, entryId, date, optionIds));
export const savePlannerNote = (date: string, text: string) =>
  run("planner-notes", (d) => writeNote(d, date, text));

export const todayISO = () => toISODate(new Date());

/* --------------------------- metas da semana --------------------------- */

export interface WeekGoal {
  id: string;
  week: string; // domingo da semana, AAAA-MM-DD
  title: string;
  done: boolean;
  created_at: string;
}

export const weekNoteId = (date: string) => `semana-${startOfWeek(date)}`;

export function weekGoalsQueryOptions() {
  return queryOptions({
    queryKey: ["planner-week-goals"],
    queryFn: async () => readData().planner_week_goals ?? [],
  });
}

export const addWeekGoal = (date: string, title: string) =>
  run("planner-week-goals", (d) => {
    const t = title.trim().slice(0, 140);
    if (!t) throw new Error("Escreva a meta da semana.");
    d.planner_week_goals ??= [];
    const id = newId();
    d.planner_week_goals.push({
      id,
      week: startOfWeek(date),
      title: t,
      done: false,
      created_at: nowISO(),
    });
    return id;
  });

export const toggleWeekGoal = (id: string) =>
  run("planner-week-goals", (d) => {
    const g = d.planner_week_goals?.find((x) => x.id === id);
    if (g) g.done = !g.done;
  });

export const deleteWeekGoal = (id: string) =>
  run("planner-week-goals", (d) => {
    d.planner_week_goals = (d.planner_week_goals ?? []).filter((x) => x.id !== id);
  });

/** Id da "Meta do mês" na lista de notas do planner (ex.: mes-2026-12). */
export const monthGoalId = (year: number, month: number) =>
  `mes-${year}-${String(month + 1).padStart(2, "0")}`;
