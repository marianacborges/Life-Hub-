import { describe, expect, it } from "vitest";
import { badges, greeting, levelFor, longestStreak, totalXp, weekSummary } from "@/lib/motivation";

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
    expect(weekSummary(["2026-01-10", "2026-01-04", "2026-01-03"], [new Date(2026, 0, 9).toISOString(), null], now)).toEqual({ habits: 2, steps: 1 });
  });
});
