import { describe, expect, it } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { expandItems, sortItems, flipItem } from "@/lib/planner";
import { eventOccursOn } from "@/lib/calendar-events";
import { isChecked } from "@/lib/checklists";
import { pauseDates, pausesFor, streakWithPauses, togglePause } from "@/lib/pause-days";
import { buildCountdowns } from "@/lib/countdowns";
import { palavraDoDia, parseResumo, tituloProximo } from "@/lib/chines";
import { setDay } from "@/lib/trackers";
import type { StoredData } from "@/lib/store";
import { dueReminders, zonedTime, type PlannerItem as ServerItem } from "../../supabase/functions/send-reminders/core";

/**
 * O widget do Android (android-widget/core) refaz estas contas em Kotlin.
 * Este teste calcula o resultado esperado com as funções do site e confere que o arquivo
 * `expected.json`, usado pelo teste em Kotlin, continua igual. Para regravar: UPDATE_WIDGET=1.
 */
const dir = "android-widget/core/src/test/resources";
const fixture = JSON.parse(readFileSync(`${dir}/fixture.json`, "utf8")) as StoredData & Record<string, unknown>;
const resumo = JSON.parse(readFileSync(`${dir}/resumo.json`, "utf8"));
const TODAY = "2027-01-06";
const add = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

function expected() {
  const d = fixture;
  const week = Array.from({ length: 7 }, (_, i) => add(TODAY, i)).map((day) => ({
    day,
    entries: sortItems(expandItems(d.planner_items ?? [], day, day)).map((e) => ({ id: e.id, title: e.title, done: e.done })),
  }));
  const pauses = pauseDates(d.pause_days);
  const habits = d.habits.map((h) => {
    const days = d.logs.filter((l) => l.habit_id === h.id).map((l) => l.day);
    return { id: h.id, doneToday: days.includes(TODAY), streak: streakWithPauses(days, pausesFor(h, pauses), TODAY) };
  });
  const lists = (d.checklists ?? []).map((l) => ({ id: l.id, checked: l.items.map((i) => isChecked(l, i, TODAY)) }));
  const events = (d.planner_events ?? []).filter((e) => eventOccursOn(e, TODAY)).map((e) => e.title);
  const countdowns = buildCountdowns(d, new Date(`${TODAY}T12:00:00`))
    .filter((c) => !c.hidden)
    .map((c) => ({ id: c.id, daysLeft: c.daysLeft, ended: c.ended }));
  const r = parseResumo(resumo)!;
  const word = palavraDoDia(r, TODAY);
  // gravações
  const g = structuredClone(d);
  flipItem(g, "p-rep@2027-01-06");
  flipItem(g, "p-simples");
  togglePause(g, "2027-01-06", "doente");
  setDay(g, "t1", "2027-01-06", "s2");
  // Avisos dos próximos 3 dias, pela regra do servidor (de hora em hora, janela de 1 hora).
  const tz = "America/Sao_Paulo";
  const from = zonedTime(TODAY, "00:00", tz);
  const reminders = new Map<string, { tag: string; at: number; title: string; body: string }>();
  for (let now = from + 3_600_000; now <= from + 3 * 86_400_000; now += 3_600_000)
    for (const r of dueReminders(d.planner_items as unknown as ServerItem[], {
      alertsEnabled: !!(d as { planner_settings?: { alerts_enabled?: boolean } }).planner_settings?.alerts_enabled,
      tz,
      now,
      windowMs: 3_600_000 - 1,
    }))
      if (r.at > from) reminders.set(r.tag, r);
  return {
    reminders: { tz, from, to: from + 3 * 86_400_000, list: [...reminders.values()].sort((a, b) => a.at - b.at) },
    week,
    habits,
    lists,
    events,
    countdowns,
    word: word && { zh: word.zh, pinyin: word.pinyin, pt: word.pt },
    nextStep: tituloProximo(r.proximo).linha,
    afterWrites: {
      repDone: (g.planner_items ?? []).find((i) => i.id === "p-rep")?.done_dates ?? [],
      simpleDone: (g.planner_items ?? []).find((i) => i.id === "p-simples")?.done,
      pause: (g.pause_days ?? []).find((p) => p.id === TODAY)?.kind ?? null,
      trackerState: (g.tracker_days ?? []).find((x) => x.id === `t1:${TODAY}`)?.state ?? null,
    },
  };
}

describe("widget do Android faz as mesmas contas do site", () => {
  it("expected.json bate com as funções do site", () => {
    const now = expected();
    if (process.env["UPDATE_WIDGET"]) writeFileSync(`${dir}/expected.json`, JSON.stringify(now, null, 2) + "\n");
    expect(JSON.parse(readFileSync(`${dir}/expected.json`, "utf8"))).toEqual(now);
  });
});
