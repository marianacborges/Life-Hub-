import { describe, expect, it } from "vitest";
import { mergeData } from "@/lib/sync-merge";

const goal = (id: string, title = id) => ({ id, title });

describe("junção da sincronização", () => {
  it("junta metas criadas em aparelhos diferentes", () => {
    const base = { goals: [goal("a")] };
    const phone = { goals: [goal("a"), goal("b")] };
    const laptop = { goals: [goal("a"), goal("c")] };
    expect(mergeData(base, phone, laptop, true).goals.map((g) => g.id)).toEqual(["a", "b", "c"]);
  });

  it("apaga o que foi apagado num aparelho e não mexido no outro", () => {
    const base = { goals: [goal("a"), goal("b")] };
    const local = { goals: [goal("a")] }; // apagou b
    const remote = { goals: [goal("a"), goal("b")] };
    expect(mergeData(base, local, remote, false).goals).toEqual([goal("a")]);
  });

  it("não perde item editado no outro aparelho mesmo que tenha sido apagado aqui", () => {
    const base = { goals: [goal("b")] };
    const local = { goals: [] as { id: string; title: string }[] };
    const remote = { goals: [goal("b", "editada")] };
    expect(mergeData(base, local, remote, true).goals).toEqual([goal("b", "editada")]);
  });

  it("fica com a edição de cada lado em itens diferentes", () => {
    const base = { goals: [goal("a"), goal("b")] };
    const local = { goals: [goal("a", "A2"), goal("b")] };
    const remote = { goals: [goal("a"), goal("b", "B2")] };
    expect(mergeData(base, local, remote, false).goals).toEqual([goal("a", "A2"), goal("b", "B2")]);
  });

  it("no mesmo item editado dos dois lados, vence o mais recente", () => {
    const base = { goals: [goal("a")] };
    const local = { goals: [goal("a", "daqui")] };
    const remote = { goals: [goal("a", "de lá")] };
    expect(mergeData(base, local, remote, true).goals[0]?.title).toBe("daqui");
    expect(mergeData(base, local, remote, false).goals[0]?.title).toBe("de lá");
  });

  it("registros de hábito são juntados por hábito e dia", () => {
    const base = { logs: [{ habit_id: "h", day: "2026-11-01" }] };
    const local = { logs: [...base.logs, { habit_id: "h", day: "2026-11-02" }] };
    const remote = { logs: [...base.logs, { habit_id: "h", day: "2026-11-03" }] };
    expect(mergeData(base, local, remote, true).logs.map((l) => l.day)).toEqual([
      "2026-11-01",
      "2026-11-02",
      "2026-11-03",
    ]);
  });

  it("valores simples ficam com o lado que mudou", () => {
    const base = { display_name: "Ana", appearance: { theme: "noite" } };
    const local = { display_name: "Ana", appearance: { theme: "pink" } };
    const remote = { display_name: "Mariana", appearance: { theme: "noite" } };
    expect(mergeData(base, local, remote, false)).toEqual({
      display_name: "Mariana",
      appearance: { theme: "pink" },
    });
  });

  it("primeira sincronização (sem base) junta tudo dos dois lados", () => {
    const local = { goals: [goal("a")], journal: [] as { id: string }[] };
    const remote = { goals: [goal("b")], journal: [{ id: "j" }] };
    const out = mergeData(null, local, remote, false);
    expect(out.goals.map((g) => g.id)).toEqual(["b", "a"]);
    expect(out.journal).toEqual([{ id: "j" }]);
  });

  it("aparelho novo recebe os treinos do outro, sem trazer os exemplos de volta", () => {
    type D = { workouts?: { id: string }[] };
    const local: D = {}; // aparelho novo: exemplos ainda implícitos
    const remote: D = { workouts: [{ id: "meu" }] }; // no outro aparelho os exemplos foram apagados
    expect(mergeData(null, local, remote, true).workouts).toEqual([{ id: "meu" }]);
    expect(mergeData(null, local, {} as D, true).workouts).toBeUndefined();
  });
});

describe("comparação sem depender da ordem dos campos", () => {
  it("dados iguais com campos em outra ordem (como o banco devolve) são iguais", async () => {
    const { sameData, mergeData } = await import("@/lib/sync-merge");
    const local = {
      display_name: "Ana",
      goals: [{ id: "g1", title: "Correr", done: false }],
      period: { start_date: "a", end_date: "b" },
    };
    const fromDb = {
      goals: [{ done: false, id: "g1", title: "Correr" }],
      period: { end_date: "b", start_date: "a" },
      display_name: "Ana",
    };
    expect(sameData(local, fromDb)).toBe(true);
    expect(sameData(local, { ...fromDb, display_name: "Bia" })).toBe(false);
    // Sem mudanças nos dois lados, a junção não inventa diferença.
    const merged = mergeData(local as never, local as never, fromDb as never, false);
    expect(sameData(merged, fromDb)).toBe(true);
  });
});
