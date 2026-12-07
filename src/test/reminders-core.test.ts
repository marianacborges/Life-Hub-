import { beforeAll, describe, expect, it } from "vitest";
import { alertAt, expandItems, type PlannerItem } from "@/lib/planner";
import { dueReminders, todayIn, zonedTime } from "../../supabase/functions/send-reminders/core";

// O app calcula na hora do aparelho; o servidor, no fuso salvo junto com o celular.
beforeAll(() => {
  process.env["TZ"] = "America/Sao_Paulo";
});

const item = (o: Partial<PlannerItem> & Pick<PlannerItem, "id" | "title">): PlannerItem => ({
  date: "2026-12-01",
  time: "08:00",
  notes: "",
  area: null,
  done: false,
  created_at: "",
  ...o,
});

const ITEMS: PlannerItem[] = [
  item({ id: "agua", title: "Beber água", repeat: { freq: "daily" }, alert: 0, time: "08:00" }),
  item({
    id: "remedio",
    title: "Tomar remédio",
    repeat: { freq: "daily" },
    alert: 10,
    time: "21:00",
    notes: "Depois do jantar",
  }),
  item({
    id: "pilates",
    title: "Pilates",
    repeat: { freq: "weekly", days: [1, 3] },
    alert: 30,
    time: "18:00",
  }),
  item({ id: "conta", title: "Pagar a conta", date: "2026-12-05", time: null, alert: 1440 }),
  item({
    id: "feito",
    title: "Já feito",
    repeat: { freq: "daily" },
    alert: 0,
    done_dates: ["2026-12-04"],
  }),
  item({
    id: "pulado",
    title: "Pulado hoje",
    repeat: { freq: "daily" },
    alert: 0,
    skip_dates: ["2026-12-04"],
  }),
  item({ id: "sem", title: "Sem aviso", repeat: { freq: "daily" } }),
];

describe("lembretes no servidor", () => {
  it("fuso: 08:00 em São Paulo é 11:00 UTC", () => {
    expect(new Date(zonedTime("2026-12-04", "08:00", "America/Sao_Paulo")).toISOString()).toBe(
      "2026-12-04T11:00:00.000Z",
    );
    expect(todayIn("America/Sao_Paulo", Date.parse("2026-12-05T02:30:00Z"))).toBe("2026-12-04");
  });

  it("acha os mesmos avisos, na mesma hora e com o mesmo tag do app", () => {
    // Percorre o dia 04/12 de 5 em 5 minutos (janela de 5 min: cobre todos os minutos) e compara com o app.
    const tz = "America/Sao_Paulo";
    const fromServer = new Map<string, number>();
    for (
      let t = Date.parse("2026-12-04T03:00:00Z");
      t < Date.parse("2026-12-05T03:00:00Z");
      t += 5 * 60_000
    )
      for (const r of dueReminders(ITEMS, {
        alertsEnabled: true,
        tz,
        now: t,
        windowMs: 5 * 60_000 - 1,
      }))
        fromServer.set(r.tag, r.at);

    const fromApp = new Map<string, number>();
    for (const e of expandItems(ITEMS, "2026-12-03", "2026-12-07")) {
      const at = alertAt(e);
      if (e.done || at === null) continue;
      if (at >= Date.parse("2026-12-04T03:00:00Z") && at < Date.parse("2026-12-05T03:00:00Z"))
        fromApp.set(`${e.id}|${at}`, at);
    }
    expect([...fromServer.keys()].sort()).toEqual([...fromApp.keys()].sort());
    // Água 08:00, Pilates não (sexta), conta (05/12 sem horário: 9h − 1 dia), remédio 20:50.
    const titles = [...fromServer.keys()].map((k) => k.split("|")[0]);
    expect(titles.sort()).toEqual(["agua@2026-12-04", "conta", "remedio@2026-12-04"]);
  });

  it("texto da notificação e janela de atraso", () => {
    const tz = "America/Sao_Paulo";
    const at = zonedTime("2026-12-04", "20:50", tz);
    const [r] = dueReminders(ITEMS, {
      alertsEnabled: true,
      tz,
      now: at + 2 * 60_000,
      windowMs: 5 * 60_000,
    }).filter((x) => x.title === "Tomar remédio");
    expect(r).toMatchObject({ title: "Tomar remédio", body: "Hoje às 21:00 · Depois do jantar" });
    expect(
      dueReminders(ITEMS, { alertsEnabled: true, tz, now: at + 6 * 60_000, windowMs: 5 * 60_000 }),
    ).toHaveLength(0);
    expect(
      dueReminders(ITEMS, { alertsEnabled: false, tz, now: at, windowMs: 5 * 60_000 }),
    ).toHaveLength(0);
  });
});
