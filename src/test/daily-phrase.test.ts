import { describe, expect, it } from "vitest";

import { PHRASE_COUNT, phraseOfToday } from "@/lib/phrases";

// A frase muda uma vez por dia e vem da lista de 80 frases que a Mariana enviou.
describe("Frase do dia", () => {
  it("usa as 80 frases enviadas", () => {
    expect(PHRASE_COUNT).toBe(80);
  });

  it("mantém a mesma frase o dia inteiro e troca quando vira o dia", () => {
    const morning = new Date(2026, 9, 18, 8, 30);
    const night = new Date(2026, 9, 18, 23, 59);
    const nextDay = new Date(2026, 9, 19, 0, 1);

    expect(phraseOfToday(night)).toBe(phraseOfToday(morning));
    expect(phraseOfToday(nextDay)).not.toBe(phraseOfToday(morning));
  });

  it("mostra uma frase que está na lista enviada", () => {
    expect(phraseOfToday(new Date(2026, 9, 18, 14, 26))).toContain(
      "Você não precisa transformar todas as suas dores em lições imediatamente.",
    );
  });
});
