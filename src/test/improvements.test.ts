import { beforeEach, describe, expect, it, vi } from 'vitest';
import { calendarURL } from '@/lib/calendar';
import { DEFAULT_APPEARANCE, saveAppearance } from '@/lib/preferences';
import { readData, writeData } from '@/lib/store';
import { addStep, createGoal, createHabit, removeHabitLog, setGoalStatus, toggleHabitLog, toggleStep } from '@/lib/mutations';
import { celebrate, playChime } from '@/lib/celebrations';
import { queryClient } from '@/lib/query-client';

vi.mock('@/lib/celebrations', () => ({ celebrate: vi.fn(), playChime: vi.fn() }));
beforeEach(() => { localStorage.clear(); queryClient.clear(); vi.clearAllMocks(); });

describe('Google Agenda', () => {
 it('uses an exclusive next-day end for an all-day goal', () => {
  const url = new URL(calendarURL({ title: 'Ler', details: 'Life Hub', date: '2026-12-31' }));
  expect(url.searchParams.get('dates')).toBe('20261231/20270101');
  expect(url.searchParams.get('text')).toBe('Ler');
  expect(url.searchParams.get('recur')).toBeNull();
 });
 it('repeats habits daily', () => {
  expect(new URL(calendarURL({ title: 'Água', details: '', date: '2026-10-20', daily: true })).searchParams.get('recur')).toBe('RRULE:FREQ=DAILY');
 });
 it('uses the chosen time', () => {
  const dates = new URL(calendarURL({ title: 'Ler', details: '', date: '2026-10-20', time: '15:30' })).searchParams.get('dates');
  const start = new Date(2026, 9, 20, 15, 30);
  const compact = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  expect(dates).toBe(`${compact(start)}/${compact(new Date(start.getTime() + 1800000))}`);
 });
 it('rejects impossible dates and times', () => {
  expect(() => calendarURL({ title: '', details: '', date: '2026-02-30' })).toThrow();
  expect(() => calendarURL({ title: '', details: '', date: '2026-10-20', time: '25:00' })).toThrow();
 });
});
it('keeps progress when saving appearance and falls back for older accounts', async () => {
 writeData(d => { d.display_name = 'Mariana'; });
 expect(DEFAULT_APPEARANCE.sound).toBe(false);
 await saveAppearance({ theme: 'menta' });
 expect(readData().appearance).toEqual({ ...DEFAULT_APPEARANCE, theme: 'menta' });
 expect(readData().display_name).toBe('Mariana');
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