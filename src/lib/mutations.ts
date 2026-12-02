import { celebrate, playChime } from "./celebrations";
import { readData } from "./store";
import { queryClient } from "@/lib/query-client";
import type { AreaId } from "@/lib/areas";
import type { Goal, GoalStatus, GoalStep, Habit } from "@/lib/queries";
import { newId, nowISO, writeData } from "@/lib/store";
import type { JourneyPeriod, StoredData } from "@/lib/store";
import { COOL_COLORS, type StoredArea } from "@/lib/areas";
import { validatePeriod } from "@/lib/dates";

export async function saveJourneyPeriod(period: JourneyPeriod): Promise<void> {
  validatePeriod(period.start_date, period.end_date);
  writeData((d) => { d.period = { ...period }; });
  await refresh("settings");
}

export async function saveArea(area: StoredArea): Promise<void> {
  if (!area.label.trim()) throw new Error("Dê um nome à área.");
  if (!COOL_COLORS.some((c) => c.token === area.token)) throw new Error("Escolha uma cor da paleta fria.");
  writeData((d) => {
    const existing = d.areas.find((a) => a.id === area.id);
    const value = { ...area, label: area.label.trim() };
    if (existing) Object.assign(existing, value);
    else d.areas.push(value);
  });
  await refresh("settings");
}

/** Quantas metas e hábitos estão numa área (para avisar antes de remover). */
export function areaUsage(d: Pick<StoredData, "goals" | "habits">, areaId: string) {
  return { goals: d.goals.filter((g) => g.area === areaId).length, habits: d.habits.filter((h) => h.area === areaId).length };
}

/** Remove uma área; as metas e hábitos dela passam para outra área (nada é apagado). Sempre sobra pelo menos uma. */
export function removeAreaFrom(d: StoredData, areaId: string, moveTo: string | null): void {
  if (!d.areas.some((a) => a.id === areaId)) return;
  if (d.areas.length <= 1) throw new Error("Mantenha pelo menos uma área.");
  const used = areaUsage(d, areaId);
  if (used.goals + used.habits > 0) {
    if (!moveTo || moveTo === areaId || !d.areas.some((a) => a.id === moveTo)) throw new Error("Escolha para qual área mover as metas e os hábitos.");
    d.goals.forEach((g) => { if (g.area === areaId) g.area = moveTo; });
    d.habits.forEach((h) => { if (h.area === areaId) h.area = moveTo; });
  }
  d.areas = d.areas.filter((a) => a.id !== areaId);
}

export async function removeArea(areaId: string, moveTo: string | null): Promise<void> {
  let thrown: unknown;
  writeData((d) => { try { removeAreaFrom(d, areaId, moveTo); } catch (e) { thrown = e; } });
  if (thrown) throw thrown;
  await Promise.all(["settings", "goals", "habits"].map((k) => refresh(k)));
}

export async function changeGoalPeriod(goal: Goal, start_date: string | null, due_date: string | null): Promise<void> {
  if (start_date && due_date) validatePeriod(start_date, due_date);
  patchGoal(goal.id, { start_date, due_date, original_due_date: goal.original_due_date ?? goal.due_date });
  await refresh("goals");
}

const refresh = (key: string) => queryClient.invalidateQueries({ queryKey: [key] });

/* ------------------------------ profile ------------------------------ */

export async function setDisplayName(name: string): Promise<void> {
  writeData((d) => {
    d.display_name = name;
  });
  await refresh("profile");
}

/* ------------------------------ goals ------------------------------ */

export async function createGoal(input: {
  title: string;
  description: string;
  area: AreaId;
  start_date?: string | null;
  countdown_id?: string | null;
  due_date: string | null;
}): Promise<void> {
  if (input.start_date && input.due_date) validatePeriod(input.start_date, input.due_date);
  const now = nowISO();
  writeData((d) => {
    d.goals.push({
      id: newId(),
      ...input,
      original_due_date: null,
      status: "ativa",
      paused_at: null,
      created_at: now,
      updated_at: now,
    });
  });
  await refresh("goals");
}

function patchGoal(id: string, patch: Record<string, unknown>) {
  writeData((d) => {
    const g = d.goals.find((x) => x.id === id);
    if (g) Object.assign(g, patch, { updated_at: nowISO() });
  });
}

export async function updateGoal(
  id: string,
  patch: Partial<Pick<Goal, "title" | "description" | "area" | "due_date">>,
): Promise<void> {
  patchGoal(id, patch);
  await refresh("goals");
}

export async function deleteGoal(id: string): Promise<void> {
  writeData((d) => {
    d.goals = d.goals.filter((g) => g.id !== id);
    d.steps = d.steps.filter((s) => s.goal_id !== id);
  });
  await refresh("goals");
}

/** Pausar / retomar / concluir: only the status moves — steps are never touched. */
export async function setGoalStatus(id: string, status: GoalStatus): Promise<void> {
  const before = readData().goals.find(g => g.id === id);
  patchGoal(id, { status, completed_at: status === "concluida" ? (before?.completed_at ?? nowISO()) : null, paused_at: status === "pausada" ? nowISO() : null });
  await refresh("goals");
  if (status === "concluida" && before && before.status !== "concluida" && !before.completed_at) celebrate(id);
}

/** Changing a deadline keeps the first deadline and leaves steps exactly as they were. */
export async function changeGoalDueDate(goal: Goal, due_date: string | null): Promise<void> {
  patchGoal(goal.id, {
    due_date,
    original_due_date: goal.original_due_date ?? goal.due_date,
  });
  await refresh("goals");
}

/* ------------------------------ steps ------------------------------ */

export async function addStep(goalId: string, title: string): Promise<void> {
  writeData((d) => {
    d.steps.push({
      id: newId(),
      goal_id: goalId,
      title,
      done: false,
      done_at: null,
      position: d.steps.filter((s) => s.goal_id === goalId).length,
      created_at: nowISO(),
    });
  });
  await refresh("goals");
}

export async function toggleStep(step: GoalStep): Promise<void> {
  let won = false;
  let marked = false;
  writeData((d) => {
    const s = d.steps.find((x) => x.id === step.id);
    if (s) {
      s.done = !s.done;
      marked = s.done;
      s.done_at = s.done ? nowISO() : null;
      const siblings = d.steps.filter(x => x.goal_id === s.goal_id);
      const goal = d.goals.find(g => g.id === s.goal_id);
      if (s.done && siblings.every(x => x.done) && goal && !goal.completed_at) { goal.completed_at = nowISO(); won = true; }
      if (!s.done && goal?.status !== "concluida" && goal) goal.completed_at = null;
    }
  });
  await refresh("goals");
  if (won) celebrate(step.goal_id); else if (marked) playChime();
}

export async function deleteStep(id: string): Promise<void> {
  writeData((d) => {
    d.steps = d.steps.filter((s) => s.id !== id);
  });
  await refresh("goals");
}

/* ------------------------------ habits ------------------------------ */

export async function createHabit(input: {
  name: string;
  area: AreaId;
  reminder_time: string | null;
  reminder_enabled: boolean;
}): Promise<void> {
  writeData((d) => {
    d.habits.push({ id: newId(), ...input, created_at: nowISO() });
  });
  await refresh("habits");
}

export async function updateHabit(
  id: string,
  patch: Partial<Pick<Habit, "name" | "reminder_time" | "reminder_enabled">>,
): Promise<void> {
  writeData((d) => {
    const h = d.habits.find((x) => x.id === id);
    if (h) Object.assign(h, patch);
  });
  await refresh("habits");
}

export async function deleteHabit(id: string): Promise<void> {
  writeData((d) => {
    d.habits = d.habits.filter((h) => h.id !== id);
    d.logs = d.logs.filter((l) => l.habit_id !== id);
  });
  await refresh("habits");
}

export async function toggleHabitLog(habitId: string, day: string): Promise<void> {
  let added = false; let allDone = false;
  writeData((d) => {
    if (!d.logs.some((l) => l.habit_id === habitId && l.day === day)) {
      d.logs.push({ habit_id: habitId, day }); added = true;
      allDone = d.habits.length > 0 && d.habits.every(h => d.logs.some(l => l.habit_id === h.id && l.day === day));
    }
  });
  if (added) { if (allDone) celebrate(); else playChime(); }
  await refresh("habits");
}

export async function removeHabitLog(habitId: string, day: string): Promise<void> {
  writeData((d) => {
    d.logs = d.logs.filter((l) => !(l.habit_id === habitId && l.day === day));
  });
  await refresh("habits");
}
