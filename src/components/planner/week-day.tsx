import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Bell, Pencil, Repeat, Trash2 } from "lucide-react";
import { habitsQueryOptions } from "@/lib/queries";
import { removeHabitLog, toggleHabitLog } from "@/lib/mutations";
import {
  MONTHS,
  WEEKDAYS_LONG,
  WEEKDAYS_SHORT,
  deletePlannerItem,
  deletePlannerOccurrence,
  movePlannerEntry,
  postponePlannerEntry,
  parseISO,
  plannerNotesQueryOptions,
  savePlannerNote,
  todayISO,
  togglePlannerItem,
  weekDays,
  weekNumber,
  type PlannerEntry,
} from "@/lib/planner";
import { ItemForm, Paper, PaperCheck, useAreaStyle } from "./parts";

const dayMonth = (d: string) =>
  `${parseISO(d).getDate()} ${MONTHS[parseISO(d).getMonth()]!.slice(0, 3).toLowerCase()}`;

/* ------------------------------ Semanal ------------------------------ */

export function WeekView({ date, byDate }: { date: string; byDate: Map<string, PlannerEntry[]> }) {
  const days = weekDays(date);
  const [over, setOver] = useState<string | null>(null);
  const today = todayISO();
  const areaStyle = useAreaStyle();
  const { data: habits = [] } = useQuery(habitsQueryOptions());

  return (
    <Paper part="semana" label={`Semana ${weekNumber(date)}`}>
      <h2 className="paper-title text-3xl">
        Semana {weekNumber(date)}{" "}
        <small className="paper-muted text-base font-normal">
          {dayMonth(days[0]!)} — {dayMonth(days[6]!)}
        </small>
      </h2>
      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {days.map((d, i) => {
          const items = byDate.get(d) ?? [];
          return (
            <article
              key={d}
              aria-label={`${WEEKDAYS_LONG[i]}, ${parseISO(d).getDate()}`}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(d);
              }}
              onDragLeave={() => setOver((o) => (o === d ? null : o))}
              onDrop={(e) => {
                e.preventDefault();
                setOver(null);
                const id = e.dataTransfer.getData("text/plain");
                if (id && !id.endsWith(`@${d}`)) void movePlannerEntry(id, d);
              }}
              className={`paper-cell flex min-h-40 flex-col rounded-xl border p-2.5 ${d === today ? "bg-white outline-2 outline-[var(--paper-accent)]" : ""} ${over === d ? "ring-2 ring-[var(--paper-accent)]" : ""}`}
            >
              <Link
                to="/planner"
                search={{ v: "dia", d }}
                className="flex items-baseline justify-between border-b-2 border-dashed border-[var(--paper-rule)] pb-1.5 hover:opacity-80"
                aria-label={`Abrir ${WEEKDAYS_LONG[i]}, ${parseISO(d).getDate()}`}
              >
                <span className="paper-muted text-xs font-bold uppercase">{WEEKDAYS_SHORT[i]}</span>
                <b
                  className={`paper-title text-2xl ${d === today ? "!text-[var(--paper-accent)]" : ""}`}
                >
                  {parseISO(d).getDate()}
                </b>
              </Link>
              <ul className="mt-2 flex flex-1 flex-col gap-1.5">
                {items.map((it) => (
                  <li
                    key={it.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", it.id);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    title="Arraste para outro dia"
                    className="group flex cursor-grab items-start gap-1.5 text-xs leading-snug active:cursor-grabbing"
                  >
                    <PaperCheck
                      checked={it.done}
                      label={it.title}
                      onToggle={() => void togglePlannerItem(it.id)}
                    />
                    <span
                      className={`min-w-0 flex-1 break-words ${it.done ? "paper-muted line-through" : ""}`}
                    >
                      {it.time && <b className="font-bold">{it.time} </b>}
                      {it.title}
                      {it.recurring && (
                        <Repeat aria-label="Repete" className="paper-muted ml-1 inline size-3" />
                      )}
                    </span>
                    {!it.done && (
                      <button
                        type="button"
                        aria-label={`Adiar ${it.title} para o dia seguinte`}
                        title="Adiar para o dia seguinte"
                        onClick={() => void postponePlannerEntry(it)}
                        className="paper-muted shrink-0 opacity-50 group-hover:opacity-100 hover:text-[var(--paper-accent)]"
                      >
                        <ArrowRight className="size-3.5" />
                      </button>
                    )}
                    {it.area && (
                      <i
                        className="area-dot mt-1 size-2 shrink-0 rounded-full"
                        style={areaStyle(it.area)}
                      />
                    )}
                  </li>
                ))}
              </ul>
              <ItemForm date={d} compact />
              {habits.length > 0 && (
                <div
                  className="mt-2 flex flex-wrap justify-center gap-1 border-t border-dashed border-[var(--paper-rule)] pt-2"
                  aria-label="Hábitos do dia"
                >
                  {habits.map((h) => {
                    const on = h.logs.includes(d);
                    return (
                      <button
                        key={h.id}
                        type="button"
                        disabled={d > today}
                        aria-pressed={on}
                        aria-label={`${h.name}, ${WEEKDAYS_LONG[i]}`}
                        title={h.name}
                        onClick={() =>
                          void (on ? removeHabitLog(h.id, d) : toggleHabitLog(h.id, d))
                        }
                        style={areaStyle(h.area)}
                        className={`size-3 rounded-full border-[1.5px] border-[var(--area,var(--paper-accent))] disabled:opacity-30 ${on ? "area-dot" : ""}`}
                      />
                    );
                  })}
                </div>
              )}
            </article>
          );
        })}
      </div>
      <p className="paper-muted mt-3 text-xs italic">
        Arraste um item para outro dia ou use a setinha para adiar. As bolinhas embaixo de cada dia
        são os hábitos (cheia = feito). Toque no dia para abrir a página diária.
      </p>
    </Paper>
  );
}

/* ------------------------------ Diária ------------------------------ */

export function DayView({ date, byDate }: { date: string; byDate: Map<string, PlannerEntry[]> }) {
  const d = parseISO(date);
  const items = byDate.get(date) ?? [];
  const timed = items.filter((i) => i.time);
  const tasks = items.filter((i) => !i.time);
  const { data: habits = [] } = useQuery(habitsQueryOptions());
  const areaStyle = useAreaStyle();
  const [editing, setEditing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const today = todayISO();

  // Linha do tempo das 8h às 18h, esticada se houver compromisso fora disso.
  const hours = timed.map((i) => Number(i.time!.slice(0, 2)));
  const from = Math.min(8, ...hours);
  const to = Math.max(18, ...hours);

  const row = (it: PlannerEntry) => {
    if (deleting === it.id)
      return (
        <div
          key={it.id}
          role="alertdialog"
          aria-label={`Apagar ${it.title}`}
          className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-[var(--paper-rule)] px-2.5 py-2 text-sm"
        >
          <span className="mr-auto">Apagar "{it.title}"?</span>
          <button
            type="button"
            className="rounded-md border px-2 py-0.5 text-xs"
            onClick={() => {
              void deletePlannerOccurrence(it.id);
              setDeleting(null);
            }}
          >
            Só neste dia
          </button>
          <button
            type="button"
            className="rounded-md border px-2 py-0.5 text-xs text-red-700"
            onClick={() => {
              void deletePlannerItem(it.id);
              setDeleting(null);
            }}
          >
            Toda a repetição
          </button>
          <button type="button" className="px-1 text-xs" onClick={() => setDeleting(null)}>
            Cancelar
          </button>
        </div>
      );
    if (editing === it.id)
      return <ItemForm key={it.id} date={date} item={it} onDone={() => setEditing(null)} />;
    return (
      <div
        key={it.id}
        className={`group flex items-start gap-2 ${it.time ? "area-chip rounded-lg px-2.5 py-1.5" : "border-b border-[var(--paper-rule)] py-1.5"}`}
        style={areaStyle(it.area)}
      >
        <span className="mt-0.5">
          <PaperCheck
            checked={it.done}
            label={it.title}
            onToggle={() => void togglePlannerItem(it.id)}
          />
        </span>
        <div className={`min-w-0 flex-1 text-sm ${it.done ? "paper-muted line-through" : ""}`}>
          {it.time && <b className="font-bold">{it.time} </b>}
          {it.title}
          {it.recurring && (
            <Repeat aria-label="Repete" className="paper-muted ml-1.5 inline size-3.5" />
          )}
          {it.alert !== null && it.alert !== undefined && (
            <Bell aria-label="Com aviso" className="paper-muted ml-1 inline size-3.5" />
          )}
          {it.notes && <small className="paper-muted block text-xs">{it.notes}</small>}
        </div>
        {!it.done && (
          <button
            type="button"
            aria-label={`Adiar ${it.title} para amanhã`}
            title="Adiar para amanhã"
            onClick={() => void postponePlannerEntry(it)}
            className="paper-muted opacity-60 hover:opacity-100"
          >
            <ArrowRight className="size-3.5" />
          </button>
        )}
        {!it.time && it.area && <i className="area-dot mt-1.5 size-2 shrink-0 rounded-full" />}
        <button
          type="button"
          aria-label={`Editar ${it.title}`}
          onClick={() => setEditing(it.id)}
          className="paper-muted opacity-60 hover:opacity-100"
        >
          <Pencil className="size-3.5" />
        </button>
        <button
          type="button"
          aria-label={`Apagar ${it.title}`}
          onClick={() => {
            if (it.recurring) setDeleting(it.id);
            else if (window.confirm(`Apagar "${it.title}"?`)) void deletePlannerItem(it.id);
          }}
          className="paper-muted opacity-60 hover:text-red-700 hover:opacity-100"
        >
          <Trash2 className="size-3.5" />
        </button>
      </div>
    );
  };

  return (
    <Paper
      part="dia"
      label={`${WEEKDAYS_LONG[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()]}`}
    >
      <h2 className="paper-title text-3xl">
        {WEEKDAYS_LONG[d.getDay()]}, {d.getDate()}{" "}
        <small className="paper-muted text-base font-normal">
          de {MONTHS[d.getMonth()]!.toLowerCase()}
        </small>
      </h2>
      <div className="mt-5 grid gap-8 lg:grid-cols-[1.25fr_1fr]">
        <div>
          <h3 className="paper-label">Compromissos</h3>
          <ol className="mt-2">
            {Array.from({ length: to - from + 1 }, (_, k) => from + k).map((h) => {
              const here = timed.filter((i) => Number(i.time!.slice(0, 2)) === h);
              return (
                <li key={h} className="flex min-h-11 gap-3">
                  <span className="paper-muted w-11 shrink-0 pt-1 text-xs font-semibold tabular-nums">
                    {String(h).padStart(2, "0")}:00
                  </span>
                  <div className="flex flex-1 flex-col gap-1 border-t border-dashed border-[var(--paper-rule)] pt-1">
                    {here.map(row)}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
        <div>
          <h3 className="paper-label">Tarefas</h3>
          <div className="mt-1">{tasks.map(row)}</div>
          {tasks.length === 0 && (
            <p className="paper-muted mt-2 text-sm">Nenhuma tarefa para este dia.</p>
          )}
          <ItemForm date={date} />
          <p className="paper-muted mt-1 text-xs">
            Com horário, vira compromisso na linha do tempo; sem horário, fica nas tarefas.
          </p>

          <h3 className="paper-label mt-6">Hábitos {date === today ? "de hoje" : "do dia"}</h3>
          {habits.length === 0 ? (
            <p className="paper-muted mt-2 text-sm">
              Nenhum hábito ainda.{" "}
              <Link to="/habitos" className="font-medium text-[var(--paper-accent)] underline">
                Crie na aba Hábitos
              </Link>
              .
            </p>
          ) : (
            <ul className="mt-1">
              {habits.map((h) => {
                const on = h.logs.includes(date);
                return (
                  <li
                    key={h.id}
                    className="flex items-center gap-2 border-b border-[var(--paper-rule)] py-1.5 text-sm"
                  >
                    {date > today ? (
                      <span className="paper-check size-4 rounded-full opacity-30" aria-hidden />
                    ) : (
                      <PaperCheck
                        round
                        checked={on}
                        label={h.name}
                        style={areaStyle(h.area)}
                        onToggle={() =>
                          void (on ? removeHabitLog(h.id, date) : toggleHabitLog(h.id, date))
                        }
                      />
                    )}
                    <span className={on ? "paper-muted line-through" : ""}>{h.name}</span>
                  </li>
                );
              })}
            </ul>
          )}

          <DayNote date={date} />
        </div>
      </div>
    </Paper>
  );
}

function DayNote({ date }: { date: string }) {
  const { data: notes = [] } = useQuery(plannerNotesQueryOptions());
  const saved = notes.find((n) => n.id === date)?.text ?? "";
  const [text, setText] = useState(saved);
  useEffect(() => setText(saved), [saved, date]);
  return (
    <div className="sticky-note mt-6 rounded-sm p-3">
      <label htmlFor={`nota-${date}`} className="text-sm font-bold">
        Nota do dia
      </label>
      <textarea
        id={`nota-${date}`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          if (text.trim() !== saved) void savePlannerNote(date, text);
        }}
        maxLength={1000}
        rows={3}
        placeholder="Escreva algo para lembrar deste dia…"
        className="mt-1 w-full resize-y !border-0 !bg-transparent font-[family-name:var(--font-paper)] text-[15px] !text-[#4a3b10] outline-none placeholder:!text-[#4a3b10]/50"
      />
    </div>
  );
}
