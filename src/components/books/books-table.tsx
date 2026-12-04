import { memo, useDeferredValue, useId, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ArrowUpDown, Pencil, Plus, Search, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useIsMobile } from "@/hooks/use-mobile";
import { formatDateBR } from "@/lib/dates";
import {
  FORMATS,
  ORIGINS,
  STATUSES,
  allGenres,
  bookSettingsQueryOptions,
  bookYear,
  booksQueryOptions,
  deleteBook,
  fmtNumber,
  labelOf,
  readingDays,
  toggleFavorite,
  type Book,
} from "@/lib/books";
import { EmptyState } from "./dashboard";
import { Stars } from "./parts";

type SortKey =
  | "favorite"
  | "title"
  | "author"
  | "genre"
  | "format"
  | "status"
  | "rating"
  | "pages"
  | "start"
  | "end"
  | "days"
  | "origin";
const COLUMNS: { key: SortKey; label: string; num?: boolean }[] = [
  { key: "favorite", label: "Favorito" },
  { key: "title", label: "Título" },
  { key: "author", label: "Autor" },
  { key: "genre", label: "Gênero" },
  { key: "format", label: "Formato" },
  { key: "status", label: "Status" },
  { key: "rating", label: "Avaliação", num: true },
  { key: "pages", label: "Páginas", num: true },
  { key: "start", label: "Início" },
  { key: "end", label: "Término" },
  { key: "days", label: "Dias", num: true },
  { key: "origin", label: "Origem" },
];

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const STATUS_ORDER: Record<Book["status"], number> = {
  lendo: 0,
  quero: 1,
  concluido: 2,
  abandonado: 3,
};

function sortValue(b: Book, k: SortKey): string | number | null {
  switch (k) {
    case "favorite":
      return b.favorite ? 0 : 1;
    case "rating":
      return b.rating;
    case "pages":
      return b.pages;
    case "days":
      return readingDays(b);
    case "status":
      return STATUS_ORDER[b.status];
    case "format":
      return labelOf(FORMATS, b.format);
    case "origin":
      return labelOf(ORIGINS, b.origin);
    case "start":
      return b.start;
    case "end":
      return b.end;
    default:
      return b[k] || null;
  }
}

export function BooksTable({ onAdd, onEdit }: { onAdd: () => void; onEdit: (b: Book) => void }) {
  const uid = useId();
  const { data: books = [] } = useQuery(booksQueryOptions());
  const { data: settings } = useQuery(bookSettingsQueryOptions());
  const mobile = useIsMobile();
  const currentYear = new Date().getFullYear();
  const [q, setQ] = useState("");
  const query = useDeferredValue(q);
  const [year, setYear] = useState("");
  const [status, setStatus] = useState("");
  const [genre, setGenre] = useState("");
  const [format, setFormat] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "end", dir: -1 });

  const years = useMemo(
    () => [...new Set(books.map((b) => bookYear(b, currentYear)))].sort((a, b) => b - a),
    [books, currentYear],
  );
  const genres = settings ? allGenres(settings, books) : [];

  const rows = useMemo(() => {
    const nq = norm(query.trim());
    const list = books.filter(
      (b) =>
        (!nq || norm(b.title).includes(nq) || norm(b.author).includes(nq)) &&
        (!year || bookYear(b, currentYear) === Number(year)) &&
        (!status || b.status === status) &&
        (!genre || b.genre === genre) &&
        (!format || b.format === format),
    );
    const { key, dir } = sort;
    return list.sort((a, b) => {
      const va = sortValue(a, key);
      const vb = sortValue(b, key);
      if (va === vb) return a.title.localeCompare(b.title, "pt-BR");
      if (va === null) return 1; // vazios sempre no fim
      if (vb === null) return -1;
      return (
        (typeof va === "number" && typeof vb === "number"
          ? va - vb
          : String(va).localeCompare(String(vb), "pt-BR")) * dir
      );
    });
  }, [books, query, year, status, genre, format, sort, currentYear]);

  async function remove(b: Book) {
    if (!window.confirm(`Excluir "${b.title}" das suas leituras? Isso não pode ser desfeito.`))
      return;
    await deleteBook(b.id);
    toast.success("Livro excluído.");
  }

  if (books.length === 0)
    return (
      <EmptyState
        title="Nenhuma leitura registrada"
        text="Comece adicionando o livro que está na sua mesa de cabeceira."
        onAdd={onAdd}
      />
    );

  const sel = "h-10 px-3 text-sm";
  const toggleSort = (key: SortKey) =>
    setSort((s) =>
      s.key === key
        ? { key, dir: s.dir === 1 ? -1 : 1 }
        : { key, dir: key === "title" || key === "author" ? 1 : -1 },
    );
  const filtered = q || year || status || genre || format;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <div className="relative min-w-[12rem] flex-1">
          <label htmlFor={`${uid}-q`} className="sr-only">
            Buscar por título ou autor
          </label>
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 rp-muted"
          />
          <input
            id={`${uid}-q`}
            type="search"
            placeholder="Buscar por título ou autor"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="h-10 w-full pr-3 pl-9 text-sm"
          />
        </div>
        <Filter
          id={`${uid}-y`}
          label="Ano"
          value={year}
          onChange={setYear}
          className={sel}
          options={years.map((y) => ({ id: String(y), label: String(y) }))}
        />
        <Filter
          id={`${uid}-s`}
          label="Status"
          value={status}
          onChange={setStatus}
          className={sel}
          options={STATUSES}
        />
        <Filter
          id={`${uid}-g`}
          label="Gênero"
          value={genre}
          onChange={setGenre}
          className={sel}
          options={genres.map((g) => ({ id: g, label: g }))}
        />
        <Filter
          id={`${uid}-f`}
          label="Formato"
          value={format}
          onChange={setFormat}
          className={sel}
          options={FORMATS}
        />
        <button type="button" className="rp-btn h-10" onClick={onAdd}>
          <Plus className="size-4" /> Adicionar
        </button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm rp-muted">
        <span aria-live="polite">
          {rows.length === books.length
            ? `${fmtNumber(books.length)} ${books.length === 1 ? "livro" : "livros"}`
            : `${fmtNumber(rows.length)} de ${fmtNumber(books.length)} livros`}
        </span>
        {filtered && (
          <button
            type="button"
            className="underline"
            onClick={() => {
              setQ("");
              setYear("");
              setStatus("");
              setGenre("");
              setFormat("");
            }}
          >
            Limpar busca e filtros
          </button>
        )}
        {mobile && (
          <label className="flex items-center gap-2">
            Ordenar por
            <select
              value={`${sort.key}:${sort.dir}`}
              onChange={(e) => {
                const [k, d] = e.target.value.split(":");
                setSort({ key: k as SortKey, dir: Number(d) as 1 | -1 });
              }}
              className="h-9 px-2 text-sm"
            >
              <option value="end:-1">Término (recentes)</option>
              <option value="start:-1">Início (recentes)</option>
              <option value="title:1">Título (A–Z)</option>
              <option value="author:1">Autor (A–Z)</option>
              <option value="rating:-1">Avaliação (maior)</option>
              <option value="pages:-1">Páginas (maior)</option>
              <option value="days:1">Dias (menos)</option>
              <option value="status:1">Status</option>
              <option value="favorite:1">Favoritos primeiro</option>
            </select>
          </label>
        )}
      </div>

      {rows.length === 0 ? (
        <p className="rp-card px-4 py-10 text-center text-sm rp-muted">
          Nenhum livro com essa busca ou esses filtros.
        </p>
      ) : mobile ? (
        <ul className="space-y-3">
          {rows.map((b) => (
            <BookCard key={b.id} b={b} onEdit={onEdit} onRemove={remove} />
          ))}
        </ul>
      ) : (
        <div className="rp-card max-h-[70vh] overflow-auto">
          <table className="rp-table">
            <caption className="sr-only">
              Suas leituras. Use os botões dos títulos das colunas para ordenar.
            </caption>
            <thead>
              <tr>
                {COLUMNS.map((c) => (
                  <th
                    key={c.key}
                    scope="col"
                    aria-sort={
                      sort.key === c.key ? (sort.dir === 1 ? "ascending" : "descending") : "none"
                    }
                    className={c.num ? "text-right" : ""}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort(c.key)}
                      className="inline-flex items-center gap-1 hover:underline"
                    >
                      {c.key === "favorite" ? (
                        <Star aria-label="Favorito" className="size-4" />
                      ) : (
                        c.label
                      )}
                      {sort.key === c.key ? (
                        sort.dir === 1 ? (
                          <ArrowUp aria-hidden className="size-3.5" />
                        ) : (
                          <ArrowDown aria-hidden className="size-3.5" />
                        )
                      ) : (
                        <ArrowUpDown aria-hidden className="size-3.5 opacity-40" />
                      )}
                    </button>
                  </th>
                ))}
                <th scope="col">Notas</th>
                <th scope="col">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((b) => (
                <BookRow key={b.id} b={b} onEdit={onEdit} onRemove={remove} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Filter({
  id,
  label,
  value,
  onChange,
  options,
  className,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { id: string; label: string }[];
  className: string;
}) {
  return (
    <div className="grid gap-0.5">
      <label htmlFor={id} className="text-xs font-semibold">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={className}
      >
        <option value="">Todos</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function FavButton({ b }: { b: Book }) {
  return (
    <button
      type="button"
      aria-pressed={b.favorite}
      aria-label={b.favorite ? `Tirar ${b.title} dos favoritos` : `Marcar ${b.title} como favorito`}
      onClick={() => void toggleFavorite(b.id)}
      className="rp-star"
    >
      <Star className={`size-5 ${b.favorite ? "fill-current" : "opacity-40"}`} />
    </button>
  );
}

function Actions({
  b,
  onEdit,
  onRemove,
}: {
  b: Book;
  onEdit: (b: Book) => void;
  onRemove: (b: Book) => void;
}) {
  return (
    <span className="flex gap-1">
      <button
        type="button"
        aria-label={`Editar ${b.title}`}
        onClick={() => onEdit(b)}
        className="rounded-md p-1.5 hover:bg-[var(--rp-soft)]"
      >
        <Pencil className="size-4" />
      </button>
      <button
        type="button"
        aria-label={`Excluir ${b.title}`}
        onClick={() => onRemove(b)}
        className="rounded-md p-1.5 text-red-700 hover:bg-[var(--rp-soft)]"
      >
        <Trash2 className="size-4" />
      </button>
    </span>
  );
}

const StatusPill = ({ s }: { s: Book["status"] }) => (
  <span
    className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${s === "concluido" ? "bg-[var(--rp-btn)] text-[var(--rp-btn-ink)]" : "border border-[var(--rp-line)]"}`}
  >
    {labelOf(STATUSES, s)}
  </span>
);

const date = (d: string | null) => (d ? formatDateBR(d) : <span className="rp-muted">—</span>);

const BookRow = memo(function BookRow({
  b,
  onEdit,
  onRemove,
}: {
  b: Book;
  onEdit: (b: Book) => void;
  onRemove: (b: Book) => void;
}) {
  const days = readingDays(b);
  return (
    <tr>
      <td>
        <FavButton b={b} />
      </td>
      <td className="min-w-[12rem] font-semibold">
        <button type="button" onClick={() => onEdit(b)} className="text-left hover:underline">
          {b.title}
        </button>
      </td>
      <td className="min-w-[9rem]">{b.author || <span className="rp-muted">—</span>}</td>
      <td className="whitespace-nowrap">{b.genre}</td>
      <td className="whitespace-nowrap">{labelOf(FORMATS, b.format)}</td>
      <td>
        <StatusPill s={b.status} />
      </td>
      <td className="text-right whitespace-nowrap">
        <Stars value={b.rating} size="size-3.5" />
      </td>
      <td className="text-right tabular-nums">
        {b.pages === null ? <span className="rp-muted">—</span> : fmtNumber(b.pages)}
      </td>
      <td className="whitespace-nowrap">{date(b.start)}</td>
      <td className="whitespace-nowrap">{date(b.end)}</td>
      <td className="text-right tabular-nums">
        {days === null ? <span className="rp-muted">—</span> : fmtNumber(days)}
      </td>
      <td className="whitespace-nowrap">{labelOf(ORIGINS, b.origin)}</td>
      <td className="max-w-[16rem]">
        <span className="line-clamp-2 whitespace-pre-line rp-muted" title={b.notes}>
          {b.notes}
        </span>
      </td>
      <td>
        <Actions b={b} onEdit={onEdit} onRemove={onRemove} />
      </td>
    </tr>
  );
});

const BookCard = memo(function BookCard({
  b,
  onEdit,
  onRemove,
}: {
  b: Book;
  onEdit: (b: Book) => void;
  onRemove: (b: Book) => void;
}) {
  const days = readingDays(b);
  return (
    <li className="rp-card p-4">
      <div className="flex items-start gap-2">
        <FavButton b={b} />
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => onEdit(b)}
            className="text-left font-semibold break-words hover:underline"
          >
            {b.title}
          </button>
          {b.author && <p className="text-sm rp-muted">{b.author}</p>}
        </div>
        <Actions b={b} onEdit={onEdit} onRemove={onRemove} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
        <StatusPill s={b.status} />
        <Stars value={b.rating} size="size-3.5" />
        <span>{b.genre}</span>
        <span className="rp-muted">{labelOf(FORMATS, b.format)}</span>
      </div>
      <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
        <div>
          <dt className="inline rp-muted">Páginas: </dt>
          <dd className="inline">{b.pages === null ? "—" : fmtNumber(b.pages)}</dd>
        </div>
        <div>
          <dt className="inline rp-muted">Dias: </dt>
          <dd className="inline">{days === null ? "—" : fmtNumber(days)}</dd>
        </div>
        <div>
          <dt className="inline rp-muted">Início: </dt>
          <dd className="inline">{b.start ? formatDateBR(b.start) : "—"}</dd>
        </div>
        <div>
          <dt className="inline rp-muted">Término: </dt>
          <dd className="inline">{b.end ? formatDateBR(b.end) : "—"}</dd>
        </div>
        <div className="col-span-2">
          <dt className="inline rp-muted">Origem: </dt>
          <dd className="inline">{labelOf(ORIGINS, b.origin)}</dd>
        </div>
      </dl>
      {b.notes && (
        <p className="mt-2 text-sm whitespace-pre-line break-words rp-muted">{b.notes}</p>
      )}
    </li>
  );
});
