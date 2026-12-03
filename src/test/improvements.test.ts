import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_APPEARANCE, saveAppearance, withDefaults } from '@/lib/preferences';
import { readData, writeData } from '@/lib/store';
import { addStep, createGoal, createHabit, removeHabitLog, setGoalStatus, toggleHabitLog, toggleStep } from '@/lib/mutations';
import { celebrate, playChime } from '@/lib/celebrations';
import { queryClient } from '@/lib/query-client';

vi.mock('@/lib/celebrations', () => ({ celebrate: vi.fn(), playChime: vi.fn() }));
beforeEach(() => { localStorage.clear(); queryClient.clear(); vi.clearAllMocks(); });

it('keeps progress when saving appearance and falls back for older accounts', async () => {
 writeData(d => { d.display_name = 'Mariana'; });
 expect(DEFAULT_APPEARANCE.sound).toBe(false);
 await saveAppearance({ theme: 'floresta' });
 expect(readData().appearance).toEqual({ ...DEFAULT_APPEARANCE, theme: 'floresta', fontsV2: true });
 expect(readData().display_name).toBe('Mariana');
});
it('sends removed themes back to the default theme', () => {
 expect(withDefaults({ theme: 'pink' as never }).theme).toBe('noite');
 expect(withDefaults({ theme: 'vinho' }).theme).toBe('vinho');
});
it('moves the old default font (system) to Fredoka once, keeping other choices', () => {
 expect(withDefaults(undefined).titleFont).toBe('fredoka');
 expect(withDefaults({ titleFont: 'sistema', bodyFont: 'sistema' })).toMatchObject({ titleFont: 'fredoka', bodyFont: 'fredoka' });
 expect(withDefaults({ titleFont: 'pixel', bodyFont: 'sistema' })).toMatchObject({ titleFont: 'pixel', bodyFont: 'sistema' });
 expect(withDefaults({ titleFont: 'sistema', bodyFont: 'sistema', fontsV2: true })).toMatchObject({ titleFont: 'sistema', bodyFont: 'sistema' });
});
describe('positive completion effects', () => {
 it('celebrates the final step once, not again when confirming completion', async () => {
  await createGoal({ title: 'Ler', description: '', area: 'pessoal', due_date: null });
  const goal = readData().goals[0]; if (!goal) throw new Error('Missing goal');
  await addStep(goal.id, 'Um livro');
  const step = readData().steps[0]; if (!step) throw new Error('Missing step');
  await toggleStep(step);
  expect(celebrate).toHaveBeenCalledExactlyOnceWith(goal.id);
  expect(readData().goals[0]?.completed_at).toBeTruthy();
  await setGoalStatus(goal.id, 'concluida');
  await setGoalStatus(goal.id, 'concluida');
  expect(celebrate).toHaveBeenCalledTimes(1);
 });
 it('does not celebrate unchecking a step or pausing a goal', async () => {
  await createGoal({ title: 'Ler', description: '', area: 'pessoal', due_date: null });
  const goal = readData().goals[0]; if (!goal) throw new Error('Missing goal');
  await addStep(goal.id, 'Um livro'); await addStep(goal.id, 'Outro livro');
  const step = readData().steps[0]; if (!step) throw new Error('Missing step');
  await toggleStep(step); expect(playChime).toHaveBeenCalledTimes(1);
  const marked = readData().steps[0]; if (!marked) throw new Error('Missing step');
  await toggleStep(marked); await setGoalStatus(goal.id, 'pausada');
  expect(playChime).toHaveBeenCalledTimes(1); expect(celebrate).not.toHaveBeenCalled();
 });
 it('celebrates only when all habits are done and ignores duplicate markings and unmarkings', async () => {
  await createHabit({ name: 'Água', area: 'saude', reminder_enabled: false, reminder_time: null });
  await createHabit({ name: 'Ler', area: 'pessoal', reminder_enabled: false, reminder_time: null });
  const [a,b] = readData().habits; if (!a || !b) throw new Error('Missing habits');
  await toggleHabitLog(a.id, '2026-10-20'); expect(playChime).toHaveBeenCalledTimes(1); expect(celebrate).not.toHaveBeenCalled();
  await toggleHabitLog(b.id, '2026-10-20'); await toggleHabitLog(b.id, '2026-10-20'); await removeHabitLog(b.id, '2026-10-20');
  expect(celebrate).toHaveBeenCalledTimes(1);
 });
});