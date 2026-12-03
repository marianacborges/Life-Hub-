import { toISODate } from "./dates";

export function greeting(now = new Date()): string {
  const h = now.getHours();
  if (h >= 5 && h < 12) return "Bom dia";
  if (h >= 12 && h < 18) return "Boa tarde";
  return "Boa noite";
}

/** Longest run of consecutive days in a list of ISO dates. */
export function longestStreak(days: string[]): number {
  const sorted = [...new Set(days)].sort();
  let best = 0,
    run = 0,
    prev: string | null = null;
  for (const d of sorted) {
    if (prev) {
      const p = new Date(prev + "T12:00:00");
      p.setDate(p.getDate() + 1);
      run = toISODate(p) === d ? run + 1 : 1;
    } else run = 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

export const XP = { step: 10, habit: 5, goal: 50 } as const;
export interface XpInput {
  stepsDone: number;
  habitLogs: number;
  goalsDone: number;
}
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
  LEVELS.forEach((l, i) => {
    if (xp >= l.min) idx = i;
  });
  const next = LEVELS[idx + 1];
  const cur = LEVELS[idx]!;
  const pct = next ? ((xp - cur.min) / (next.min - cur.min)) * 100 : 100;
  return { level: idx + 1, name: cur.name, next: next?.min ?? null, pct };
}

export interface BadgeInput {
  goalsDone: number;
  bestStreak: number;
  areasWithGoals: number;
  totalAreas: number;
}
export const BADGES = [
  {
    id: "primeira-meta",
    label: "Primeira meta",
    hint: "Conclua 1 meta",
    test: (b: BadgeInput) => b.goalsDone >= 1,
  },
  {
    id: "sete-dias",
    label: "7 dias seguidos",
    hint: "Faça um hábito 7 dias seguidos",
    test: (b: BadgeInput) => b.bestStreak >= 7,
  },
  {
    id: "trinta-dias",
    label: "30 dias seguidos",
    hint: "Faça um hábito 30 dias seguidos",
    test: (b: BadgeInput) => b.bestStreak >= 30,
  },
  {
    id: "todas-areas",
    label: "Todas as áreas",
    hint: "Tenha metas em todas as áreas",
    test: (b: BadgeInput) => b.totalAreas > 0 && b.areasWithGoals >= b.totalAreas,
  },
] as const;
export function badges(b: BadgeInput) {
  return BADGES.map(({ id, label, hint, test }) => ({ id, label, hint, earned: test(b) }));
}

/** Counts in the last 7 days including today. */
export function weekSummary(habitDays: string[], stepDoneAt: (string | null)[], now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
  const from = toISODate(start),
    to = toISODate(now);
  const inRange = (d: string) => d >= from && d <= to;
  return {
    habits: habitDays.filter(inRange).length,
    steps: stepDoneAt
      .filter((d): d is string => !!d)
      .map((d) => toISODate(new Date(d)))
      .filter(inRange).length,
  };
}

/** Resumo dos últimos 7 dias (com hoje) para o Painel. */
export interface WeekRecapInput {
  logs: { habit_id: string; day: string }[];
  steps: { done: boolean; done_at: string | null }[];
  plannerItems: { date: string; done: boolean }[];
}
export function weekRecap(d: WeekRecapInput, now = new Date()) {
  const base = weekSummary(
    d.logs.map((l) => l.day),
    d.steps.filter((s) => s.done).map((s) => s.done_at),
    now,
  );
  const from = toISODate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6));
  const to = toISODate(now);
  const planned = d.plannerItems.filter((i) => i.date >= from && i.date <= to);
  const byHabit = new Map<string, string[]>();
  d.logs.forEach((l) => byHabit.set(l.habit_id, [...(byHabit.get(l.habit_id) ?? []), l.day]));
  const days = Array.from({ length: 7 }, (_, i) =>
    toISODate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i)),
  );
  return {
    habits: base.habits,
    steps: base.steps,
    tasksDone: planned.filter((i) => i.done).length,
    tasksTotal: planned.length,
    bestStreak: Math.max(
      0,
      ...[...byHabit.values()].map((ds) => longestStreak(ds.filter((x) => x >= from && x <= to))),
    ),
    /** hábitos feitos por dia da semana, para o mini gráfico */
    perDay: days.map((day) => ({ day, count: d.logs.filter((l) => l.day === day).length })),
  };
}

export interface MonthStarsInput {
  habits: { created_at: string; logs: string[] }[];
  /** Itens do planner já expandidos (um por dia, com as repetições). */
  entries: { date: string; done: boolean }[];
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
    const habits = d.habits.filter((h) => toISODate(new Date(h.created_at)) <= day);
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

export interface DaySuggestion {
  key: string;
  title: string;
  /** De onde veio: compromisso da agenda, etapa de meta ou hábito. */
  source: "agenda" | "meta" | "habito";
  detail: string;
  /** Já está na agenda de hoje (não precisa adicionar). */
  inAgenda: boolean;
}

/**
 * Até `max` sugestões para o dia, sem repetir títulos: primeiro a próxima etapa de cada meta ativa,
 * depois os hábitos não feitos hoje e, para completar, o que já está na agenda e falta fazer.
 */
export function suggestDay(
  d: {
    agenda: { id: string; title: string; time: string | null; done: boolean }[];
    goals: {
      id: string;
      title: string;
      status: string;
      steps: { id: string; title: string; done: boolean; position: number }[];
    }[];
    habits: { id: string; name: string; done_today: boolean }[];
  },
  max = 5,
): DaySuggestion[] {
  const out: DaySuggestion[] = [];
  const seen = new Set<string>();
  const norm = (t: string) => t.trim().toLocaleLowerCase("pt-BR");
  d.agenda.forEach((a) => seen.add(norm(a.title)));
  const push = (s: DaySuggestion) => {
    if (out.length >= max) return;
    const k = norm(s.title);
    if (!s.inAgenda && seen.has(k)) return;
    if (out.some((o) => norm(o.title) === k)) return;
    seen.add(k);
    out.push(s);
  };
  for (const g of d.goals.filter((x) => x.status === "ativa")) {
    const next = [...g.steps].sort((a, b) => a.position - b.position).find((s) => !s.done);
    if (next)
      push({
        key: `meta:${next.id}`,
        title: next.title,
        source: "meta",
        detail: `Meta · ${g.title}`,
        inAgenda: false,
      });
  }
  for (const h of d.habits.filter((x) => !x.done_today))
    push({
      key: `habito:${h.id}`,
      title: h.name,
      source: "habito",
      detail: "Hábito",
      inAgenda: false,
    });
  for (const a of d.agenda.filter((x) => !x.done))
    push({
      key: `agenda:${a.id}`,
      title: a.title,
      source: "agenda",
      detail: a.time ? `Agenda · ${a.time}` : "Agenda",
      inAgenda: true,
    });
  return out;
}
