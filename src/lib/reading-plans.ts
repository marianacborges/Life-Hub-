import { queryOptions } from "@tanstack/react-query";
import { newId, nowISO, readData, writeData, type StoredData } from "./store";
import { queryClient } from "./query-client";

/**
 * Planos de leitura (Diário → Planos de leitura): cada pessoa monta o seu.
 * Um plano tem nome, unidade (capítulos, páginas, aulas…), prazo opcional, anotações livres
 * e partes (ex.: os livros da Bíblia, os capítulos de um livro), cada uma com total e quanto já foi.
 */

export interface PlanPart {
  id: string;
  name: string;
  /** Agrupamento opcional (ex.: "Antigo Testamento"). */
  group?: string | undefined;
  total: number;
  done: number;
}

export interface ReadingPlan {
  id: string;
  title: string;
  /** Palavra da unidade, no plural: "capítulos", "páginas", "aulas"… */
  unit: string;
  /** Data limite (AAAA-MM-DD) para calcular o ritmo; opcional. */
  target?: string | null | undefined;
  notes: string;
  parts: PlanPart[];
  /** Dias (AAAA-MM-DD) em que houve leitura. */
  days?: string[] | undefined;
  created_at: string;
  updated_at: string;
}

/* ------------------------------ modelos ------------------------------ */

const AT: [string, number][] = [
  ["Gênesis", 50],
  ["Êxodo", 40],
  ["Levítico", 27],
  ["Números", 36],
  ["Deuteronômio", 34],
  ["Josué", 24],
  ["Juízes", 21],
  ["Rute", 4],
  ["1 Samuel", 31],
  ["2 Samuel", 24],
  ["1 Reis", 22],
  ["2 Reis", 25],
  ["1 Crônicas", 29],
  ["2 Crônicas", 36],
  ["Esdras", 10],
  ["Neemias", 13],
  ["Ester", 10],
  ["Jó", 42],
  ["Salmos", 150],
  ["Provérbios", 31],
  ["Eclesiastes", 12],
  ["Cânticos", 8],
  ["Isaías", 66],
  ["Jeremias", 52],
  ["Lamentações", 5],
  ["Ezequiel", 48],
  ["Daniel", 12],
  ["Oseias", 14],
  ["Joel", 3],
  ["Amós", 9],
  ["Obadias", 1],
  ["Jonas", 4],
  ["Miqueias", 7],
  ["Naum", 3],
  ["Habacuque", 3],
  ["Sofonias", 3],
  ["Ageu", 2],
  ["Zacarias", 14],
  ["Malaquias", 4],
];
const NT: [string, number][] = [
  ["Mateus", 28],
  ["Marcos", 16],
  ["Lucas", 24],
  ["João", 21],
  ["Atos", 28],
  ["Romanos", 16],
  ["1 Coríntios", 16],
  ["2 Coríntios", 13],
  ["Gálatas", 6],
  ["Efésios", 6],
  ["Filipenses", 4],
  ["Colossenses", 4],
  ["1 Tessalonicenses", 5],
  ["2 Tessalonicenses", 3],
  ["1 Timóteo", 6],
  ["2 Timóteo", 4],
  ["Tito", 3],
  ["Filemom", 1],
  ["Hebreus", 13],
  ["Tiago", 5],
  ["1 Pedro", 5],
  ["2 Pedro", 3],
  ["1 João", 5],
  ["2 João", 1],
  ["3 João", 1],
  ["Judas", 1],
  ["Apocalipse", 22],
];

export const TEMPLATES = {
  branco: { label: "Em branco", hint: "Você cria as partes do seu jeito", unit: "capítulos" },
  biblia: { label: "Bíblia completa", hint: "66 livros · 1.189 capítulos", unit: "capítulos" },
  nt: { label: "Novo Testamento", hint: "27 livros · 260 capítulos", unit: "capítulos" },
  livro: {
    label: "Um livro por páginas",
    hint: "Uma parte com o total de páginas",
    unit: "páginas",
  },
} as const;
export type TemplateId = keyof typeof TEMPLATES;

export function templateParts(id: TemplateId, pages = 300): PlanPart[] {
  const mk =
    (group: string) =>
    ([name, total]: [string, number]) => ({ id: newId(), name, group, total, done: 0 });
  if (id === "biblia")
    return [...AT.map(mk("Antigo Testamento")), ...NT.map(mk("Novo Testamento"))];
  if (id === "nt") return NT.map(mk("Novo Testamento"));
  if (id === "livro")
    return [{ id: newId(), name: "Livro", total: Math.max(1, Math.round(pages)), done: 0 }];
  return [];
}

/* ------------------------------ contas ------------------------------ */

const DAY = 86_400_000;
const utc = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));

export interface PlanStats {
  total: number;
  done: number;
  remaining: number;
  percent: number;
  /** Dias até o prazo, contando hoje; null sem prazo. */
  daysLeft: number | null;
  /** Quanto ler por dia para terminar no prazo (arredondado para cima, uma casa). */
  perDay: number | null;
  readingDays: number;
}

export function planStats(p: ReadingPlan, today: string): PlanStats {
  const total = p.parts.reduce((n, x) => n + x.total, 0);
  const done = p.parts.reduce((n, x) => n + Math.min(x.done, x.total), 0);
  const remaining = Math.max(0, total - done);
  const daysLeft = p.target
    ? Math.max(0, Math.round((utc(p.target) - utc(today)) / DAY) + 1)
    : null;
  const perDay =
    daysLeft === null
      ? null
      : remaining === 0
        ? 0
        : daysLeft === 0
          ? remaining
          : Math.ceil((remaining / daysLeft) * 10) / 10;
  return {
    total,
    done,
    remaining,
    percent: total ? Math.round((done / total) * 1000) / 10 : 0,
    daysLeft,
    perDay,
    readingDays: new Set(p.days ?? []).size,
  };
}

/* ------------------------------ gravações (puras) ------------------------------ */

const plans = (d: StoredData) => (d.reading_plans ??= []);
const find = (d: StoredData, id: string) => {
  const p = plans(d).find((x) => x.id === id);
  if (!p) throw new Error("Plano não encontrado.");
  return p;
};
const touch = (p: ReadingPlan) => (p.updated_at = nowISO());
const cleanTotal = (n: number) => Math.max(1, Math.min(100000, Math.round(Number(n) || 1)));

export function addPlan(
  d: StoredData,
  input: {
    title: string;
    unit: string;
    target?: string | null;
    template: TemplateId;
    pages?: number;
  },
): string {
  const title = input.title.trim().slice(0, 80);
  if (!title) throw new Error("Dê um nome ao plano.");
  const id = newId();
  plans(d).unshift({
    id,
    title,
    unit: input.unit.trim().slice(0, 30) || TEMPLATES[input.template].unit,
    target: input.target || null,
    notes: "",
    parts: templateParts(input.template, input.pages),
    days: [],
    created_at: nowISO(),
    updated_at: nowISO(),
  });
  return id;
}

export function editPlan(
  d: StoredData,
  id: string,
  patch: Partial<Pick<ReadingPlan, "title" | "unit" | "target" | "notes">>,
) {
  const p = find(d, id);
  if (patch.title !== undefined) {
    const t = patch.title.trim().slice(0, 80);
    if (!t) throw new Error("Dê um nome ao plano.");
    p.title = t;
  }
  if (patch.unit !== undefined) p.unit = patch.unit.trim().slice(0, 30) || p.unit;
  if (patch.target !== undefined) p.target = patch.target || null;
  if (patch.notes !== undefined) p.notes = patch.notes.slice(0, 20000);
  touch(p);
}

export const removePlan = (d: StoredData, id: string) => {
  d.reading_plans = plans(d).filter((p) => p.id !== id);
};

export function addPart(d: StoredData, id: string, name: string, total: number, group?: string) {
  const n = name.trim().slice(0, 60);
  if (!n) throw new Error("Dê um nome à parte.");
  const p = find(d, id);
  const g = group?.trim();
  p.parts.push({
    id: newId(),
    name: n,
    ...(g ? { group: g } : {}),
    total: cleanTotal(total),
    done: 0,
  });
  touch(p);
}

export function editPart(
  d: StoredData,
  id: string,
  partId: string,
  patch: { name?: string; total?: number; group?: string },
) {
  const p = find(d, id);
  const part = p.parts.find((x) => x.id === partId);
  if (!part) return;
  if (patch.name !== undefined && patch.name.trim()) part.name = patch.name.trim().slice(0, 60);
  if (patch.total !== undefined) {
    part.total = cleanTotal(patch.total);
    part.done = Math.min(part.done, part.total);
  }
  if (patch.group !== undefined) part.group = patch.group.trim() || undefined;
  touch(p);
}

export function removePart(d: StoredData, id: string, partId: string) {
  const p = find(d, id);
  p.parts = p.parts.filter((x) => x.id !== partId);
  touch(p);
}

/** Muda quanto já foi lido de uma parte. Avançar marca o dia como dia de leitura. */
export function setProgress(
  d: StoredData,
  id: string,
  partId: string,
  done: number,
  today: string,
) {
  const p = find(d, id);
  const part = p.parts.find((x) => x.id === partId);
  if (!part) return;
  const next = Math.max(0, Math.min(part.total, Math.round(done)));
  if (next > part.done) p.days = [...new Set([...(p.days ?? []), today])];
  part.done = next;
  touch(p);
}

/* ------------------------------ consultas e gravações ------------------------------ */

export function readingPlansQueryOptions() {
  return queryOptions({
    queryKey: ["reading-plans"],
    queryFn: async () => readData().reading_plans ?? [],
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
  await queryClient.invalidateQueries({ queryKey: ["reading-plans"] });
  return out as T;
}

export const createPlan = (input: Parameters<typeof addPlan>[1]) => run((d) => addPlan(d, input));
export const updatePlan = (id: string, patch: Parameters<typeof editPlan>[2]) =>
  run((d) => editPlan(d, id, patch));
export const deletePlan = (id: string) => run((d) => removePlan(d, id));
export const createPart = (id: string, name: string, total: number, group?: string) =>
  run((d) => addPart(d, id, name, total, group));
export const updatePart = (id: string, partId: string, patch: Parameters<typeof editPart>[3]) =>
  run((d) => editPart(d, id, partId, patch));
export const deletePart = (id: string, partId: string) => run((d) => removePart(d, id, partId));
export const savePartProgress = (id: string, partId: string, done: number, today: string) =>
  run((d) => setProgress(d, id, partId, done, today));
