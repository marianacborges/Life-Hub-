import { queryOptions } from "@tanstack/react-query";
import { periodStats, validatePeriod } from "./dates";
import { newId, nowISO, readData, writeData, type StoredData } from "./store";
import { COOL_COLORS, type ColorToken } from "./areas";
import { queryClient } from "./query-client";

export interface StoredCountdown { id: string; label: string; start_date: string; end_date: string; token: ColorToken; created_at: string; hidden?: boolean | undefined }
export interface CountdownView extends StoredCountdown { daysLeft: number; percent: number; beforeStart: boolean; ended: boolean; goalsTotal: number; goalsDone: number }

export function countdownColor(token: string): string {
  return COOL_COLORS.find((c) => c.token === token)?.className ?? "bg-ciano";
}

/** Pure: builds countdown cards from stored data, sorted by nearest end date. */
export function buildCountdowns(d: Pick<StoredData, "countdowns" | "goals">, now = new Date()): CountdownView[] {
  const today = now.toISOString().slice(0, 10);
  return [...(d.countdowns ?? [])]
    .map((c) => {
      const s = periodStats(c.start_date, c.end_date, now);
      const linked = d.goals.filter((g) => g.countdown_id === c.id);
      return { ...c, ...s, ended: c.end_date < today, goalsTotal: linked.length, goalsDone: linked.filter((g) => g.status === "concluida").length };
    })
    .sort((a, b) => Number(a.ended) - Number(b.ended) || a.end_date.localeCompare(b.end_date));
}

export function countdownsQueryOptions() {
  return queryOptions({ queryKey: ["countdowns"], queryFn: async () => buildCountdowns(readData()) });
}

async function refresh() {
  await Promise.all([queryClient.invalidateQueries({ queryKey: ["countdowns"] }), queryClient.invalidateQueries({ queryKey: ["goals"] })]);
}

export function upsertCountdown(d: StoredData, input: Omit<StoredCountdown, "id" | "created_at"> & { id?: string | undefined }): string {
  if (!input.label.trim()) throw new Error("Dê um nome à contagem.");
  validatePeriod(input.start_date, input.end_date);
  d.countdowns ??= [];
  const existing = input.id ? d.countdowns.find((c) => c.id === input.id) : undefined;
  const value = { ...input, label: input.label.trim() };
  if (existing) { Object.assign(existing, value); return existing.id; }
  const id = newId();
  d.countdowns.push({ ...value, id, created_at: nowISO() });
  return id;
}

/** Removes a countdown; linked goals and their steps are kept, only unlinked. */
export function removeCountdown(d: StoredData, id: string): void {
  d.countdowns = (d.countdowns ?? []).filter((c) => c.id !== id);
  d.goals.forEach((g) => { if (g.countdown_id === id) g.countdown_id = null; });
}

export async function saveCountdown(input: Parameters<typeof upsertCountdown>[1]) {
  let thrown: unknown;
  writeData((d) => { try { upsertCountdown(d, input); } catch (e) { thrown = e; } });
  if (thrown) throw thrown;
  await refresh();
}
export async function deleteCountdown(id: string) { writeData((d) => removeCountdown(d, id)); await refresh(); }
export async function setGoalCountdown(goalId: string, countdownId: string | null) {
  writeData((d) => { const g = d.goals.find((x) => x.id === goalId); if (g) { g.countdown_id = countdownId; g.updated_at = nowISO(); } });
  await refresh();
}
