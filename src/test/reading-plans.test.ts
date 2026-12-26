import { describe, expect, it } from "vitest";
import {
  addPart,
  addPlan,
  editPart,
  planStats,
  setProgress,
  templateParts,
  type ReadingPlan,
} from "@/lib/reading-plans";
import type { StoredData } from "@/lib/store";

describe("planos de leitura", () => {
  it("modelos da Bíblia têm os livros e capítulos certos", () => {
    const b = templateParts("biblia");
    expect(b).toHaveLength(66);
    expect(b.reduce((n, p) => n + p.total, 0)).toBe(1189);
    expect(b.filter((p) => p.group === "Novo Testamento").reduce((n, p) => n + p.total, 0)).toBe(
      260,
    );
    expect(b.find((p) => p.name === "Salmos")?.total).toBe(150);
    expect(templateParts("nt")).toHaveLength(27);
  });

  it("ritmo por dia até o prazo, contando hoje", () => {
    const d = {} as StoredData;
    const id = addPlan(d, {
      title: "Bíblia em 2027",
      unit: "capítulos",
      target: "2027-12-31",
      template: "biblia",
    });
    const p = d.reading_plans!.find((x) => x.id === id)!;
    const s = planStats(p, "2027-01-01");
    expect(s).toMatchObject({
      total: 1189,
      done: 0,
      remaining: 1189,
      daysLeft: 365,
      readingDays: 0,
    });
    expect(s.perDay).toBe(3.3);
    expect(planStats({ ...p, target: null }, "2027-01-01").perDay).toBeNull();
  });

  it("avançar marca o dia de leitura e não passa do total", () => {
    const d = {} as StoredData;
    const id = addPlan(d, { title: "Meu plano", unit: "aulas", template: "branco" });
    addPart(d, id, "Módulo 1", 10, "Curso");
    const plan = d.reading_plans![0] as ReadingPlan;
    const part = plan.parts[0]!;
    setProgress(d, id, part.id, 3, "2027-01-02");
    setProgress(d, id, part.id, 99, "2027-01-03");
    setProgress(d, id, part.id, 5, "2027-01-04");
    expect(part.done).toBe(5);
    expect(plan.days).toEqual(["2027-01-02", "2027-01-03"]);
    editPart(d, id, part.id, { total: 4 });
    expect(part).toMatchObject({ total: 4, done: 4 });
    expect(planStats(plan, "2027-01-04")).toMatchObject({ percent: 100, remaining: 0 });
  });

  it("plano sem nome não é criado", () => {
    expect(() =>
      addPlan({} as StoredData, { title: "  ", unit: "", template: "branco" }),
    ).toThrow();
  });
});
