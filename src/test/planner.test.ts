import { beforeEach, describe, expect, it } from "vitest";
import { readData } from "@/lib/store";
import {
  addMonths,
  deletePlannerItem,
  isISODate,
  itemsByDate,
  monthMatrix,
  savePlannerItem,
  savePlannerNote,
  shift,
  startOfWeek,
  togglePlannerItem,
  weekDays,
  weekNumber,
} from "@/lib/planner";

beforeEach(() => localStorage.clear());

describe("datas do planner", () => {
  it("monta dezembro de 2026 em semanas de domingo a sábado", () => {
    const m = monthMatrix(2026, 11);
    expect(m).toHaveLength(5);
    expect(m[0]).toEqual([
      null,
      null,
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
    ]);
    expect(m[4]?.slice(0, 5)).toEqual([
      "2026-12-27",
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
    ]);
    expect(m[4]?.[5]).toBeNull();
  });

  it("meses que ocupam 6 semanas", () => {
    expect(monthMatrix(2026, 7)).toHaveLength(6); // agosto/2026 começa num sábado
  });

  it("semanas começam no domingo e são numeradas no ano", () => {
    expect(startOfWeek("2026-12-02")).toBe("2026-11-29");
    expect(weekDays("2026-12-02")[6]).toBe("2026-12-05");
    expect(weekNumber("2026-12-02")).toBe(49);
    expect(weekNumber("2026-01-01")).toBe(1);
    expect(weekNumber("2025-12-30")).toBe(1); // semana que contém 1º de janeiro de 2026
  });

  it("avança e volta conforme a visão", () => {
    expect(shift("mes", "2026-01-31", 1)).toBe("2026-02-28");
    expect(shift("ano", "2026-12-02", -1)).toBe("2025-12-02");
    expect(shift("semana", "2026-12-02", 1)).toBe("2026-12-09");
    expect(shift("dia", "2026-12-31", 1)).toBe("2027-01-01");
    expect(addMonths("2026-12-15", 1)).toBe("2027-01-15");
  });

  it("valida datas", () => {
    expect(isISODate("2026-02-29")).toBe(false);
    expect(isISODate("2028-02-29")).toBe(true);
    expect(isISODate("ontem")).toBe(false);
  });
});

describe("compromissos e tarefas", () => {
  it("cria, ordena (com horário primeiro), marca, edita e apaga", async () => {
    await savePlannerItem({
      date: "2026-12-02",
      title: "Comprar presente",
      time: null,
      notes: "",
      area: null,
    });
    const dentista = await savePlannerItem({
      date: "2026-12-02",
      title: "Dentista",
      time: "09:00",
      notes: "Levar exames",
      area: "saude",
    });
    await savePlannerItem({
      date: "2026-12-02",
      title: "Reunião",
      time: "14:30",
      notes: "",
      area: null,
    });
    const day = itemsByDate(readData().planner_items!).get("2026-12-02")!;
    expect(day.map((i) => i.title)).toEqual(["Dentista", "Reunião", "Comprar presente"]);

    await togglePlannerItem(dentista);
    expect(readData().planner_items!.find((i) => i.id === dentista)?.done).toBe(true);

    await savePlannerItem({
      id: dentista,
      date: "2026-12-03",
      title: "Dentista",
      time: "10:00",
      notes: "",
      area: "saude",
    });
    expect(readData().planner_items!.find((i) => i.id === dentista)).toMatchObject({
      date: "2026-12-03",
      time: "10:00",
      done: true,
    });

    await deletePlannerItem(dentista);
    expect(readData().planner_items!).toHaveLength(2);
  });

  it("recusa item sem título ou com horário inválido", async () => {
    await expect(
      savePlannerItem({ date: "2026-12-02", title: " ", time: null, notes: "", area: null }),
    ).rejects.toThrow();
    await expect(
      savePlannerItem({ date: "2026-12-02", title: "X", time: "25:00", notes: "", area: null }),
    ).rejects.toThrow();
    expect(readData().planner_items ?? []).toHaveLength(0);
  });
});

describe("nota do dia", () => {
  it("salva, troca e apaga quando fica vazia", async () => {
    await savePlannerNote("2026-12-02", "Pedir orçamento da viagem");
    expect(readData().planner_notes).toEqual([
      expect.objectContaining({ id: "2026-12-02", text: "Pedir orçamento da viagem" }),
    ]);
    await savePlannerNote("2026-12-02", "Outra coisa");
    expect(readData().planner_notes).toHaveLength(1);
    await savePlannerNote("2026-12-02", "   ");
    expect(readData().planner_notes).toHaveLength(0);
  });
});
