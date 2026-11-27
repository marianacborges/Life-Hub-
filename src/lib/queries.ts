import { queryOptions, useQuery } from "@tanstack/react-query";
import { readData } from "./store";
import type { AreaId } from "./areas";
import { AREAS } from "./areas";

export function settingsQueryOptions() {
  return queryOptions({ queryKey: ["settings"], queryFn: async () => {
    const { areas, period } = readData();
    return { areas, period };
  } });
}

export function useAreas() {
  const { data } = useQuery(settingsQueryOptions());
  return (data?.areas ?? AREAS).map((a) => ({ ...a, icon: AREAS.find((base) => base.id === a.id)?.icon ?? AREAS[3]?.icon }));
}
import { currentStreak, toISODate } from "./dates";

export type GoalStatus = "ativa" | "pausada" | "concluida";

export interface Goal {
  id: string;
  title: string;
  description: string;
  area: AreaId;
  completed_at?: string | null;
  start_date?: string | null;
  countdown_id?: string | null;
  due_date: string | null;
  original_due_date: string | null;
  status: GoalStatus;
  paused_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface GoalStep {
  id: string;
  goal_id: string;
  title: string;
  done: boolean;
  done_at: string | null;
  position: number;
}

export interface GoalWithSteps extends Goal {
  steps: GoalStep[];
}

export interface Habit {
  id: string;
  name: string;
  area: AreaId;
  reminder_time: string | null;
  reminder_enabled: boolean;
  created_at: string;
  logs: string[];
  streak: number;
  done_today: boolean;
}

export interface JournalEntry {
  id: string;
  body: string;
  mood: string;
  created_at: string;
}

export interface ReminderSettings {
  habits_reminders_enabled: boolean;
  review_frequency: "semana" | "quinzenal" | "mes";
  review_weekday: number;
  review_time: string;
}

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  habits_reminders_enabled: true,
  review_frequency: "semana",
  review_weekday: 1,
  review_time: "20:00",
};

/** Goals with their steps, newest first. */
export function goalsQueryOptions() {
  return queryOptions({
    queryKey: ["goals"],
    queryFn: async (): Promise<GoalWithSteps[]> => {
      const d = readData();
      const steps = [...d.steps].sort(
        (a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at),
      );
      return [...d.goals]
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map((g) => ({
          ...g,
          area: g.area as AreaId,
          status: g.status as GoalStatus,
          steps: steps
            .filter((s) => s.goal_id === g.id)
            .map(({ created_at: _c, ...s }) => s),
        }));
    },
  });
}

/** Habits with streak and "done today" derived from check-ins. */
export function habitsQueryOptions() {
  return queryOptions({
    queryKey: ["habits"],
    queryFn: async (): Promise<Habit[]> => {
      const d = readData();
      const today = toISODate(new Date());
      return d.habits.map((h) => {
        const days = d.logs
          .filter((l) => l.habit_id === h.id)
          .map((l) => l.day)
          .sort()
          .reverse();
        return {
          ...h,
          area: h.area as AreaId,
          logs: days,
          streak: currentStreak(days),
          done_today: days.includes(today),
        };
      });
    },
  });
}

export function journalQueryOptions() {
  return queryOptions({
    queryKey: ["journal"],
    queryFn: async (): Promise<JournalEntry[]> =>
      [...readData().journal].sort((a, b) => b.created_at.localeCompare(a.created_at)),
  });
}

export function reminderSettingsQueryOptions() {
  return queryOptions({
    queryKey: ["reminder-settings"],
    queryFn: async (): Promise<ReminderSettings> =>
      readData().reminders ?? DEFAULT_REMINDER_SETTINGS,
  });
}

export function profileQueryOptions() {
  return queryOptions({
    queryKey: ["profile"],
    queryFn: async (): Promise<{ display_name: string }> => ({
      display_name: readData().display_name,
    }),
  });
}

export function brandingQueryOptions() {
  return queryOptions({ queryKey: ['branding'], queryFn: async () => {
    const d = readData();
    return { name: d.app_name || 'Life Hub', logo: d.app_logo ?? null, display: d.display_name };
  } });
}

/** Progress 0..100 of a goal, derived from its steps. */
export function goalProgress(goal: GoalWithSteps): number {
  if (goal.status === "concluida") return 100;
  if (goal.steps.length === 0) return goal.status === "ativa" ? 0 : 0;
  const done = goal.steps.filter((s) => s.done).length;
  return Math.round((done / goal.steps.length) * 100);
}
