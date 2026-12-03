import { queryOptions } from "@tanstack/react-query";
import { newId, nowISO, readData, writeData, type StoredData } from "./store";
import { queryClient } from "./query-client";

export const WISH_CATEGORIES = [
  { id: "livros", label: "Livros" },
  { id: "filmes", label: "Filmes e séries" },
  { id: "lugares", label: "Lugares" },
  { id: "compras", label: "Compras" },
  { id: "experiencias", label: "Experiências" },
  { id: "outros", label: "Outros" },
] as const;
export type WishCategory = (typeof WISH_CATEGORIES)[number]["id"];

export interface Wish {
  id: string;
  title: string;
  category: WishCategory;
  note: string;
  done: boolean;
  done_at: string | null;
  created_at: string;
}

export function addWishTo(
  d: StoredData,
  input: { title: string; category: WishCategory; note?: string },
): string {
  const title = input.title.trim();
  if (!title) throw new Error("Escreva o que você deseja.");
  if (!WISH_CATEGORIES.some((c) => c.id === input.category))
    throw new Error("Escolha uma categoria.");
  const id = newId();
  (d.wishes ??= []).unshift({
    id,
    title,
    category: input.category,
    note: (input.note ?? "").trim(),
    done: false,
    done_at: null,
    created_at: nowISO(),
  });
  return id;
}
export function toggleWishIn(d: StoredData, id: string): boolean {
  const w = (d.wishes ?? []).find((x) => x.id === id);
  if (!w) return false;
  w.done = !w.done;
  w.done_at = w.done ? nowISO() : null;
  return w.done;
}
export function removeWishFrom(d: StoredData, id: string): void {
  d.wishes = (d.wishes ?? []).filter((x) => x.id !== id);
}

export function wishesQueryOptions() {
  return queryOptions({ queryKey: ["wishes"], queryFn: async () => readData().wishes ?? [] });
}

async function run<T>(fn: (d: StoredData) => T): Promise<T> {
  let out: T | undefined;
  let thrown: unknown;
  writeData((d) => {
    try {
      out = fn(d);
    } catch (e) {
      thrown = e;
    }
  });
  if (thrown) throw thrown;
  await queryClient.invalidateQueries({ queryKey: ["wishes"] });
  return out as T;
}
export const addWish = (input: Parameters<typeof addWishTo>[1]) => run((d) => addWishTo(d, input));
export const toggleWish = (id: string) => run((d) => toggleWishIn(d, id));
export const deleteWish = (id: string) => run((d) => removeWishFrom(d, id));
