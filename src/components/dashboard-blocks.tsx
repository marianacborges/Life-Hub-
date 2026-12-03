import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, Check, Plus, Sparkles, Star } from "lucide-react";
import { calendarEventsQueryOptions, eventsByDate } from "@/lib/calendar-events";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { monthStars, suggestDay, weekRecap, type DaySuggestion } from "@/lib/motivation";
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
  const [suggesting, setSuggesting] = useState(false);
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
          <CalendarDays className="size-5 text-primary" /> Agenda de hoje
        </h2>
        <span className="flex-1" />
        <button
          type="button"
          onClick={() => setSuggesting((v) => !v)}
          aria-expanded={suggesting}
          className="text-xs text-primary hover:underline"
        >
          Sugerir do dia
        </button>
        <Link
          to="/planner"
          search={{ v: "dia", d: today }}
          className="text-xs text-primary hover:underline"
        >
          Abrir no planner
        </Link>
      </div>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {list.length === 0 ? "Nada marcado para hoje." : `${done} de ${list.length} feitos`}
      </p>
      {suggesting && <DaySuggestions agenda={list} onClose={() => setSuggesting(false)} />}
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

const DOW = ["D", "S", "T", "Q", "Q", "S", "S"];

export function WeekRecap() {
  const { data: habits = [] } = useQuery(habitsQueryOptions());
  const { data: goals = [] } = useQuery(goalsQueryOptions());
  const { data: items = [] } = useQuery(plannerItemsQueryOptions());
  const r = weekRecap({
    logs: habits.flatMap((h) => h.logs.map((day) => ({ habit_id: h.id, day }))),
    steps: goals.flatMap((g) => g.steps),
    plannerItems: items,
  });
  const max = Math.max(1, ...r.perDay.map((p) => p.count));
  const stat = (n: number | string, label: string) => (
    <div className="rounded-2xl bg-muted/60 px-3 py-2.5">
      <p className="font-display text-2xl leading-none text-foreground">{n}</p>
      <p className="mt-1 text-xs text-muted-foreground">{label}</p>
    </div>
  );
  return (
    <section aria-label="Resumo da semana" className="panel flex flex-col rounded-[1.75rem] p-6">
      <h2 className="font-display flex items-center gap-2 text-lg">
        <Sparkles className="size-5 text-primary" /> Sua semana
      </h2>
      <p className="mt-0.5 text-xs text-muted-foreground">Últimos 7 dias</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {stat(r.habits, r.habits === 1 ? "hábito feito" : "hábitos feitos")}
        {stat(r.steps, r.steps === 1 ? "etapa de meta" : "etapas de metas")}
        {stat(r.tasksTotal ? `${r.tasksDone}/${r.tasksTotal}` : 0, "da agenda feitos")}
        {stat(
          r.bestStreak,
          r.bestStreak === 1 ? "dia seguido (recorde)" : "dias seguidos (recorde)",
        )}
      </div>
      <div className="mt-4 flex flex-1 items-end gap-1.5" aria-label="Hábitos por dia" role="img">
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
              className={`text-[10px] ${p.day === todayISO() ? "font-semibold text-foreground" : "text-muted-foreground"}`}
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
  const r = monthStars({ habits, entries: expandItems(items, first, todayISO()) }, now);
  const month = now.toLocaleDateString("pt-BR", { month: "long" });
  return (
    <section aria-label="Progresso do mês" className="panel mt-4 rounded-[1.75rem] p-7">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-[11px] tracking-[0.2em] text-gold uppercase">Progresso do mês</p>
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

/* --------------------------- Sugerir do dia --------------------------- */

/** Sugestões para o dia. Nada é salvo até tocar em "Adicionar à agenda". */
function DaySuggestions({
  agenda,
  onClose,
}: {
  agenda: { id: string; title: string; time: string | null; done: boolean }[];
  onClose: () => void;
}) {
  const { data: goals = [] } = useQuery(goalsQueryOptions());
  const { data: habits = [] } = useQuery(habitsQueryOptions());
  const [list] = useState<DaySuggestion[]>(() => suggestDay({ agenda, goals, habits }));
  const [picked, setPicked] = useState<Set<string>>(
    () => new Set(list.filter((s) => !s.inAgenda).map((s) => s.key)),
  );
  const toAdd = list.filter((s) => !s.inAgenda && picked.has(s.key));

  async function confirm() {
    try {
      for (const s of toAdd)
        await savePlannerItem({
          date: todayISO(),
          title: s.title,
          time: null,
          notes: "",
          area: null,
        });
      toast.success(
        toAdd.length === 1
          ? "1 item adicionado à agenda."
          : `${toAdd.length} itens adicionados à agenda.`,
      );
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível adicionar.");
    }
  }

  return (
    <div
      role="region"
      aria-label="Sugestões do dia"
      className="mt-3 rounded-2xl border border-dashed border-primary/50 p-3"
    >
      <p className="text-xs text-muted-foreground">
        {list.length === 0
          ? "Nada para sugerir agora: hábitos feitos e metas sem etapas em aberto."
          : "Sugestões para hoje. Nada é salvo até você confirmar."}
      </p>
      <ul className="mt-2 space-y-1.5">
        {list.map((s) => (
          <li key={s.key} className="flex items-center gap-2.5 text-sm">
            {s.inAgenda ? (
              <span className="grid size-5 shrink-0 place-items-center text-muted-foreground">
                <CalendarDays className="size-3.5" />
              </span>
            ) : (
              <button
                type="button"
                role="checkbox"
                aria-checked={picked.has(s.key)}
                aria-label={s.title}
                onClick={() =>
                  setPicked((p) => {
                    const n = new Set(p);
                    if (n.has(s.key)) n.delete(s.key);
                    else n.add(s.key);
                    return n;
                  })
                }
                className={`grid size-5 shrink-0 place-items-center rounded-md border ${picked.has(s.key) ? "border-transparent bg-primary text-primary-foreground" : "border-input"}`}
              >
                {picked.has(s.key) && <Check className="size-3.5" />}
              </button>
            )}
            <span className="min-w-0 flex-1 truncate">{s.title}</span>
            <span className="shrink-0 text-xs text-muted-foreground">
              {s.inAgenda ? "já na agenda" : s.detail}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => void confirm()} disabled={toAdd.length === 0}>
          Adicionar à agenda{toAdd.length ? ` (${toAdd.length})` : ""}
        </Button>
        <Button size="sm" variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}
