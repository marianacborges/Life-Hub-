import { describe, expect, it } from "vitest";
import {
  addList,
  setFavorite,
  addItem,
  addSection,
  groupBySection,
  NO_SECTION,
  removeSection,
  setItemQty,
  setSectioned,
} from "@/lib/checklists";
import type { StoredData } from "@/lib/store";

describe("listas favoritas", () => {
  it("marca e desmarca uma lista como favorita sem mexer nas outras", () => {
    const d = {} as StoredData;
    const a = addList(d, "Mercado", "reset");
    const b = addList(d, "Rotina da manhã", "diario");
    setFavorite(d, a, true);
    expect(d.checklists?.find((l) => l.id === a)?.favorite).toBe(true);
    expect(d.checklists?.find((l) => l.id === b)?.favorite).toBeUndefined();
    setFavorite(d, a, false);
    expect(d.checklists?.find((l) => l.id === a)?.favorite).toBe(false);
  });
});

describe("listas de lembretes", () => {
  it("ficam marcadas como lembretes e separadas das listas comuns", async () => {
    const { isReminderList } = await import("@/lib/checklists");
    const d = {} as StoredData;
    addList(d, "Mercado", "reset");
    addList(d, "Contas", "reset", "lembretes");
    const [contas, mercado] = d.checklists!;
    expect(isReminderList(contas!)).toBe(true);
    expect(isReminderList(mercado!)).toBe(false);
    expect(mercado).not.toHaveProperty("group");
  });
});

describe("colunas dos lembretes no Painel", () => {
  it("uma coluna por lista até 5, com letra menor a cada coluna e nunca abaixo de 12 px", async () => {
    const { reminderLayout } = await import("@/lib/checklists");
    expect([1, 2, 3, 4, 5, 8].map((n) => reminderLayout(n))).toEqual([
      { cols: 1, fontPx: 16 },
      { cols: 2, fontPx: 15 },
      { cols: 3, fontPx: 14 },
      { cols: 4, fontPx: 13 },
      { cols: 5, fontPx: 12 },
      { cols: 5, fontPx: 12 },
    ]);
  });
});

describe("listas com seções e quantidade", () => {
  const base = () => {
    const d = { checklists: [] } as unknown as StoredData;
    const id = addList(d, "Mercado", "reset");
    return { d, id, list: () => d.checklists!.find((l) => l.id === id)! };
  };

  it("sem ligar, quantidade e seção são ignoradas", () => {
    const { d, id, list } = base();
    addItem(d, id, "Tomate", { qty: "6 un", section: "Hortifrúti" });
    expect(list().items[0]).not.toHaveProperty("qty");
    expect(list().items[0]).not.toHaveProperty("section");
  });

  it("agrupa pelas seções, na ordem delas, e deixa 'Sem seção' por último", () => {
    const { d, id, list } = base();
    setSectioned(d, id, true);
    addItem(d, id, "Leite", { qty: "2 L", section: "Frios" });
    addItem(d, id, "Tomate", { qty: "6 un", section: "Hortifrúti" });
    addItem(d, id, "Café");
    addItem(d, id, "Queijo", { section: "frios" }); // mesmo nome, outra caixa
    expect(list().sections).toEqual(["Frios", "Hortifrúti"]);
    expect(groupBySection(list()).map((g) => [g.section, g.items.map((i) => i.text)])).toEqual([
      ["Frios", ["Leite", "Queijo"]],
      ["Hortifrúti", ["Tomate"]],
      [NO_SECTION, ["Café"]],
    ]);
    expect(list().items[0]?.qty).toBe("2 L");
  });

  it("apagar a seção manda os itens para 'Sem seção'; quantidade pode mudar e sair", () => {
    const { d, id, list } = base();
    setSectioned(d, id, true);
    addSection(d, id, "Limpeza");
    addItem(d, id, "Sabão", { qty: "1", section: "Limpeza" });
    const item = list().items[0]!;
    setItemQty(d, id, item.id, " 2 cx ");
    expect(item.qty).toBe("2 cx");
    removeSection(d, id, "Limpeza");
    expect(item).not.toHaveProperty("section");
    expect(groupBySection(list())).toEqual([{ section: NO_SECTION, items: [item] }]);
    setItemQty(d, id, item.id, "");
    expect(item).not.toHaveProperty("qty");
    expect(() => addSection(d, id, "  ")).toThrow();
  });

  it("desligar não apaga nada: ao religar, as seções voltam", () => {
    const { d, id, list } = base();
    setSectioned(d, id, true);
    addItem(d, id, "Tomate", { qty: "6 un", section: "Hortifrúti" });
    setSectioned(d, id, false);
    expect(list()).not.toHaveProperty("sectioned");
    setSectioned(d, id, true);
    expect(groupBySection(list())[0]).toMatchObject({ section: "Hortifrúti" });
    expect(list().items[0]?.qty).toBe("6 un");
  });
});
