import { describe, expect, it } from "vitest";
import {
  clearPause,
  countsForRate,
  longestWithPauses,
  pauseDates,
  pausesFor,
  setHabitPauseExempt,
  setPause,
  streakWithPauses,
  togglePause,
} from "@/lib/pause-days";
import { areaProgress } from "@/lib/area-progress";
import { monthStars, weekRecap } from "@/lib/motivation";
import type { StoredData } from "@/lib/store";
import type { Habit } from "@/lib/queries";

/** Dias de dezembro de 2026: d(5) = "2026-12-05". */
const d = (n: number) => `2026-12-${String(n).padStart(2, "0")}`;
const days = (...ns: number[]) => ns.map(d);
const P = (...ns: number[]) => new Set(days(...ns));
const none = new Set<string>();

describe("ofensiva com dias de pausa", () => {
  it("sequência sem pausas", () => {
    expect(streakWithPauses(days(1, 2, 3, 4, 5), none, d(5))).toBe(5);
    expect(streakWithPauses(days(1, 2, 4, 5), none, d(5))).toBe(2);
  });

  it("hoje ainda não feito: a ofensiva espera o fim do dia", () => {
    expect(streakWithPauses(days(1, 2, 3, 4, 5), none, d(6))).toBe(5);
  });

  it("pausa no meio não quebra a ofensiva e não soma", () => {
    expect(streakWithPauses(days(1, 2, 4, 5), P(3), d(5))).toBe(4);
  });

  it("pausa no início (antes da primeira marcação) não soma", () => {
    expect(streakWithPauses(days(3, 4, 5), P(1, 2), d(5))).toBe(3);
  });

  it("pausas consecutivas são todas puladas", () => {
    expect(streakWithPauses(days(1, 2, 6, 7), P(3, 4, 5), d(7))).toBe(4);
  });

  it("critério: Doente hoje sem concluir mantém a ofensiva em 5", () => {
    expect(streakWithPauses(days(1, 2, 3, 4, 5), P(6), d(6))).toBe(5);
  });

  it("critério: concluir no mesmo dia de pausa passa para 6", () => {
    expect(streakWithPauses(days(1, 2, 3, 4, 5, 6), P(6), d(6))).toBe(6);
  });

  it("critério: dia seguinte sem pausa e sem conclusão zera (quando esse dia passa)", () => {
    // dia 7 ainda em andamento: espera o fim do dia
    expect(streakWithPauses(days(1, 2, 3, 4, 5), P(6), d(7))).toBe(5);
    // dia 8: o dia 7 passou sem pausa e sem conclusão
    expect(streakWithPauses(days(1, 2, 3, 4, 5), P(6), d(8))).toBe(0);
  });

  it("pausa no dia atual depois de ontem sem marcação não salva a ofensiva", () => {
    expect(streakWithPauses(days(1, 2, 3), P(5), d(5))).toBe(0);
  });

  it("desmarcar a pausa recalcula: o buraco volta a quebrar", () => {
    const data = {} as StoredData;
    setPause(data, d(3), "doente");
    expect(streakWithPauses(days(1, 2, 4, 5), pauseDates(data.pause_days), d(5))).toBe(4);
    clearPause(data, d(3));
    expect(streakWithPauses(days(1, 2, 4, 5), pauseDates(data.pause_days), d(5))).toBe(2);
  });

  it("recorde segue a mesma regra", () => {
    expect(longestWithPauses(days(1, 2, 4, 5, 6, 9), P(3))).toBe(5);
    expect(longestWithPauses(days(1, 2, 4, 5, 6, 9), none)).toBe(3);
    expect(longestWithPauses([], P(1))).toBe(0);
  });
});

describe("marcar dias de pausa", () => {
  it("botão rápido: marca, troca de tipo e desfaz ao tocar de novo", () => {
    const data = {} as StoredData;
    togglePause(data, d(6), "doente");
    expect(data.pause_days).toMatchObject([{ id: d(6), kind: "doente" }]);
    togglePause(data, d(6), "compromisso");
    expect(data.pause_days).toMatchObject([{ id: d(6), kind: "compromisso" }]);
    togglePause(data, d(6), "compromisso");
    expect(data.pause_days).toEqual([]);
  });

  it("observação é opcional e guardada sem espaços sobrando", () => {
    const data = {} as StoredData;
    setPause(data, d(10), "compromisso", "  viagem  ");
    expect(data.pause_days?.[0]?.note).toBe("viagem");
    setPause(data, d(10), "doente");
    expect(data.pause_days?.[0]).toMatchObject({ kind: "doente", note: "viagem" });
    setPause(data, d(10), "doente", "");
    expect(data.pause_days?.[0]?.note).toBeUndefined();
    expect(() => setPause(data, "ontem", "doente")).toThrow();
  });
});

describe("taxa de conclusão com dias de pausa", () => {
  const habit = (logs: string[]): Habit =>
    ({
      id: "h",
      name: "Ler",
      area: "pessoal",
      created_at: "2026-11-01T10:00:00",
      logs,
      streak: 0,
      done_today: false,
    }) as unknown as Habit;
  const now = new Date(2026, 11, 7, 12);

  it("dia de pausa sem conclusão sai do denominador; com conclusão conta como feito", () => {
    expect(countsForRate(d(3), false, P(3))).toBe(false);
    expect(countsForRate(d(3), true, P(3))).toBe(true);
    expect(countsForRate(d(4), false, P(3))).toBe(true);
    // 7 dias (1 a 7), feitos 1,2,4,5,6,7; dia 3 não feito
    const sem = areaProgress("pessoal", [], [habit(days(1, 2, 4, 5, 6, 7))], 7, now);
    expect(sem.habitsProgress[0]).toMatchObject({ done: 6, possible: 7 });
    const com = areaProgress("pessoal", [], [habit(days(1, 2, 4, 5, 6, 7))], 7, now, P(3));
    expect(com.habitsProgress[0]).toMatchObject({ done: 6, possible: 6, percent: 100 });
    expect(com.habitPercent).toBe(100);
    // hábito concluído no dia de pausa conta normalmente
    const feito = areaProgress("pessoal", [], [habit(days(1, 2, 3, 4, 5, 6, 7))], 7, now, P(3));
    expect(feito.habitsProgress[0]).toMatchObject({ done: 7, possible: 7 });
  });

  it("dia estrela: hábito não feito no dia de pausa não impede a estrela", () => {
    const habits = [{ created_at: "2026-11-01T10:00:00", logs: days(1, 2) }];
    const entries = [{ date: d(3), done: true }];
    const now3 = new Date(2026, 11, 3, 20);
    expect(monthStars({ habits, entries }, now3).starDays).toEqual(days(1, 2));
    expect(monthStars({ habits, entries, pauses: P(3) }, now3).starDays).toEqual(days(1, 2, 3));
  });
});

describe("hábitos fora dos dias de pausa", () => {
  it("liga e desliga a exceção no hábito", () => {
    const data = {
      habits: [
        {
          id: "h",
          name: "Remédio",
          area: "saude",
          reminder_time: null,
          reminder_enabled: false,
          created_at: "",
        },
      ],
    } as unknown as StoredData;
    setHabitPauseExempt(data, "h", true);
    expect(data.habits[0]?.pause_exempt).toBe(true);
    setHabitPauseExempt(data, "h", false);
    expect(data.habits[0]).not.toHaveProperty("pause_exempt");
  });

  it("hábito sem pausa: o dia de pausa sem marcação quebra a ofensiva", () => {
    expect(streakWithPauses(days(1, 2, 4, 5), pausesFor({ pause_exempt: true }, P(3)), d(5))).toBe(
      2,
    );
    expect(streakWithPauses(days(1, 2, 4, 5), pausesFor({}, P(3)), d(5))).toBe(4);
  });

  it("hábito sem pausa: o dia de pausa continua na taxa de conclusão", () => {
    const now = new Date(2026, 11, 7, 12);
    const h = {
      id: "h",
      name: "Remédio",
      area: "pessoal",
      created_at: "2026-11-01T10:00:00",
      logs: days(1, 2, 4, 5, 6, 7),
      streak: 0,
      done_today: false,
      pause_exempt: true,
    } as unknown as Habit;
    const r = areaProgress("pessoal", [], [h], 7, now, P(3));
    expect(r.habitsProgress[0]).toMatchObject({ done: 6, possible: 7 });
  });

  it("hábito sem pausa: no dia de pausa ainda conta para o dia estrela", () => {
    const now3 = new Date(2026, 11, 3, 20);
    const habits = [
      { created_at: "2026-11-01T10:00:00", logs: days(1, 2) },
      { created_at: "2026-11-01T10:00:00", logs: days(1, 2), pause_exempt: true },
    ];
    expect(monthStars({ habits, entries: [], pauses: P(3) }, now3).starDays).toEqual(days(1, 2));
    const feito = [habits[0]!, { ...habits[1]!, logs: days(1, 2, 3) }];
    expect(monthStars({ habits: feito, entries: [], pauses: P(3) }, now3).starDays).toEqual(
      days(1, 2, 3),
    );
  });

  it("recorde da semana respeita a exceção", () => {
    const now = new Date(2026, 11, 7, 12);
    const logs = days(1, 2, 4, 5).map((day) => ({ habit_id: "h", day }));
    const base = { logs, steps: [], plannerItems: [], pauses: P(3) };
    expect(weekRecap(base, now).bestStreak).toBe(4);
    expect(weekRecap({ ...base, exempt: new Set(["h"]) }, now).bestStreak).toBe(2);
  });
});
