import { EditableText } from "@/components/edit-mode";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Check, Flame, Plus } from "lucide-react";

import {
  goalsQueryOptions,
  habitsQueryOptions,
  journalQueryOptions,
  profileQueryOptions,
  goalProgress,
  type GoalWithSteps,
  settingsQueryOptions,
  useAreas,
} from "@/lib/queries";
import { areaColor } from "@/lib/areas";
import { formatDateBR, periodStats } from "@/lib/dates";
import { defaultPeriod } from "@/lib/store";
import { phraseOfToday } from "@/lib/phrases";
import { removeHabitLog, toggleHabitLog } from "@/lib/mutations";
import { todayISO } from "@/lib/dates";
import { greeting } from "@/lib/motivation";
import { countdownColor, countdownsQueryOptions } from "@/lib/countdowns";

export const Route = createFileRoute("/_app/painel")({
  head: () => ({
    meta: [
      { title: "Painel — Life Hub" },
      { property: "og:title", content: "Painel — Life Hub" },
      { property: "og:description", content: "Sua jornada, contagem regressiva e progresso por área." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "description",
        content:
          "Sua contagem regressiva, o progresso de cada área e os hábitos de hoje num só painel.",
      },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(profileQueryOptions()),
      context.queryClient.ensureQueryData(goalsQueryOptions()),
      context.queryClient.ensureQueryData(habitsQueryOptions()),
      context.queryClient.ensureQueryData(journalQueryOptions()),
      context.queryClient.ensureQueryData(settingsQueryOptions()),
    ]);
  },
  component: Painel,
});

function todayLabel(): string {
  return new Date().toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

function Painel() {
  const { data: profile } = useQuery(profileQueryOptions());
  const { data: goals = [] } = useQuery(goalsQueryOptions());
  const { data: habits = [] } = useQuery(habitsQueryOptions());
  const { data: journal = [] } = useQuery(journalQueryOptions());
  const { data: countdowns = [] } = useQuery(countdownsQueryOptions());

  const areas = useAreas();
  const { data: settings } = useQuery(settingsQueryOptions());
  const period = settings?.period ?? defaultPeriod();
  const stats = periodStats(period.start_date, period.end_date);
  const left = stats.daysLeft;
  const yearDone = stats.percent;
  const doneToday = habits.filter((h) => h.done_today).length;

  const live = goals.filter((g) => g.status !== "concluida");
  const finished = goals.filter((g) => g.status === "concluida");
  const activeCountdowns = countdowns.filter((c) => !c.ended && !c.hidden);

  return (
    <div className="mx-auto w-full max-w-6xl pt-8">
      {/* Bloco 1 — Cabeçalho & boas-vindas */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold sm:text-4xl">
            {greeting()}{profile?.display_name ? `, ${profile.display_name}` : ""}{" "}
            <span aria-hidden className="text-gold">✦</span>
          </h1>
          <p className="mt-1 text-sm text-muted-foreground capitalize">
            {todayLabel()}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/metas"
            search={{ area: undefined, status: "todas" }}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-input px-4 py-2 text-sm hover:bg-accent"
          >
            Ver metas <ArrowUpRight className="size-4" />
          </Link>
          <Link
            to="/metas"
            search={{ area: undefined, status: "todas" }}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-primary px-4 py-2 text-sm text-primary-foreground hover:opacity-90"
          >
            <Plus className="size-4" /> Nova meta
          </Link>
        </div>
      </header>

      {/* Bloco 2 — Frase do dia */}
      <section
        aria-label="Frase de hoje"
        className="panel mt-6 flex items-start gap-4 rounded-[1.5rem] px-6 py-5"
      >
        <span
          aria-hidden
          className="font-display text-5xl leading-[0.7] text-gold/70 select-none"
        >
          {"\u201C"}
        </span>
        <div className="min-w-0">
          <p className="text-[11px] tracking-[0.2em] text-gold uppercase">
            Frase de hoje
          </p>
          <p className="font-sans mt-1.5 text-[15px] leading-loose text-foreground/90">
            {phraseOfToday()}
          </p>
        </div>
      </section>

      {/* Bloco 3 — Contagens regressivas */}
      <div className="mt-4 grid gap-4 lg:grid-cols-[1.15fr_1fr]">
        <section className="panel halo rounded-[1.75rem] p-7">
          <p className="text-[11px] tracking-[0.2em] text-gold uppercase">
            Contagem regressiva
          </p>
          <p className="font-display mt-2 text-6xl leading-none font-semibold text-gold sm:text-7xl">
            {left}
            <span className="ml-2 text-xl font-normal text-muted-foreground">
              {left === 1 ? "dia" : "dias"}
            </span>
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            {stats.beforeStart ? `para começar em ${formatDateBR(period.start_date)}.` : `até ${formatDateBR(period.end_date)}.`}{" "}
            Sua jornada: <span className="text-foreground">{yearDone.toFixed(0)}%</span>.
          </p>
          <div
            className="mt-5 h-2 w-full overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={Math.round(yearDone)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progresso do período"
          >
            <div
              className="h-full rounded-full bg-gold transition-[width] duration-700"
              style={{ width: `${yearDone}%` }}
            />
          </div>
        </section>

        <section className="panel rounded-[1.75rem] p-7">
          <div className="flex items-center justify-between">
            <p className="text-[11px] tracking-[0.2em] text-muted-foreground uppercase">
              <EditableText id="painel.contagens" fallback="Suas contagens" />
            </p>
            <Link to="/contagens" className="text-xs text-primary hover:underline">
              Ver todas
            </Link>
          </div>
          {activeCountdowns.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">
              Nenhuma contagem personalizada ainda —{" "}
              <Link to="/contagens" className="text-primary hover:underline">
                criar a primeira
              </Link>
              .
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {activeCountdowns.slice(0, 4).map((c) => (
                <li key={c.id}>
                  <Link
                    to="/contagens/$countdownId"
                    params={{ countdownId: c.id }}
                    className="group block"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className={`size-2.5 shrink-0 rounded-full ${countdownColor(c.token)}`} aria-hidden />
                        <span className="truncate text-sm font-medium group-hover:text-primary">
                          {c.label}
                        </span>
                      </span>
                      <span className="shrink-0 text-sm font-semibold text-gold">
                        {c.daysLeft} {c.daysLeft === 1 ? "dia" : "dias"}
                      </span>
                    </div>
                    <p className="mt-0.5 pl-[18px] text-xs text-muted-foreground">
                      {c.beforeStart ? `começa em ${formatDateBR(c.start_date)}` : `até ${formatDateBR(c.end_date)}`} · {c.goalsDone}/{c.goalsTotal} metas
                    </p>
                    <div className="mt-1.5 ml-[18px] h-1.5 overflow-hidden rounded-full bg-muted">
                      <div className={`h-full rounded-full ${countdownColor(c.token)}`} style={{ width: `${c.percent}%` }} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Bloco 4 — Foco de hoje: hábitos e metas lado a lado */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="panel rounded-[1.75rem] p-7">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-lg font-medium"><EditableText id="painel.habitos" fallback="Hábitos de hoje" /></h2>
            <p className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{doneToday}</span> de {habits.length || 0} concluídos
            </p>
          </div>
          <ul className="mt-5 space-y-2.5">
            {habits.slice(0, 6).map((habit) => (
              <li key={habit.id} className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => void toggleHabit(habit.id, habit.done_today)}
                  className={`grid size-6 shrink-0 place-items-center rounded-lg border transition-colors ${
                    habit.done_today
                      ? "border-transparent bg-primary text-primary-foreground"
                      : "border-input hover:border-primary"
                  }`}
                  aria-pressed={habit.done_today}
                  aria-label={`Marcar ${habit.name}`}
                >
                  {habit.done_today && <Check className="size-3.5" />}
                </button>
                <span
                  className={`min-w-0 flex-1 truncate text-sm ${
                    habit.done_today ? "text-muted-foreground line-through" : ""
                  }`}
                >
                  {habit.name}
                </span>
                {habit.streak > 0 && (
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs text-gold">
                    <Flame className="size-3.5" /> {habit.streak}
                  </span>
                )}
              </li>
            ))}
            {habits.length === 0 && (
              <li className="text-sm text-muted-foreground">
                Nenhum ainda —{" "}
                <Link to="/habitos" className="text-primary hover:underline">
                  criar o primeiro
                </Link>
                .
              </li>
            )}
          </ul>
          {habits.length > 6 && (
            <Link to="/habitos" className="mt-4 inline-block text-xs text-primary hover:underline">
              Ver todos os hábitos
            </Link>
          )}
        </section>

        <section className="panel rounded-[1.75rem] p-7">
          <h2 className="font-display text-lg font-medium">
            {live.length ? <EditableText id="painel.metas" fallback="Metas em foco" /> : "Nada em andamento ainda"}
          </h2>
          <ul className="mt-4 space-y-3">
            {live.slice(0, 5).map((goal) => (
              <GoalRow key={goal.id} goal={goal} />
            ))}
            {live.length === 0 && (
              <li className="text-sm text-muted-foreground">
                <Link to="/metas" className="text-primary hover:underline">
                  Escreva sua primeira meta
                </Link>{" "}
                — comece pelo que importa agora, não pelo que falta.
              </li>
            )}
          </ul>
          {(finished.length > 0 || journal[0]) && (
            <div className="mt-6 border-t border-border pt-4">
              {finished.length > 0 && (
                <p className="text-sm text-muted-foreground">
                  <span className="font-semibold text-gold">{finished.length}</span>{" "}
                  {finished.length === 1 ? "meta concluída" : "metas concluídas"} até aqui —{" "}
                  <Link to="/vitorias" className="text-primary hover:underline">
                    ver vitórias
                  </Link>
                </p>
              )}
              {journal[0] && (
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  <span className="text-xs tracking-wide text-gold uppercase">
                    Última anotação
                  </span>
                  <br />
                  {journal[0].body.slice(0, 140)}
                  {journal[0].body.length > 140 ? "…" : ""}
                </p>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Bloco 5 — Resumo das áreas da vida */}
      <section className="mt-8">
        <h2 className="font-display text-lg font-medium"><EditableText id="painel.areas" fallback="Suas áreas" /></h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {areas.map((area) => {
            const inArea = goals.filter((g) => g.area === area.id);
            const pct =
              inArea.length === 0
                ? 0
                : inArea.reduce((sum, g) => sum + goalProgress(g), 0) / inArea.length;
            return (
              <Link
                key={area.id}
                to="/areas/$areaId"
                params={{ areaId: area.id }}
                className="panel group rounded-2xl p-5 transition-transform hover:-translate-y-0.5"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`size-2.5 rounded-full ${areaColor(areas, area.id)}`}
                    aria-hidden
                  />
                  <p className="truncate text-sm font-medium">{area.label}</p>
                </div>
                <p className="font-display mt-3 text-3xl font-semibold">
                  {pct.toFixed(0)}
                  <span className="text-base text-muted-foreground">%</span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {inArea.length === 0
                    ? "sem metas ainda"
                    : `${inArea.length} ${inArea.length === 1 ? "meta" : "metas"}`}
                </p>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function GoalRow({ goal }: { goal: GoalWithSteps }) {
  const areas = useAreas();
  const pct = goalProgress(goal);
  const paused = goal.status === "pausada";
  const areaLabel = areas.find((a) => a.id === goal.area)?.label;
  return (
    <li>
      <Link
        to="/metas/$goalId"
        params={{ goalId: goal.id }}
        className="group block"
      >
        <div className="flex items-baseline justify-between gap-3">
          <span className="flex min-w-0 items-center gap-2">
            {areaLabel && (
              <span
                className={`inline-block size-2 shrink-0 rounded-full ${areaColor(areas, goal.area)}`}
                title={areaLabel}
                aria-label={areaLabel}
              />
            )}
            <span className="truncate text-sm font-medium group-hover:text-primary">
              {goal.title}
            </span>
          </span>
          <span className="shrink-0 text-xs text-muted-foreground">
            {paused ? "pausada" : `${pct}%`}
          </span>
        </div>
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={`h-full rounded-full ${areaColor(areas, goal.area)} ${paused ? "opacity-40" : ""}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </Link>
    </li>
  );
}

async function toggleHabit(habitId: string, currentlyDone: boolean) {
  const day = todayISO();
  if (currentlyDone) await removeHabitLog(habitId, day);
  else await toggleHabitLog(habitId, day);
}
