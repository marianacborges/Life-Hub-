import { queryOptions } from "@tanstack/react-query";
import { newId, nowISO, readData, writeData, type StoredData } from "./store";
import { queryClient } from "./query-client";

/**
 * Habit tracker ("ano em pixels", Diário → Habit tracker): cada registro tem estados com nome e cor
 * (ex.: Humor do dia: 5 ★ Ótimo … 1 ★ Péssimo) e cada dia do ano pode receber um estado.
 * Os registros e os dias ficam em listas separadas, com id fixo, para sincronizar
 * registro a registro e dia a dia.
 */

export interface TrackerState {
  id: string;
  label: string;
  /** Cor em hexadecimal (#rrggbb). */
  color: string;
}
export interface Tracker {
  id: string;
  name: string;
  emoji: string;
  states: TrackerState[];
  created_at: string;
  updated_at: string;
}
export interface TrackerDay {
  /** `${tracker}:${date}` */
  id: string;
  tracker: string;
  /** AAAA-MM-DD */
  date: string;
  state: string;
  note?: string | undefined;
  updated_at: string;
}

/** Cores para escolher (todas claras o bastante para o texto escuro ao lado). */
export const TRACKER_COLORS = [
  "#7fbf8a",
  "#bfe3c4",
  "#8fd6a6",
  "#f4ef9c",
  "#fbe3a6",
  "#f9cdb0",
  "#f4a58f",
  "#ef4f66",
  "#e57f99",
  "#f2a9cc",
  "#ff4fb8",
  "#f7a8e6",
  "#f9cfe3",
  "#d879a4",
  "#c9d6f7",
  "#8fb8f0",
  "#a8c5ff",
  "#c7a6f0",
  "#dcc6f5",
  "#b5b5c3",
] as const;

const st = (label: string, color: string) => ({ label, color });
export const TRACKER_TEMPLATES = {
  humor: {
    name: "Humor do dia",
    emoji: "⭐",
    states: [
      st("5 ★ Ótimo", "#7fbf8a"),
      st("4 ★ Bom", "#bfe3c4"),
      st("3 ★ Ok", "#f4ef9c"),
      st("2 ★ Difícil", "#f4a58f"),
      st("1 ★ Péssimo", "#ef4f66"),
    ],
  },
  saude: {
    name: "Saúde",
    emoji: "🩺",
    states: [
      st("Bem", "#8fd6a6"),
      st("Garganta", "#e57f99"),
      st("Resfriado", "#f2a9cc"),
      st("Febre", "#ff4fb8"),
    ],
  },
  leitura: {
    name: "Leitura",
    emoji: "📖",
    states: [st("Li hoje", "#f7a8e6"), st("Não li", "#c9d6f7")],
  },
  pele: {
    name: "Pele",
    emoji: "🌸",
    states: [
      st("Limpa", "#f9cfe3"),
      st("Espinhas", "#d879a4"),
      st("Oleosa", "#fbe3a6"),
      st("Seca", "#f9cdb0"),
      st("Vermelhidão", "#f4a58f"),
      st("Sensível", "#dcc6f5"),
    ],
  },
  choro: { name: "Chorei hoje?", emoji: "😭", states: [st("Sim", "#8fb8f0")] },
  ciclo: {
    name: "Ciclo",
    emoji: "🩸",
    states: [st("Menstruação", "#ef4f66"), st("Sintomas", "#f4a58f")],
  },
  branco: { name: "", emoji: "🟩", states: [st("Sim", "#7fbf8a")] },
} as const;
export type TrackerTemplate = keyof typeof TRACKER_TEMPLATES;

/* ------------------------------ regras puras ------------------------------ */

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const HEX = /^#[0-9a-f]{6}$/i;
const trackers = (d: StoredData) => (d.trackers ??= []);
const days = (d: StoredData) => (d.tracker_days ??= []);
const find = (d: StoredData, id: string) => {
  const t = trackers(d).find((x) => x.id === id);
  if (!t) throw new Error("Tracker não encontrado.");
  return t;
};
const cleanLabel = (s: string) => s.trim().slice(0, 30);
const cleanColor = (c: string) => (HEX.test(c) ? c.toLowerCase() : TRACKER_COLORS[0]);

export function addTracker(
  d: StoredData,
  input: {
    template: TrackerTemplate;
    name?: string;
    emoji?: string;
    /** Cores e significados escolhidos na criação; sem isso, usa os do modelo. */
    states?: { label: string; color: string }[];
  },
): string {
  const tpl = TRACKER_TEMPLATES[input.template];
  const name = (input.name ?? tpl.name).trim().slice(0, 40);
  if (!name) throw new Error("Dê um nome ao tracker.");
  const states = (input.states ?? tpl.states)
    .map((s) => ({ label: cleanLabel(s.label), color: cleanColor(s.color) }))
    .filter((s) => s.label)
    .slice(0, 12);
  if (!states.length) throw new Error("Crie pelo menos uma cor com o que ela significa.");
  const id = newId();
  trackers(d).push({
    id,
    name,
    emoji: (input.emoji ?? tpl.emoji).trim().slice(0, 8) || tpl.emoji,
    states: states.map((s) => ({ id: newId(), ...s })),
    created_at: nowISO(),
    updated_at: nowISO(),
  });
  return id;
}

export function editTracker(d: StoredData, id: string, patch: { name?: string; emoji?: string }) {
  const t = find(d, id);
  if (patch.name !== undefined) {
    const n = patch.name.trim().slice(0, 40);
    if (!n) throw new Error("Dê um nome ao tracker.");
    t.name = n;
  }
  if (patch.emoji !== undefined) t.emoji = patch.emoji.trim().slice(0, 8) || t.emoji;
  t.updated_at = nowISO();
}

/** Apaga o registro e todos os dias marcados nele. */
export function removeTracker(d: StoredData, id: string) {
  d.trackers = trackers(d).filter((t) => t.id !== id);
  d.tracker_days = days(d).filter((x) => x.tracker !== id);
}

export function addState(d: StoredData, id: string, label: string, color: string): string {
  const t = find(d, id);
  const l = cleanLabel(label);
  if (!l) throw new Error("Escreva o que essa cor significa.");
  if (t.states.length >= 12) throw new Error("Até 12 cores por tracker.");
  const sid = newId();
  t.states.push({ id: sid, label: l, color: cleanColor(color) });
  t.updated_at = nowISO();
  return sid;
}

export function editState(
  d: StoredData,
  id: string,
  stateId: string,
  patch: { label?: string; color?: string },
) {
  const t = find(d, id);
  const s = t.states.find((x) => x.id === stateId);
  if (!s) return;
  if (patch.label !== undefined) {
    const l = cleanLabel(patch.label);
    if (!l) throw new Error("Escreva o que essa cor significa.");
    s.label = l;
  }
  if (patch.color !== undefined) s.color = cleanColor(patch.color);
  t.updated_at = nowISO();
}

/** Apaga o estado e os dias marcados com ele. Sempre sobra pelo menos um estado. */
export function removeState(d: StoredData, id: string, stateId: string) {
  const t = find(d, id);
  if (t.states.length <= 1) throw new Error("O tracker precisa de pelo menos uma cor.");
  t.states = t.states.filter((s) => s.id !== stateId);
  d.tracker_days = days(d).filter((x) => !(x.tracker === id && x.state === stateId));
  t.updated_at = nowISO();
}

export function setDay(
  d: StoredData,
  trackerId: string,
  date: string,
  stateId: string,
  note?: string,
) {
  if (!ISO.test(date)) throw new Error("Data inválida.");
  const t = find(d, trackerId);
  if (!t.states.some((s) => s.id === stateId)) throw new Error("Escolha uma cor.");
  const id = `${trackerId}:${date}`;
  const n = note?.trim().slice(0, 200) || undefined;
  const found = days(d).find((x) => x.id === id);
  if (found) {
    found.state = stateId;
    if (note !== undefined) found.note = n;
    found.updated_at = nowISO();
  } else
    days(d).push({
      id,
      tracker: trackerId,
      date,
      state: stateId,
      ...(n ? { note: n } : {}),
      updated_at: nowISO(),
    });
}

export function clearDay(d: StoredData, trackerId: string, date: string) {
  d.tracker_days = days(d).filter((x) => x.id !== `${trackerId}:${date}`);
}

/** Dias de um registro num ano: data → dia marcado. */
export function yearMap(all: readonly TrackerDay[], trackerId: string, year: number) {
  const y = String(year);
  return new Map(
    all.filter((x) => x.tracker === trackerId && x.date.startsWith(y)).map((x) => [x.date, x]),
  );
}

/** Resumo do ano: dias marcados e quantos de cada estado (na ordem dos estados). */
export function yearStats(t: Tracker, map: Map<string, TrackerDay>) {
  const counts = new Map(t.states.map((s) => [s.id, 0]));
  let total = 0;
  for (const x of map.values())
    if (counts.has(x.state)) {
      counts.set(x.state, counts.get(x.state)! + 1);
      total += 1;
    }
  return {
    total,
    byState: t.states.map((s) => ({
      ...s,
      count: counts.get(s.id) ?? 0,
      percent: total ? Math.round(((counts.get(s.id) ?? 0) / total) * 100) : 0,
    })),
  };
}

/* ------------------------------ consultas e gravações ------------------------------ */

export function trackersQueryOptions() {
  return queryOptions({
    queryKey: ["trackers"],
    queryFn: async () => {
      const d = readData();
      return { trackers: d.trackers ?? [], days: d.tracker_days ?? [] };
    },
  });
}

async function run<T>(fn: (d: StoredData) => T): Promise<T> {
  let out: T | undefined;
  let thrown: unknown;
  writeData((d) => {
    try {
      out = fn(d);
    } catch (e) {
      thrown = e;
    }
  });
  if (thrown) throw thrown;
  await queryClient.invalidateQueries({ queryKey: ["trackers"] });
  return out as T;
}

export const createTracker = (input: Parameters<typeof addTracker>[1]) =>
  run((d) => addTracker(d, input));
export const updateTracker = (id: string, patch: Parameters<typeof editTracker>[2]) =>
  run((d) => editTracker(d, id, patch));
export const deleteTracker = (id: string) => run((d) => removeTracker(d, id));
export const createState = (id: string, label: string, color: string) =>
  run((d) => addState(d, id, label, color));
export const updateState = (id: string, stateId: string, patch: Parameters<typeof editState>[3]) =>
  run((d) => editState(d, id, stateId, patch));
export const deleteState = (id: string, stateId: string) => run((d) => removeState(d, id, stateId));
export const saveDay = (id: string, date: string, stateId: string, note?: string) =>
  run((d) => setDay(d, id, date, stateId, note));
export const deleteDay = (id: string, date: string) => run((d) => clearDay(d, id, date));
