import { PriorityBadge } from "@/components/priority";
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
  choosePlannerOption,
  weekDays,
  weekNumber,
  weekNoteId,
  startOfWeek,
  weekGoalsQueryOptions,
  addWeekGoal,
  toggleWeekGoal,
  deleteWeekGoal,
  type PlannerEntry,
} from "@/lib/planner";
import { ItemForm, Paper, PaperCheck, useAreaStyle } from "./parts";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { DayEvents, EventTag, useEventsByDate } from "./events";
import { PauseIcon, usePauses } from "@/components/pause-days";
import { pauseLabel } from "@/lib/pause-days";

const dayMonth = (d: string) =>
  `${parseISO(d).getDate()} ${MONTHS[parseISO(d).getMonth()]!.slice(0, 3).toLowerCase()}`;

/* ------------------------------ Semanal ------------------------------ */

/** Semana em colunas altas (domingo a sábado), com notas e metas da semana ao lado. */
export function WeekView({ date, byDate }: { date: string; byDate: Map<string, PlannerEntry[]> }) {
  const days = weekDays(date);
  const [editing, setEditing] = useState<PlannerEntry | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const today = todayISO();
  const areaStyle = useAreaStyle();
  const { data: habits = [] } = useQuery(habitsQueryOptions());
  const months = new Set(days.map((d) => parseISO(d).getMonth()));
  const events = useEventsByDate(days[0]!, days[6]!);
  const { byDay: pauses } = usePauses();
  const year = parseISO(days[3]!).getFullYear();

  return (
    <Paper part="semana" label={`Semana ${weekNumber(date)}`}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="paper-title text-4xl sm:text-5xl">
          Semana {weekNumber(date)}{" "}
          <small className="paper-muted block text-base font-normal sm:inline">
            {dayMonth(days[0]!)} — {dayMonth(days[6]!)}
          </small>
        </h2>
        <nav
          aria-label="Meses"
          className="week-line grid grid-cols-6 border-t border-l text-center text-[11px] font-semibold uppercase"
        >
          {MONTHS.map((m, k) => (
            <Link
              key={m}
              to="/planner"
              search={{ v: "mes", d: `${year}-${String(k + 1).padStart(2, "0")}-01` }}
              aria-label={m}
              className={`week-line border-r border-b px-2.5 py-1 sm:px-3.5 ${months.has(k) ? "bg-[var(--paper-accent)] text-white" : "text-[var(--paper-accent)] hover:bg-white"}`}
            >
              {m.slice(0, 3)}
            </Link>
          ))}
        </nav>
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-[minmax(0,1fr)_13.5rem]">
        <div className="week-line grid grid-cols-1 border-t border-l sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          {days.map((d, i) => {
            const items = byDate.get(d) ?? [];
            const isToday = d === today;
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
                className={`week-line flex min-h-36 min-w-0 flex-col border-r border-b sm:min-h-52 xl:min-h-[34rem] ${isToday ? "bg-white" : ""} ${over === d ? "ring-2 ring-[var(--paper-accent)] ring-inset" : ""}`}
              >
                <Link
                  to="/planner"
                  search={{ v: "dia", d }}
                  className={`week-line flex items-center justify-center gap-2 border-b px-1 py-2 hover:opacity-80 xl:flex-col xl:gap-0.5 ${isToday ? "bg-[var(--paper-accent)] text-white" : "text-[var(--paper-accent)]"}`}
                  aria-label={`Abrir ${WEEKDAYS_LONG[i]}, ${parseISO(d).getDate()}${pauses.get(d) ? `, dia de pausa: ${pauseLabel(pauses.get(d)!.kind).toLowerCase()}` : ""}`}
                >
                  <span className="text-[11px] font-semibold tracking-wide uppercase">
                    {WEEKDAYS_LONG[i]!.replace("-feira", "")}
                  </span>
                  <b className="inline-flex items-center gap-1 font-[family-name:var(--font-paper)] text-xl leading-none">
                    {parseISO(d).getDate()}
                    {pauses.get(d) && <PauseIcon kind={pauses.get(d)!.kind} className="size-4" />}
                  </b>
                </Link>
                {events.has(d) && (
                  <div className="flex flex-col gap-1 px-2 pt-2 text-[11px]">
                    {events.get(d)!.map((ev) => (
                      <EventTag key={ev.id} ev={ev} wrap />
                    ))}
                  </div>
                )}
                <ul className="flex flex-col gap-1.5 p-2">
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
                      <button
                        type="button"
                        onClick={() => setEditing(it)}
                        aria-label={`Editar ${it.title}`}
                        title="Toque para editar"
                        className={`min-w-0 flex-1 cursor-pointer text-left [overflow-wrap:break-word] hover:underline ${it.done ? "paper-muted line-through" : ""}`}
                      >
                        {it.priority && (
                          <PriorityBadge p={it.priority} className="mr-1 align-middle" />
                        )}
                        {it.time && <b className="font-bold">{it.time} </b>}
                        {it.title}
                        {it.recurring && (
                          <Repeat aria-label="Repete" className="paper-muted ml-1 inline size-3" />
                        )}
                      </button>
                      {!it.done && (
                        <button
                          type="button"
                          aria-label={`Adiar ${it.title} para o dia seguinte`}
                          title="Adiar para o dia seguinte"
                          onClick={() => void postponePlannerEntry(it)}
                          className="paper-muted shrink-0 opacity-50 group-hover:opacity-100 hover:text-[var(--paper-accent)] xl:hidden xl:group-hover:block"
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
                <div className="week-ruled flex-1 px-2">
                  <ItemForm date={d} compact />
                </div>
                {habits.length > 0 && (
                  <div
                    className="week-line flex flex-wrap justify-center gap-1 border-t border-dashed p-2"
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

        <aside className="week-line grid border sm:grid-cols-2 xl:grid-cols-1 xl:grid-rows-2">
          <WeekNote date={date} />
          <WeekGoals date={date} />
        </aside>
      </div>
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent
          className="paper-dialog max-h-[92svh] overflow-y-auto p-5 sm:max-w-xl"
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <DialogTitle className="paper-title text-xl">Editar</DialogTitle>
          <DialogDescription className="sr-only">
            Mude o título, horário, área, dia, aviso ou repetição deste item.
          </DialogDescription>
          {editing && (
            <>
              <ItemForm
                key={editing.id}
                date={editing.date}
                item={editing}
                onDone={() => setEditing(null)}
              />
              <DeleteEntry
                key={`x-${editing.id}`}
                entry={editing}
                onDone={() => setEditing(null)}
              />
            </>
          )}
        </DialogContent>
      </Dialog>
      <p className="paper-muted mt-3 text-xs italic">
        Toque num item para editar. Arraste um item para outro dia ou use a setinha para adiar. As
        bolinhas embaixo de cada dia são os hábitos (cheia = feito). Toque no dia para abrir a
        página diária.
      </p>
    </Paper>
  );
}

/** Botão de excluir da janela de edição; num item que repete, pergunta se é só aquele dia. */
function DeleteEntry({ entry, onDone }: { entry: PlannerEntry; onDone: () => void }) {
  const [asking, setAsking] = useState(false);
  const btn = "rounded-md border px-2.5 py-1 text-xs";
  async function remove(only: boolean) {
    await (only ? deletePlannerOccurrence(entry.id) : deletePlannerItem(entry.id));
    onDone();
  }
  if (!asking)
    return (
      <button
        type="button"
        onClick={() => setAsking(true)}
        className="mt-1 inline-flex items-center gap-1.5 self-start text-sm text-red-700 hover:underline"
      >
        <Trash2 className="size-4" /> Excluir tarefa
      </button>
    );
  return (
    <div
      role="alertdialog"
      aria-label={`Excluir ${entry.title}`}
      className="mt-1 flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-red-700/40 px-3 py-2 text-sm"
    >
      <span className="mr-auto">Excluir "{entry.title}"?</span>
      {entry.recurring ? (
        <>
          <button type="button" className={btn} onClick={() => void remove(true)}>
            Só neste dia
          </button>
          <button
            type="button"
            className={`${btn} text-red-700`}
            onClick={() => void remove(false)}
          >
            Toda a repetição
          </button>
        </>
      ) : (
        <button type="button" className={`${btn} text-red-700`} onClick={() => void remove(false)}>
          Excluir
        </button>
      )}
      <button type="button" className="px-1 text-xs" onClick={() => setAsking(false)}>
        Cancelar
      </button>
    </div>
  );
}

function WeekNote({ date }: { date: string }) {
  const id = weekNoteId(date);
  const { data: notes = [] } = useQuery(plannerNotesQueryOptions());
  const saved = notes.find((n) => n.id === id)?.text ?? "";
  const [text, setText] = useState(saved);
  useEffect(() => setText(saved), [saved, id]);
  return (
    <section className="week-line flex min-h-56 flex-col border-b p-3 sm:border-r sm:border-b-0 xl:border-r-0 xl:border-b">
      <label htmlFor={`nota-${id}`} className="paper-label">
        Notas
      </label>
      <textarea
        id={`nota-${id}`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          if (text.trim() !== saved) void savePlannerNote(id, text);
        }}
        maxLength={2000}
        placeholder="Anotações da semana…"
        className="week-ruled mt-2 w-full flex-1 resize-none !border-0 !bg-transparent text-sm leading-7 outline-none"
      />
    </section>
  );
}

function WeekGoals({ date }: { date: string }) {
  const week = startOfWeek(date);
  const { data = [] } = useQuery(weekGoalsQueryOptions());
  const goals = data.filter((g) => g.week === week);
  const [title, setTitle] = useState("");
  return (
    <section className="flex min-h-56 flex-col p-3" aria-label="Metas da semana">
      <h3 className="paper-label">Metas da semana</h3>
      <ul className="mt-2 flex flex-col">
        {goals.map((g) => (
          <li
            key={g.id}
            className="group week-line flex items-start gap-2 border-b border-dashed py-1.5 text-sm"
          >
            <PaperCheck
              checked={g.done}
              label={g.title}
              onToggle={() => void toggleWeekGoal(g.id)}
            />
            <span
              className={`min-w-0 flex-1 break-words ${g.done ? "paper-muted line-through" : ""}`}
            >
              {g.title}
            </span>
            <button
              type="button"
              aria-label={`Apagar ${g.title}`}
              onClick={() => void deleteWeekGoal(g.id)}
              className="paper-muted opacity-40 group-hover:opacity-100 hover:text-red-700"
            >
              <Trash2 className="size-3.5" />
            </button>
          </li>
        ))}
      </ul>
      <form
        className="week-ruled mt-1 flex-1"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          void addWeekGoal(week, title).then(() => setTitle(""));
        }}
      >
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={140}
          placeholder="+ nova meta da semana"
          aria-label="Nova meta da semana"
          className="h-7 w-full !border-0 !bg-transparent text-sm outline-none"
        />
      </form>
    </section>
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
  const pause = usePauses().byDay.get(date);
  const today = todayISO();

  // Linha do tempo das 8h às 18h, esticada se houver compromisso fora disso.
  const hours = timed.map((i) => Number(i.time!.slice(0, 2)));
  const from = Math.min(8, ...hours);
  const to = Math.max(18, ...hours);

  const row = (it: PlannerEntry, options: PlannerEntry[] = []) => {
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
          {it.priority && <PriorityBadge p={it.priority} className="mr-1.5 align-middle" />}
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
        {options.length > 1 &&
          (it.chosen ? (
            <button
              type="button"
              aria-pressed
              aria-label={`Desmarcar ${it.title} como opção escolhida`}
              title="Tocar de novo desmarca"
              onClick={() =>
                void choosePlannerOption(
                  it.id,
                  date,
                  options.map((o) => o.id),
                )
              }
              className="paper-today shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold"
            >
              {date === today ? "Escolhida hoje" : "Escolhida"}
            </button>
          ) : (
            <button
              type="button"
              aria-pressed={false}
              aria-label={`Escolher ${it.title}`}
              onClick={() =>
                void choosePlannerOption(
                  it.id,
                  date,
                  options.map((o) => o.id),
                )
              }
              className="paper-muted shrink-0 rounded-full border border-[var(--paper-rule)] px-2 py-0.5 text-[11px] hover:text-[var(--paper-accent)]"
            >
              Escolher
            </button>
          ))}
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
      {pause && (
        <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--paper-accent)]">
          <PauseIcon kind={pause.kind} className="size-4" />
          Dia de pausa: {pauseLabel(pause.kind)}
          {pause.note && <span className="font-normal"> · {pause.note}</span>}
        </p>
      )}
      <DayEvents date={date} />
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
                    {here.map((it) => row(it, here))}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
        <div>
          <h3 className="paper-label">Tarefas</h3>
          <div className="mt-1">{tasks.map((it) => row(it))}</div>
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
              <Link to="/habitos/hoje" className="font-medium text-[var(--paper-accent)] underline">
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
