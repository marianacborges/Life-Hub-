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
