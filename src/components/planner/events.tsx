import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarPlus, Pencil, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  calendarEventsQueryOptions,
  deleteCalendarEvent,
  eventsByDate,
  longDate,
  repeatLabel,
  saveCalendarEvent,
  type CalendarEvent,
  type EventRepeat,
} from "@/lib/calendar-events";

/** Marcações do calendário por dia, entre duas datas. */
export function useEventsByDate(from: string, to: string) {
  const { data = [] } = useQuery(calendarEventsQueryOptions());
  return eventsByDate(data, from, to);
}

/** Etiqueta com estrelinha (feriado, aniversário…) nas visões do planner. */
export function EventTag({ ev, className = "" }: { ev: CalendarEvent; className?: string }) {
  return (
    <span
      className={`cal-tag flex min-w-0 items-center gap-1 rounded px-1 font-semibold ${className}`}
    >
      <Star aria-hidden className="size-2.5 shrink-0 fill-current" />
      <span className="truncate">{ev.title}</span>
    </span>
  );
}

/** Seção da página diária: marcações do dia + botão "Adicionar ao calendário". */
export function DayEvents({ date }: { date: string }) {
  const { data: stored = [] } = useQuery(calendarEventsQueryOptions());
  const events = eventsByDate(stored, date, date).get(date) ?? [];
  const [editing, setEditing] = useState<string | "new" | null>(null);

  return (
    <section aria-label="No calendário" className="mt-4">
      {events.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {events.map((ev) =>
            editing === ev.id ? (
              <li key={ev.id}>
                <EventForm date={ev.date} event={ev} onDone={() => setEditing(null)} />
              </li>
            ) : (
              <li
                key={ev.id}
                className="cal-event flex items-center gap-2 rounded-lg px-3 py-2 text-sm"
              >
                <Star aria-hidden className="size-4 shrink-0 fill-current" />
                <span className="min-w-0 flex-1 font-semibold">
                  {ev.title}
                  {ev.repeat && (
                    <small className="ml-2 font-normal opacity-80">
                      · {repeatLabel(ev.repeat, ev.date)}
                    </small>
                  )}
                </span>
                <button
                  type="button"
                  aria-label={`Editar ${ev.title}`}
                  onClick={() => setEditing(ev.id)}
                  className="opacity-70 hover:opacity-100"
                >
                  <Pencil className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Excluir ${ev.title}`}
                  onClick={() => {
                    const all = ev.repeat ? " (em todos os dias em que repete)" : "";
                    if (window.confirm(`Excluir "${ev.title}" do calendário${all}?`))
                      void deleteCalendarEvent(ev.id);
                  }}
                  className="opacity-70 hover:text-red-700 hover:opacity-100"
                >
                  <Trash2 className="size-4" />
                </button>
              </li>
            ),
          )}
        </ul>
      )}
      {editing === "new" ? (
        <EventForm date={date} onDone={() => setEditing(null)} />
      ) : (
        <button
          type="button"
          onClick={() => setEditing("new")}
          className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-dashed border-[var(--paper-accent)] px-3 py-1.5 text-sm font-medium text-[var(--paper-accent)] hover:bg-white/60"
        >
          <CalendarPlus className="size-4" /> Adicionar ao calendário
        </button>
      )}
    </section>
  );
}

function EventForm({
  date,
  event,
  onDone,
}: {
  date: string;
  event?: CalendarEvent;
  onDone: () => void;
}) {
  const [title, setTitle] = useState(event?.title ?? "");
  const [repeat, setRepeat] = useState<EventRepeat | null>(event?.repeat ?? null);
  const options: { id: EventRepeat | null; label: string; hint?: string }[] = [
    { id: null, label: "Não repetir" },
    { id: "weekly", label: "Semanal", hint: repeatLabel("weekly", date) },
    { id: "monthly", label: "Mensal", hint: repeatLabel("monthly", date) },
    { id: "yearly", label: "Anual", hint: repeatLabel("yearly", date) },
  ];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await saveCalendarEvent({ id: event?.id, date, title, repeat });
      onDone();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar.");
    }
  }

  return (
    <form
      onSubmit={submit}
      aria-label={event ? `Editar ${event.title}` : "Adicionar ao calendário"}
      className="mt-2 grid gap-2.5 rounded-xl border border-dashed border-[var(--paper-accent)] p-3"
    >
      <p className="paper-label">{longDate(date)}</p>
      <input
        autoFocus
        required
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={120}
        placeholder="Ex.: Feriado, Aniversário da Ana"
        aria-label="O que é"
        className="h-9 w-full rounded-md border px-2 text-sm"
      />
      <fieldset>
        <legend className="paper-muted mb-1 text-xs">Repetir</legend>
        <div className="flex flex-wrap gap-1.5">
          {options.map((o) => {
            const on = repeat === o.id;
            return (
              <button
                key={o.label}
                type="button"
                aria-pressed={on}
                onClick={() => setRepeat(o.id)}
                className={`rounded-lg border px-2.5 py-1 text-left text-xs leading-tight ${on ? "paper-today border-transparent" : "border-[var(--paper-rule)] bg-white/60"}`}
              >
                <b className="font-semibold">{o.label}</b>
                {o.hint && <span className="block opacity-80">({o.hint})</span>}
              </button>
            );
          })}
        </div>
      </fieldset>
      <div className="flex gap-1.5">
        <Button type="submit" size="sm" disabled={!title.trim()}>
          Salvar
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="text-[var(--paper-ink)] hover:bg-black/5"
          onClick={onDone}
        >
          Cancelar
        </Button>
      </div>
    </form>
  );
}
