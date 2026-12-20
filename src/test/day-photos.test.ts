import { describe, expect, it } from "vitest";
import { clearDayPhoto, monthWeeks, setDayCaption, setDayPhoto } from "@/lib/day-photos";
import type { StoredData } from "@/lib/store";

describe("Foto do dia", () => {
  it("monta o mês em semanas que começam na segunda", () => {
    const weeks = monthWeeks(2026, 12); // 1º de dezembro de 2026 é uma terça
    expect(weeks[0]).toEqual([
      null,
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks.at(-1)?.[3]).toBe("2026-12-31"); // 31 é quinta
  });

  it("fevereiro que começa na segunda não ganha semana vazia antes", () => {
    expect(monthWeeks(2027, 2)[0]?.[0]).toBe("2027-02-01");
    expect(monthWeeks(2027, 2)).toHaveLength(4);
  });

  it("trocar a foto devolve a versão antiga e mantém uma entrada por dia", () => {
    const d = {} as StoredData;
    expect(setDayPhoto(d, "2026-12-03", "a")).toBeNull();
    expect(setDayPhoto(d, "2026-12-03", "b")).toBe("a");
    expect(d.day_photos).toHaveLength(1);
    expect(d.day_photos?.[0]?.v).toBe("b");
  });

  it("remover a foto mantém a legenda; sem legenda, o dia some", () => {
    const d = {} as StoredData;
    setDayPhoto(d, "2026-12-03", "a");
    setDayCaption(d, "2026-12-03", "  mudança!!!  ");
    expect(clearDayPhoto(d, "2026-12-03")).toBe("a");
    expect(d.day_photos).toEqual([
      expect.objectContaining({ id: "2026-12-03", v: null, caption: "mudança!!!" }),
    ]);
    setDayCaption(d, "2026-12-03", "");
    expect(d.day_photos).toEqual([]);
  });

  it("legenda sem foto cria o dia; legenda vazia em dia novo não cria nada", () => {
    const d = {} as StoredData;
    setDayCaption(d, "2026-12-31", "happy new year!");
    setDayCaption(d, "2026-12-30", "   ");
    expect(d.day_photos?.map((p) => p.id)).toEqual(["2026-12-31"]);
  });
});
