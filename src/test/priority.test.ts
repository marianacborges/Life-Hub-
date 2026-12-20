import { describe, expect, it } from "vitest";
import { sortItems, upsertItem, type PlannerItem } from "@/lib/planner";
import { addList, addItem, itemsByPriority, setItemPriority } from "@/lib/checklists";
import type { StoredData } from "@/lib/store";

const item = (id: string, over: Partial<PlannerItem> = {}): PlannerItem => ({
  id,
  date: "2026-12-20",
  title: id,
  time: null,
  notes: "",
  area: null,
  done: false,
  created_at: `2026-12-01T10:00:0${id.length}Z`,
  ...over,
});

describe("prioridade na agenda", () => {
  it("tarefas sem horário: Alta, Média, Baixa e depois sem prioridade", () => {
    const out = sortItems([
      item("sem"),
      item("baixa", { priority: 3 }),
      item("alta", { priority: 1 }),
      item("media", { priority: 2 }),
    ]);
    expect(out.map((i) => i.id)).toEqual(["alta", "media", "baixa", "sem"]);
  });

  it("compromissos seguem o horário; no mesmo horário vence a prioridade", () => {
    const out = sortItems([
      item("b", { time: "09:00", priority: 3 }),
      item("a", { time: "09:00", priority: 1 }),
      item("cedo", { time: "08:00" }),
    ]);
    expect(out.map((i) => i.id)).toEqual(["cedo", "a", "b"]);
  });

  it("salvar sem informar a prioridade mantém a que o item já tinha", () => {
    const d = {} as StoredData;
    const id = upsertItem(d, {
      date: "2026-12-20",
      title: "Relatório",
      time: null,
      notes: "",
      area: null,
      priority: 1,
    });
    upsertItem(d, {
      id,
      date: "2026-12-21",
      title: "Relatório",
      time: null,
      notes: "",
      area: null,
    });
    expect(d.planner_items?.[0]?.priority).toBe(1);
    upsertItem(d, {
      id,
      date: "2026-12-21",
      title: "Relatório",
      time: null,
      notes: "",
      area: null,
      priority: null,
    });
    expect(d.planner_items?.[0]?.priority).toBeNull();
  });
});

describe("prioridade nas listas", () => {
  it("mostra os itens por prioridade sem mudar a ordem guardada", () => {
    const d = {} as StoredData;
    const l = addList(d, "Mercado", "reset");
    for (const t of ["pão", "café", "leite"]) addItem(d, l, t);
    const items = d.checklists![0]!.items;
    setItemPriority(d, l, items[2]!.id, 1);
    setItemPriority(d, l, items[1]!.id, 3);
    expect(itemsByPriority(items).map((i) => i.text)).toEqual(["leite", "café", "pão"]);
    expect(items.map((i) => i.text)).toEqual(["pão", "café", "leite"]);
  });
});
