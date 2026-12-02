import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { MonthTabs } from "@/components/planner/parts";
import { MonthView, YearView } from "@/components/planner/year-month";
import { DayView, WeekView } from "@/components/planner/week-day";
import { habitsQueryOptions, settingsQueryOptions } from "@/lib/queries";
import {
  MONTHS,
  VIEWS,
  WEEKDAYS_SHORT,
  isISODate,
  itemsByDate,
  parseISO,
  plannerItemsQueryOptions,
  plannerNotesQueryOptions,
  shift,
  startOfWeek,
  todayISO,
  weekNumber,
  type PlannerView,
} from "@/lib/planner";

interface PlannerSearch {
  v?: PlannerView;
  d?: string;
}

export const Route = createFileRoute("/_app/planner")({
  validateSearch: (s: Record<string, unknown>): PlannerSearch => ({
    ...(VIEWS.some((x) => x.id === s["v"]) ? { v: s["v"] as PlannerView } : {}),
    ...(isISODate(s["d"]) ? { d: s["d"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Planner — Life Hub" },
      {
        name: "description",
        content:
          "Planner digital com visão anual, mensal, semanal e diária, compromissos e rastreador de hábitos.",
      },
      { property: "og:title", content: "Planner — Life Hub" },
      { property: "og:type", content: "website" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(plannerItemsQueryOptions()),
      context.queryClient.ensureQueryData(plannerNotesQueryOptions()),
      context.queryClient.ensureQueryData(habitsQueryOptions()),
      context.queryClient.ensureQueryData(settingsQueryOptions()),
    ]),
  component: PlannerPage,
});

function PlannerPage() {
  const search = Route.useSearch();
  const view: PlannerView = search.v ?? "mes";
  const date = search.d ?? todayISO();
  const { data: items } = useSuspenseQuery(plannerItemsQueryOptions());
  const byDate = itemsByDate(items);
  const d = parseISO(date);
  const year = String(d.getFullYear());
  const firstOfMonth = `${year}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;

  // Caminho: 2026 › Dezembro › Semana 49 › Qua, 2
  const crumbs: { label: string; v: PlannerView; d: string }[] = [
    { label: year, v: "ano", d: `${year}-01-01` },
  ];
  if (view !== "ano") crumbs.push({ label: MONTHS[d.getMonth()]!, v: "mes", d: firstOfMonth });
  if (view === "semana" || view === "dia")
    crumbs.push({ label: `Semana ${weekNumber(date)}`, v: "semana", d: startOfWeek(date) });
  if (view === "dia")
    crumbs.push({ label: `${WEEKDAYS_SHORT[d.getDay()]}, ${d.getDate()}`, v: "dia", d: date });

  const btn =
    "grid size-9 place-items-center rounded-xl border border-border bg-background/40 hover:bg-accent";
  return (
    <div className="mx-auto w-full max-w-[90rem] pt-6 pb-10">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <nav
          aria-label="Caminho"
          className="flex flex-wrap items-center gap-1 text-[15px] text-muted-foreground"
        >
          {crumbs.map((c, i) => (
            <span key={c.v} className="flex items-center gap-1">
              {i > 0 && (
                <span aria-hidden className="opacity-50">
                  ›
                </span>
              )}
              {i === crumbs.length - 1 ? (
                <span aria-current="page" className="font-semibold text-foreground">
                  {c.label}
                </span>
              ) : (
                <Link
                  to="/planner"
                  search={{ v: c.v, d: c.d }}
                  className="hover:text-foreground hover:underline"
                >
                  {c.label}
                </Link>
              )}
            </span>
          ))}
        </nav>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <Link
            to="/planner"
            search={{ v: view, d: shift(view, date, -1) }}
            aria-label="Anterior"
            className={btn}
          >
            <ChevronLeft className="size-4" />
          </Link>
          <Link
            to="/planner"
            search={{ v: view, d: shift(view, date, 1) }}
            aria-label="Próximo"
            className={btn}
          >
            <ChevronRight className="size-4" />
          </Link>
          <Link
            to="/planner"
            search={{ v: view, d: todayISO() }}
            className="h-9 rounded-xl border border-border bg-background/40 px-3 text-sm leading-9 hover:bg-accent"
          >
            Hoje
          </Link>
          <div
            role="tablist"
            aria-label="Visão"
            className="ml-auto flex flex-1 rounded-xl border border-border bg-card/70 p-[3px] sm:ml-0 sm:flex-none"
          >
            {VIEWS.map((x) => (
              <Link
                key={x.id}
                role="tab"
                aria-selected={x.id === view}
                to="/planner"
                search={{ v: x.id, d: date }}
                className={`flex-1 rounded-lg px-3 py-1.5 text-center text-sm ${x.id === view ? "bg-primary font-semibold text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                {x.label}
              </Link>
            ))}
          </div>
        </div>
      </div>

      <div className="flex min-w-0 gap-0">
        <div className="min-w-0 flex-1">
          {view === "ano" && <YearView date={date} byDate={byDate} />}
          {view === "mes" && <MonthView date={date} byDate={byDate} />}
          {view === "semana" && <WeekView date={date} byDate={byDate} />}
          {view === "dia" && <DayView key={date} date={date} byDate={byDate} />}
        </div>
        <MonthTabs date={date} />
      </div>
    </div>
  );
}
