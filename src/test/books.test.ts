import { beforeEach, describe, expect, it } from "vitest";
import { readData } from "@/lib/store";
import {
  DEFAULT_BOOK_SETTINGS,
  addGenre,
  allGenres,
  deleteBook,
  halfStar,
  moveTbrToBooks,
  readingDays,
  saveBook,
  saveTbr,
  sortTbr,
  yearStats,
  yearsOf,
  type BookInput,
} from "@/lib/books";
import { SAMPLE_BOOKS } from "./fixtures/books-sample";

beforeEach(() => localStorage.clear());

describe("dias de leitura", () => {
  it("término menos início; vazio sem uma das datas ou com término antes", () => {
    expect(readingDays({ start: "2026-01-03", end: "2026-01-20" })).toBe(17);
    expect(readingDays({ start: "2026-03-01", end: "2026-04-10" })).toBe(40); // atravessa o mês
    expect(readingDays({ start: "2026-02-28", end: "2026-03-01" })).toBe(1);
    expect(readingDays({ start: "2026-05-02", end: "2026-05-02" })).toBe(0);
    expect(readingDays({ start: null, end: "2026-04-28" })).toBeNull();
    expect(readingDays({ start: "2026-04-28", end: null })).toBeNull();
    expect(readingDays({ start: "2026-04-28", end: "2026-04-01" })).toBeNull();
  });
});

describe("dashboard com os livros de exemplo", () => {
  const s = yearStats(SAMPLE_BOOKS, 2026, DEFAULT_BOOK_SETTINGS, 2026);
  it("conta só os concluídos com término no ano", () => {
    expect(s.finished).toBe(5); // Hobbit, Torto Arado, Duna, Sapiens, A Hora da Estrela (1984 é de 2025)
  });
  it("soma as páginas dos concluídos no ano", () => {
    expect(s.pages).toBe(310 + 264 + 680 + 464 + 88); // 1806
  });
  it("média de avaliação só com os concluídos avaliados", () => {
    expect(s.avgRating).toBe((5 + 4.5 + 4 + 3.5) / 4); // 4,25 (A Hora da Estrela não tem nota)
    expect(s.fiveStars).toBe(1);
  });
  it("média de dias ignora quem não tem as duas datas", () => {
    expect(s.avgDays).toBe((17 + 14 + 40 + 2) / 4); // 18,25 (Sapiens não tem início)
  });
  it("lendo agora, abandonados e livro mais longo", () => {
    expect(s.reading).toBe(1);
    expect(s.dnf).toBe(1);
    expect(s.longest).toEqual({ title: "Duna", pages: 680 });
  });
  it("por mês, gênero, formato e avaliação", () => {
    expect(s.perMonth.map((m) => m.books)).toEqual([1, 1, 0, 2, 1, 0, 0, 0, 0, 0, 0, 0]);
    expect(s.perMonth[3]!.pages).toBe(680 + 464);
    expect(s.byFormat).toEqual([
      { label: "Físico", value: 3 },
      { label: "Ebook", value: 1 },
      { label: "Audiobook", value: 1 },
    ]);
    expect(s.byGenre.reduce((t, g) => t + g.value, 0)).toBe(5);
    expect(s.byRating.map((r) => r.value)).toEqual([0, 0, 1, 2, 1]); // 3,5 | 4 e 4,5 | 5
  });
  it("metas: porcentagem e quanto falta", () => {
    expect(s.goalBooks).toEqual({ goal: 12, done: 5, percent: 42, left: 7 });
    expect(s.goalPages).toEqual({ goal: 3000, done: 1806, percent: 60, left: 1194 });
  });
  it("outro ano e ano sem dados", () => {
    const y25 = yearStats(SAMPLE_BOOKS, 2025, DEFAULT_BOOK_SETTINGS, 2026);
    expect([y25.finished, y25.pages, y25.avgRating, y25.reading]).toEqual([1, 336, 5, 0]);
    const y24 = yearStats(SAMPLE_BOOKS, 2024, DEFAULT_BOOK_SETTINGS, 2026);
    expect([y24.finished, y24.pages, y24.avgRating, y24.avgDays, y24.longest]).toEqual([
      0,
      0,
      null,
      null,
      null,
    ]);
    expect(yearsOf(SAMPLE_BOOKS, 2026)).toEqual([2026, 2025]);
  });
});

describe("gravação", () => {
  const base: BookInput = {
    title: " Duna ",
    author: "Frank Herbert",
    genre: "Ficção científica",
    format: "fisico",
    status: "lendo",
    rating: 4.3,
    pages: 680,
    start: "2026-03-01",
    end: null,
    favorite: false,
    origin: "comprado",
    notes: "linha 1\nlinha 2",
  };
  it("salva, arredonda a avaliação para meia estrela, edita e exclui", async () => {
    const id = await saveBook(base);
    expect(readData().books?.[0]).toMatchObject({
      title: "Duna",
      rating: 4.5,
      notes: "linha 1\nlinha 2",
    });
    await saveBook({ ...base, id, status: "concluido", end: "2026-04-10" });
    expect(readData().books).toHaveLength(1);
    expect(readData().books?.[0]?.status).toBe("concluido");
    await deleteBook(id);
    expect(readData().books).toHaveLength(0);
    expect(halfStar(0.2)).toBe(0.5);
  });
  it("recusa sem título, término antes do início e páginas inválidas", async () => {
    await expect(saveBook({ ...base, title: "  " })).rejects.toThrow();
    await expect(saveBook({ ...base, end: "2026-02-01" })).rejects.toThrow();
    await expect(saveBook({ ...base, pages: 0 })).rejects.toThrow();
  });
  it("gênero próprio entra na lista sem repetir", async () => {
    expect(await addGenre("Fantasia")).toBe("Fantasia");
    expect(await addGenre(" Mangá ")).toBe("Mangá");
    expect(await addGenre("mangá")).toBe("Mangá");
    const s = { ...DEFAULT_BOOK_SETTINGS, ...readData().book_settings };
    expect(allGenres(s).filter((g) => g === "Mangá")).toHaveLength(1);
  });
  it("TBR: ordena por prioridade e move para Leituras com título, autor e gênero", async () => {
    const id = await saveTbr({
      title: "Circe",
      author: "Madeline Miller",
      genre: "Fantasia",
      priority: "baixa",
    });
    await saveTbr({ title: "Pachinko", author: "Min Jin Lee", genre: "Romance", priority: "alta" });
    expect(sortTbr(readData().book_tbr!).map((t) => t.title)).toEqual(["Pachinko", "Circe"]);
    await moveTbrToBooks(id, "lendo", "2026-12-04");
    expect(readData().book_tbr?.map((t) => t.title)).toEqual(["Pachinko"]);
    expect(readData().books?.[0]).toMatchObject({
      title: "Circe",
      author: "Madeline Miller",
      genre: "Fantasia",
      status: "lendo",
      start: "2026-12-04",
    });
  });
});
