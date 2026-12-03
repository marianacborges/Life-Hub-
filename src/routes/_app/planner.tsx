import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PlannerNavContext } from "@/components/planner/parts";
import { MonthView, YearView } from "@/components/planner/year-month";
import { DayView, WeekView } from "@/components/planner/week-day";
import { habitsQueryOptions, settingsQueryOptions } from "@/lib/queries";
import { calendarEventsQueryOptions } from "@/lib/calendar-events";
import {
  MONTHS,
  VIEWS,
  WEEKDAYS_SHORT,
  isISODate,
  addDays,
  itemsByDate,
  parseISO,
  plannerItemsQueryOptions,
  plannerNotesQueryOptions,
  plannerSettingsQueryOptions,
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
      context.queryClient.ensureQueryData(calendarEventsQueryOptions()),
      context.queryClient.ensureQueryData(plannerSettingsQueryOptions()),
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
  // Repetições abertas do ano inteiro (com folga para semanas que viram o ano).
  const yearOf = date.slice(0, 4);
  const byDate = itemsByDate(items, addDays(`${yearOf}-01-01`, -7), addDays(`${yearOf}-12-31`, 7));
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
      <div className="mb-9 flex flex-wrap items-center justify-between gap-3">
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
        <div className="flex flex-wrap items-center gap-2">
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
            search={{ v: "semana", d: todayISO() }}
            aria-current={view === "semana" ? "page" : undefined}
            className={`h-9 rounded-xl border px-3 text-sm leading-9 ${view === "semana" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background/40 hover:bg-accent"}`}
          >
            Semana
          </Link>
          <Link
            to="/planner"
            search={{ v: view, d: todayISO() }}
            className="h-9 rounded-xl border border-border bg-background/40 px-3 text-sm leading-9 hover:bg-accent"
          >
            Hoje
          </Link>
        </div>
      </div>

      <PlannerNavContext.Provider value={{ view, date }}>
        <div className="flex min-w-0 gap-0">
          <div className="min-w-0 flex-1">
            {view === "ano" && <YearView date={date} byDate={byDate} />}
            {view === "mes" && <MonthView date={date} byDate={byDate} />}
            {view === "semana" && <WeekView date={date} byDate={byDate} />}
            {view === "dia" && <DayView key={date} date={date} byDate={byDate} />}
          </div>
        </div>
      </PlannerNavContext.Provider>
    </div>
  );
}
