import { queryOptions } from "@tanstack/react-query";
import { queryClient } from "./query-client";
import { newId, nowISO, readData, writeData, type StoredData } from "./store";

/**
 * Tracker de leituras (só livros). Livros e TBR são listas com `id`, para a sincronização
 * juntar item a item; gêneros próprios e metas ficam em `book_settings`.
 * As contas do Dashboard ficam aqui, puras, para serem testadas.
 */

export type BookFormat = "fisico" | "ebook" | "audiobook";
export type BookStatus = "quero" | "lendo" | "concluido" | "abandonado";
export type BookOrigin = "comprado" | "emprestado" | "biblioteca" | "presente" | "outro";
export type TbrPriority = "alta" | "media" | "baixa";

export interface Book {
  id: string;
  title: string;
  author: string;
  genre: string;
  format: BookFormat;
  status: BookStatus;
  /** 0,5 a 5 em passos de meia estrela; null = sem avaliação. */
  rating: number | null;
  pages: number | null;
  start: string | null; // AAAA-MM-DD
  end: string | null; // AAAA-MM-DD
  favorite: boolean;
  origin: BookOrigin;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface TbrItem {
  id: string;
  title: string;
  author: string;
  genre: string;
  priority: TbrPriority;
  read: boolean;
  created_at: string;
}

export interface BookSettings {
  /** Gêneros criados pela pessoa (além dos iniciais). */
  genres: string[];
  goal_books: number;
  goal_pages: number;
  /** Aparência da aba: papel claro (padrão) ou escuro. */
  dark: boolean;
}

export const DEFAULT_GENRES = [
  "Romance",
  "Fantasia",
  "Ficção científica",
  "Suspense",
  "Não-ficção",
  "Biografia",
  "Clássico",
  "Poesia",
  "Outros",
];
export const DEFAULT_BOOK_SETTINGS: BookSettings = {
  genres: [],
  goal_books: 12,
  goal_pages: 3000,
  dark: false,
};

export const FORMATS: { id: BookFormat; label: string }[] = [
  { id: "fisico", label: "Físico" },
  { id: "ebook", label: "Ebook" },
  { id: "audiobook", label: "Audiobook" },
];
export const STATUSES: { id: BookStatus; label: string }[] = [
  { id: "quero", label: "Quero ler" },
  { id: "lendo", label: "Lendo" },
  { id: "concluido", label: "Concluído" },
  { id: "abandonado", label: "Abandonado" },
];
export const ORIGINS: { id: BookOrigin; label: string }[] = [
  { id: "comprado", label: "Comprado" },
  { id: "emprestado", label: "Emprestado" },
  { id: "biblioteca", label: "Biblioteca" },
  { id: "presente", label: "Presente" },
  { id: "outro", label: "Outro" },
];
export const PRIORITIES: { id: TbrPriority; label: string; rank: number }[] = [
  { id: "alta", label: "Alta", rank: 0 },
  { id: "media", label: "Média", rank: 1 },
  { id: "baixa", label: "Baixa", rank: 2 },
];
export const MONTHS_SHORT = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
];

export const labelOf = <T extends string>(list: { id: T; label: string }[], id: T) =>
  list.find((x) => x.id === id)?.label ?? id;

/** Gêneros na ordem: iniciais e depois os criados, sem repetir (ignorando maiúsculas). */
export function allGenres(settings: BookSettings, books: { genre: string }[] = []): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const g of [...DEFAULT_GENRES, ...settings.genres, ...books.map((b) => b.genre)]) {
    const t = g.trim();
    if (t && !seen.has(t.toLocaleLowerCase("pt-BR"))) {
      seen.add(t.toLocaleLowerCase("pt-BR"));
      out.push(t);
    }
  }
  return out;
}

/* ------------------------------ cálculos ------------------------------ */

const DAY = 86_400_000;
const utc = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));

/** Dias de leitura = término − início, em dias. Vazio (null) se faltar alguma data ou se o término vier antes. */
export function readingDays(b: Pick<Book, "start" | "end">): number | null {
  if (!b.start || !b.end) return null;
  const d = Math.round((utc(b.end) - utc(b.start)) / DAY);
  return d < 0 ? null : d;
}

/** Concluído no ano: status Concluído e data de término no ano. */
export const finishedIn = (b: Book, year: number) =>
  b.status === "concluido" && !!b.end && b.end.startsWith(`${year}-`);

/** Ano ao qual um livro "pertence" para filtros e para os contadores de Lendo/Abandonado. */
export function bookYear(b: Pick<Book, "start" | "end">, currentYear: number): number {
  const d = b.end ?? b.start;
  return d ? +d.slice(0, 4) : currentYear;
}

export interface YearStats {
  finished: number;
  pages: number;
  avgRating: number | null;
  fiveStars: number;
  reading: number;
  dnf: number;
  avgDays: number | null;
  longest: { title: string; pages: number } | null;
  perMonth: { books: number; pages: number }[];
  byGenre: { label: string; value: number }[];
  byFormat: { label: string; value: number }[];
  byRating: { label: string; value: number }[];
  goalBooks: { goal: number; done: number; percent: number; left: number };
  goalPages: { goal: number; done: number; percent: number; left: number };
}

const goal = (goal: number, done: number) => ({
  goal,
  done,
  percent: goal > 0 ? Math.min(100, Math.round((done / goal) * 100)) : 0,
  left: Math.max(0, goal - done),
});

/** Todos os números do Dashboard para um ano. */
export function yearStats(
  books: Book[],
  year: number,
  settings: BookSettings,
  currentYear: number,
): YearStats {
  const done = books.filter((b) => finishedIn(b, year));
  const pages = done.reduce((s, b) => s + (b.pages ?? 0), 0);
  const rated = done.filter((b) => b.rating !== null);
  const days = done.map(readingDays).filter((d): d is number => d !== null);
  const longest = done
    .filter((b) => (b.pages ?? 0) > 0)
    .reduce<Book | null>((m, b) => (!m || (b.pages ?? 0) > (m.pages ?? 0) ? b : m), null);
  const perMonth = Array.from({ length: 12 }, () => ({ books: 0, pages: 0 }));
  for (const b of done) {
    const m = +b.end!.slice(5, 7) - 1;
    perMonth[m]!.books++;
    perMonth[m]!.pages += b.pages ?? 0;
  }
  const count = (keyOf: (b: Book) => string, order: string[]) => {
    const map = new Map<string, number>();
    for (const b of done) map.set(keyOf(b), (map.get(keyOf(b)) ?? 0) + 1);
    return order.filter((k) => map.has(k)).map((k) => ({ label: k, value: map.get(k)! }));
  };
  // Avaliações agrupadas por estrela inteira: "4" junta 4 e 4,5.
  const byRating = [1, 2, 3, 4, 5].map((s) => ({
    label: s === 5 ? "5" : `${s}–${s},5`,
    value: rated.filter((b) => Math.min(5, Math.max(1, Math.floor(b.rating!))) === s).length,
  }));
  return {
    finished: done.length,
    pages,
    avgRating: rated.length ? rated.reduce((s, b) => s + b.rating!, 0) / rated.length : null,
    fiveStars: done.filter((b) => b.rating === 5).length,
    reading: books.filter((b) => b.status === "lendo" && bookYear(b, currentYear) === year).length,
    dnf: books.filter((b) => b.status === "abandonado" && bookYear(b, currentYear) === year).length,
    avgDays: days.length ? days.reduce((s, d) => s + d, 0) / days.length : null,
    longest: longest ? { title: longest.title, pages: longest.pages ?? 0 } : null,
    perMonth,
    byGenre: count((b) => b.genre || "Outros", allGenres(settings, done)).sort(
      (a, b) => b.value - a.value,
    ),
    byFormat: count(
      (b) => labelOf(FORMATS, b.format),
      FORMATS.map((f) => f.label),
    ),
    byRating,
    goalBooks: goal(settings.goal_books, done.length),
    goalPages: goal(settings.goal_pages, pages),
  };
}

/** Anos para o seletor: o atual e todos que aparecem nas datas, do mais novo ao mais antigo. */
export function yearsOf(books: Book[], currentYear: number): number[] {
  const set = new Set<number>([currentYear]);
  for (const b of books) for (const d of [b.start, b.end]) if (d) set.add(+d.slice(0, 4));
  return [...set].sort((a, b) => b - a);
}

/** Arredonda para a meia estrela mais próxima (0,5 a 5). */
export const halfStar = (n: number) => Math.min(5, Math.max(0.5, Math.round(n * 2) / 2));

export const fmtNumber = (n: number, digits = 0) =>
  n.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits });

/* ------------------------------ gravação ------------------------------ */

export function booksQueryOptions() {
  return queryOptions({ queryKey: ["books"], queryFn: async () => readData().books ?? [] });
}
export function tbrQueryOptions() {
  return queryOptions({ queryKey: ["book-tbr"], queryFn: async () => readData().book_tbr ?? [] });
}
export function bookSettingsQueryOptions() {
  return queryOptions({
    queryKey: ["book-settings"],
    queryFn: async (): Promise<BookSettings> => ({
      ...DEFAULT_BOOK_SETTINGS,
      ...readData().book_settings,
    }),
  });
}

async function run<T>(keys: string[], fn: (d: StoredData) => T): Promise<T> {
  let thrown: unknown;
  let out: T | undefined;
  writeData((d) => {
    try {
      out = fn(d);
    } catch (e) {
      thrown = e;
    }
  });
  if (thrown) throw thrown;
  await Promise.all(keys.map((k) => queryClient.invalidateQueries({ queryKey: [k] })));
  return out as T;
}

const isDate = (v: string | null) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v);

export type BookInput = Omit<Book, "id" | "created_at" | "updated_at"> & {
  id?: string | undefined;
};

export function cleanBook(input: BookInput): Omit<Book, "id" | "created_at" | "updated_at"> {
  const title = input.title.trim().slice(0, 200);
  if (!title) throw new Error("O título é obrigatório.");
  if (!isDate(input.start) || !isDate(input.end)) throw new Error("Data inválida.");
  if (input.start && input.end && input.end < input.start)
    throw new Error("A data de término não pode ser antes da data de início.");
  const pages = input.pages === null || Number.isNaN(input.pages) ? null : Math.round(input.pages);
  if (pages !== null && (pages < 1 || pages > 100_000))
    throw new Error("Número de páginas inválido.");
  return {
    title,
    author: input.author.trim().slice(0, 200),
    genre: input.genre.trim().slice(0, 60) || "Outros",
    format: input.format,
    status: input.status,
    rating: input.rating === null ? null : halfStar(input.rating),
    pages,
    start: input.start || null,
    end: input.end || null,
    favorite: !!input.favorite,
    origin: input.origin,
    notes: input.notes.slice(0, 5000),
  };
}

export const saveBook = (input: BookInput) =>
  run(["books"], (d) => {
    const value = cleanBook(input);
    d.books ??= [];
    const existing = input.id ? d.books.find((b) => b.id === input.id) : undefined;
    if (existing) {
      Object.assign(existing, value, { updated_at: nowISO() });
      return existing.id;
    }
    const id = newId();
    d.books.push({ id, ...value, created_at: nowISO(), updated_at: nowISO() });
    return id;
  });

export const deleteBook = (id: string) =>
  run(["books"], (d) => {
    d.books = (d.books ?? []).filter((b) => b.id !== id);
  });

export const toggleFavorite = (id: string) =>
  run(["books"], (d) => {
    const b = d.books?.find((x) => x.id === id);
    if (b) Object.assign(b, { favorite: !b.favorite, updated_at: nowISO() });
  });

export const saveBookSettings = (patch: Partial<BookSettings>) =>
  run(["book-settings"], (d) => {
    const next = { ...DEFAULT_BOOK_SETTINGS, ...d.book_settings, ...patch };
    next.goal_books = Math.max(0, Math.min(10_000, Math.round(next.goal_books || 0)));
    next.goal_pages = Math.max(0, Math.min(10_000_000, Math.round(next.goal_pages || 0)));
    d.book_settings = next;
  });

/** Cria um gênero próprio (se ainda não existir) e devolve o nome como ficou salvo. */
export const addGenre = (name: string) =>
  run(["book-settings"], (d) => {
    const t = name.trim().slice(0, 60);
    if (!t) throw new Error("Escreva o nome do gênero.");
    const s = { ...DEFAULT_BOOK_SETTINGS, ...d.book_settings };
    const found = allGenres(s).find(
      (g) => g.toLocaleLowerCase("pt-BR") === t.toLocaleLowerCase("pt-BR"),
    );
    if (found) return found;
    d.book_settings = { ...s, genres: [...s.genres, t] };
    return t;
  });

export type TbrInput = Omit<TbrItem, "id" | "created_at" | "read"> & {
  id?: string | undefined;
  read?: boolean;
};

export const saveTbr = (input: TbrInput) =>
  run(["book-tbr"], (d) => {
    const title = input.title.trim().slice(0, 200);
    if (!title) throw new Error("O título é obrigatório.");
    d.book_tbr ??= [];
    const value = {
      title,
      author: input.author.trim().slice(0, 200),
      genre: input.genre.trim() || "Outros",
      priority: input.priority,
    };
    const existing = input.id ? d.book_tbr.find((t) => t.id === input.id) : undefined;
    if (existing) {
      Object.assign(existing, value);
      return existing.id;
    }
    const id = newId();
    d.book_tbr.push({ id, ...value, read: !!input.read, created_at: nowISO() });
    return id;
  });

export const toggleTbrRead = (id: string) =>
  run(["book-tbr"], (d) => {
    const t = d.book_tbr?.find((x) => x.id === id);
    if (t) t.read = !t.read;
  });

export const deleteTbr = (id: string) =>
  run(["book-tbr"], (d) => {
    d.book_tbr = (d.book_tbr ?? []).filter((t) => t.id !== id);
  });

/** Move da TBR para Leituras com status Quero ler ou Lendo (Lendo começa hoje). */
export const moveTbrToBooks = (id: string, status: "quero" | "lendo", today: string) =>
  run(["book-tbr", "books"], (d) => {
    const t = d.book_tbr?.find((x) => x.id === id);
    if (!t) throw new Error("Livro não encontrado na TBR.");
    d.books ??= [];
    const bookId = newId();
    d.books.push({
      id: bookId,
      title: t.title,
      author: t.author,
      genre: t.genre,
      format: "fisico",
      status,
      rating: null,
      pages: null,
      start: status === "lendo" ? today : null,
      end: null,
      favorite: false,
      origin: "comprado",
      notes: "",
      created_at: nowISO(),
      updated_at: nowISO(),
    });
    d.book_tbr = (d.book_tbr ?? []).filter((x) => x.id !== id);
    return bookId;
  });

/** Ordem da TBR: prioridade (Alta → Baixa), depois não lidos antes, depois título. */
export function sortTbr(items: TbrItem[]): TbrItem[] {
  const rank = (p: TbrPriority) => PRIORITIES.find((x) => x.id === p)?.rank ?? 9;
  return [...items].sort(
    (a, b) =>
      rank(a.priority) - rank(b.priority) ||
      Number(a.read) - Number(b.read) ||
      a.title.localeCompare(b.title, "pt-BR"),
  );
}
