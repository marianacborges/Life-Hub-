import { goalProgress, type GoalWithSteps } from './queries';

export function victoryDate(goal: GoalWithSteps): string {
  return goal.completed_at || goal.steps.map(s => s.done_at).filter((date): date is string => Boolean(date)).sort().at(-1) || goal.updated_at;
}

export function completedGoals(goals: GoalWithSteps[]): GoalWithSteps[] {
  return goals.filter(goal => goalProgress(goal) === 100).sort((a,b) => victoryDate(b).localeCompare(victoryDate(a)));
}