import { describe, expect, it } from "vitest";
import { applyInbox, planInbox, undoInbox, type InboxContext } from "@/lib/inbox";
import type { StoredData } from "@/lib/store";

const today = "2026-12-26"; // sábado
const areas = [
  { id: "saude", label: "Saúde" },
  { id: "carreira", label: "Carreira e estudos" },
  { id: "financas", label: "Finanças" },
];
const list = (id: string, title: string, group?: "lembretes") => ({
  id,
  title,
  kind: "reset" as const,
  ...(group ? { group } : {}),
  items: [],
  created_at: "",
});
const ctx: InboxContext = {
  today,
  areas,
  lists: [list("l1", "Assinaturas", "lembretes"), list("l2", "Mercado"), list("l3", "Casa")],
};
const plan = (t: string, c = ctx) => planInbox(t, c)!;

describe("caixa de entrada: para onde vai cada frase", () => {
  it("palavras de lembrete vão para a primeira lista de lembretes", () => {
    expect(plan("pagar a luz")).toMatchObject({
      title: "Pagar a luz",
      dest: { kind: "lembrete", listId: "l1", listTitle: "Assinaturas" },
    });
    expect(plan("algo sem palavra-chave").dest.kind).toBe("lembrete");
  });

  it("com data ou horário vai para a agenda naquele dia", () => {
    expect(plan("pagar a luz sexta")).toMatchObject({
      title: "Pagar a luz",
      dest: { kind: "agenda", date: "2027-01-01", time: null, area: "financas" },
    });
    expect(plan("dentista amanhã às 15h")).toMatchObject({
      title: "Dentista",
      dest: { kind: "agenda", date: "2026-12-27", time: "15:00", area: "saude" },
    });
    expect(plan("ligar para a vó às 19:30").dest).toMatchObject({ date: today, time: "19:30" });
    expect(plan("na segunda pagar o aluguel")).toMatchObject({
      title: "Pagar o aluguel",
      dest: { date: "2026-12-28" },
    });
    expect(plan("reunião dia 10").dest).toMatchObject({ date: "2027-01-10" });
    expect(plan("prova 15/01").dest).toMatchObject({ date: "2027-01-15" });
    expect(plan("comprar 2 pães").dest.kind).toBe("lista");
  });

  it("estudar, treinar… viram tarefa de hoje, na área certa", () => {
    expect(plan("estudar farmacologia")).toMatchObject({
      title: "Estudar farmacologia",
      dest: { kind: "agenda", date: today, time: null, area: "carreira" },
    });
    expect(plan("treinar perna").dest).toMatchObject({ area: "saude" });
  });

  it("ler vai para Leituras sem o verbo", () => {
    expect(plan("ler Duna")).toMatchObject({ title: "Duna", dest: { kind: "leitura" } });
    expect(plan("ler o livro Torto Arado").title).toBe("Torto Arado");
  });

  it("comprar vai para a lista de compras (ou cria uma)", () => {
    expect(plan("comprar leite")).toMatchObject({
      title: "Leite",
      dest: { kind: "lista", listId: "l2" },
    });
    expect(plan("comprar leite", { ...ctx, lists: [] }).dest).toMatchObject({
      listId: null,
      listTitle: "Compras",
    });
  });

  it("#nome escolhe a lista", () => {
    expect(plan("#casa trocar a lâmpada")).toMatchObject({
      title: "Trocar a lâmpada",
      dest: { kind: "lista", listId: "l3" },
    });
    expect(plan("renovar o Kindle #assinaturas").dest).toMatchObject({
      kind: "lembrete",
      listId: "l1",
    });
  });
});

describe("caixa de entrada: gravar e desfazer", () => {
  it("cria a lista quando falta e desfazer apaga tudo o que foi criado", () => {
    const d = {} as StoredData;
    const r = applyInbox(d, plan("pagar a luz", { ...ctx, lists: [] }));
    expect(d.checklists?.[0]).toMatchObject({ title: "Lembretes", group: "lembretes" });
    expect(d.checklists?.[0]?.items[0]?.text).toBe("Pagar a luz");
    undoInbox(d, r);
    expect(d.checklists).toEqual([]);
  });

  it("agenda e leituras também desfazem", () => {
    const d = {} as StoredData;
    const a = applyInbox(d, plan("dentista amanhã às 15h"));
    const b = applyInbox(d, plan("ler Duna"));
    expect(d.planner_items?.[0]).toMatchObject({
      title: "Dentista",
      date: "2026-12-27",
      time: "15:00",
    });
    expect(d.book_tbr?.[0]?.title).toBe("Duna");
    undoInbox(d, a);
    undoInbox(d, b);
    expect(d.planner_items).toEqual([]);
    expect(d.book_tbr).toEqual([]);
  });
});
