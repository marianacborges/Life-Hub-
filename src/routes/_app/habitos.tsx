import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  Flame,
  Thermometer,
  Trash2,
} from "lucide-react";
import { PauseIcon, PauseToday, usePauses } from "@/components/pause-days";
import { pauseLabel, saveHabitPauseExempt } from "@/lib/pause-days";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { areaColor, type AreaId } from "@/lib/areas";
import { todayISO } from "@/lib/dates";
import { habitsQueryOptions, settingsQueryOptions, useAreas } from "@/lib/queries";
import { createHabit, deleteHabit, removeHabitLog, toggleHabitLog } from "@/lib/mutations";
import { checklistsQueryOptions } from "@/lib/checklists";
import { DailyChecklistsTop } from "@/components/checklists";
import { CreateDialog, MoreMenu, PageHeader } from "@/components/page-header";
import iconListas from "@/assets/tab-icons/gatinho-flores.png";
import iconTracker from "@/assets/tab-icons/habit-tracker.png";
import { ChristmasTitleSticker } from "@/components/christmas/christmas";

export const Route = createFileRoute("/_app/habitos")({
  head: () => ({
    meta: [
      { title: "Hábitos — Life Hub" },
      { property: "og:title", content: "Hábitos — Life Hub" },
      {
        property: "og:description",
        content: "Seus hábitos diários, checklists e listas de reset.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "description",
        content:
          "Checklist dos hábitos de hoje com dias seguidos, checklists diários e listas de reset.",
      },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(habitsQueryOptions()),
      context.queryClient.ensureQueryData(settingsQueryOptions()),
      context.queryClient.ensureQueryData(checklistsQueryOptions()),
    ]),
  component: Habitos,
});

function Habitos() {
  const areas = useAreas();
  const { data: habits } = useSuspenseQuery(habitsQueryOptions());
  const today = todayISO();
  const doneToday = habits.filter((h) => h.done_today).length;
  const best = Math.max(0, ...habits.map((h) => h.streak));

  return (
    <div className="mx-auto w-full max-w-3xl pt-8 lg:max-w-6xl">
      <Link
        to="/diario"
        className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Diário
      </Link>
      <PageHeader
        tab="/habitos"
        title={
          <>
            Hábitos de hoje <ChristmasTitleSticker page="habitos" />
          </>
        }
        subtitle={
          habits.length === 0
            ? "Crie um hábito para começar."
            : `${doneToday} de ${habits.length} feitos hoje${best > 1 ? ` · melhor sequência: ${best} dias` : ""}`
        }
        action={
          <CreateDialog label="Novo hábito" title="Novo hábito">
            {(close) => <NewHabitForm onDone={close} />}
          </CreateDialog>
        }
      />

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start lg:gap-6">
        <div>
          <DailyChecklistsTop />

          {habits.length > 0 && <PauseToday className="mt-6" />}

          <ul className="mt-6 space-y-2" aria-label="Hábitos">
            {habits.map((h) => (
              <li key={h.id} className="panel flex items-center gap-3 rounded-2xl p-4">
                <button
                  type="button"
                  aria-pressed={h.done_today}
                  aria-label={`Marcar ${h.name}`}
                  onClick={() =>
                    void (h.done_today ? removeHabitLog(h.id, today) : toggleHabitLog(h.id, today))
                  }
                  className={`grid size-7 shrink-0 place-items-center rounded-full border ${
                    h.done_today
                      ? `border-transparent ${areaColor(areas, h.area)} text-background`
                      : "border-input"
                  }`}
                >
                  {h.done_today && <Check className="size-4" />}
                </button>
                <span
                  className={`min-w-0 flex-1 ${h.done_today ? "text-muted-foreground line-through" : ""}`}
                >
                  {h.name}
                  {h.pause_exempt && (
                    <span className="ml-2 inline-block rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground no-underline">
                      sem pausa
                    </span>
                  )}
                </span>
                <span
                  className="text-sm text-muted-foreground lg:hidden"
                  title="Dias feitos neste mês"
                >
                  {h.logs.filter((d) => d.startsWith(today.slice(0, 7))).length} no mês
                </span>
                <span
                  className="flex items-center gap-1 text-sm font-semibold text-gold"
                  title="Dias seguidos"
                  aria-label={`${h.streak} ${h.streak === 1 ? "dia seguido" : "dias seguidos"}`}
                >
                  <Flame className="size-4" aria-hidden /> {h.streak}
                </span>
                <MoreMenu
                  label={`Mais ações de ${h.name}`}
                  items={[
                    {
                      label: h.pause_exempt ? "Usar dias de pausa" : "Não usar dias de pausa",
                      icon: <Thermometer className="size-4" />,
                      onSelect: () =>
                        void saveHabitPauseExempt(h.id, !h.pause_exempt).then(() =>
                          toast.success(
                            h.pause_exempt
                              ? `“${h.name}” volta a respeitar os dias de pausa.`
                              : `“${h.name}” agora conta normalmente mesmo em dias de pausa.`,
                          ),
                        ),
                    },
                    {
                      label: "Apagar hábito",
                      icon: <Trash2 className="size-4" />,
                      danger: true,
                      onSelect: () => {
                        if (window.confirm(`Apagar o hábito "${h.name}"?`)) void deleteHabit(h.id);
                      },
                    },
                  ]}
                />
              </li>
            ))}
            {habits.length === 0 && (
              <li className="panel rounded-2xl p-8 text-center text-sm text-muted-foreground">
                Nenhum hábito ainda. Toque em “Novo hábito” para criar o primeiro.
              </li>
            )}
          </ul>

          <Link
            to="/habitos/habit-tracker"
            className="panel group mt-6 flex items-center gap-4 rounded-2xl p-5 transition-colors hover:bg-accent/40"
          >
            <img src={iconTracker} alt="" className="size-12 shrink-0 object-contain" />
            <span className="min-w-0 flex-1">
              <span className="font-display block text-xl font-medium">Habit tracker</span>
              <span className="mt-0.5 block text-sm text-muted-foreground">
                Seus hábitos em quadradinhos, com as suas cores e significados.
              </span>
            </span>
            <ArrowRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </Link>

          <Link
            to="/listas"
            className="panel mt-6 flex items-center gap-3 rounded-2xl p-4 text-sm hover:bg-accent/40"
          >
            <img src={iconListas} alt="" className="size-8 object-contain" />
            <span className="flex-1">
              Suas listas agora têm uma aba própria: <b>Listas</b>.
            </span>
            <ArrowRight className="size-4 text-muted-foreground" />
          </Link>
        </div>

        {habits.length > 0 && <HabitMonth />}
      </div>
    </div>
  );
}

function NewHabitForm({ onDone }: { onDone: () => void }) {
  const areas = useAreas();
  const [name, setName] = useState("");
  const [area, setArea] = useState<AreaId>(areas[0]?.id ?? "");

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await createHabit({ name: name.trim(), area, reminder_time: null, reminder_enabled: false });
    onDone();
  }

  return (
    <form onSubmit={(e) => void add(e)} className="grid gap-4">
      <label className="grid gap-1.5 text-sm">
        Nome
        <Input
          autoFocus
          value={name}
          maxLength={80}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ex.: beber 2 litros de água"
        />
      </label>
      <fieldset className="grid gap-2 text-sm">
        <legend className="mb-1.5">Área</legend>
        <div className="flex flex-wrap gap-2">
          {areas.map((a) => (
            <button
              key={a.id}
              type="button"
              aria-pressed={area === a.id}
              onClick={() => setArea(a.id)}
              className={`flex items-center gap-2 rounded-full border px-3 py-1.5 ${
                area === a.id
                  ? "border-transparent bg-primary font-semibold text-primary-foreground"
                  : "border-input"
              }`}
            >
              <span className={`size-2.5 rounded-full ${areaColor(areas, a.id)}`} aria-hidden />
              {a.label}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!name.trim()} className="rounded-2xl">
          Criar hábito
        </Button>
      </div>
    </form>
  );
}

/**
 * Computador: o mês inteiro de cada hábito, um quadradinho por dia.
 * Tocar num dia passado marca ou desmarca o hábito naquele dia.
 */
function HabitMonth() {
  const areas = useAreas();
  const { data: habits } = useSuspenseQuery(habitsQueryOptions());
  const today = todayISO();
  const { byDay } = usePauses();
  const ym = today.slice(0, 7);
  const days = new Date(+ym.slice(0, 4), +ym.slice(5, 7), 0).getDate();
  const list = Array.from({ length: days }, (_, i) => `${ym}-${String(i + 1).padStart(2, "0")}`);
  const month = new Intl.DateTimeFormat("pt-BR", { month: "long" }).format(
    new Date(`${today}T12:00:00`),
  );

  return (
    <section
      aria-label={`Hábitos em ${month}`}
      className="panel mt-6 hidden rounded-[1.75rem] p-6 lg:block"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-xl font-semibold capitalize">{month}</h2>
        <span className="text-sm text-muted-foreground">no mês · seguidos</span>
      </div>
      <div className="mt-4 space-y-4">
        {habits.map((h) => {
          const set = new Set(h.logs);
          const count = list.filter((d) => set.has(d)).length;
          return (
            <div key={h.id}>
              <div className="flex items-center gap-2">
                <span
                  className={`size-2.5 shrink-0 rounded-full ${areaColor(areas, h.area)}`}
                  aria-hidden
                />
                <span className="min-w-0 flex-1 truncate text-sm">{h.name}</span>
                <span className="w-8 text-right text-base font-semibold">{count}</span>
                <span className="w-8 text-right text-base font-semibold text-gold">{h.streak}</span>
              </div>
              <div className="mt-1.5 grid grid-cols-[repeat(31,minmax(0,1fr))] gap-[3px]">
                {list.map((d) => {
                  const on = set.has(d);
                  const future = d > today;
                  // Dia de pausa sem conclusão: nem feito nem não feito, tem ícone próprio.
                  const pause = !on && !h.pause_exempt ? byDay.get(d) : undefined;
                  return (
                    <button
                      key={d}
                      type="button"
                      disabled={future}
                      aria-pressed={on}
                      aria-label={`${h.name}, dia ${+d.slice(8)}${on ? ", feito" : pause ? `, dia de pausa (${pauseLabel(pause.kind).toLowerCase()})` : future ? "" : ", não feito"}`}
                      title={`Dia ${+d.slice(8)}${pause ? ` · pausa: ${pauseLabel(pause.kind)}${pause.note ? ` (${pause.note})` : ""}` : ""}`}
                      onClick={() => void (on ? removeHabitLog(h.id, d) : toggleHabitLog(h.id, d))}
                      className={`grid aspect-square place-items-center rounded-[4px] ${
                        on
                          ? areaColor(areas, h.area)
                          : pause
                            ? "border border-dashed border-link/70 text-link"
                            : future
                              ? "bg-muted/30"
                              : "bg-muted hover:ring-1 hover:ring-foreground/40"
                      } ${d === today ? "ring-2 ring-foreground/70" : ""}`}
                    >
                      {pause && <PauseIcon kind={pause.kind} className="size-[85%] stroke-[2.5]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-4 text-sm text-muted-foreground">
        Toque num dia que já passou para marcar ou desmarcar. O dia de hoje tem contorno. Dias com{" "}
        <Thermometer className="inline size-4 text-link" aria-label="termômetro" /> ou{" "}
        <CalendarClock className="inline size-4 text-link" aria-label="calendário" /> são dias de
        pausa: não contam como falha.
      </p>
    </section>
  );
}
