import { describe, expect, it } from "vitest";
import {
  badges,
  greeting,
  levelFor,
  longestStreak,
  totalXp,
  weekRecap,
  weekSummary,
} from "@/lib/motivation";

describe("motivação", () => {
  it("saudação por horário", () => {
    expect(greeting(new Date(2026, 0, 1, 8))).toBe("Bom dia");
    expect(greeting(new Date(2026, 0, 1, 14))).toBe("Boa tarde");
    expect(greeting(new Date(2026, 0, 1, 21))).toBe("Boa noite");
  });
  it("recorde de sequência", () => {
    expect(longestStreak(["2026-01-01", "2026-01-02", "2026-01-03", "2026-01-05"])).toBe(3);
  });
  it("XP: etapa 10, hábito 5, meta 50", () => {
    expect(totalXp({ stepsDone: 2, habitLogs: 4, goalsDone: 1 })).toBe(90);
  });
  it("níveis", () => {
    expect(levelFor(0).name).toBe("Estrela Iniciante");
    expect(levelFor(150).level).toBe(2);
    expect(levelFor(5000).name).toBe("Constelação Lendária");
  });
  it("selos", () => {
    const b = badges({ goalsDone: 1, bestStreak: 7, areasWithGoals: 2, totalAreas: 4 });
    expect(b.filter((x) => x.earned).map((x) => x.id)).toEqual(["primeira-meta", "sete-dias"]);
  });
  it("resumo semanal", () => {
    const now = new Date(2026, 0, 10, 12);
    expect(
      weekSummary(
        ["2026-01-10", "2026-01-04", "2026-01-03"],
        [new Date(2026, 0, 9).toISOString(), null],
        now,
      ),
    ).toEqual({ habits: 2, steps: 1 });
  });
});

describe("resumo da semana do Painel", () => {
  it("conta só os últimos 7 dias", () => {
    const now = new Date(2026, 11, 3, 10);
    const r = weekRecap(
      {
        logs: [
          { habit_id: "a", day: "2026-12-01" },
          { habit_id: "a", day: "2026-12-02" },
          { habit_id: "a", day: "2026-12-03" },
          { habit_id: "b", day: "2026-11-20" },
        ],
        steps: [
          { done: true, done_at: "2026-12-02T12:00:00" },
          { done: true, done_at: "2026-11-01T12:00:00" },
          { done: false, done_at: null },
        ],
        plannerItems: [
          { date: "2026-12-03", done: true },
          { date: "2026-12-04", done: false },
          { date: "2026-11-30", done: false },
        ],
      },
      now,
    );
    expect(r).toMatchObject({ habits: 3, steps: 1, tasksDone: 1, tasksTotal: 2, bestStreak: 3 });
    expect(r.perDay).toHaveLength(7);
    expect(r.perDay.at(-1)).toEqual({ day: "2026-12-03", count: 1 });
  });
});

describe("cumprimentos variados", () => {
  it("usa a parte do dia certa", async () => {
    const { dayPart } = await import("@/lib/motivation");
    expect([3, 8, 14, 21].map((h) => dayPart(new Date(2026, 11, 24, h)))).toEqual([
      "madrugada",
      "manha",
      "tarde",
      "noite",
    ]);
  });

  it("fica igual na mesma parte do dia e varia ao longo dos dias", async () => {
    const { GREETINGS, greetingLine } = await import("@/lib/motivation");
    const a = greetingLine("Mariana", new Date(2026, 11, 24, 8, 5));
    expect(greetingLine("Mariana", new Date(2026, 11, 24, 11, 50))).toBe(a);
    const week = new Set(
      Array.from({ length: 14 }, (_, i) => greetingLine("Mariana", new Date(2026, 11, 10 + i, 9))),
    );
    // Só dois cumprimentos possíveis de manhã: "Bom dia" e "Oie, Mariana".
    expect([...week].sort()).toEqual(["Bom dia", "Oie, Mariana"]);
    for (const g of week)
      expect(GREETINGS.manha.map((t) => t.replace("{nome}", "Mariana"))).toContain(g);
  });

  it("sem nome, a frase continua natural", async () => {
    const { GREETINGS, greetingLine } = await import("@/lib/motivation");
    const all = Object.values(GREETINGS).flat();
    for (let d = 1; d <= 31; d++)
      for (const h of [2, 9, 15, 20]) {
        const g = greetingLine("", new Date(2026, 11, d, h));
        expect(g).not.toMatch(/\{nome\}|,\s*[!?.]|,\s*$|\s{2}/);
      }
    expect(new Set(all)).toEqual(new Set(["Bom dia", "Boa tarde", "Boa noite", "Oie, {nome}"]));
    expect(greetingLine("", new Date(2026, 11, 1, 9))).toMatch(/^(Bom dia|Oie)$/);
  });
});
