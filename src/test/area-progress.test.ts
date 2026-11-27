import { expect, it } from "vitest";
import { areaProgress } from "@/lib/area-progress";
import type { GoalWithSteps, Habit } from "@/lib/queries";

const goal: GoalWithSteps = { id: "g", title: "Meta", description: "", area: "custom", status: "pausada", due_date: null, original_due_date: null, paused_at: null, created_at: "2026-10-01T12:00:00Z", updated_at: "2026-10-01T12:00:00Z", steps: [{ id: "s1", goal_id: "g", title: "Etapa", done: true, done_at: null, position: 0 }, { id: "s2", goal_id: "g", title: "Etapa 2", done: false, done_at: null, position: 1 }] };
const habit: Habit = { id: "h", name: "Hábito", area: "custom", reminder_time: null, reminder_enabled: false, created_at: "2026-10-29T12:00:00Z", logs: ["2026-10-29", "2026-10-29", "2026-10-31", "2026-11-01"], streak: 1, done_today: true };
const now = new Date(2026, 9, 31, 15);

it("scopes both goals and habits to the stable area ID", () => {
  const result = areaProgress("custom", [goal, { ...goal, id: "other", area: "saude" }], [habit, { ...habit, area: "saude" }], 7, now);
  expect(result.goals.map((g) => g.id)).toEqual(["g"]);
  expect(result.habits).toHaveLength(1);
});
it("keeps paused step progress and counts 100% goals as completed", () => {
  const result = areaProgress("custom", [goal, { ...goal, id: "done", status: "concluida" }], [], 7, now);
  expect(result.goalPercent).toBe(75);
  expect(result.completedGoals).toBe(1);
  expect(goal.steps[0]?.done).toBe(true);
});
it("measures daily habit consistency only since creation, deduplicating and excluding future logs", () => {
  const result = areaProgress("custom", [], [habit], 7, now);
  expect(result.daily.map((d) => d.day)).toEqual(["2026-10-25", "2026-10-26", "2026-10-27", "2026-10-28", "2026-10-29", "2026-10-30", "2026-10-31"]);
  expect(result.checkIns).toBe(2);
  expect(result.habitPercent).toBe(67);
  expect(result.daily[0]?.total).toBe(0);
  expect(result.daily[6]?.percent).toBe(100);
  expect(result.habitsProgress[0]?.possible).toBe(3);
});
it("returns zero progress for an empty area without invalid numbers", () => {
  const result = areaProgress("new", [], [], 30, now);
  expect(result.goalPercent).toBe(0);
  expect(result.habitPercent).toBe(0);
  expect(result.daily).toHaveLength(30);
});