import { beforeEach, describe, expect, it } from "vitest";
import { COOL_COLORS, areaColor } from "@/lib/areas";
import { periodStats, validatePeriod } from "@/lib/dates";
import { readData, writeData } from "@/lib/store";
import { changeGoalPeriod, createGoal, saveArea, saveJourneyPeriod, addStep, toggleStep } from "@/lib/mutations";
import { goalsQueryOptions, goalProgress } from "@/lib/queries";
import { queryClient } from "@/lib/query-client";

beforeEach(() => localStorage.clear());

describe("Personalização da jornada", () => {
  it("salva o início e fim escolhidos e calcula a contagem desse período", async () => {
    await saveJourneyPeriod({ start_date: "2026-10-20", end_date: "2027-02-20" });
    expect(readData().period).toEqual({ start_date: "2026-10-20", end_date: "2027-02-20" });
    expect(periodStats("2026-10-20", "2027-02-20", new Date(2026, 9, 18))).toEqual({ beforeStart: true, daysLeft: 2, percent: 0 });
    expect(periodStats("2026-10-20", "2027-02-20", new Date(2027, 1, 18)).daysLeft).toBe(2);
  });

  it("não permite terminar antes de começar", async () => {
    await expect(saveJourneyPeriod({ start_date: "2026-11-20", end_date: "2026-11-19" })).rejects.toThrow();
    expect(() => validatePeriod("2026-02-30", "2026-12-31")).toThrow();
  });

  it("editar datas preserva as etapas concluídas e o progresso", async () => {
    await createGoal({ title: "Caminhar", description: "", area: "saude", start_date: "2026-10-20", due_date: "2026-12-31" });
    const stored = readData().goals[0];
    if (!stored) throw new Error("Missing goal");
    await addStep(stored.id, "Primeiro passeio");
    await addStep(stored.id, "Segundo passeio");
    const before = (await queryClient.fetchQuery(goalsQueryOptions()))[0];
    if (!before?.steps[0]) throw new Error("Missing step");
    await toggleStep(before.steps[0]);
    const completed = (await queryClient.fetchQuery(goalsQueryOptions()))[0];
    if (!completed) throw new Error("Missing goal");
    await changeGoalPeriod(completed, "2026-11-01", "2027-03-01");
    await saveJourneyPeriod({ start_date: "2027-01-01", end_date: "2027-06-01" });
    const after = (await queryClient.fetchQuery(goalsQueryOptions()))[0];
    if (!after) throw new Error("Missing goal");
    expect(after.steps).toEqual(completed.steps);
    expect(goalProgress(after)).toBe(50);
    expect(after.start_date).toBe("2026-11-01");
    expect(after.due_date).toBe("2027-03-01");
    expect(after.original_due_date).toBe("2026-12-31");
  });

  it("renomear e recolorir uma área preserva vínculos de metas e hábitos", async () => {
    writeData((d) => { d.habits.push({ id: "habit", name: "Caminhar", area: "saude", created_at: "", reminder_enabled: false, reminder_time: null }); });
    await createGoal({ title: "Mover", description: "", area: "saude", due_date: null });
    await saveArea({ id: "saude", label: "Bem-estar", token: "ciano" });
    expect(readData().areas.find((a) => a.id === "saude")).toEqual({ id: "saude", label: "Bem-estar", token: "ciano" });
    expect(readData().goals[0]?.area).toBe("saude");
    expect(readData().habits[0]?.area).toBe("saude");
    expect(areaColor(readData().areas, "saude")).toBe("bg-ciano");
  });

  it("permite criar novas áreas e restringe as cores à paleta fria", async () => {
    await saveArea({ id: "nova", label: "Espiritualidade", token: "petroleo" });
    expect(readData().areas).toHaveLength(5);
    expect(readData().areas.at(-1)?.label).toBe("Espiritualidade");
    expect(COOL_COLORS.map((c) => c.token)).toEqual(["saude", "carreira", "financas", "pessoal", "ciano", "petroleo"]);
    await expect(saveArea({ id: "bad", label: "Inválida", token: "vermelho" as "ciano" })).rejects.toThrow();
  });

  it("mantém dados antigos e adiciona configurações padrão", () => {
    localStorage.setItem("constelacao:v1", JSON.stringify({ display_name: "Mariana", goals: [], steps: [{ id: "completed", done: true }] }));
    expect(readData().areas).toHaveLength(4);
    expect(readData().steps[0]?.done).toBe(true);
    expect(readData().display_name).toBe("Mariana");
  });
});