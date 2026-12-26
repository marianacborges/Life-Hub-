import { goalProgress, type GoalWithSteps, type Habit } from "./queries";
import { toISODate } from "./dates";
import { countsForRate, pausesFor } from "./pause-days";

/** Read-only summaries of existing progress; never create or modify journey data. */
export function areaProgress(areaId: string, goals: GoalWithSteps[], habits: Habit[], days = 7, now = new Date(), pauses: ReadonlySet<string> = new Set()) {
  const areaGoals = goals.filter((goal) => goal.area === areaId);
  const areaHabits = habits.filter((habit) => habit.area === areaId);
  const daily = Array.from({ length: days }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    date.setDate(date.getDate() - days + 1 + index);
    const day = toISODate(date);
    // Dia de pausa sem conclusão sai da conta; com conclusão, conta como feito.
    const eligible = areaHabits.filter((habit) => toISODate(new Date(habit.created_at)) <= day && countsForRate(day, habit.logs.includes(day), pausesFor(habit, pauses)));
    const done = eligible.filter((habit) => habit.logs.includes(day)).length;
    return { day, label: `${day.slice(8)}/${day.slice(5, 7)}`, done, total: eligible.length, percent: eligible.length ? Math.round(done / eligible.length * 100) : 0 };
  });
  const possible = daily.reduce((sum, day) => sum + day.total, 0);
  const checkIns = daily.reduce((sum, day) => sum + day.done, 0);
  return {
    goals: areaGoals,
    habits: areaHabits,
    goalPercent: areaGoals.length ? Math.round(areaGoals.reduce((sum, goal) => sum + goalProgress(goal), 0) / areaGoals.length) : 0,
    completedGoals: areaGoals.filter((goal) => goalProgress(goal) === 100).length,
    habitPercent: possible ? Math.round(checkIns / possible * 100) : 0,
    checkIns,
    daily,
    habitsProgress: areaHabits.map((habit) => {
      const eligible = daily.filter((day) => toISODate(new Date(habit.created_at)) <= day.day && countsForRate(day.day, habit.logs.includes(day.day), pausesFor(habit, pauses)));
      const done = eligible.filter((day) => habit.logs.includes(day.day)).length;
      return { ...habit, done, possible: eligible.length, percent: eligible.length ? Math.round(done / eligible.length * 100) : 0 };
    }),
  };
}