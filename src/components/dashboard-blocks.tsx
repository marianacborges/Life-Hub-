import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, Check, Flame, Plus, Sparkles, Star } from "lucide-react";
import { removeHabitLog, toggleHabitLog } from "@/lib/mutations";
import { PriorityBadge } from "@/components/priority";
import { calendarEventsQueryOptions, eventsByDate } from "@/lib/calendar-events";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { monthStars, weekRecap } from "@/lib/motivation";
import { PauseToday, usePauses } from "@/components/pause-days";
import { goalsQueryOptions, habitsQueryOptions, useAreas } from "@/lib/queries";
import {
  plannerItemsQueryOptions,
  savePlannerItem,
  expandItems,
  postponePlannerEntry,
  sortItems,
  todayISO,
  togglePlannerItem,
} from "@/lib/planner";

/* --------------------------- Agenda de hoje --------------------------- */

export function TodayAgenda() {
  const { data: items = [] } = useQuery(plannerItemsQueryOptions());
  const areas = useAreas();
  const today = todayISO();
  const list = sortItems(expandItems(items, today, today));
  const { data: stored = [] } = useQuery(calendarEventsQueryOptions());
  const events = eventsByDate(stored, today, today).get(today) ?? [];
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("");
  const color = (id: string | null) => {
    const token = areas.find((a) => a.id === id)?.token;
    return token ? `var(--${token})` : "var(--primary)";
  };

  async function add(e: React.FormEvent) {
    e.preventDefault();
    try {
      await savePlannerItem({ date: today, title, time: time || null, notes: "", area: null });
      setTitle("");
      setTime("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível adicionar.");
    }
  }

  const done = list.filter((i) => i.done).length;
  return (
    <section aria-label="Agenda de hoje" className="panel flex flex-col rounded-[1.75rem] p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display flex items-center gap-2 text-lg">
          <CalendarDays className="size-5 text-link" /> Agenda de hoje
        </h2>
        <Link
          to="/planner"
          search={{ v: "dia", d: today }}
          className="text-xs text-link hover:underline"
        >
          Abrir no planner
        </Link>
      </div>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {list.length === 0 ? "Nada marcado para hoje." : `${done} de ${list.length} feitos`}
      </p>
      {events.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Datas de hoje">
          {events.map((ev) => (
            <li
              key={ev.id}
              className="flex items-center gap-1.5 rounded-full bg-gold/15 px-2.5 py-1 text-xs font-semibold text-gold"
            >
              <Star aria-hidden className="size-3 fill-current" /> {ev.title}
            </li>
          ))}
        </ul>
      )}
      <ul className="mt-3 flex-1 space-y-1.5">
        {list.map((it) => (
          <li key={it.id} className="flex items-center gap-2.5 text-sm">
            <button
              type="button"
              role="checkbox"
              aria-checked={it.done}
              aria-label={it.title}
              onClick={() => void togglePlannerItem(it.id)}
              className={`grid size-5 shrink-0 place-items-center rounded-md border ${it.done ? "border-transparent bg-primary text-primary-foreground" : "border-input"}`}
            >
              {it.done && <Check className="size-3.5" />}
            </button>
            <span className="w-11 shrink-0 text-xs text-muted-foreground tabular-nums">
              {it.time ?? "—"}
            </span>
            <span
              className={`min-w-0 flex-1 truncate ${it.done ? "text-muted-foreground line-through" : ""}`}
            >
              {it.priority && <PriorityBadge p={it.priority} className="mr-1.5" />}
              {it.title}
            </span>
            {!it.done && (
              <button
                type="button"
                aria-label={`Adiar ${it.title} para amanhã`}
                title="Adiar para amanhã"
                onClick={() => void postponePlannerEntry(it)}
                className="shrink-0 text-muted-foreground hover:text-foreground"
              >
                <ArrowRight className="size-4" />
              </button>
            )}{" "}
            {it.area && (
              <i
                aria-hidden
                className="size-2 shrink-0 rounded-full"
                style={{ background: color(it.area) }}
              />
            )}
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="mt-4 flex gap-2" aria-label="Adicionar à agenda de hoje">
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          placeholder="Adicionar compromisso ou tarefa"
          aria-label="Título"
          className="h-9 min-w-0 flex-1"
        />
        <Input
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
          aria-label="Horário (opcional)"
          className="h-9 w-[6.5rem]"
        />
        <Button
          type="submit"
          size="icon"
          aria-label="Adicionar"
          disabled={!title.trim()}
          className="size-9 shrink-0"
        >
          <Plus className="size-4" />
        </Button>
      </form>
    </section>
  );
}

/* --------------------------- Resumo da semana --------------------------- */

const DOW = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function WeekRecap() {
  const { data: habits = [] } = useQuery(habitsQueryOptions());
  const { data: goals = [] } = useQuery(goalsQueryOptions());
  const { data: items = [] } = useQuery(plannerItemsQueryOptions());
  const { set: pauses } = usePauses();
  const r = weekRecap({
    pauses,
    exempt: new Set(habits.filter((h) => h.pause_exempt).map((h) => h.id)),
    logs: habits.flatMap((h) => h.logs.map((day) => ({ habit_id: h.id, day }))),
    steps: goals.flatMap((g) => g.steps),
    plannerItems: items,
  });
  const max = Math.max(1, ...r.perDay.map((p) => p.count));
  const stat = (n: number | string, label: string) => (
    <div className="rounded-2xl bg-muted/60 px-3 py-2.5">
      <p className="font-display text-2xl leading-none text-foreground">{n}</p>
      <p className="mt-1 text-xs text-foreground/80">{label}</p>
    </div>
  );
  return (
    <section aria-label="Resumo da semana" className="panel flex flex-col rounded-[1.75rem] p-6">
      <h2 className="font-display flex items-center gap-2 text-lg">
        <Sparkles className="size-5 text-link" /> Sua semana
      </h2>
      <p className="mt-0.5 text-xs text-muted-foreground">Últimos 7 dias</p>
      <div className="mt-3 hidden grid-cols-2 gap-2 md:grid">
        {stat(r.habits, r.habits === 1 ? "hábito feito" : "hábitos feitos")}
        {stat(r.steps, r.steps === 1 ? "etapa de meta" : "etapas de metas")}
        {stat(r.tasksTotal ? `${r.tasksDone}/${r.tasksTotal}` : 0, "da agenda feitos")}
        {stat(
          r.bestStreak,
          r.bestStreak === 1 ? "dia seguido (recorde)" : "dias seguidos (recorde)",
        )}
      </div>
      <div
        className="mt-4 flex flex-1 items-end gap-1.5"
        role="img"
        aria-label={`Hábitos por dia: ${r.perDay.map((p) => `${DOW[new Date(`${p.day}T12:00:00`).getDay()]} ${p.count}`).join(", ")}`}
      >
        {r.perDay.map((p) => (
          <div key={p.day} className="flex flex-1 flex-col items-center gap-1">
            <div className="flex h-14 w-full items-end">
              <div
                className="w-full rounded-md bg-primary/80"
                style={{
                  height: `${Math.max(6, (p.count / max) * 100)}%`,
                  opacity: p.count ? 1 : 0.25,
                }}
                title={`${p.count} hábitos`}
              />
            </div>
            <span
              className={`text-xs ${p.day === todayISO() ? "font-semibold text-foreground" : "text-muted-foreground"}`}
            >
              {DOW[new Date(`${p.day}T12:00:00`).getDay()]}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

/* --------------------------- Progresso do mês --------------------------- */

/** Porcentagem de "dias estrela" do mês: todos os hábitos e tarefas do dia concluídos. */
export function MonthProgress() {
  const { data: habits = [] } = useQuery(habitsQueryOptions());
  const { data: items = [] } = useQuery(plannerItemsQueryOptions());
  const now = new Date();
  const first = todayISO().slice(0, 8) + "01";
  const { set: pauses } = usePauses();
  const r = monthStars({ habits, pauses, entries: expandItems(items, first, todayISO()) }, now);
  const month = now.toLocaleDateString("pt-BR", { month: "long" });
  return (
    <section aria-label="Progresso do mês" className="panel rounded-[1.75rem] p-7">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-xs tracking-[0.2em] text-gold uppercase">Progresso do mês</p>
        <p className="text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">{r.stars}</span>{" "}
          {r.stars === 1 ? "dia estrela" : "dias estrela"} em {r.elapsed}{" "}
          {r.elapsed === 1 ? "dia" : "dias"} de {month}
        </p>
      </div>
      <p className="font-display mt-2 text-5xl leading-none font-semibold text-gold">
        {r.percent}%
      </p>
      <div
        className="mt-4 h-2 w-full overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuenow={r.percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Dias estrela no mês"
      >
        <div
          className="h-full rounded-full bg-gold transition-[width] duration-700"
          style={{ width: `${r.percent}%` }}
        />
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Dia estrela: quando você conclui todos os hábitos e todas as tarefas do dia.
      </p>
    </section>
  );
}

/* ------------------------ Hoje (Painel no celular) ------------------------ */

/**
 * Card "Hoje" do celular: compromissos e hábitos do dia juntos, com o anel do dia estrela
 * (todos os hábitos e tarefas do dia feitos) e um campo só para adicionar ao dia.
 */
export function TodayCard() {
  const { data: items = [] } = useQuery(plannerItemsQueryOptions());
  const { data: habits = [] } = useQuery(habitsQueryOptions());
  const { data: stored = [] } = useQuery(calendarEventsQueryOptions());
  const areas = useAreas();
  const today = todayISO();
  const list = sortItems(expandItems(items, today, today));
  const events = eventsByDate(stored, today, today).get(today) ?? [];
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("");
  // Dia de pausa: hábito não feito fica neutro (sai da conta do anel).
  const { set: pauses } = usePauses();
  const counted = pauses.has(today) ? habits.filter((h) => h.done_today || h.pause_exempt) : habits;
  const total = list.length + counted.length;
  const done = list.filter((i) => i.done).length + counted.filter((h) => h.done_today).length;
  const missing = total - done;
  const R = 24;
  const C = 2 * Math.PI * R;
  const color = (id: string | null) => {
    const token = areas.find((a) => a.id === id)?.token;
    return token ? `var(--${token})` : "var(--primary)";
  };

  async function add(e: React.FormEvent) {
    e.preventDefault();
    try {
      await savePlannerItem({ date: today, title, time: time || null, notes: "", area: null });
      setTitle("");
      setTime("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível adicionar.");
    }
  }

  const check = (on: boolean) =>
    `grid size-6 shrink-0 place-items-center rounded-full border-2 ${on ? "border-transparent bg-primary text-primary-foreground" : "border-muted-foreground"}`;

  return (
    <section aria-label="Hoje" className="panel rounded-[1.75rem] p-5">
      <div className="flex items-center gap-3">
        <svg
          viewBox="0 0 56 56"
          className="size-14 shrink-0"
          role="img"
          aria-label={`${done} de ${total} feitos hoje`}
        >
          <circle cx="28" cy="28" r={R} fill="none" stroke="var(--muted)" strokeWidth="6" />
          <circle
            cx="28"
            cy="28"
            r={R}
            fill="none"
            stroke="var(--link)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={`${total ? (done / total) * C : 0} ${C}`}
            transform="rotate(-90 28 28)"
          />
          <text
            x="28"
            y="33"
            textAnchor="middle"
            fontSize="14"
            fontWeight="600"
            fill="currentColor"
          >
            {done}/{total}
          </text>
        </svg>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-xl font-semibold">Hoje</h2>
          <p className="text-sm text-muted-foreground">
            {total === 0
              ? "Nada marcado ainda."
              : missing === 0
                ? "Dia estrela! ★"
                : `${missing === 1 ? "Falta 1" : `Faltam ${missing}`} para um dia estrela ★`}
          </p>
        </div>
        <Link to="/planner" search={{ v: "dia", d: today }} className="shrink-0 text-sm text-link">
          Planner ›
        </Link>
      </div>

      {habits.length > 0 && <PauseToday className="mt-3" />}

      {events.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Datas de hoje">
          {events.map((ev) => (
            <li
              key={ev.id}
              className="flex items-center gap-1.5 rounded-full bg-gold/15 px-2.5 py-1 text-xs font-semibold text-gold"
            >
              <Star aria-hidden className="size-3 fill-current" /> {ev.title}
            </li>
          ))}
        </ul>
      )}

      {list.length > 0 && (
        <ul className="mt-3 space-y-0.5" aria-label="Compromissos e tarefas">
          {list.map((it) => (
            <li key={it.id} className="flex min-h-10 items-center gap-3">
              <button
                type="button"
                role="checkbox"
                aria-checked={it.done}
                aria-label={it.title}
                onClick={() => void togglePlannerItem(it.id)}
                className={check(it.done)}
              >
                {it.done && <Check className="size-3.5" />}
              </button>
              <span
                className={`min-w-0 flex-1 truncate ${it.done ? "text-muted-foreground line-through" : ""}`}
              >
                {it.priority && <PriorityBadge p={it.priority} className="mr-1.5" />}
                {it.time ? `${it.time} · ` : ""}
                {it.title}
              </span>
              {!it.done && (
                <button
                  type="button"
                  aria-label={`Adiar ${it.title} para amanhã`}
                  onClick={() => void postponePlannerEntry(it)}
                  className="grid size-8 shrink-0 place-items-center text-muted-foreground"
                >
                  <ArrowRight className="size-4" />
                </button>
              )}
              {it.area && (
                <i
                  aria-hidden
                  className="size-2 shrink-0 rounded-full"
                  style={{ background: color(it.area) }}
                />
              )}
            </li>
          ))}
        </ul>
      )}

      {habits.length > 0 && (
        <ul
          className={`space-y-0.5 ${list.length > 0 ? "mt-2 border-t border-border pt-2" : "mt-3"}`}
          aria-label="Hábitos de hoje"
        >
          {habits.map((h) => (
            <li key={h.id} className="flex min-h-10 items-center gap-3">
              <button
                type="button"
                role="checkbox"
                aria-checked={h.done_today}
                aria-label={h.name}
                onClick={() =>
                  void (h.done_today ? removeHabitLog(h.id, today) : toggleHabitLog(h.id, today))
                }
                className={check(h.done_today)}
              >
                {h.done_today && <Check className="size-3.5" />}
              </button>
              <span
                className={`min-w-0 flex-1 truncate ${h.done_today ? "text-muted-foreground line-through" : ""}`}
              >
                {h.name}
              </span>
              {h.streak > 0 && (
                <span
                  className="inline-flex shrink-0 items-center gap-1 text-xs text-gold"
                  aria-label={`${h.streak} dias seguidos`}
                >
                  <Flame className="size-3.5" aria-hidden /> {h.streak}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={add} className="mt-3 flex flex-wrap gap-2" aria-label="Adicionar ao dia">
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          placeholder="Adicionar ao dia"
          aria-label="Título"
          className="h-10 min-w-0 flex-1 basis-full"
        />
        {title.trim() && (
          <>
            <Input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              aria-label="Horário (opcional)"
              className="h-10 w-32"
            />
            <Button type="submit" className="h-10 flex-1 rounded-xl">
              <Plus className="size-4" /> Adicionar
            </Button>
          </>
        )}
      </form>
    </section>
  );
}
