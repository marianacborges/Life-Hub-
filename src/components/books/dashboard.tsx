import { useEffect, useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  MONTHS_SHORT,
  bookSettingsQueryOptions,
  booksQueryOptions,
  fmtNumber,
  halfStar,
  saveBookSettings,
  yearStats,
  yearsOf,
} from "@/lib/books";
import { AreaChart, BarList, ColumnChart } from "./charts";
import { Stars } from "./parts";

const MONTHS_FULL = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];
const plural = (n: number, one: string, many: string) => `${fmtNumber(n)} ${n === 1 ? one : many}`;

export function ReadingDashboard({ onAdd }: { onAdd: () => void }) {
  const uid = useId();
  const { data: books = [] } = useQuery(booksQueryOptions());
  const { data: settings } = useQuery(bookSettingsQueryOptions());
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  if (!settings) return null;
  const years = yearsOf(books, currentYear);
  const s = yearStats(books, year, settings, currentYear);

  if (books.length === 0)
    return (
      <EmptyState
        title="Sua estante ainda está vazia"
        text="Adicione o primeiro livro que você está lendo ou já terminou, e o Dashboard ganha vida com números e gráficos."
        onAdd={onAdd}
      />
    );

  const kpis: { label: string; value: React.ReactNode; hint?: string | undefined }[] = [
    { label: "Livros concluídos", value: fmtNumber(s.finished) },
    { label: "Páginas lidas", value: fmtNumber(s.pages) },
    {
      label: "Média de avaliação",
      value:
        s.avgRating === null ? (
          "—"
        ) : (
          <span className="flex flex-col items-start gap-1">
            <span>{fmtNumber(s.avgRating, 1)}</span>
            <Stars value={halfStar(s.avgRating)} />
          </span>
        ),
    },
    { label: "Leituras com 5 estrelas", value: fmtNumber(s.fiveStars) },
    { label: "Lendo agora", value: fmtNumber(s.reading) },
    { label: "Abandonados (DNF)", value: fmtNumber(s.dnf) },
    {
      label: "Média de dias por livro",
      value: s.avgDays === null ? "—" : fmtNumber(s.avgDays, s.avgDays % 1 ? 1 : 0),
    },
    {
      label: "Livro mais longo",
      value: s.longest ? <span className="text-xl leading-tight">{s.longest.title}</span> : "—",
      hint: s.longest ? plural(s.longest.pages, "página", "páginas") : undefined,
    },
  ];

  const months = MONTHS_SHORT.map((m, i) => ({
    label: m,
    full: MONTHS_FULL[i]!,
    books: s.perMonth[i]!.books,
    pages: s.perMonth[i]!.pages,
  }));
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor={`${uid}-ano`} className="text-sm font-semibold">
          Ano
        </label>
        <select
          id={`${uid}-ano`}
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
          className="h-10 px-3 text-sm font-semibold"
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
        <span className="text-sm rp-muted">Todos os números abaixo são de {year}.</span>
      </div>

      <section aria-label="Destaques do ano" className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="rp-card flex min-w-0 flex-col p-4">
            <p className="text-xs font-semibold tracking-wide uppercase rp-muted">{k.label}</p>
            <div className="rp-title mt-1.5 min-w-0 text-3xl font-semibold break-words">
              {k.value}
            </div>
            {k.hint && <p className="mt-0.5 text-sm rp-muted">{k.hint}</p>}
          </div>
        ))}
      </section>

      <Goals
        year={year}
        done={s.goalBooks.done}
        pages={s.goalPages.done}
        goalBooks={settings.goal_books}
        goalPages={settings.goal_pages}
      />

      {s.finished === 0 ? (
        <EmptyState
          title={`Nenhum livro concluído em ${year}`}
          text="Os gráficos aparecem quando houver livros com status Concluído e data de término neste ano."
          onAdd={onAdd}
        />
      ) : (
        <section aria-label="Gráficos do ano" className="grid gap-4 lg:grid-cols-2">
          <ColumnChart
            title="Livros concluídos por mês"
            legend="Livros"
            points={months.map((m) => ({ label: m.label, full: m.full, value: m.books }))}
            unit={(n) => plural(n, "livro", "livros")}
          />
          <AreaChart
            title="Páginas por mês"
            legend="Páginas lidas"
            points={months.map((m) => ({ label: m.label, full: m.full, value: m.pages }))}
            unit={(n) => plural(n, "página", "páginas")}
          />
          <BarList
            title="Por gênero"
            legend="Livros concluídos"
            points={s.byGenre}
            unit={(n) => plural(n, "livro", "livros")}
          />
          <BarList
            title="Por formato"
            legend="Livros concluídos"
            points={s.byFormat}
            unit={(n) => plural(n, "livro", "livros")}
          />
          <BarList
            title="Avaliações"
            legend="Livros avaliados"
            points={s.byRating.map((r, i) => ({
              label: r.label,
              full: `${r.label} ${i === 0 ? "estrela" : "estrelas"}`,
              value: r.value,
            }))}
            unit={(n) => plural(n, "livro", "livros")}
            empty="Nenhum livro concluído com avaliação neste ano."
          />
        </section>
      )}
    </div>
  );
}

function Goals({
  year,
  done,
  pages,
  goalBooks,
  goalPages,
}: {
  year: number;
  done: number;
  pages: number;
  goalBooks: number;
  goalPages: number;
}) {
  const uid = useId();
  const [books, setBooks] = useState(String(goalBooks));
  const [pg, setPg] = useState(String(goalPages));
  useEffect(() => setBooks(String(goalBooks)), [goalBooks]);
  useEffect(() => setPg(String(goalPages)), [goalPages]);
  const save = (patch: { goal_books?: number; goal_pages?: number }) =>
    void saveBookSettings(patch).then(() => toast.success("Meta salva."));
  const row = (
    label: string,
    id: string,
    value: string,
    setValue: (v: string) => void,
    goal: number,
    have: number,
    key: "goal_books" | "goal_pages",
    unit: [string, string],
  ) => {
    const percent = goal > 0 ? Math.min(100, Math.round((have / goal) * 100)) : 0;
    const left = Math.max(0, goal - have);
    return (
      <div className="rp-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor={id} className="font-semibold">
            {label}
          </label>
          <input
            id={id}
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onBlur={() => Number(value) !== goal && save({ [key]: Number(value) || 0 })}
            onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
            className="h-9 w-28 px-2 text-right text-sm"
          />
        </div>
        <div
          className="rp-bar-track mt-3 h-3.5"
          role="progressbar"
          aria-label={`Progresso: ${label.toLowerCase()}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          <div className="rp-bar-fill" style={{ width: `${percent}%` }} />
        </div>
        <p className="mt-2 text-sm">
          <b>{percent}%</b> · {fmtNumber(have)} de {fmtNumber(goal)} {unit[1]} ·{" "}
          {goal === 0 ? (
            <span className="rp-muted">defina uma meta</span>
          ) : left === 0 ? (
            <b>Meta batida! 🎉</b>
          ) : (
            <span className="rp-muted">faltam {plural(left, unit[0], unit[1])}</span>
          )}
        </p>
      </div>
    );
  };
  return (
    <section aria-label={`Metas de ${year}`} className="grid gap-3 md:grid-cols-2">
      {row("Meta de livros no ano", `${uid}-mb`, books, setBooks, goalBooks, done, "goal_books", [
        "livro",
        "livros",
      ])}
      {row("Meta de páginas no ano", `${uid}-mp`, pg, setPg, goalPages, pages, "goal_pages", [
        "página",
        "páginas",
      ])}
    </section>
  );
}

export function EmptyState({
  title,
  text,
  onAdd,
}: {
  title: string;
  text: string;
  onAdd: () => void;
}) {
  return (
    <div className="rp-card flex flex-col items-center px-6 py-12 text-center">
      <BookOpen aria-hidden className="size-12 rp-accent" />
      <h3 className="mt-3 text-xl font-semibold">{title}</h3>
      <p className="mt-1 max-w-md text-sm rp-muted">{text}</p>
      <button type="button" className="rp-btn mt-5" onClick={onAdd}>
        <Plus className="size-4" /> Adicionar livro
      </button>
    </div>
  );
}
