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
}

/** Nota do dia; o id é a própria data, para a sincronização juntar dia a dia. */
export interface PlannerNote {
  id: string; // AAAA-MM-DD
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

export function sortItems(items: PlannerItem[]): PlannerItem[] {
  return [...items].sort((a, b) => {
    if (a.time && b.time) return a.time.localeCompare(b.time);
    if (a.time) return -1;
    if (b.time) return 1;
    return a.created_at.localeCompare(b.created_at);
  });
}

export function itemsByDate(items: PlannerItem[]): Map<string, PlannerItem[]> {
  const map = new Map<string, PlannerItem[]>();
  for (const it of sortItems(items)) {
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
};

function clean(input: PlannerItemInput) {
  const title = input.title.trim();
  if (!title) throw new Error("Escreva o que é o compromisso ou a tarefa.");
  if (!isISODate(input.date)) throw new Error("Escolha uma data válida.");
  const time = input.time?.trim() || null;
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))
    throw new Error("Use um horário válido (ex.: 14:30).");
  return { title, date: input.date, time, notes: input.notes.trim(), area: input.area || null };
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

export function removeItem(d: StoredData, id: string): void {
  d.planner_items = (d.planner_items ?? []).filter((i) => i.id !== id);
}

export function flipItem(d: StoredData, id: string): boolean {
  const it = (d.planner_items ?? []).find((i) => i.id === id);
  if (!it) return false;
  it.done = !it.done;
  return it.done;
}

export function writeNote(d: StoredData, date: string, text: string): void {
  if (!isISODate(date)) throw new Error("Data inválida.");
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
export const togglePlannerItem = (id: string) => run("planner-items", (d) => flipItem(d, id));
export const savePlannerNote = (date: string, text: string) =>
  run("planner-notes", (d) => writeNote(d, date, text));

export const todayISO = () => toISODate(new Date());
