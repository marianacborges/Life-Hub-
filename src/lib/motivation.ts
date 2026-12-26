import { toISODate } from "./dates";
import { longestWithPauses } from "./pause-days";

/** Frases de cumprimento por parte do dia. {nome} vira o nome da pessoa (ou some, sem nome). */
export const GREETINGS = {
  madrugada: [
    "Ainda por aqui, {nome}?",
    "Boa madrugada, {nome}",
    "Noite longa, {nome}? Descanse um pouco",
    "Olá, {nome}. O mundo dorme, você planeja",
  ],
  manha: [
    "Bom dia, {nome}",
    "Bom dia, {nome}! Café já tomado?",
    "Que a manhã seja leve, {nome}",
    "Bom dia, {nome}. Um passo de cada vez",
    "Olá, {nome}! A manhã é sua",
    "Bom dia, {nome}! Bora começar?",
    "Manhã nova, {nome}, página em branco",
  ],
  tarde: [
    "Boa tarde, {nome}",
    "Boa tarde, {nome}! Como está o dia?",
    "Olá de novo, {nome}",
    "Boa tarde, {nome}. Ainda dá tempo para muita coisa",
    "Oi, {nome}! Pausa para respirar?",
    "Boa tarde, {nome}! Já bebeu água hoje?",
    "Tarde boa por aí, {nome}?",
  ],
  noite: [
    "Boa noite, {nome}",
    "Boa noite, {nome}! Hora de desacelerar",
    "Que bom te ver, {nome}",
    "Boa noite, {nome}. Como foi o dia?",
    "Oi, {nome}! O dia rendeu?",
    "Boa noite, {nome}. Amanhã tem mais",
    "Noite tranquila, {nome}?",
  ],
} as const;
export type DayPart = keyof typeof GREETINGS;

export function dayPart(now = new Date()): DayPart {
  const h = now.getHours();
  if (h < 5) return "madrugada";
  if (h < 12) return "manha";
  if (h < 18) return "tarde";
  return "noite";
}

/**
 * Cumprimento variado: muda com a parte do dia e de um dia para o outro, mas fica o mesmo
 * enquanto a pessoa está na mesma parte do dia (não troca a cada vez que a tela atualiza).
 */
export function greetingLine(name?: string | null, now = new Date()): string {
  const part = dayPart(now);
  const list = GREETINGS[part];
  const key = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${part}`;
  let hash = 0;
  for (const ch of key) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const phrase: string = list[hash % list.length] ?? list[0];
  const n = name?.trim();
  return n ? phrase.replace("{nome}", n) : phrase.replace(/,? ?\{nome\}/, "").replace(/ \./, ".");
}

export function greeting(now = new Date()): string {
  const h = now.getHours();
  if (h >= 5 && h < 12) return "Bom dia";
  if (h >= 12 && h < 18) return "Boa tarde";
  return "Boa noite";
}

/** Longest run of consecutive days in a list of ISO dates (pause days without a check-in are skipped). */
export function longestStreak(days: string[], pauses: ReadonlySet<string> = new Set()): number {
  return longestWithPauses(days, pauses);
}

export const XP = { step: 10, habit: 5, goal: 50 } as const;
export interface XpInput { stepsDone: number; habitLogs: number; goalsDone: number }
export function totalXp(i: XpInput): number {
  return i.stepsDone * XP.step + i.habitLogs * XP.habit + i.goalsDone * XP.goal;
}

export const LEVELS = [
  { min: 0, name: "Estrela Iniciante" },
  { min: 100, name: "Poeira Cósmica" },
  { min: 300, name: "Estrela Brilhante" },
  { min: 700, name: "Cometa Veloz" },
  { min: 1500, name: "Galáxia Radiante" },
  { min: 3000, name: "Constelação Lendária" },
] as const;
export function levelFor(xp: number) {
  let idx = 0;
  LEVELS.forEach((l, i) => { if (xp >= l.min) idx = i; });
  const next = LEVELS[idx + 1];
  const cur = LEVELS[idx]!;
  const pct = next ? ((xp - cur.min) / (next.min - cur.min)) * 100 : 100;
  return { level: idx + 1, name: cur.name, next: next?.min ?? null, pct };
}

export interface BadgeInput { goalsDone: number; bestStreak: number; areasWithGoals: number; totalAreas: number }
export const BADGES = [
  { id: "primeira-meta", label: "Primeira meta", hint: "Conclua 1 meta", test: (b: BadgeInput) => b.goalsDone >= 1 },
  { id: "sete-dias", label: "7 dias seguidos", hint: "Faça um hábito 7 dias seguidos", test: (b: BadgeInput) => b.bestStreak >= 7 },
  { id: "trinta-dias", label: "30 dias seguidos", hint: "Faça um hábito 30 dias seguidos", test: (b: BadgeInput) => b.bestStreak >= 30 },
  { id: "todas-areas", label: "Todas as áreas", hint: "Tenha metas em todas as áreas", test: (b: BadgeInput) => b.totalAreas > 0 && b.areasWithGoals >= b.totalAreas },
] as const;
export function badges(b: BadgeInput) {
  return BADGES.map(({ id, label, hint, test }) => ({ id, label, hint, earned: test(b) }));
}

/** Counts in the last 7 days including today. */
export function weekSummary(habitDays: string[], stepDoneAt: (string | null)[], now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
  const from = toISODate(start), to = toISODate(now);
  const inRange = (d: string) => d >= from && d <= to;
  return {
    habits: habitDays.filter(inRange).length,
    steps: stepDoneAt.filter((d): d is string => !!d).map((d) => toISODate(new Date(d))).filter(inRange).length,
  };
}

/** Resumo dos últimos 7 dias (com hoje) para o Painel. */
export interface WeekRecapInput {
  logs: { habit_id: string; day: string }[];
  /** Dias de pausa: dia sem marcação não quebra a sequência. */
  pauses?: ReadonlySet<string>;
  /** Hábitos que ficam de fora dos dias de pausa. */
  exempt?: ReadonlySet<string>;
  steps: { done: boolean; done_at: string | null }[];
  plannerItems: { date: string; done: boolean }[];
}
export function weekRecap(d: WeekRecapInput, now = new Date()) {
  const base = weekSummary(d.logs.map((l) => l.day), d.steps.filter((s) => s.done).map((s) => s.done_at), now);
  const from = toISODate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6));
  const to = toISODate(now);
  const planned = d.plannerItems.filter((i) => i.date >= from && i.date <= to);
  const byHabit = new Map<string, string[]>();
  d.logs.forEach((l) => byHabit.set(l.habit_id, [...(byHabit.get(l.habit_id) ?? []), l.day]));
  const days = Array.from({ length: 7 }, (_, i) => toISODate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i)));
  return {
    habits: base.habits,
    steps: base.steps,
    tasksDone: planned.filter((i) => i.done).length,
    tasksTotal: planned.length,
    bestStreak: Math.max(0, ...[...byHabit.entries()].map(([id, ds]) => longestStreak(ds.filter((x) => x >= from && x <= to), d.exempt?.has(id) ? new Set() : d.pauses))),
    /** hábitos feitos por dia da semana, para o mini gráfico */
    perDay: days.map((day) => ({ day, count: d.logs.filter((l) => l.day === day).length })),
  };
}

export interface MonthStarsInput {
  habits: { created_at: string; logs: string[]; pause_exempt?: boolean | undefined }[];
  /** Itens do planner já expandidos (um por dia, com as repetições). */
  entries: { date: string; done: boolean }[];
  /** Dias de pausa: hábito não feito nesse dia fica neutro (não impede o dia estrela). */
  pauses?: ReadonlySet<string>;
}
/**
 * "Dia estrela": o dia em que todos os hábitos (os que já existiam) e todos os itens do planner
 * daquele dia foram concluídos. A porcentagem conta os dias do mês até hoje.
 */
export function monthStars(d: MonthStarsInput, now = new Date()) {
  const y = now.getFullYear();
  const m = now.getMonth();
  const elapsed = now.getDate();
  const starDays: string[] = [];
  for (let n = 1; n <= elapsed; n++) {
    const day = toISODate(new Date(y, m, n));
    const paused = d.pauses?.has(day) ?? false;
    const habits = d.habits.filter((h) => toISODate(new Date(h.created_at)) <= day && (!paused || h.pause_exempt || h.logs.includes(day)));
    const items = d.entries.filter((e) => e.date === day);
    if (habits.length + items.length === 0) continue;
    if (habits.every((h) => h.logs.includes(day)) && items.every((i) => i.done)) starDays.push(day);
  }
  return {
    stars: starDays.length,
    elapsed,
    daysInMonth: new Date(y, m + 1, 0).getDate(),
    percent: Math.round((starDays.length / elapsed) * 100),
    starDays,
  };
}
