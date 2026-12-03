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
    const day = itemsByDate(readData().planner_items!, "2026-12-01", "2026-12-31").get(
      "2026-12-02",
    )!;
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

import {
  alertAt,
  deletePlannerOccurrence,
  expandItems,
  movePlannerEntry,
  occursOn,
  postponePlannerEntry,
  type PlannerItem,
} from "@/lib/planner";
import { addWish, deleteWish, toggleWish } from "@/lib/wishes";

const base = (over: Partial<PlannerItem>): PlannerItem => ({
  id: "s",
  date: "2026-12-02",
  title: "Pilates",
  time: "18:00",
  notes: "",
  area: null,
  done: false,
  created_at: "",
  ...over,
});

describe("repetição", () => {
  it("todo dia, dias úteis, semanal, a cada 2 semanas, mensal e anual", () => {
    expect(occursOn(base({ repeat: { freq: "daily" } }), "2026-12-05")).toBe(true);
    expect(occursOn(base({ repeat: { freq: "daily" } }), "2026-12-01")).toBe(false); // antes do início
    expect(occursOn(base({ repeat: { freq: "weekdays" } }), "2026-12-05")).toBe(false); // sábado
    expect(occursOn(base({ repeat: { freq: "weekdays" } }), "2026-12-07")).toBe(true); // segunda
    const weekly = base({ repeat: { freq: "weekly", days: [1, 3] } });
    expect(["2026-12-07", "2026-12-08", "2026-12-09"].map((d) => occursOn(weekly, d))).toEqual([
      true,
      false,
      true,
    ]);
    const bi = base({ repeat: { freq: "biweekly", days: [3] } });
    expect(["2026-12-02", "2026-12-09", "2026-12-16"].map((d) => occursOn(bi, d))).toEqual([
      true,
      false,
      true,
    ]);
    expect(occursOn(base({ repeat: { freq: "monthly" } }), "2027-01-02")).toBe(true);
    expect(occursOn(base({ repeat: { freq: "yearly" } }), "2027-12-02")).toBe(true);
    expect(occursOn(base({ repeat: { freq: "daily", until: "2026-12-04" } }), "2026-12-05")).toBe(
      false,
    );
  });

  it("marca, adia e apaga só um dia da repetição", async () => {
    const { savePlannerItem, togglePlannerItem } = await import("@/lib/planner");
    const id = await savePlannerItem({
      date: "2026-12-02",
      title: "Pilates",
      time: "18:00",
      notes: "",
      area: null,
      repeat: { freq: "daily" },
    });
    const day = (d: string) => expandItems(readData().planner_items!, d, d)[0];
    await togglePlannerItem(`${id}@2026-12-03`);
    expect(day("2026-12-03")?.done).toBe(true);
    expect(day("2026-12-04")?.done).toBe(false);

    await postponePlannerEntry({ id: `${id}@2026-12-04`, date: "2026-12-04" });
    const on5 = expandItems(readData().planner_items!, "2026-12-05", "2026-12-05");
    expect(on5).toHaveLength(2); // a repetição + a cópia adiada
    expect(expandItems(readData().planner_items!, "2026-12-04", "2026-12-04")).toHaveLength(0);

    await deletePlannerOccurrence(`${id}@2026-12-06`);
    expect(expandItems(readData().planner_items!, "2026-12-06", "2026-12-06")).toHaveLength(0);
    expect(expandItems(readData().planner_items!, "2026-12-07", "2026-12-07")).toHaveLength(1);
  });

  it("adiar/mover item simples muda a data e desmarca", async () => {
    const { savePlannerItem, togglePlannerItem } = await import("@/lib/planner");
    const id = await savePlannerItem({
      date: "2026-12-02",
      title: "Mercado",
      time: null,
      notes: "",
      area: null,
    });
    await togglePlannerItem(id);
    await movePlannerEntry(id, "2026-12-10");
    expect(readData().planner_items!.find((i) => i.id === id)).toMatchObject({
      date: "2026-12-10",
      done: false,
    });
  });

  it("recusa semanal sem dias e fim antes do início", async () => {
    const { savePlannerItem } = await import("@/lib/planner");
    await expect(
      savePlannerItem({
        date: "2026-12-02",
        title: "X",
        time: null,
        notes: "",
        area: null,
        repeat: { freq: "weekly", days: [] },
      }),
    ).rejects.toThrow();
    await expect(
      savePlannerItem({
        date: "2026-12-02",
        title: "X",
        time: null,
        notes: "",
        area: null,
        repeat: { freq: "daily", until: "2026-12-01" },
      }),
    ).rejects.toThrow();
  });
});

describe("avisos", () => {
  it("calcula a hora do aviso (sem horário conta 9h)", () => {
    expect(alertAt({ date: "2026-12-02", time: "14:30", alert: 10 })).toBe(
      new Date(2026, 11, 2, 14, 20).getTime(),
    );
    expect(alertAt({ date: "2026-12-02", time: null, alert: 1440 })).toBe(
      new Date(2026, 11, 1, 9, 0).getTime(),
    );
    expect(alertAt({ date: "2026-12-02", time: "14:30", alert: null })).toBeNull();
  });
});

describe("desejos", () => {
  it("adiciona, marca e apaga", async () => {
    const id = await addWish({ title: " Ler Torto Arado ", category: "livros" });
    expect(readData().wishes?.[0]).toMatchObject({
      title: "Ler Torto Arado",
      category: "livros",
      done: false,
    });
    await toggleWish(id);
    expect(readData().wishes?.[0]?.done).toBe(true);
    await deleteWish(id);
    expect(readData().wishes).toHaveLength(0);
    await expect(addWish({ title: "  ", category: "livros" })).rejects.toThrow();
  });
});

describe("semana", () => {
  it("metas da semana ficam presas ao domingo da semana", async () => {
    const { addWeekGoal, toggleWeekGoal, deleteWeekGoal, weekNoteId } =
      await import("@/lib/planner");
    const id = await addWeekGoal("2026-12-03", " Fechar orçamento ");
    expect(readData().planner_week_goals?.[0]).toMatchObject({
      week: "2026-11-29",
      title: "Fechar orçamento",
      done: false,
    });
    await toggleWeekGoal(id);
    expect(readData().planner_week_goals?.[0]?.done).toBe(true);
    await deleteWeekGoal(id);
    expect(readData().planner_week_goals).toHaveLength(0);
    await expect(addWeekGoal("2026-12-03", "  ")).rejects.toThrow();
    expect(weekNoteId("2026-12-05")).toBe("semana-2026-11-29");
    await savePlannerNote(weekNoteId("2026-12-03"), "Semana corrida");
    expect(readData().planner_notes?.[0]?.id).toBe("semana-2026-11-29");
  });
});

describe("datas no calendário", () => {
  it("repete por semana, mês e ano, edita e exclui", async () => {
    const { saveCalendarEvent, deleteCalendarEvent, eventsByDate, repeatLabel } =
      await import("@/lib/calendar-events");
    const feriado = await saveCalendarEvent({
      date: "2026-12-03",
      title: " Feriado ",
      repeat: null,
    });
    await saveCalendarEvent({ date: "2026-12-03", title: "Aniversário", repeat: "yearly" });
    await saveCalendarEvent({ date: "2026-12-03", title: "Reunião", repeat: "weekly" });
    await saveCalendarEvent({ date: "2026-12-03", title: "Conta", repeat: "monthly" });
    const ev = () => readData().planner_events!;
    const on = (d: string) => (eventsByDate(ev(), d, d).get(d) ?? []).map((e) => e.title);
    expect(on("2026-12-03")).toEqual(["Feriado", "Aniversário", "Reunião", "Conta"]);
    expect(on("2026-12-10")).toEqual(["Reunião"]);
    expect(on("2027-01-03")).toEqual(["Conta"]);
    expect(on("2027-12-03")).toEqual(["Aniversário", "Conta"]);
    expect(on("2026-11-26")).toEqual([]);
    expect(repeatLabel("weekly", "2026-12-03")).toBe("toda quinta");
    expect(repeatLabel("monthly", "2026-12-03")).toBe("todo dia 3");
    expect(repeatLabel("yearly", "2026-12-03")).toBe("todo 3 de dezembro");
    await saveCalendarEvent({
      id: feriado,
      date: "2026-12-03",
      title: "Feriado local",
      repeat: null,
    });
    expect(on("2026-12-03")[0]).toBe("Feriado local");
    await deleteCalendarEvent(feriado);
    expect(ev()).toHaveLength(3);
    await expect(
      saveCalendarEvent({ date: "2026-12-03", title: " ", repeat: null }),
    ).rejects.toThrow();
  });
});
