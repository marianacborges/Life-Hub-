import { describe, expect, it } from "vitest";
import exemplo from "./fixtures/chines-resumo.json";
import {
  atualizadoEm,
  palavraDoDia,
  parseResumo,
  safeUrl,
  tituloProximo,
  vistaDoDia,
} from "@/lib/chines";

const base = () => JSON.parse(JSON.stringify(exemplo)) as Record<string, unknown>;

describe("resumo do estudo de chinês", () => {
  it("lê o exemplo do app de estudo", () => {
    const r = parseResumo(exemplo)!;
    expect(r.proximo?.licao?.titulo).toBe("你叫什么名字");
    expect(r.usar.livro).toMatchObject({ tipo: "caderno", paginaPdf: 17, paginaImpressa: null });
    expect(r.usar.links).toHaveLength(1);
    expect(r.palavras[0]).toEqual({ zh: "叫", pinyin: "jiào", pt: "chamar-se" });
    expect(tituloProximo(r.proximo).linha).toBe(
      "HSK 1 · Lição 3 · Passo 3 de 6 · Memória e audição",
    );
  });

  it("resumo de hoje usa novasHoje e mostra o hábito e o que foi feito", () => {
    const v = vistaDoDia(parseResumo(exemplo)!, "2026-12-26");
    expect(v).toMatchObject({ deHoje: true, revisarHoje: 1, novasHoje: 10 });
    expect(v.habito.map((h) => h.feito)).toEqual([true, false]);
    expect(v.feitoHoje).toHaveLength(1);
  });

  it("resumo de ontem: soma revisões até hoje, novas = menor entre por dia e esperando, hábito desmarcado", () => {
    const r = base();
    (r["flashcards"] as Record<string, unknown>)["novasEsperando"] = 4;
    const v = vistaDoDia(parseResumo(r)!, "2026-12-27");
    expect(v).toMatchObject({ deHoje: false, revisarHoje: 2, novasHoje: 4 });
    expect(v.habito.every((h) => !h.feito)).toBe(true);
    expect(v.feitoHoje).toEqual([]);
  });

  it("resumo de vários dias atrás soma todas as revisões vencidas", () => {
    const v = vistaDoDia(parseResumo(exemplo)!, "2027-01-10");
    expect(v).toMatchObject({ revisarHoje: 3, novasHoje: 10 });
  });

  it("cada tipo de próximo passo", () => {
    const tipo = (t: string, extra: Record<string, unknown> = {}) => {
      const r = base();
      r["proximo"] = { tipo: t, licao: null, passo: null, prova: null, ...extra };
      return tituloProximo(parseResumo(r)!.proximo);
    };
    expect(tipo("pinyin").linha).toMatch(/pinyin/);
    expect(tipo("prova", { prova: { nivel: 1, numero: 2 } }).linha).toBe(
      "Prova simulada · HSK 1 · nº 2",
    );
    expect(tipo("fim", { licao: { titulo: "再见", nivel: 1 } })).toMatchObject({ zh: "再见" });
    expect(tipo("outro").linha).toMatch(/estudo-chines.html/);
  });

  it("campos faltando não quebram e campos novos são ignorados", () => {
    const r = parseResumo({ versao: 1, enviadoEm: "2026-12-26T10:00:00Z", novidade: { x: 1 } })!;
    expect(r).toMatchObject({
      dia: null,
      proximo: null,
      palavras: [],
      usar: { livro: null, links: [] },
    });
    expect(vistaDoDia(r, "2026-12-26")).toMatchObject({ revisarHoje: 0, novasHoje: 0 });
    expect(parseResumo({ enviadoEm: "2026-12-26" })).toBeNull();
    expect(parseResumo("texto")).toBeNull();
  });

  it("só aceita links https", () => {
    const r = base();
    (r["usar"] as Record<string, unknown>)["links"] = [
      { nome: "ok", url: "https://exemplo.com/a" },
      { nome: "http", url: "http://exemplo.com" },
      { nome: "js", url: "javascript:alert(1)" },
      { nome: "lixo", url: "não é link" },
    ];
    expect(parseResumo(r)!.usar.links.map((l) => l.nome)).toEqual(["ok"]);
    expect(safeUrl("data:text/html,oi")).toBeNull();
  });

  it("mostra de quando é a informação", () => {
    const agora = new Date(2026, 11, 27, 9, 0);
    expect(atualizadoEm(new Date(2026, 11, 26, 22, 10).toISOString(), agora)).toBe(
      "Atualizado ontem, 22:10",
    );
    expect(atualizadoEm(new Date(2026, 11, 27, 8, 5).toISOString(), agora)).toBe(
      "Atualizado hoje, 08:05",
    );
    expect(atualizadoEm(new Date(2026, 11, 20, 8, 0).toISOString(), agora)).toBe(
      "Atualizado em 20/12, 08:00",
    );
  });

  it("palavra do dia: fixa no dia, vem da lição e falta sem palavras", () => {
    const r = parseResumo(exemplo)!;
    const w = palavraDoDia(r, "2026-12-26");
    expect(r.palavras).toContainEqual(w);
    expect(palavraDoDia(r, "2026-12-26")).toEqual(w);
    expect(palavraDoDia({ ...r, palavras: [] }, "2026-12-26")).toBeNull();
  });
});
