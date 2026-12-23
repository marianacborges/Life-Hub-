import { describe, expect, it } from "vitest";
import { addList, setFavorite } from "@/lib/checklists";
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
