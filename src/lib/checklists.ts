import { queryOptions } from "@tanstack/react-query";
import { toISODate } from "./dates";
import { newId, nowISO, readData, writeData, type StoredData } from "./store";
import { queryClient } from "./query-client";
import { playChime } from "./celebrations";
import { isPriority, priorityRank, type Priority } from "./priority";

/**
 * Listas da aba Hábitos.
 * - "diario": checklist diário; cada item vale só no dia em que foi marcado (desmarca sozinho no dia seguinte).
 * - "reset": fica marcado até tocar em "Recomeçar". Listas antigas da aba Reset entram como "reset".
 */
export type ChecklistKind = "diario" | "reset";

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
  /** Dia (AAAA-MM-DD) em que foi marcado; usado nas listas diárias. */
  done_on?: string | null | undefined;
  /** Prioridade: 1 = Alta, 2 = Média, 3 = Baixa. Ausente = sem prioridade. */
  priority?: Priority | null | undefined;
  /** Quantidade livre ("6 un", "2 L"), só nas listas com seções. */
  qty?: string | undefined;
  /** Seção do item ("Hortifrúti"), só nas listas com seções. */
  section?: string | undefined;
}

export interface StoredChecklist {
  id: string;
  title: string;
  kind?: ChecklistKind | undefined;
  /** Lista favorita: aparece também no Painel. */
  favorite?: boolean | undefined;
  /** "lembretes": lista da página Lembretes (aberta pelo Painel), fora da aba Listas. */
  group?: "lembretes" | undefined;
  /** Lista com seções e quantidade (ex.: Mercado). */
  sectioned?: boolean | undefined;
  /** Ordem das seções desta lista. */
  sections?: string[] | undefined;
  items: ChecklistItem[];
  created_at: string;
}

export const KIND_LABEL: Record<ChecklistKind, string> = {
  diario: "Checklist diário",
  reset: "Reset",
};

export const kindOf = (l: StoredChecklist): ChecklistKind => l.kind ?? "reset";

/**
 * Colunas do cartão Lembretes no Painel: uma por lista, até 5 lado a lado (depois continua
 * na linha de baixo). Quanto mais colunas, menor a letra — nunca abaixo de 12 px.
 */
export function reminderLayout(lists: number): { cols: number; fontPx: number } {
  const cols = Math.min(Math.max(lists, 1), 5);
  return { cols, fontPx: [16, 15, 14, 13, 12][cols - 1] ?? 12 };
}

/** Lista de lembretes (página Lembretes) — não aparece na aba Listas. */
export const isReminderList = (l: StoredChecklist) => l.group === "lembretes";

export function isChecked(
  list: StoredChecklist,
  item: ChecklistItem,
  today = toISODate(new Date()),
): boolean {
  return kindOf(list) === "diario" ? item.done && item.done_on === today : item.done;
}

function lists(d: StoredData): StoredChecklist[] {
  d.checklists ??= [];
  return d.checklists;
}
function find(d: StoredData, id: string): StoredChecklist {
  const l = lists(d).find((x) => x.id === id);
  if (!l) throw new Error("Lista não encontrada.");
  return l;
}

export function addList(
  d: StoredData,
  title: string,
  kind: ChecklistKind,
  group?: StoredChecklist["group"],
): string {
  const t = title.trim();
  if (!t) throw new Error("Dê um nome à lista.");
  const id = newId();
  lists(d).unshift({
    id,
    title: t,
    kind,
    ...(group ? { group } : {}),
    items: [],
    created_at: nowISO(),
  });
  return id;
}

export function renameList(d: StoredData, id: string, title: string): void {
  const t = title.trim();
  if (!t) throw new Error("Dê um nome à lista.");
  find(d, id).title = t;
}

export function changeKind(d: StoredData, id: string, kind: ChecklistKind): void {
  const l = find(d, id);
  l.kind = kind;
  l.items.forEach((i) => {
    i.done = false;
    i.done_on = null;
  });
}

export function setFavorite(d: StoredData, id: string, favorite: boolean): void {
  find(d, id).favorite = favorite;
}

export function removeList(d: StoredData, id: string): void {
  d.checklists = lists(d).filter((x) => x.id !== id);
}

export function addItem(
  d: StoredData,
  listId: string,
  text: string,
  extra: { qty?: string; section?: string } = {},
): void {
  const t = text.trim();
  if (!t) return;
  const l = find(d, listId);
  const qty = extra.qty?.trim().slice(0, 20);
  const section = l.sectioned ? cleanSection(l, extra.section) : undefined;
  l.items.push({
    id: newId(),
    text: t,
    done: false,
    done_on: null,
    ...(qty && l.sectioned ? { qty } : {}),
    ...(section ? { section } : {}),
  });
}

/* ----------------------- seções e quantidade ----------------------- */

const sameName = (a: string, b: string) =>
  a.localeCompare(b, "pt-BR", { sensitivity: "base" }) === 0;

/** Devolve o nome da seção como está na lista (ou cria). Vazio = sem seção. */
function cleanSection(l: StoredChecklist, name: string | undefined): string | undefined {
  const n = name?.trim().slice(0, 30);
  if (!n) return undefined;
  l.sections ??= [];
  const found = l.sections.find((s) => sameName(s, n));
  if (found) return found;
  l.sections.push(n);
  return n;
}

export function setSectioned(d: StoredData, id: string, on: boolean): void {
  const l = find(d, id);
  if (on) l.sectioned = true;
  else delete l.sectioned; // itens guardam quantidade e seção: religar traz tudo de volta
}

export function addSection(d: StoredData, id: string, name: string): string {
  const s = cleanSection(find(d, id), name);
  if (!s) throw new Error("Escreva o nome da seção.");
  return s;
}

/** Apaga a seção; os itens dela ficam em "Sem seção". */
export function removeSection(d: StoredData, id: string, name: string): void {
  const l = find(d, id);
  l.sections = (l.sections ?? []).filter((s) => s !== name);
  for (const i of l.items) if (i.section === name) delete i.section;
}

export function setItemQty(d: StoredData, listId: string, itemId: string, qty: string): void {
  const item = find(d, listId).items.find((i) => i.id === itemId);
  if (!item) return;
  const q = qty.trim().slice(0, 20);
  if (q) item.qty = q;
  else delete item.qty;
}

export const NO_SECTION = "Sem seção";

/** Itens agrupados pelas seções da lista, na ordem delas; "Sem seção" por último. */
export function groupBySection(l: StoredChecklist): { section: string; items: ChecklistItem[] }[] {
  const order = l.sections ?? [];
  const known = new Set(order);
  const groups = order.map((section) => ({
    section,
    items: l.items.filter((i) => i.section === section),
  }));
  const rest = l.items.filter((i) => !i.section || !known.has(i.section));
  if (rest.length) groups.push({ section: NO_SECTION, items: rest });
  return groups;
}

export function removeItem(d: StoredData, listId: string, itemId: string): void {
  const l = find(d, listId);
  l.items = l.items.filter((i) => i.id !== itemId);
}

/** Marca/desmarca e devolve se ficou marcado. */
export function toggleItem(
  d: StoredData,
  listId: string,
  itemId: string,
  today = toISODate(new Date()),
): boolean {
  const l = find(d, listId);
  const item = l.items.find((i) => i.id === itemId);
  if (!item) return false;
  const now = !isChecked(l, item, today);
  item.done = now;
  item.done_on = now ? today : null;
  return now;
}

export function setItemPriority(
  d: StoredData,
  listId: string,
  itemId: string,
  priority: Priority | null,
): void {
  const item = find(d, listId).items.find((i) => i.id === itemId);
  if (item) item.priority = isPriority(priority) ? priority : null;
}

/** Itens na ordem de mostrar: Alta, Média, Baixa e depois os sem prioridade (mantendo a ordem de criação). */
export function itemsByPriority(items: ChecklistItem[]): ChecklistItem[] {
  return items
    .map((it, i) => ({ it, i }))
    .sort((a, b) => priorityRank(a.it.priority) - priorityRank(b.it.priority) || a.i - b.i)
    .map((x) => x.it);
}

export function restartList(d: StoredData, listId: string): void {
  find(d, listId).items.forEach((i) => {
    i.done = false;
    i.done_on = null;
  });
}

/* ----------------------- consultas e gravações ----------------------- */

export function checklistsQueryOptions() {
  return queryOptions({
    queryKey: ["checklists"],
    queryFn: async () => readData().checklists ?? [],
  });
}

async function run(fn: (d: StoredData) => unknown) {
  let thrown: unknown;
  writeData((d) => {
    try {
      fn(d);
    } catch (e) {
      thrown = e;
    }
  });
  if (thrown) throw thrown;
  await queryClient.invalidateQueries({ queryKey: ["checklists"] });
}

export const createChecklist = (
  title: string,
  kind: ChecklistKind,
  group?: StoredChecklist["group"],
) => run((d) => addList(d, title, kind, group));
export const renameChecklist = (id: string, title: string) => run((d) => renameList(d, id, title));
export const setChecklistKind = (id: string, kind: ChecklistKind) =>
  run((d) => changeKind(d, id, kind));
export const favoriteChecklist = (id: string, favorite: boolean) =>
  run((d) => setFavorite(d, id, favorite));
export const deleteChecklist = (id: string) => run((d) => removeList(d, id));
export const addChecklistItem = (
  id: string,
  text: string,
  extra?: { qty?: string; section?: string },
) => run((d) => addItem(d, id, text, extra));
export const setChecklistSectioned = (id: string, on: boolean) =>
  run((d) => setSectioned(d, id, on));
export const addChecklistSection = (id: string, name: string) =>
  run((d) => addSection(d, id, name));
export const removeChecklistSection = (id: string, name: string) =>
  run((d) => removeSection(d, id, name));
export const setChecklistItemQty = (id: string, itemId: string, qty: string) =>
  run((d) => setItemQty(d, id, itemId, qty));
export const deleteChecklistItem = (id: string, itemId: string) =>
  run((d) => removeItem(d, id, itemId));
export const setChecklistItemPriority = (id: string, itemId: string, priority: Priority | null) =>
  run((d) => setItemPriority(d, id, itemId, priority));
export const restartChecklist = (id: string) => run((d) => restartList(d, id));
export async function toggleChecklistItem(id: string, itemId: string) {
  let checked = false;
  await run((d) => {
    checked = toggleItem(d, id, itemId);
  });
  if (checked) playChime();
}
