import { queryOptions } from "@tanstack/react-query";
import { MONTHS, WEEKDAYS_LONG, addDays, isISODate, parseISO } from "./planner";
import { queryClient } from "./query-client";
import { newId, nowISO, writeData } from "./store";
import { readData } from "./store";

/**
 * Marcações do calendário (feriados, aniversários, datas especiais…): só um texto num dia,
 * sem horário, sem marcar como feito e sem ligar a hábito ou tarefa.
 */
export type EventRepeat = "weekly" | "monthly" | "yearly";

export interface CalendarEvent {
  id: string;
  date: string; // AAAA-MM-DD (primeiro dia)
  title: string;
  repeat: EventRepeat | null;
  created_at: string;
  updated_at: string;
}

/** Texto das opções de repetição para a data escolhida (ex.: "toda quinta"). */
export function repeatLabel(repeat: EventRepeat, date: string): string {
  const d = parseISO(date);
  const wd = WEEKDAYS_LONG[d.getDay()]!.replace("-feira", "").toLowerCase();
  const fem = !["sábado", "domingo"].includes(wd);
  if (repeat === "weekly") return `${fem ? "toda" : "todo"} ${wd}`;
  if (repeat === "monthly") return `todo dia ${d.getDate()}`;
  return `todo ${d.getDate()} de ${MONTHS[d.getMonth()]!.toLowerCase()}`;
}

export const longDate = (date: string) => {
  const d = parseISO(date);
  return `${String(d.getDate()).padStart(2, "0")} de ${MONTHS[d.getMonth()]!.toLowerCase()} de ${d.getFullYear()}`;
};

export function eventOccursOn(ev: CalendarEvent, date: string): boolean {
  if (date < ev.date) return false;
  if (!ev.repeat) return date === ev.date;
  const d = parseISO(date);
  const s = parseISO(ev.date);
  if (ev.repeat === "weekly") return d.getDay() === s.getDay();
  if (ev.repeat === "monthly") return d.getDate() === s.getDate();
  return d.getDate() === s.getDate() && d.getMonth() === s.getMonth();
}

/** Marcações de cada dia entre `from` e `to` (inclusive). */
export function eventsByDate(events: CalendarEvent[], from: string, to: string) {
  const map = new Map<string, CalendarEvent[]>();
  if (!events.length) return map;
  for (let day = from; day <= to; day = addDays(day, 1)) {
    const list = events.filter((e) => eventOccursOn(e, day));
    if (list.length) map.set(day, list);
  }
  return map;
}

export function calendarEventsQueryOptions() {
  return queryOptions({
    queryKey: ["calendar-events"],
    queryFn: async () => readData().planner_events ?? [],
  });
}

async function run<T>(fn: (d: import("./store").StoredData) => T): Promise<T> {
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
  await queryClient.invalidateQueries({ queryKey: ["calendar-events"] });
  return out as T;
}

export const saveCalendarEvent = (input: {
  id?: string | undefined;
  date: string;
  title: string;
  repeat: EventRepeat | null;
}) =>
  run((d) => {
    const title = input.title.trim().slice(0, 120);
    if (!title) throw new Error("Escreva o que é (ex.: Feriado).");
    if (!isISODate(input.date)) throw new Error("Data inválida.");
    d.planner_events ??= [];
    const existing = input.id ? d.planner_events.find((e) => e.id === input.id) : undefined;
    if (existing) {
      Object.assign(existing, {
        date: input.date,
        title,
        repeat: input.repeat,
        updated_at: nowISO(),
      });
      return existing.id;
    }
    const id = newId();
    d.planner_events.push({
      id,
      date: input.date,
      title,
      repeat: input.repeat,
      created_at: nowISO(),
      updated_at: nowISO(),
    });
    return id;
  });

export const deleteCalendarEvent = (id: string) =>
  run((d) => {
    d.planner_events = (d.planner_events ?? []).filter((e) => e.id !== id);
  });
