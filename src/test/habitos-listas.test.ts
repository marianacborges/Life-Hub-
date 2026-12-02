import { beforeEach, describe, expect, it } from "vitest";
import { readData, writeData, type StoredData } from "@/lib/store";
import { addItem, addList, isChecked, kindOf, restartList, toggleItem } from "@/lib/checklists";
import { removeArea, removeAreaFrom } from "@/lib/mutations";

beforeEach(() => localStorage.clear());

function data(): StoredData {
  return readData();
}

describe("listas da aba Hábitos", () => {
  it("checklist diário desmarca sozinho no dia seguinte", () => {
    const d = data();
    const id = addList(d, "Rotina da manhã", "diario");
    addItem(d, id, "Skincare");
    const list = d.checklists![0]!;
    const item = list.items[0]!;
    expect(toggleItem(d, id, item.id, "2026-12-02")).toBe(true);
    expect(isChecked(list, item, "2026-12-02")).toBe(true);
    expect(isChecked(list, item, "2026-12-03")).toBe(false);
    // No dia seguinte, tocar marca de novo (e não desmarca).
    expect(toggleItem(d, id, item.id, "2026-12-03")).toBe(true);
  });

  it("reset fica marcado até recomeçar", () => {
    const d = data();
    const id = addList(d, "Faxina de domingo", "reset");
    addItem(d, id, "Lavar roupa");
    const list = d.checklists![0]!;
    toggleItem(d, id, list.items[0]!.id, "2026-12-01");
    expect(isChecked(list, list.items[0]!, "2026-12-09")).toBe(true);
    restartList(d, id);
    expect(isChecked(list, list.items[0]!, "2026-12-09")).toBe(false);
  });

  it("listas antigas da aba Reset continuam, como tipo Reset", () => {
    const d = data();
    d.checklists = [
      {
        id: "old",
        title: "Reset antigo",
        items: [{ id: "i", text: "x", done: true }],
        created_at: "",
      },
    ];
    expect(kindOf(d.checklists[0]!)).toBe("reset");
    expect(isChecked(d.checklists[0]!, d.checklists[0]!.items[0]!)).toBe(true);
  });

  it("lista precisa de nome", () => {
    expect(() => addList(data(), "  ", "reset")).toThrow();
  });
});

describe("remover áreas da vida", () => {
  it("remove área vazia e deixa ter menos de 4", async () => {
    await removeArea("financas", null);
    expect(readData().areas.map((a) => a.id)).toEqual(["saude", "carreira", "pessoal"]);
  });

  it("move metas e hábitos para outra área (nada é apagado)", () => {
    const d = data();
    d.goals.push({
      id: "g",
      title: "Guardar",
      description: "",
      area: "financas",
      due_date: null,
      original_due_date: null,
      status: "ativa",
      paused_at: null,
      created_at: "",
      updated_at: "",
    });
    d.habits.push({
      id: "h",
      name: "Anotar gastos",
      area: "financas",
      reminder_time: null,
      reminder_enabled: false,
      created_at: "",
    });
    expect(() => removeAreaFrom(d, "financas", null)).toThrow();
    removeAreaFrom(d, "financas", "pessoal");
    expect(d.goals[0]?.area).toBe("pessoal");
    expect(d.habits[0]?.area).toBe("pessoal");
    expect(d.areas.some((a) => a.id === "financas")).toBe(false);
  });

  it("mantém pelo menos uma área", async () => {
    writeData((d) => {
      d.areas = d.areas.slice(0, 1);
    });
    await expect(removeArea("saude", null)).rejects.toThrow();
    expect(readData().areas).toHaveLength(1);
  });
});
