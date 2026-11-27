import { expect, it } from 'vitest';
import { completedGoals, victoryDate } from '@/lib/victories';
import type { GoalWithSteps } from '@/lib/queries';
const base: GoalWithSteps = { id:'goal', title:'Ler', description:'', area:'pessoal', status:'ativa', due_date:null, original_due_date:null, paused_at:null, created_at:'2026-10-18T12:00:00Z', updated_at:'2026-10-18T12:00:00Z', steps:[] };
it('shows explicitly completed goals and goals with all steps done, excluding incomplete goals', () => {
 const explicit = { ...base, id:'explicit', status:'concluida' as const, completed_at:'2026-10-20T12:00:00Z' };
 const steps = { ...base, id:'steps', steps:[{ id:'s', goal_id:'steps', title:'Livro', position:0, done:true, done_at:'2026-10-19T12:00:00Z' }] };
 expect(completedGoals([base,steps,explicit]).map(g=>g.id)).toEqual(['explicit','steps']);
});
it('uses the completion date with a fallback for older goals', () => {
 expect(victoryDate({...base,completed_at:'2026-10-20T12:00:00Z'})).toBe('2026-10-20T12:00:00Z');
 expect(victoryDate(base)).toBe('2026-10-18T12:00:00Z');
});