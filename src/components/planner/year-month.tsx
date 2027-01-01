import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { habitsQueryOptions } from "@/lib/queries";
import { removeHabitLog, toggleHabitLog } from "@/lib/mutations";
import {
  MONTHS,
  WEEKDAYS_SHORT,
  daysInMonth,
  monthGoalId,
  monthMatrix,
  parseISO,
  plannerNotesQueryOptions,
  savePlannerNote,
  todayISO,
  weekNumber,
  type PlannerItem,
} from "@/lib/planner";
import { Paper, useAreaStyle } from "./parts";
import { PauseIcon, usePauses } from "@/components/pause-days";
import { pauseLabel } from "@/lib/pause-days";
import { EventTag, useEventsByDate } from "./events";

/* ------------------------------ Anual ------------------------------ */

export function YearView({ date, byDate }: { date: string; byDate: Map<string, PlannerItem[]> }) {
  const year = parseISO(date).getFullYear();
  const today = todayISO();
  const currentMonth = parseISO(date).getMonth();
  const events = useEventsByDate(`${year}-01-01`, `${year}-12-31`);
  return (
    <Paper part="ano" label={`Ano ${year}`}>
      <h2 className="paper-title text-3xl">
        {year}{" "}
        <small className="paper-muted text-base font-normal">— toque num mês para abrir</small>
      </h2>
      <div className="mt-4 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {MONTHS.map((name, m) => (
          <Link
            key={name}
            to="/planner"
            search={{ v: "mes", d: `${year}-${String(m + 1).padStart(2, "0")}-01` }}
            aria-label={`Abrir ${name}`}
            className={`paper-cell block rounded-xl border p-3 transition-shadow hover:shadow-md ${m === currentMonth && year === parseISO(today).getFullYear() ? "bg-white outline-2 outline-[var(--paper-accent)]" : ""}`}
          >
            <h3 className="paper-title text-base">{name}</h3>
            <div className="mt-1.5 grid grid-cols-7 gap-y-1 text-center text-[11px] tabular-nums">
              {WEEKDAYS_SHORT.map((d, i) => (
                <span key={i} className="paper-muted font-semibold">
                  {d[0]}
                </span>
              ))}
              {monthMatrix(year, m)
                .flat()
                .map((d, i) =>
                  d ? (
                    <span
                      key={d}
                      className={`relative mx-auto grid size-6 place-items-center rounded-full ${d === today ? "paper-today font-bold" : events.has(d) ? "cal-event font-bold" : ""}`}
                      title={events
                        .get(d)
                        ?.map((e) => e.title)
                        .join(", ")}
                    >
                      {parseISO(d).getDate()}
                      {byDate.has(d) && (
                        <i
                          aria-hidden
                          className="area-dot absolute -bottom-0.5 left-1/2 size-1 -translate-x-1/2 rounded-full"
                        />
                      )}
                    </span>
                  ) : (
                    <span key={`x${i}`} />
                  ),
                )}
            </div>
          </Link>
        ))}
      </div>
      <p className="paper-muted mt-4 text-xs">
        <i className="area-dot mr-1 inline-block size-2 rounded-full" /> dia com compromissos ·{" "}
        <span className="cal-event mr-1 inline-block size-3 rounded-full align-middle" /> data no
        calendário ·{" "}
        <span className="paper-today mr-1 inline-block size-3 rounded-full align-middle" /> hoje
      </p>
    </Paper>
  );
}

/* ------------------------------ Mensal ------------------------------ */

export function MonthView({ date, byDate }: { date: string; byDate: Map<string, PlannerItem[]> }) {
  const d = parseISO(date);
  const year = d.getFullYear();
  const month = d.getMonth();
  const weeks = monthMatrix(year, month);
  const today = todayISO();
  const areaStyle = useAreaStyle();
  const firstDay = weeks[0]!.find(Boolean)!;
  const lastDay = weeks[weeks.length - 1]!.filter(Boolean).at(-1)!;
  const events = useEventsByDate(firstDay, lastDay);
  const { byDay: pauses } = usePauses();

  return (
    <div className="flex min-w-0 flex-col gap-10">
      <Paper part="mes" label={`${MONTHS[month]} ${year}`}>
        <h2 className="paper-title text-3xl">
          {MONTHS[month]} <small className="paper-muted text-base font-normal">{year}</small>
        </h2>
        <div className="mt-4 flex gap-1.5">
          {/* números das semanas: abrem a visão semanal */}
          <div className="flex flex-col pt-[1.45rem] sm:pt-7">
            {weeks.map((w) => {
              const first = w.find(Boolean)!;
              return (
                <Link
                  key={first}
                  to="/planner"
                  search={{ v: "semana", d: first }}
                  aria-label={`Abrir semana ${weekNumber(first)}`}
                  className="grid h-14 w-4 place-items-center text-[10px] sm:h-[5.5rem] sm:w-6 sm:text-[11px] font-bold text-[var(--paper-accent)] hover:underline [writing-mode:vertical-rl] rotate-180"
                >
                  S{weekNumber(first)}
                </Link>
              );
            })}
          </div>
          <div className="min-w-0 flex-1">
            <div className="grid grid-cols-7 pb-1.5 text-center text-[10px] font-bold tracking-wider uppercase sm:text-left sm:text-xs">
              {WEEKDAYS_SHORT.map((w) => (
                <span key={w} className="paper-muted sm:pl-1">
                  {w}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-7 border-t border-l border-[var(--paper-rule)]">
              {weeks.flat().map((day, i) => {
                if (!day)
                  return (
                    <div
                      key={`x${i}`}
                      className="h-14 border-r border-b border-[var(--paper-rule)] sm:h-[5.5rem]"
                    />
                  );
                const items = byDate.get(day) ?? [];
                const evs = events.get(day) ?? [];
                const room = Math.max(0, 3 - evs.length);
                const pause = pauses.get(day);
                return (
                  <Link
                    key={day}
                    to="/planner"
                    search={{ v: "dia", d: day }}
                    aria-label={`${parseISO(day).getDate()} de ${MONTHS[month]}${evs.map((e) => `, ${e.title}`).join("")}${items.length ? `, ${items.length} ${items.length === 1 ? "item" : "itens"}` : ""}${pause ? `, dia de pausa: ${pauseLabel(pause.kind).toLowerCase()}` : ""}`}
                    className={`paper-cell relative block h-14 min-w-0 overflow-hidden border-r border-b p-1 hover:bg-white sm:h-[5.5rem] ${day === today ? "!bg-[var(--paper-today-cell)]" : ""}`}
                  >
                    <span
                      className={`inline-grid size-5 place-items-center rounded-full text-xs font-bold ${day === today ? "paper-today" : ""}`}
                    >
                      {parseISO(day).getDate()}
                    </span>
                    {pause && (
                      <>
                        <PauseIcon
                          kind={pause.kind}
                          className="ml-0.5 hidden size-3.5 align-middle text-[var(--paper-accent)] sm:inline"
                        />
                        <PauseIcon
                          kind={pause.kind}
                          className="absolute top-0.5 right-0.5 size-3 text-[var(--paper-accent)] sm:hidden"
                        />
                      </>
                    )}
                    {/* celular: bolinhas; telas maiores: até 3 itens */}
                    <span className="mt-0.5 flex justify-center gap-0.5 sm:hidden">
                      {evs.length > 0 && (
                        <i className="cal-event-dot size-1.5 rounded-full bg-[var(--paper-accent)]" />
                      )}
                      {items.slice(0, 3).map((it) => (
                        <i
                          key={it.id}
                          className="area-dot size-1.5 rounded-full"
                          style={areaStyle(it.area)}
                        />
                      ))}
                    </span>
                    <span className="hidden sm:block">
                      {evs.slice(0, 3).map((ev) => (
                        <EventTag key={ev.id} ev={ev} className="mt-0.5" />
                      ))}
                      {items.slice(0, room).map((it) => (
                        <span
                          key={it.id}
                          className={`area-chip mt-0.5 block truncate rounded px-1 text-[11px] leading-[1.2] font-medium ${it.done ? "line-through opacity-60" : ""}`}
                          style={areaStyle(it.area)}
                        >
                          {it.time && <b className="font-bold">{it.time} </b>}
                          {it.title}
                        </span>
                      ))}
                      {items.length > room && (
                        <span className="block text-[10px] font-bold text-[var(--paper-accent)]">
                          +{items.length - room}
                        </span>
                      )}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
        <p className="paper-muted mt-2 text-xs italic">
          Toque num dia para abrir a página do dia
          <span> · toque em S{weekNumber(weeks[0]!.find(Boolean)!)}… para abrir a semana</span>.
        </p>
        <MonthGoal year={year} month={month} />
      </Paper>
      <HabitTracker year={year} month={month} />
    </div>
  );
}

function HabitTracker({ year, month }: { year: number; month: number }) {
  const { data: habits = [] } = useQuery(habitsQueryOptions());
  const areaStyle = useAreaStyle();
  const days = daysInMonth(year, month);
  const today = todayISO();
  return (
    <Paper part="habitos" arrows={false} label="Rastreador de hábitos">
      <h3 className="paper-title text-lg">Rastreador de hábitos</h3>
      {habits.length === 0 ? (
        <p className="paper-muted mt-2 text-sm">
          Nenhum hábito ainda.{" "}
          <Link to="/habitos/hoje" className="font-medium text-[var(--paper-accent)] underline">
            Crie na aba Hábitos
          </Link>
          .
        </p>
      ) : (
        <div className="mt-2 overflow-x-auto pb-1">
          <table className="border-separate border-spacing-x-0.5 border-spacing-y-1">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 bg-[var(--paper)]" />
                {days.map((d) => (
                  <th
                    key={d}
                    scope="col"
                    className={`w-5 min-w-5 text-center text-[10px] font-semibold ${d === today ? "paper-today rounded" : "paper-muted"}`}
                  >
                    {parseISO(d).getDate()}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {habits.map((h) => {
                const done = new Set(h.logs);
                const count = days.filter((d) => done.has(d)).length;
                const pct = Math.round((count / days.length) * 100);
                return (
                  <tr key={h.id}>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 max-w-28 truncate bg-[var(--paper)] pr-2 text-left text-xs font-normal sm:max-w-44 sm:text-sm"
                    >
                      <i
                        className="area-dot mr-1.5 inline-block size-2 rounded-full"
                        style={areaStyle(h.area)}
                      />
                      {h.name}
                      <small
                        className="paper-muted block text-[10px] tabular-nums sm:text-[11px]"
                        aria-label={`${count} de ${days.length} dias (${pct}%)`}
                      >
                        {count}/{days.length} ({pct}%)
                      </small>
                    </th>
                    {days.map((d) => {
                      const on = done.has(d);
                      const future = d > today;
                      return (
                        <td key={d} className="text-center">
                          <button
                            type="button"
                            disabled={future}
                            aria-pressed={on}
                            aria-label={`${h.name} em ${parseISO(d).getDate()}`}
                            onClick={() =>
                              void (on ? removeHabitLog(h.id, d) : toggleHabitLog(h.id, d))
                            }
                            style={areaStyle(h.area)}
                            className={`size-4 rounded-full border-[1.5px] border-[var(--area,var(--paper-accent))] disabled:opacity-30 ${on ? "area-dot" : ""} ${d === today ? "outline-2 outline-offset-1 outline-[var(--paper-today)]/30" : ""}`}
                          />
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="paper-muted mt-1 text-xs italic">
        Toque numa bolinha para marcar o hábito naquele dia.
      </p>
    </Paper>
  );
}

/** "Meta do mês": uma frase salva junto das notas do planner (id mes-AAAA-MM). */
function MonthGoal({ year, month }: { year: number; month: number }) {
  const id = monthGoalId(year, month);
  const { data: notes = [] } = useQuery(plannerNotesQueryOptions());
  const saved = notes.find((n) => n.id === id)?.text ?? "";
  const [text, setText] = useState(saved);
  useEffect(() => setText(saved), [saved, id]);
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <label htmlFor={`meta-${id}`} className="paper-label shrink-0">
        Meta do mês
      </label>
      <input
        id={`meta-${id}`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          if (text.trim() !== saved) void savePlannerNote(id, text);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        maxLength={200}
        placeholder={`O que você quer alcançar em ${MONTHS[month]!.toLowerCase()}?`}
        className="h-8 min-w-0 flex-1 rounded-md border px-2 text-sm"
      />
    </div>
  );
}
