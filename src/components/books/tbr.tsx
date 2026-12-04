import { useDeferredValue, useId, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BookMarked, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { todayISO } from "@/lib/dates";
import {
  PRIORITIES,
  allGenres,
  bookSettingsQueryOptions,
  booksQueryOptions,
  deleteTbr,
  labelOf,
  moveTbrToBooks,
  saveTbr,
  sortTbr,
  tbrQueryOptions,
  toggleTbrRead,
  type TbrItem,
  type TbrPriority,
} from "@/lib/books";

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function TbrList() {
  const uid = useId();
  const { data: items = [] } = useQuery(tbrQueryOptions());
  const { data: books = [] } = useQuery(booksQueryOptions());
  const { data: settings } = useQuery(bookSettingsQueryOptions());
  const genres = settings ? allGenres(settings, books) : [];
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [genre, setGenre] = useState("Romance");
  const [priority, setPriority] = useState<TbrPriority>("media");
  const [q, setQ] = useState("");
  const query = useDeferredValue(q);
  const [moving, setMoving] = useState<string | null>(null);

  const list = useMemo(() => {
    const nq = norm(query.trim());
    return sortTbr(
      items.filter((t) => !nq || norm(t.title).includes(nq) || norm(t.author).includes(nq)),
    );
  }, [items, query]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    try {
      await saveTbr({ title, author, genre, priority });
      setTitle("");
      setAuthor("");
      toast.success("Livro adicionado à TBR.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível adicionar.");
    }
  }

  async function move(t: TbrItem, status: "quero" | "lendo") {
    await moveTbrToBooks(t.id, status, todayISO());
    setMoving(null);
    toast.success(
      `"${t.title}" foi para Leituras como ${status === "lendo" ? "Lendo" : "Quero ler"}.`,
    );
  }

  const field = "h-10 w-full px-3 text-sm";
  return (
    <div className="space-y-4">
      <form
        onSubmit={add}
        aria-label="Adicionar livro à TBR"
        className="rp-card grid gap-3 p-4 sm:grid-cols-[2fr_1.5fr_1fr_1fr_auto] sm:items-end"
      >
        <div className="grid gap-1">
          <label htmlFor={`${uid}-t`} className="text-sm font-semibold">
            Título *
          </label>
          <input
            id={`${uid}-t`}
            required
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={field}
          />
        </div>
        <div className="grid gap-1">
          <label htmlFor={`${uid}-a`} className="text-sm font-semibold">
            Autor
          </label>
          <input
            id={`${uid}-a`}
            maxLength={200}
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            className={field}
          />
        </div>
        <div className="grid gap-1">
          <label htmlFor={`${uid}-g`} className="text-sm font-semibold">
            Gênero
          </label>
          <select
            id={`${uid}-g`}
            value={genre}
            onChange={(e) => setGenre(e.target.value)}
            className={field}
          >
            {genres.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-1">
          <label htmlFor={`${uid}-p`} className="text-sm font-semibold">
            Prioridade
          </label>
          <select
            id={`${uid}-p`}
            value={priority}
            onChange={(e) => setPriority(e.target.value as TbrPriority)}
            className={field}
          >
            {PRIORITIES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="rp-btn h-10 justify-center" disabled={!title.trim()}>
          Adicionar
        </button>
      </form>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[12rem] flex-1">
          <label htmlFor={`${uid}-q`} className="sr-only">
            Buscar na TBR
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
        <span className="text-sm rp-muted">Ordenado por prioridade (Alta → Baixa)</span>
      </div>

      {items.length === 0 ? (
        <div className="rp-card flex flex-col items-center px-6 py-10 text-center">
          <BookMarked aria-hidden className="size-10 rp-accent" />
          <p className="mt-2 font-semibold">Sua TBR está vazia</p>
          <p className="text-sm rp-muted">Anote acima os livros que você quer ler um dia.</p>
        </div>
      ) : list.length === 0 ? (
        <p className="rp-card px-4 py-8 text-center text-sm rp-muted">
          Nada encontrado com essa busca.
        </p>
      ) : (
        <ul className="space-y-2">
          {list.map((t) => (
            <li
              key={t.id}
              className={`rp-card flex flex-wrap items-center gap-3 p-3 sm:flex-nowrap ${t.read ? "opacity-55" : ""}`}
            >
              <input
                type="checkbox"
                checked={t.read}
                onChange={() => void toggleTbrRead(t.id)}
                aria-label={`Marcar ${t.title} como lido`}
                className="size-5 shrink-0 accent-[var(--rp-accent)]"
              />
              <div className="min-w-0 flex-1 basis-[calc(100%-2.5rem)] sm:basis-auto">
                <p className={`font-semibold break-words ${t.read ? "line-through" : ""}`}>
                  {t.title}
                </p>
                <p className={`text-sm rp-muted ${t.read ? "line-through" : ""}`}>
                  {[t.author, t.genre].filter(Boolean).join(" · ")}
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${t.priority === "alta" ? "bg-[var(--rp-btn)] text-[var(--rp-btn-ink)]" : "border border-[var(--rp-line)]"}`}
              >
                {labelOf(PRIORITIES, t.priority)}
              </span>
              {moving === t.id ? (
                <span
                  role="group"
                  aria-label={`Mover ${t.title} para Leituras como`}
                  className="flex flex-wrap items-center gap-1.5"
                >
                  <button
                    type="button"
                    className="rp-btn-ghost"
                    onClick={() => void move(t, "quero")}
                  >
                    Quero ler
                  </button>
                  <button type="button" className="rp-btn" onClick={() => void move(t, "lendo")}>
                    Lendo
                  </button>
                  <button
                    type="button"
                    className="px-1 text-sm underline"
                    onClick={() => setMoving(null)}
                  >
                    Cancelar
                  </button>
                </span>
              ) : (
                <button type="button" className="rp-btn-ghost" onClick={() => setMoving(t.id)}>
                  Mover para Leituras <ArrowRight className="size-4" />
                </button>
              )}
              <button
                type="button"
                aria-label={`Excluir ${t.title} da TBR`}
                onClick={() =>
                  window.confirm(`Excluir "${t.title}" da TBR?`) && void deleteTbr(t.id)
                }
                className="rounded-md p-1.5 text-red-700 hover:bg-[var(--rp-soft)]"
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ReadingGuide() {
  const steps: [string, string][] = [
    [
      "Registre um livro",
      "Na aba Leituras, toque em Adicionar. Só o título é obrigatório; preencha também páginas e datas para ter números melhores.",
    ],
    [
      "Atualize o status",
      "Mude para Lendo quando começar e para Concluído quando terminar, com a data de término. Os dias de leitura são calculados sozinhos.",
    ],
    [
      "Defina suas metas",
      "No Dashboard, escreva a meta de livros e de páginas do ano. As barras mostram a porcentagem e quanto falta.",
    ],
    [
      "Acompanhe o ano",
      "Use o seletor de ano do Dashboard para ver os números e gráficos de anos anteriores. Concluídos contam pelo ano da data de término.",
    ],
    [
      "Guarde a lista de desejos",
      "Na TBR, anote o que quer ler com prioridade. Quando começar, use Mover para Leituras e o livro vai com título, autor e gênero.",
    ],
  ];
  return (
    <ol className="grid gap-3 md:grid-cols-2">
      {steps.map(([t, d], i) => (
        <li key={t} className="rp-card flex gap-4 p-4">
          <span
            aria-hidden
            className="rp-title grid size-10 shrink-0 place-items-center rounded-full bg-[var(--rp-btn)] text-lg font-semibold text-[var(--rp-btn-ink)]"
          >
            {i + 1}
          </span>
          <div>
            <h3 className="font-semibold">{t}</h3>
            <p className="mt-0.5 text-sm rp-muted">{d}</p>
          </div>
        </li>
      ))}
      <li className="rp-card p-4 text-sm rp-muted md:col-span-2">
        <b className="text-[var(--rp-ink)]">Dicas:</b> crie gêneros próprios no campo Gênero (opção
        “+ Criar gênero…”); a estrela marca favoritos; tudo fica salvo no seu aparelho, entra no
        backup e sincroniza com a sua conta, como o resto do Life Hub.
      </li>
    </ol>
  );
}
