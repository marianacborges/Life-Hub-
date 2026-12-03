import { beforeEach, describe, expect, it } from "vitest";
import { importBackup, readData } from "@/lib/store";
import { monthStars } from "@/lib/motivation";
import {
  choosePlannerOption,
  expandItems,
  monthGoalId,
  savePlannerItem,
  savePlannerNote,
} from "@/lib/planner";

beforeEach(() => localStorage.clear());

describe("dias estrela do mês", () => {
  const now = new Date(2026, 11, 3, 10);
  it("conta o dia em que todos os hábitos e tarefas foram concluídos", () => {
    const r = monthStars(
      {
        habits: [
          { created_at: "2026-11-01T12:00:00Z", logs: ["2026-12-01", "2026-12-02", "2026-12-03"] },
          { created_at: "2026-12-02T12:00:00Z", logs: ["2026-12-03"] },
        ],
        entries: [
          { date: "2026-12-02", done: false },
          { date: "2026-12-03", done: true },
        ],
      },
      now,
    );
    // 1/12: só o hábito antigo (feito) → estrela; 2/12: hábito novo sem marcar → não;
    // 3/12: tudo feito → estrela.
    expect(r.starDays).toEqual(["2026-12-01", "2026-12-03"]);
    expect(r).toMatchObject({ stars: 2, elapsed: 3, percent: 67, daysInMonth: 31 });
  });
  it("dia sem nada para fazer não vira estrela", () => {
    expect(monthStars({ habits: [], entries: [] }, now).stars).toBe(0);
  });
});

describe("opção escolhida do horário", () => {
  it("marca uma, desmarca as outras e vale só para o dia", async () => {
    const a = await savePlannerItem({
      date: "2026-12-03",
      title: "Academia",
      time: "18:00",
      notes: "",
      area: null,
      repeat: { freq: "daily" },
    });
    const b = await savePlannerItem({
      date: "2026-12-03",
      title: "Caminhada",
      time: "18:30",
      notes: "",
      area: null,
    });
    const ids = [`${a}@2026-12-03`, b];
    await choosePlannerOption(`${a}@2026-12-03`, "2026-12-03", ids);
    const day = (d: string) => expandItems(readData().planner_items!, d, d);
    expect(
      day("2026-12-03")
        .filter((e) => e.chosen)
        .map((e) => e.title),
    ).toEqual(["Academia"]);
    expect(day("2026-12-04").some((e) => e.chosen)).toBe(false);
    await choosePlannerOption(b, "2026-12-03", ids);
    expect(
      day("2026-12-03")
        .filter((e) => e.chosen)
        .map((e) => e.title),
    ).toEqual(["Caminhada"]);
    await choosePlannerOption(b, "2026-12-03", ids); // tocar de novo desmarca
    expect(day("2026-12-03").some((e) => e.chosen)).toBe(false);
  });
});

describe("meta do mês", () => {
  it("fica nas notas do planner com id do mês", async () => {
    expect(monthGoalId(2026, 11)).toBe("mes-2026-12");
    await savePlannerNote("mes-2026-12", "Fechar o ano com calma");
    expect(readData().planner_notes).toEqual([
      expect.objectContaining({ id: "mes-2026-12", text: "Fechar o ano com calma" }),
    ]);
    await expect(savePlannerNote("mes-2026-13", "x")).rejects.toThrow();
  });
});

describe("backup antigo", () => {
  it("restaura sem os campos novos e mantém os valores padrão", () => {
    const old = {
      app: "Life Hub",
      data: {
        period: { start_date: "2026-01-01", end_date: "2026-12-31" },
        areas: [{ id: "saude", label: "Saúde", token: "ciano" }],
        display_name: "Mariana",
        goals: [],
        steps: [],
        habits: [
          {
            id: "h1",
            name: "Água",
            area: "saude",
            reminder_time: null,
            reminder_enabled: false,
            created_at: "2026-01-01T10:00:00Z",
          },
        ],
        logs: [{ habit_id: "h1", day: "2026-12-01" }],
        journal: [],
        reminders: null,
        planner_items: [
          {
            id: "p1",
            date: "2026-12-03",
            title: "Dentista",
            time: "09:00",
            notes: "",
            area: null,
            done: false,
            created_at: "",
          },
        ],
      },
    };
    importBackup(JSON.stringify(old));
    const d = readData();
    expect(d.goals_summary).toBeUndefined();
    expect(expandItems(d.planner_items!, "2026-12-03", "2026-12-03")[0]?.chosen).toBe(false);
    expect(d.habits).toHaveLength(1);
  });
});

describe("sugerir do dia", () => {
  it("até 5 itens, sem repetir: metas, hábitos e depois a agenda", async () => {
    const { suggestDay } = await import("@/lib/motivation");
    const s = suggestDay({
      agenda: [
        { id: "a1", title: "Dentista", time: "09:00", done: false },
        { id: "a2", title: "Mercado", time: null, done: true },
      ],
      goals: [
        {
          id: "g1",
          title: "Correr 5 km",
          status: "ativa",
          steps: [
            { id: "s1", title: "Correr 2 km", done: true, position: 0 },
            { id: "s2", title: "Correr 3 km", done: false, position: 1 },
          ],
        },
        {
          id: "g2",
          title: "Pausada",
          status: "pausada",
          steps: [{ id: "s3", title: "Nada", done: false, position: 0 }],
        },
        {
          id: "g3",
          title: "Casa",
          status: "ativa",
          steps: [{ id: "s4", title: "mercado", done: false, position: 0 }],
        },
      ],
      habits: [
        { id: "h1", name: "Beber água", done_today: false },
        { id: "h2", name: "Ler", done_today: true },
        { id: "h3", name: "Correr 3 km", done_today: false },
        { id: "h4", name: "Alongar", done_today: false },
        { id: "h5", name: "Meditar", done_today: false },
        { id: "h6", name: "Estudar", done_today: false },
      ],
    });
    expect(s.map((x) => x.title)).toEqual([
      "Correr 3 km",
      "Beber água",
      "Alongar",
      "Meditar",
      "Estudar",
    ]);
    expect(s[0]).toMatchObject({ source: "meta", detail: "Meta · Correr 5 km", inAgenda: false });
    const few = suggestDay({
      agenda: [{ id: "a1", title: "Dentista", time: "09:00", done: false }],
      goals: [],
      habits: [
        { id: "h1", name: "dentista", done_today: false },
        { id: "h2", name: "Ler", done_today: false },
      ],
    });
    expect(few.map((x) => [x.title, x.inAgenda])).toEqual([
      ["Ler", false],
      ["Dentista", true],
    ]);
  });
});
