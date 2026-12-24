import { describe, expect, it } from "vitest";
import { DEFAULT_MINI, MINI_BLOCKS, miniWithDefaults, moveMiniBlock } from "@/lib/mini";

describe("configurações do Mini Painel", () => {
  it("sem nada salvo usa o padrão: Hoje, Lembretes e lista favorita ligados", () => {
    const s = miniWithDefaults(undefined);
    expect(s).toEqual(DEFAULT_MINI);
    expect(s.blocks.filter((b) => b.on).map((b) => b.id)).toEqual([
      "hoje",
      "lembretes",
      "favorita",
    ]);
  });

  it("mantém a ordem salva, completa blocos novos e ignora os que não existem", () => {
    const s = miniWithDefaults({
      blocks: [
        { id: "metas", on: true },
        // @ts-expect-error bloco que não existe mais
        { id: "antigo", on: true },
        { id: "hoje", on: false },
        { id: "metas", on: false },
      ],
      text: "g",
    });
    expect(s.blocks[0]).toEqual({ id: "metas", on: true });
    expect(s.blocks[1]).toEqual({ id: "hoje", on: false });
    expect(s.blocks).toHaveLength(MINI_BLOCKS.length);
    expect(s.text).toBe("g");
    expect(s.width).toBe("media");
  });

  it("move um bloco sem passar das pontas", () => {
    const s = miniWithDefaults(undefined);
    const up = moveMiniBlock(s, "lembretes", -1);
    expect(up.blocks.slice(0, 2).map((b) => b.id)).toEqual(["lembretes", "hoje"]);
    expect(moveMiniBlock(up, "lembretes", -1)).toBe(up);
  });
});
