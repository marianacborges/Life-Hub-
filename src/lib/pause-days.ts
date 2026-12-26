import { queryOptions } from "@tanstack/react-query";
import { nowISO, readData, writeData, type StoredData } from "./store";
import { queryClient } from "./query-client";

/**
 * Dias de pausa ("Doente" ou "Compromisso"). Num dia de pausa sem conclusão o hábito fica
 * neutro: não quebra a ofensiva, não soma e sai da taxa de conclusão. Se o hábito for feito
 * nesse dia, conta normalmente. A lista é por dia (id = data AAAA-MM-DD), então sincroniza
 * dia a dia entre os aparelhos. Nada é guardado de ofensiva: tudo é recalculado na hora.
 */

export type PauseKind = "doente" | "compromisso";
export interface PauseDay {
  /** Data AAAA-MM-DD. */
  id: string;
  kind: PauseKind;
  note?: string | undefined;
  updated_at: string;
}

export const PAUSE_KINDS: { id: PauseKind; label: string }[] = [
  { id: "doente", label: "Doente" },
  { id: "compromisso", label: "Compromisso" },
];
export const pauseLabel = (k: PauseKind) => PAUSE_KINDS.find((p) => p.id === k)?.label ?? "Pausa";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const isKind = (k: unknown): k is PauseKind => k === "doente" || k === "compromisso";

/* ------------------------------ contas (puras) ------------------------------ */

/** Datas de pausa válidas, para as contas. */
export function pauseDates(list: readonly PauseDay[] | undefined): Set<string> {
  return new Set((list ?? []).filter((p) => ISO.test(p.id) && isKind(p.kind)).map((p) => p.id));
}

const prevDay = (iso: string) => {
  const t = Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) - 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
};
const nextDay = (iso: string) => {
  const t = Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) + 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
};

/**
 * Ofensiva atual. Dia feito soma; dia de pausa sem conclusão é pulado; dia sem pausa e sem
 * conclusão zera. Hoje ainda não acabou: se não foi feito, a conta começa de ontem.
 */
export function streakWithPauses(
  done: Iterable<string>,
  pauses: ReadonlySet<string>,
  today: string,
): number {
  const set = new Set(done);
  let day = today;
  if (!set.has(day)) day = prevDay(day);
  // Sem marcações antes deste ponto, nada mais pode somar: para não andar à toa pelas pausas.
  const first = [...set].sort()[0];
  let streak = 0;
  while (first && day >= first) {
    if (set.has(day)) streak += 1;
    else if (!pauses.has(day)) break;
    day = prevDay(day);
  }
  return streak;
}

/** Maior sequência já feita, com a mesma regra das pausas. */
export function longestWithPauses(done: Iterable<string>, pauses: ReadonlySet<string>): number {
  const set = new Set(done);
  const sorted = [...set].sort();
  if (!sorted.length) return 0;
  let best = 0;
  let run = 0;
  for (let day = sorted[0]!; day <= sorted[sorted.length - 1]!; day = nextDay(day)) {
    if (set.has(day)) best = Math.max(best, ++run);
    else if (!pauses.has(day)) run = 0;
  }
  return best;
}

const NONE: ReadonlySet<string> = new Set();
/** As pausas valem para este hábito? Hábito marcado como "sem pausa" ignora todas. */
export const pausesFor = (
  habit: { pause_exempt?: boolean | undefined },
  pauses: ReadonlySet<string>,
) => (habit.pause_exempt ? NONE : pauses);

/** O dia conta na taxa de conclusão? Dia de pausa sem conclusão fica de fora. */
export const countsForRate = (day: string, done: boolean, pauses: ReadonlySet<string>) =>
  done || !pauses.has(day);

/* ------------------------------ gravações (puras) ------------------------------ */

export function setPause(d: StoredData, day: string, kind: PauseKind, note?: string) {
  if (!ISO.test(day)) throw new Error("Data inválida.");
  d.pause_days ??= [];
  const n = note?.trim().slice(0, 140) || undefined;
  const found = d.pause_days.find((p) => p.id === day);
  if (found) {
    found.kind = kind;
    if (note !== undefined) found.note = n;
    found.updated_at = nowISO();
  } else d.pause_days.push({ id: day, kind, ...(n ? { note: n } : {}), updated_at: nowISO() });
}

export function clearPause(d: StoredData, day: string) {
  d.pause_days = (d.pause_days ?? []).filter((p) => p.id !== day);
}

/** Botão rápido: marca o tipo; tocar de novo no mesmo tipo desfaz; o outro tipo troca. */
export function togglePause(d: StoredData, day: string, kind: PauseKind) {
  const found = (d.pause_days ?? []).find((p) => p.id === day);
  if (found?.kind === kind) clearPause(d, day);
  else setPause(d, day, kind);
}

/** Liga ou desliga a regra da pausa para um hábito. */
export function setHabitPauseExempt(d: StoredData, habitId: string, exempt: boolean) {
  const h = d.habits.find((x) => x.id === habitId);
  if (!h) return;
  if (exempt) h.pause_exempt = true;
  else delete h.pause_exempt;
}

/* ------------------------------ consultas e gravações ------------------------------ */

export function pauseDaysQueryOptions() {
  return queryOptions({
    queryKey: ["pause-days"],
    queryFn: async (): Promise<PauseDay[]> =>
      (readData().pause_days ?? []).filter((p) => ISO.test(p.id) && isKind(p.kind)),
  });
}

// As ofensivas e taxas dependem das pausas: tudo que mostra hábitos é recalculado.
const refresh = () =>
  Promise.all(
    [["pause-days"], ["habits"], ["dashboard"], ["goals"]].map((queryKey) =>
      queryClient.invalidateQueries({ queryKey }),
    ),
  );

export async function savePause(day: string, kind: PauseKind, note?: string) {
  writeData((d) => setPause(d, day, kind, note));
  await refresh();
}
export async function removePause(day: string) {
  writeData((d) => clearPause(d, day));
  await refresh();
}
export async function saveHabitPauseExempt(habitId: string, exempt: boolean) {
  writeData((d) => setHabitPauseExempt(d, habitId, exempt));
  await refresh();
}
export async function togglePauseDay(day: string, kind: PauseKind) {
  writeData((d) => togglePause(d, day, kind));
  await refresh();
}
