import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock, ChevronLeft, ChevronRight, Thermometer, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { habitsQueryOptions } from "@/lib/queries";
import { todayISO } from "@/lib/dates";
import { monthWeeks } from "@/lib/day-photos";
import {
  PAUSE_KINDS,
  pauseDates,
  pauseDaysQueryOptions,
  pauseLabel,
  removePause,
  saveHabitPauseExempt,
  savePause,
  togglePauseDay,
  type PauseDay,
  type PauseKind,
} from "@/lib/pause-days";

const fail = (e: unknown) =>
  toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");

/** Dias de pausa já carregados: a lista e o conjunto de datas. */
export function usePauses() {
  const { data = [] } = useQuery(pauseDaysQueryOptions());
  return { list: data, set: pauseDates(data), byDay: new Map(data.map((p) => [p.id, p])) };
}

export function PauseIcon({ kind, className = "size-4" }: { kind: PauseKind; className?: string }) {
  return kind === "doente" ? (
    <Thermometer className={className} aria-hidden />
  ) : (
    <CalendarClock className={className} aria-hidden />
  );
}

/** Botões rápidos do dia de hoje: "Doente" e "Compromisso". Tocar de novo desfaz. */
export function PauseToday({ className = "" }: { className?: string }) {
  const today = todayISO();
  const { byDay } = usePauses();
  const current = byDay.get(today);
  const { data: habits = [] } = useQuery(habitsQueryOptions());
  const exempt = habits.filter((h) => h.pause_exempt).length;
  return (
    <div className={className}>
      <div
        className="flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Dia de pausa hoje"
      >
        <span className="basis-full text-sm text-muted-foreground sm:basis-auto">Pausa hoje:</span>
        {PAUSE_KINDS.map((k) => {
          const on = current?.kind === k.id;
          return (
            <button
              key={k.id}
              type="button"
              aria-pressed={on}
              onClick={() => void togglePauseDay(today, k.id).catch(fail)}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors ${
                on
                  ? "border-transparent bg-primary font-semibold text-primary-foreground"
                  : "border-input text-muted-foreground hover:text-foreground"
              }`}
            >
              <PauseIcon kind={k.id} /> {k.label}
            </button>
          );
        })}
      </div>
      {current && (
        <p className="mt-2 text-sm text-muted-foreground" aria-live="polite">
          Dia de pausa ({pauseLabel(current.kind).toLowerCase()}): suas ofensivas ficam guardadas.
          Se fizer algum hábito hoje, ele conta normalmente.
          {exempt > 0 &&
            (exempt === 1
              ? " O hábito marcado como “sem pausa” continua valendo."
              : " Os hábitos marcados como “sem pausa” continuam valendo.")}
        </p>
      )}
    </div>
  );
}

const WEEK = ["SEG", "TER", "QUA", "QUI", "SEX", "SÁB", "DOM"];
const fmt = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("pt-BR", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

/** Configurações → Dias de pausa: calendário para marcar dias passados ou futuros. */
export function PauseSettings() {
  const today = todayISO();
  const { list, byDay } = usePauses();
  const [ym, setYm] = useState(
    () => [+today.slice(0, 4), +today.slice(5, 7) - 1] as [number, number],
  );
  const [sel, setSel] = useState<string | null>(null);
  const [kind, setKind] = useState<PauseKind>("doente");
  const [note, setNote] = useState("");
  const weeks = monthWeeks(ym[0], ym[1] + 1);
  const title = new Date(ym[0], ym[1], 15).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });
  const move = (n: number) => {
    const d = new Date(ym[0], ym[1] + n, 1);
    setYm([d.getFullYear(), d.getMonth()]);
  };
  const pick = (day: string) => {
    const p = byDay.get(day);
    setSel(day);
    setKind(p?.kind ?? "doente");
    setNote(p?.note ?? "");
  };
  const selected = sel ? byDay.get(sel) : undefined;
  const upcoming = [...list].sort((a, b) => (a.id < b.id ? 1 : -1));

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">
        Em dias de pausa, seus hábitos não quebram a ofensiva e não entram na taxa de conclusão. Se
        fizer um hábito nesse dia, ele conta normalmente. Use quando estiver doente ou com algum
        compromisso.
      </p>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,22rem)_1fr]">
        <div className="rounded-2xl border border-border p-3">
          <div className="flex items-center justify-between">
            <Button size="icon" variant="ghost" aria-label="Mês anterior" onClick={() => move(-1)}>
              <ChevronLeft className="size-4" />
            </Button>
            <p className="font-display first-letter:uppercase">{title}</p>
            <Button size="icon" variant="ghost" aria-label="Próximo mês" onClick={() => move(1)}>
              <ChevronRight className="size-4" />
            </Button>
          </div>
          <div
            className="mt-2 grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground"
            aria-hidden
          >
            {WEEK.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1" role="group" aria-label={`Dias de ${title}`}>
            {weeks.flat().map((day, i) => {
              if (!day) return <span key={`v${i}`} />;
              const p = byDay.get(day);
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={sel === day}
                  aria-label={`${fmt(day)}${p ? `, pausa: ${pauseLabel(p.kind)}` : ""}`}
                  onClick={() => pick(day)}
                  className={`relative grid aspect-square place-items-center rounded-lg text-sm transition-colors ${
                    p ? "bg-primary/25 font-semibold" : "hover:bg-accent/50"
                  } ${sel === day ? "ring-2 ring-primary" : ""} ${day === today ? "underline underline-offset-4" : ""}`}
                >
                  {+day.slice(8)}
                  {p && (
                    <PauseIcon
                      kind={p.kind}
                      className="absolute right-0.5 bottom-0.5 size-3 text-link"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          {!sel ? (
            <p className="text-sm text-muted-foreground">
              Toque num dia do calendário para marcar ou mudar uma pausa.
            </p>
          ) : (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void savePause(sel, kind, note).then(
                  () => toast.success("Dia de pausa salvo."),
                  fail,
                );
              }}
            >
              <p className="font-display text-lg first-letter:uppercase">{fmt(sel)}</p>
              <fieldset className="flex flex-wrap gap-2">
                <legend className="sr-only">Tipo de pausa</legend>
                {PAUSE_KINDS.map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    aria-pressed={kind === k.id}
                    onClick={() => setKind(k.id)}
                    className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm ${
                      kind === k.id
                        ? "border-transparent bg-primary font-semibold text-primary-foreground"
                        : "border-input text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <PauseIcon kind={k.id} /> {k.label}
                  </button>
                ))}
              </fieldset>
              <label className="grid gap-1.5 text-sm">
                Observação (opcional)
                <Input
                  value={note}
                  maxLength={140}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ex.: consulta médica, viagem"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <Button type="submit">{selected ? "Salvar mudanças" : "Marcar como pausa"}</Button>
                {selected && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      void removePause(sel).then(() => toast.success("Pausa removida."), fail)
                    }
                  >
                    <Trash2 className="size-4" /> Remover pausa
                  </Button>
                )}
              </div>
            </form>
          )}
        </div>
      </div>

      <HabitsPauseRule />

      <section aria-labelledby="pausas-marcadas">
        <h3 id="pausas-marcadas" className="font-display text-lg">
          Pausas marcadas
        </h3>
        {upcoming.length === 0 ? (
          <p className="mt-1 text-sm text-muted-foreground">Nenhuma ainda.</p>
        ) : (
          <ul className="mt-2 divide-y divide-border">
            {upcoming.map((p: PauseDay) => (
              <li key={p.id} className="flex items-center gap-3 py-2 text-sm">
                <PauseIcon kind={p.kind} className="size-4 text-link" />
                <span className="min-w-0 flex-1">
                  <span className="inline-block first-letter:uppercase">{fmt(p.id)}</span> ·{" "}
                  {pauseLabel(p.kind)}
                  {p.note && <span className="text-muted-foreground"> · {p.note}</span>}
                </span>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`Remover a pausa de ${fmt(p.id)}`}
                  onClick={() => void removePause(p.id).catch(fail)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** Quais hábitos respeitam os dias de pausa (todos, por padrão). */
function HabitsPauseRule() {
  const { data: habits = [] } = useQuery(habitsQueryOptions());
  if (habits.length === 0) return null;
  return (
    <section aria-labelledby="habitos-pausa">
      <h3 id="habitos-pausa" className="font-display text-lg">
        Hábitos que usam a pausa
      </h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Desmarque um hábito para ele contar normalmente mesmo em dias de pausa (por exemplo, um
        remédio que você toma todo dia).
      </p>
      <ul className="mt-2 space-y-1">
        {habits.map((h) => (
          <li key={h.id}>
            <label className="flex min-h-10 cursor-pointer items-center gap-3 text-sm">
              <Checkbox
                checked={!h.pause_exempt}
                onCheckedChange={(on) => void saveHabitPauseExempt(h.id, on !== true).catch(fail)}
                aria-label={`${h.name} usa os dias de pausa`}
              />
              <span className="min-w-0 flex-1">{h.name}</span>
              {h.pause_exempt && (
                <span className="text-xs text-muted-foreground">conta normalmente</span>
              )}
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}
