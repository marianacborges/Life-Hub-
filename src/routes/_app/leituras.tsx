import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Moon, Sun } from "lucide-react";
import {
  bookSettingsQueryOptions,
  booksQueryOptions,
  saveBookSettings,
  tbrQueryOptions,
  type Book,
  type BookInput,
} from "@/lib/books";
import { ReadingDashboard } from "@/components/books/dashboard";
import { BooksTable } from "@/components/books/books-table";
import { ReadingGuide, TbrList } from "@/components/books/tbr";
import { BookDialog, emptyBook, toInput } from "@/components/books/parts";

const TABS = [
  { id: "dashboard", label: "Dashboard" },
  { id: "leituras", label: "Leituras" },
  { id: "tbr", label: "TBR" },
  { id: "como-usar", label: "Como usar" },
] as const;
type Tab = (typeof TABS)[number]["id"];

export const Route = createFileRoute("/_app/leituras")({
  validateSearch: (s: Record<string, unknown>): { aba?: Tab } =>
    TABS.some((t) => t.id === s["aba"]) ? { aba: s["aba"] as Tab } : {},
  head: () => ({
    meta: [
      { title: "Leituras — Life Hub" },
      {
        name: "description",
        content:
          "Tracker de leituras: livros lidos, metas do ano, gráficos e lista de livros para ler (TBR).",
      },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(booksQueryOptions()),
      context.queryClient.ensureQueryData(tbrQueryOptions()),
      context.queryClient.ensureQueryData(bookSettingsQueryOptions()),
    ]),
  component: ReadingPage,
});

function ReadingPage() {
  const tab: Tab = Route.useSearch().aba ?? "dashboard";
  const { data: settings } = useQuery(bookSettingsQueryOptions());
  const dark = !!settings?.dark;
  const [editing, setEditing] = useState<BookInput | null>(null);
  const add = () => setEditing(emptyBook());
  const edit = (b: Book) => setEditing(toInput(b));

  return (
    <div className="mx-auto w-full max-w-6xl pt-8 pb-10">
      <Link
        to="/diario"
        className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Diário
      </Link>
      <div className={`reading-paper p-4 sm:p-7 ${dark ? "reading-dark" : ""}`}>
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold sm:text-4xl">Leituras</h1>
            <p className="text-sm rp-muted">Seus livros, suas metas e o que vem a seguir.</p>
          </div>
          <button
            type="button"
            aria-pressed={dark}
            onClick={() => void saveBookSettings({ dark: !dark })}
            className="rp-btn-ghost"
          >
            {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
            {dark ? "Modo claro" : "Modo escuro"}
          </button>
        </header>

        <nav
          aria-label="Áreas das leituras"
          className="mt-5 flex flex-wrap gap-1.5 border-b border-[var(--rp-line)] pb-3"
          role="tablist"
        >
          {TABS.map((t) => (
            <Link
              key={t.id}
              to="/leituras"
              search={t.id === "dashboard" ? {} : { aba: t.id }}
              role="tab"
              aria-selected={tab === t.id}
              className="rp-tab"
            >
              {t.label}
            </Link>
          ))}
        </nav>

        <div className="mt-6" role="tabpanel" aria-label={TABS.find((t) => t.id === tab)?.label}>
          {tab === "dashboard" && <ReadingDashboard onAdd={add} />}
          {tab === "leituras" && <BooksTable onAdd={add} onEdit={edit} />}
          {tab === "tbr" && <TbrList />}
          {tab === "como-usar" && <ReadingGuide />}
        </div>
      </div>
      <BookDialog book={editing} onClose={() => setEditing(null)} />
    </div>
  );
}
