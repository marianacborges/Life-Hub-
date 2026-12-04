import { useEffect, useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Star, StarHalf } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { todayISO } from "@/lib/dates";
import {
  FORMATS,
  ORIGINS,
  STATUSES,
  addGenre,
  allGenres,
  bookSettingsQueryOptions,
  booksQueryOptions,
  fmtNumber,
  readingDays,
  saveBook,
  type Book,
  type BookInput,
} from "@/lib/books";

/** Estrelas de 0,5 a 5 (só leitura). */
export function Stars({ value, size = "size-4" }: { value: number | null; size?: string }) {
  if (value === null) return <span className="rp-muted">—</span>;
  const full = Math.floor(value);
  const half = value - full >= 0.5;
  return (
    <span
      className="inline-flex items-center rp-star"
      role="img"
      aria-label={`${fmtNumber(value, value % 1 ? 1 : 0)} de 5 estrelas`}
    >
      {Array.from({ length: 5 }, (_, i) =>
        i < full ? (
          <Star key={i} aria-hidden className={`${size} fill-current`} />
        ) : i === full && half ? (
          <span key={i} className={`relative inline-block ${size}`} aria-hidden>
            <Star className={`absolute inset-0 ${size} opacity-35`} />
            <StarHalf className={`absolute inset-0 ${size} fill-current`} />
          </span>
        ) : (
          <Star key={i} aria-hidden className={`${size} opacity-35`} />
        ),
      )}
    </span>
  );
}

export const RATING_OPTIONS = Array.from({ length: 10 }, (_, i) => (i + 1) / 2);

export function useReadingDark() {
  const { data } = useQuery(bookSettingsQueryOptions());
  return !!data?.dark;
}

export const emptyBook = (): BookInput => ({
  title: "",
  author: "",
  genre: "Romance",
  format: "fisico",
  status: "lendo",
  rating: null,
  pages: null,
  start: todayISO(),
  end: null,
  favorite: false,
  origin: "comprado",
  notes: "",
});

const NEW_GENRE = "__novo__";

/** Janela de adicionar/editar livro. `book` = null fecha. */
export function BookDialog({ book, onClose }: { book: BookInput | null; onClose: () => void }) {
  const dark = useReadingDark();
  return (
    <Dialog open={!!book} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className={`rp-dialog max-h-[92svh] overflow-y-auto p-5 sm:max-w-2xl ${dark ? "reading-dark" : ""}`}
      >
        <DialogTitle className="rp-title text-2xl">
          {book?.id ? "Editar livro" : "Adicionar livro"}
        </DialogTitle>
        <DialogDescription className="text-sm rp-muted">
          Só o título é obrigatório. Os dias de leitura são calculados sozinhos.
        </DialogDescription>
        {book && <BookForm key={book.id ?? "novo"} initial={book} onDone={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function BookForm({ initial, onDone }: { initial: BookInput; onDone: () => void }) {
  const uid = useId();
  const { data: settings } = useQuery(bookSettingsQueryOptions());
  const { data: books = [] } = useQuery(booksQueryOptions());
  const [f, setF] = useState<BookInput>(initial);
  const [newGenre, setNewGenre] = useState("");
  const [creatingGenre, setCreatingGenre] = useState(false);
  const genres = settings ? allGenres(settings, books) : [];
  const set = <K extends keyof BookInput>(k: K, v: BookInput[K]) => setF((x) => ({ ...x, [k]: v }));
  const days = readingDays({ start: f.start, end: f.end });

  // Concluir ou abandonar sem término: sugere hoje como término.
  useEffect(() => {
    if (
      (f.status === "concluido" || f.status === "abandonado") &&
      !f.end &&
      initial.status !== f.status
    )
      setF((x) => ({ ...x, end: todayISO() }));
  }, [f.status, f.end, initial.status]);

  async function createGenre() {
    try {
      const g = await addGenre(newGenre);
      set("genre", g);
      setNewGenre("");
      setCreatingGenre(false);
      toast.success(`Gênero "${g}" criado.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível criar.");
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await saveBook(f);
      toast.success(f.id ? "Livro atualizado." : "Livro adicionado.");
      onDone();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar.");
    }
  }

  const field = "h-10 w-full px-3 text-sm";
  const lab = "text-sm font-semibold";
  const id = (n: string) => `${uid}-${n}`;
  return (
    <form onSubmit={submit} className="mt-2 grid gap-3 sm:grid-cols-2">
      <div className="grid gap-1 sm:col-span-2">
        <label htmlFor={id("t")} className={lab}>
          Título *
        </label>
        <input
          id={id("t")}
          required
          autoFocus
          maxLength={200}
          value={f.title}
          onChange={(e) => set("title", e.target.value)}
          className={field}
        />
      </div>
      <div className="grid gap-1">
        <label htmlFor={id("a")} className={lab}>
          Autor
        </label>
        <input
          id={id("a")}
          maxLength={200}
          value={f.author}
          onChange={(e) => set("author", e.target.value)}
          className={field}
        />
      </div>
      <div className="grid gap-1">
        <label htmlFor={id("g")} className={lab}>
          Gênero
        </label>
        <select
          id={id("g")}
          value={creatingGenre ? NEW_GENRE : f.genre}
          onChange={(e) =>
            e.target.value === NEW_GENRE
              ? setCreatingGenre(true)
              : (setCreatingGenre(false), set("genre", e.target.value))
          }
          className={field}
        >
          {genres.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
          <option value={NEW_GENRE}>+ Criar gênero…</option>
        </select>
        {creatingGenre && (
          <div className="mt-1 flex gap-2">
            <input
              aria-label="Nome do novo gênero"
              placeholder="Ex.: Mangá"
              maxLength={60}
              value={newGenre}
              onChange={(e) => setNewGenre(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void createGenre();
                }
              }}
              className={field}
            />
            <button type="button" className="rp-btn shrink-0" onClick={() => void createGenre()}>
              Criar
            </button>
          </div>
        )}
      </div>
      <div className="grid gap-1">
        <label htmlFor={id("f")} className={lab}>
          Formato
        </label>
        <select
          id={id("f")}
          value={f.format}
          onChange={(e) => set("format", e.target.value as BookInput["format"])}
          className={field}
        >
          {FORMATS.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-1">
        <label htmlFor={id("s")} className={lab}>
          Status
        </label>
        <select
          id={id("s")}
          value={f.status}
          onChange={(e) => set("status", e.target.value as BookInput["status"])}
          className={field}
        >
          {STATUSES.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-1">
        <label htmlFor={id("r")} className={lab}>
          Avaliação
        </label>
        <div className="flex items-center gap-3">
          <select
            id={id("r")}
            value={f.rating ?? ""}
            onChange={(e) => set("rating", e.target.value === "" ? null : Number(e.target.value))}
            className={field}
          >
            <option value="">Sem avaliação</option>
            {RATING_OPTIONS.map((r) => (
              <option
                key={r}
                value={r}
              >{`${fmtNumber(r, r % 1 ? 1 : 0)} ${r === 1 ? "estrela" : "estrelas"}`}</option>
            ))}
          </select>
          <Stars value={f.rating} />
        </div>
      </div>
      <div className="grid gap-1">
        <label htmlFor={id("p")} className={lab}>
          Páginas
        </label>
        <input
          id={id("p")}
          type="number"
          inputMode="numeric"
          min={1}
          max={100000}
          step={1}
          value={f.pages ?? ""}
          onChange={(e) =>
            set("pages", e.target.value === "" ? null : Math.round(Number(e.target.value)))
          }
          className={field}
        />
      </div>
      <div className="grid gap-1">
        <label htmlFor={id("i")} className={lab}>
          Data de início
        </label>
        <input
          id={id("i")}
          type="date"
          value={f.start ?? ""}
          onChange={(e) => set("start", e.target.value || null)}
          className={field}
        />
      </div>
      <div className="grid gap-1">
        <label htmlFor={id("e")} className={lab}>
          Data de término
        </label>
        <input
          id={id("e")}
          type="date"
          min={f.start ?? undefined}
          value={f.end ?? ""}
          onChange={(e) => set("end", e.target.value || null)}
          className={field}
        />
      </div>
      <div className="grid gap-1">
        <span className={lab}>Dias de leitura</span>
        <p className="flex h-10 items-center text-sm" aria-live="polite">
          {days === null ? (
            <span className="rp-muted">Calculado quando houver início e término</span>
          ) : (
            <b>{days === 1 ? "1 dia" : `${fmtNumber(days)} dias`}</b>
          )}
        </p>
      </div>
      <div className="grid gap-1">
        <label htmlFor={id("o")} className={lab}>
          Origem
        </label>
        <select
          id={id("o")}
          value={f.origin}
          onChange={(e) => set("origin", e.target.value as BookInput["origin"])}
          className={field}
        >
          {ORIGINS.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <label className="flex items-center gap-2 self-end pb-2 text-sm font-semibold">
        <input
          type="checkbox"
          checked={f.favorite}
          onChange={(e) => set("favorite", e.target.checked)}
          className="size-5 accent-[var(--rp-accent)]"
        />
        Favorito
      </label>
      <div className="grid gap-1 sm:col-span-2">
        <label htmlFor={id("n")} className={lab}>
          Notas
        </label>
        <textarea
          id={id("n")}
          rows={4}
          maxLength={5000}
          value={f.notes}
          onChange={(e) => set("notes", e.target.value)}
          className="w-full px-3 py-2 text-sm"
          placeholder="Impressões, citações favoritas…"
        />
      </div>
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <button type="submit" className="rp-btn" disabled={!f.title.trim()}>
          {f.id ? "Salvar" : "Adicionar"}
        </button>
        <button type="button" className="rp-btn-ghost" onClick={onDone}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

export const toInput = (b: Book): BookInput => {
  const { created_at: _c, updated_at: _u, ...rest } = b;
  return rest;
};
