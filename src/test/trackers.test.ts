import { describe, expect, it } from "vitest";
import {
  addState,
  addTracker,
  clearDay,
  editState,
  editTracker,
  removeState,
  removeTracker,
  setDay,
  TRACKER_TEMPLATES,
  yearMap,
  yearStats,
} from "@/lib/trackers";
import type { StoredData } from "@/lib/store";

const fresh = () => ({}) as StoredData;

describe("habit tracker", () => {
  it("cria a partir de um modelo, com os estados do modelo", () => {
    const d = fresh();
    const id = addTracker(d, { template: "humor" });
    const t = d.trackers![0]!;
    expect(t).toMatchObject({ id, name: "Humor do dia", emoji: "⭐" });
    expect(t.states.map((s) => s.label)).toEqual(
      TRACKER_TEMPLATES.humor.states.map((s) => s.label),
    );
    expect(new Set(t.states.map((s) => s.id)).size).toBe(5);
    expect(() => addTracker(d, { template: "branco" })).toThrow();
    addTracker(d, { template: "branco", name: "  Água 2 L  ", emoji: "💧" });
    expect(d.trackers![1]).toMatchObject({ name: "Água 2 L", emoji: "💧" });
  });

  it("cria com as cores e os significados escolhidos; vazios saem e precisa de pelo menos um", () => {
    const d = fresh();
    addTracker(d, {
      template: "branco",
      name: "Água",
      emoji: "💧",
      states: [
        { label: " 2 L ", color: "#8fb8f0" },
        { label: "", color: "#ef4f66" },
        { label: "Menos de 1 L", color: "cor-errada" },
      ],
    });
    expect(d.trackers![0]!.states.map((s) => [s.label, s.color])).toEqual([
      ["2 L", "#8fb8f0"],
      ["Menos de 1 L", "#7fbf8a"],
    ]);
    expect(() =>
      addTracker(d, { template: "branco", name: "X", states: [{ label: " ", color: "#8fb8f0" }] }),
    ).toThrow();
  });

  it("marca, troca e limpa um dia; a nota é opcional", () => {
    const d = fresh();
    const id = addTracker(d, { template: "leitura" });
    const [li, naoLi] = d.trackers![0]!.states;
    setDay(d, id, "2027-01-05", li!.id, "  Duna  ");
    expect(d.tracker_days).toMatchObject([{ id: `${id}:2027-01-05`, state: li!.id, note: "Duna" }]);
    setDay(d, id, "2027-01-05", naoLi!.id);
    expect(d.tracker_days).toHaveLength(1);
    expect(d.tracker_days![0]).toMatchObject({ state: naoLi!.id, note: "Duna" });
    clearDay(d, id, "2027-01-05");
    expect(d.tracker_days).toEqual([]);
    expect(() => setDay(d, id, "05/01/2027", li!.id)).toThrow();
    expect(() => setDay(d, id, "2027-01-05", "nao-existe")).toThrow();
  });

  it("resumo do ano conta só o ano pedido e dá as porcentagens", () => {
    const d = fresh();
    const id = addTracker(d, { template: "humor" });
    const s = d.trackers![0]!.states;
    setDay(d, id, "2027-01-01", s[0]!.id);
    setDay(d, id, "2027-01-02", s[0]!.id);
    setDay(d, id, "2027-01-03", s[3]!.id);
    setDay(d, id, "2026-12-31", s[4]!.id);
    const map = yearMap(d.tracker_days!, id, 2027);
    expect(map.size).toBe(3);
    const stats = yearStats(d.trackers![0]!, map);
    expect(stats.total).toBe(3);
    expect(stats.byState.map((x) => [x.count, x.percent])).toEqual([
      [2, 67],
      [0, 0],
      [0, 0],
      [1, 33],
      [0, 0],
    ]);
  });

  it("estados: criar, editar, apagar (some com os dias dele) e manter pelo menos um", () => {
    const d = fresh();
    const id = addTracker(d, { template: "choro" });
    const sim = d.trackers![0]!.states[0]!;
    const nao = addState(d, id, "Não", "#c9d6f7");
    editState(d, id, nao, { label: "Não chorei", color: "nada" });
    expect(d.trackers![0]!.states[1]).toMatchObject({ label: "Não chorei", color: "#7fbf8a" });
    setDay(d, id, "2027-01-02", nao);
    setDay(d, id, "2027-01-03", sim.id);
    removeState(d, id, nao);
    expect(d.tracker_days!.map((x) => x.date)).toEqual(["2027-01-03"]);
    expect(() => removeState(d, id, sim.id)).toThrow();
    editTracker(d, id, { name: "Chorei?", emoji: "" });
    expect(d.trackers![0]).toMatchObject({ name: "Chorei?", emoji: "😭" });
  });

  it("apagar o registro apaga os dias dele e mais nada", () => {
    const d = fresh();
    const a = addTracker(d, { template: "leitura" });
    const b = addTracker(d, { template: "saude" });
    setDay(d, a, "2027-01-01", d.trackers![0]!.states[0]!.id);
    setDay(d, b, "2027-01-01", d.trackers![1]!.states[0]!.id);
    removeTracker(d, a);
    expect(d.trackers!.map((t) => t.id)).toEqual([b]);
    expect(d.tracker_days!.map((x) => x.tracker)).toEqual([b]);
  });
});
