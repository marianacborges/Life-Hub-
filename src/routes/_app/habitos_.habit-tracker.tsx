import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CreateDialog, MoreMenu, PageHeader } from "@/components/page-header";
import { todayISO } from "@/lib/dates";
import {
  TRACKER_COLORS,
  TRACKER_TEMPLATES,
  createState,
  createTracker,
  deleteDay,
  deleteState,
  deleteTracker,
  saveDay,
  trackersQueryOptions,
  updateState,
  updateTracker,
  yearMap,
  yearStats,
  type Tracker,
  type TrackerDay,
  type TrackerState,
  type TrackerTemplate,
} from "@/lib/trackers";
import iconRegistros from "@/assets/tab-icons/habit-tracker.png";

export const Route = createFileRoute("/_app/habitos_/habit-tracker")({
  validateSearch: (s: Record<string, unknown>): { r?: string; y?: number } => ({
    ...(typeof s["r"] === "string" ? { r: s["r"] } : {}),
    ...(typeof s["y"] === "number" ? { y: s["y"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Habit tracker — Life Hub" },
      {
        name: "description",
        content: "Seu habit tracker: o ano em quadradinhos, com as suas cores e significados.",
      },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(trackersQueryOptions()),
  component: RegistrosPage,
});

const fail = (e: unknown) =>
  toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
const MONTHS_LONG = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];
const pad = (n: number) => String(n).padStart(2, "0");
const daysIn = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
const fmtDay = (iso: string) => {
  const d = new Date(`${iso}T12:00:00`);
  const s = d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

function RegistrosPage() {
  const { data } = useSuspenseQuery(trackersQueryOptions());
  const { r, y } = Route.useSearch();
  const open = data.trackers.find((t) => t.id === r);
  return (
    <div className="mx-auto w-full max-w-4xl pt-8 pb-10">
      {open ? (
        <TrackerDetail tracker={open} days={data.days} year={y ?? +todayISO().slice(0, 4)} />
      ) : (
        <TrackerList trackers={data.trackers} days={data.days} />
      )}
    </div>
  );
}

/* ------------------------------ lista ------------------------------ */

function TrackerList({ trackers, days }: { trackers: Tracker[]; days: TrackerDay[] }) {
  const today = todayISO();
  const [day, setDay] = useState<{ tracker: Tracker; date: string } | null>(null);
  const ym = today.slice(0, 7);
  const monthDays = daysIn(+ym.slice(0, 4), +ym.slice(5, 7) - 1);
  return (
    <>
      <Link
        to="/habitos"
        className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Hábitos
      </Link>
      <PageHeader
        tab="/habitos"
        icon={iconRegistros}
        title="Habit tracker"
        subtitle={
          trackers.length === 0
            ? "Crie trackers com as suas cores e o que cada uma significa."
            : `${trackers.length} ${trackers.length === 1 ? "tracker" : "trackers"} · ${today.slice(0, 4)}`
        }
        action={
          <CreateDialog label="Novo tracker" title="Novo tracker">
            {(close) => <NewTrackerForm onDone={close} />}
          </CreateDialog>
        }
      />
      {trackers.length === 0 ? (
        <p className="panel mt-6 rounded-2xl p-8 text-center text-sm text-muted-foreground">
          Nenhum tracker ainda. Toque em “Novo tracker”, dê um nome, escolha as cores e escreva o
          que cada uma significa. Se preferir, comece por um modelo (Humor do dia, Saúde, Leitura,
          Pele…).
        </p>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {trackers.map((t) => {
            const map = yearMap(days, t.id, +today.slice(0, 4));
            const todayState = t.states.find((s) => s.id === map.get(today)?.state);
            const color = (iso: string) =>
              t.states.find((s) => s.id === map.get(iso)?.state)?.color;
            return (
              <article key={t.id} aria-label={t.name} className="panel min-w-0 rounded-2xl p-4">
                <div className="flex items-start gap-3">
                  <Link
                    to="/habitos/habit-tracker"
                    search={{ r: t.id }}
                    className="min-w-0 flex-1 rounded-lg hover:opacity-85"
                  >
                    <h2 className="font-display truncate text-lg font-medium">
                      <span aria-hidden>{t.emoji}</span> {t.name}
                    </h2>
                    <p className="truncate text-xs text-muted-foreground">
                      {t.states.map((s) => s.label).join(" · ")}
                    </p>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setDay({ tracker: t, date: today })}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs ${todayState ? "border-transparent font-semibold text-[#3a1530]" : "border-input text-muted-foreground hover:text-foreground"}`}
                    style={todayState ? { background: todayState.color } : undefined}
                  >
                    {todayState ? `Hoje: ${todayState.label}` : "Registrar hoje"}
                  </button>
                </div>
                <Link
                  to="/habitos/habit-tracker"
                  search={{ r: t.id }}
                  aria-label={`Abrir ${t.name}: ${map.size} dias registrados este ano`}
                  className="mt-3 grid grid-cols-[repeat(16,minmax(0,1fr))] gap-[3px]"
                >
                  {Array.from({ length: monthDays }, (_, i) => {
                    const iso = `${ym}-${pad(i + 1)}`;
                    const c = color(iso);
                    return (
                      <i
                        key={iso}
                        className={`block aspect-square rounded-[3px] ${c ? "" : "bg-muted"} ${iso === today ? "ring-2 ring-foreground/70" : ""}`}
                        style={c ? { background: c } : undefined}
                      />
                    );
                  })}
                </Link>
                <p className="mt-2 text-xs text-muted-foreground">
                  {MONTHS_LONG[+ym.slice(5, 7) - 1]} · {map.size} {map.size === 1 ? "dia" : "dias"}{" "}
                  no ano
                </p>
              </article>
            );
          })}
        </div>
      )}
      {day && (
        <DayDialog
          tracker={day.tracker}
          date={day.date}
          current={days.find((x) => x.id === `${day.tracker.id}:${day.date}`)}
          onClose={() => setDay(null)}
        />
      )}
    </>
  );
}

function NewTrackerForm({ onDone }: { onDone: () => void }) {
  const navigate = useNavigate();
  const [template, setTemplate] = useState<TrackerTemplate>("branco");
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState<string>(TRACKER_TEMPLATES.branco.emoji);
  const [states, setStates] = useState<{ label: string; color: string }[]>([
    { label: "", color: TRACKER_COLORS[0] },
  ]);
  const [palette, setPalette] = useState<number | null>(null);
  const pick = (t: TrackerTemplate) => {
    const tpl = TRACKER_TEMPLATES[t];
    setTemplate(t);
    setName(tpl.name);
    setEmoji(tpl.emoji);
    setStates(
      t === "branco"
        ? [{ label: "", color: TRACKER_COLORS[0] }]
        : tpl.states.map((s) => ({ ...s })),
    );
    setPalette(null);
  };
  const patch = (i: number, p: Partial<{ label: string; color: string }>) =>
    setStates((list) => list.map((s, k) => (k === i ? { ...s, ...p } : s)));
  const ready = name.trim() && states.some((s) => s.label.trim());
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void createTracker({ template, name, emoji, states }).then((id) => {
          onDone();
          void navigate({ to: "/habitos/habit-tracker", search: { r: id } });
        }, fail);
      }}
    >
      <div className="grid grid-cols-[4.5rem_1fr] gap-2">
        <label className="grid gap-1.5 text-sm">
          Emoji
          <Input
            value={emoji}
            maxLength={8}
            onChange={(e) => setEmoji(e.target.value)}
            className="text-center"
          />
        </label>
        <label className="grid gap-1.5 text-sm">
          Nome
          <Input
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Beber água, Humor, Treino"
            autoFocus
          />
        </label>
      </div>

      <fieldset>
        <legend className="mb-1.5 text-sm">Cores e o que cada uma significa</legend>
        <ul className="grid gap-2">
          {states.map((s, i) => (
            <li key={i} className="grid gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label={`Escolher a cor ${i + 1}`}
                  aria-expanded={palette === i}
                  onClick={() => setPalette(palette === i ? null : i)}
                  className="size-9 shrink-0 rounded-lg ring-1 ring-border"
                  style={{ background: s.color }}
                />
                <Input
                  value={s.label}
                  maxLength={30}
                  onChange={(e) => patch(i, { label: e.target.value })}
                  placeholder={i === 0 ? "Ex.: Bebi 2 L" : "Ex.: Bebi menos de 1 L"}
                  aria-label={`O que a cor ${i + 1} significa`}
                  className="min-w-0 flex-1"
                />
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label={`Remover a cor ${i + 1}`}
                  disabled={states.length <= 1}
                  onClick={() => {
                    setStates((list) => list.filter((_, k) => k !== i));
                    setPalette(null);
                  }}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
              {palette === i && (
                <div
                  className="grid grid-cols-10 gap-1.5"
                  role="radiogroup"
                  aria-label={`Cor ${i + 1}`}
                >
                  {TRACKER_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      role="radio"
                      aria-checked={s.color === c}
                      aria-label={`Cor ${c}`}
                      onClick={() => {
                        patch(i, { color: c });
                        setPalette(null);
                      }}
                      className={`aspect-square rounded-md ${s.color === c ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : ""}`}
                      style={{ background: c }}
                    />
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
        {states.length < 12 && (
          <button
            type="button"
            onClick={() =>
              setStates((list) => [
                ...list,
                { label: "", color: TRACKER_COLORS[(list.length * 3) % TRACKER_COLORS.length]! },
              ])
            }
            className="mt-2 inline-flex items-center gap-1 text-sm text-link hover:underline"
          >
            <Plus className="size-4" /> cor
          </button>
        )}
      </fieldset>

      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground">Ou comece com um modelo</summary>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {(Object.keys(TRACKER_TEMPLATES) as TrackerTemplate[])
            .filter((t) => t !== "branco")
            .map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={template === t}
                onClick={() => pick(t)}
                className={`rounded-full border px-3 py-1.5 text-sm ${template === t ? "border-transparent bg-primary font-semibold text-primary-foreground" : "border-input text-muted-foreground hover:text-foreground"}`}
              >
                {TRACKER_TEMPLATES[t].emoji} {TRACKER_TEMPLATES[t].name}
              </button>
            ))}
        </div>
      </details>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" className="rounded-2xl" disabled={!ready}>
          Criar tracker
        </Button>
      </div>
    </form>
  );
}

/* ------------------------------ um tracker ------------------------------ */

function TrackerDetail({
  tracker: t,
  days,
  year,
}: {
  tracker: Tracker;
  days: TrackerDay[];
  year: number;
}) {
  const navigate = useNavigate();
  const today = todayISO();
  const map = yearMap(days, t.id, year);
  const stats = yearStats(t, map);
  const [day, setDay] = useState<string | null>(null);
  const [editing, setEditing] = useState<TrackerState | "novo" | null>(null);
  const [renaming, setRenaming] = useState(false);
  const stateOf = (iso: string) => t.states.find((s) => s.id === map.get(iso)?.state);
  const goYear = (n: number) =>
    void navigate({ to: "/habitos/habit-tracker", search: { r: t.id, y: year + n } });

  return (
    <>
      <Link
        to="/habitos/habit-tracker"
        className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Habit tracker
      </Link>
      <header className="flex flex-wrap items-center gap-3">
        <span className="text-4xl" aria-hidden>
          {t.emoji}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl font-semibold sm:text-3xl">{t.name}</h1>
          <p className="text-sm text-muted-foreground">
            {stats.total} {stats.total === 1 ? "dia registrado" : "dias registrados"} em {year}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Button size="icon" variant="ghost" aria-label="Ano anterior" onClick={() => goYear(-1)}>
            <ChevronLeft className="size-4" />
          </Button>
          <span className="font-display w-12 text-center">{year}</span>
          <Button size="icon" variant="ghost" aria-label="Próximo ano" onClick={() => goYear(1)}>
            <ChevronRight className="size-4" />
          </Button>
          <MoreMenu
            label={`Mais ações de ${t.name}`}
            items={[
              {
                label: "Editar nome e emoji",
                icon: <Pencil className="size-4" />,
                onSelect: () => setRenaming(true),
              },
              {
                label: "Apagar tracker",
                icon: <Trash2 className="size-4" />,
                danger: true,
                onSelect: () => {
                  if (window.confirm(`Apagar o tracker "${t.name}" e todos os dias marcados nele?`))
                    void deleteTracker(t.id).then(
                      () => navigate({ to: "/habitos/habit-tracker", search: {} }),
                      fail,
                    );
                },
              },
            ]}
          />
        </div>
      </header>

      <div className="mt-6 grid gap-5 md:grid-cols-[minmax(0,1fr)_14rem]">
        <section aria-label={`${t.name} em ${year}`} className="panel rounded-[1.5rem] p-3 sm:p-5">
          <div className="grid grid-cols-[1.4rem_repeat(12,minmax(0,1fr))] gap-[3px] text-center text-xs text-muted-foreground sm:gap-1">
            <span />
            {MONTHS.map((m, i) => (
              <span key={i} aria-hidden>
                {m}
              </span>
            ))}
            {Array.from({ length: 31 }, (_, di) => (
              <Row
                key={di}
                d={di + 1}
                year={year}
                today={today}
                stateOf={stateOf}
                onPick={setDay}
              />
            ))}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Toque num dia para registrar ou mudar.
          </p>
        </section>

        <aside className="space-y-3">
          <section aria-label="Legenda" className="panel rounded-[1.5rem] p-4">
            <h2 className="font-display text-lg">Legenda</h2>
            <ul className="mt-2 space-y-1">
              {stats.byState.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => setEditing(s)}
                    aria-label={`Editar a cor ${s.label}`}
                    className="flex w-full items-center gap-2 rounded-lg px-1 py-1.5 text-left text-sm hover:bg-accent/40"
                  >
                    <i
                      className="block size-4 shrink-0 rounded-[4px]"
                      style={{ background: s.color }}
                    />
                    <span className="min-w-0 flex-1 truncate">{s.label}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {s.count} · {s.percent}%
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => setEditing("novo")}
              className="mt-2 inline-flex items-center gap-1 text-sm text-link hover:underline"
            >
              <Plus className="size-4" /> cor
            </button>
          </section>
          <Button className="w-full rounded-2xl" onClick={() => setDay(today)}>
            {stateOf(today) ? `Hoje: ${stateOf(today)!.label}` : "Registrar hoje"}
          </Button>
        </aside>
      </div>

      {day && (
        <DayDialog tracker={t} date={day} current={map.get(day)} onClose={() => setDay(null)} />
      )}
      {editing && (
        <StateDialog
          tracker={t}
          state={editing === "novo" ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {renaming && <RenameDialog tracker={t} onClose={() => setRenaming(false)} />}
    </>
  );
}

function Row({
  d,
  year,
  today,
  stateOf,
  onPick,
}: {
  d: number;
  year: number;
  today: string;
  stateOf: (iso: string) => TrackerState | undefined;
  onPick: (iso: string) => void;
}) {
  return (
    <>
      <span className="pr-1 text-right text-xs leading-none tabular-nums" aria-hidden>
        {d % 5 === 1 || d === 31 ? d : ""}
      </span>
      {MONTHS.map((_, m) => {
        if (d > daysIn(year, m)) return <span key={m} />;
        const iso = `${year}-${pad(m + 1)}-${pad(d)}`;
        const s = stateOf(iso);
        const future = iso > today;
        return (
          <button
            key={m}
            type="button"
            disabled={future}
            onClick={() => onPick(iso)}
            aria-label={`${d} de ${MONTHS_LONG[m]}${s ? `: ${s.label}` : future ? "" : ": sem registro"}`}
            title={s ? `${d}/${pad(m + 1)} · ${s.label}` : `${d}/${pad(m + 1)}`}
            className={`block h-3 rounded-[3px] sm:h-4 ${s ? "" : future ? "bg-muted/40" : "bg-muted hover:ring-1 hover:ring-foreground/40"} ${iso === today ? "ring-2 ring-foreground/80" : ""}`}
            style={s ? { background: s.color } : undefined}
          />
        );
      })}
    </>
  );
}

/* ------------------------------ janelas ------------------------------ */

function DayDialog({
  tracker: t,
  date,
  current,
  onClose,
}: {
  tracker: Tracker;
  date: string;
  current: TrackerDay | undefined;
  onClose: () => void;
}) {
  const [state, setState] = useState(current?.state ?? "");
  const [note, setNote] = useState(current?.note ?? "");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>
            <span aria-hidden>{t.emoji}</span> {t.name}
          </DialogTitle>
          <DialogDescription>{fmtDay(date)}</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!state) return;
            void saveDay(t.id, date, state, note).then(onClose, fail);
          }}
        >
          <fieldset className="grid gap-1" role="radiogroup" aria-label="Como foi o dia">
            {t.states.map((s) => (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={state === s.id}
                onClick={() => setState(s.id)}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left ${state === s.id ? "border-primary bg-primary/15 font-semibold" : "border-transparent hover:bg-accent/40"}`}
              >
                <i className="block size-5 shrink-0 rounded-md" style={{ background: s.color }} />
                <span className="flex-1">{s.label}</span>
                {state === s.id && <span aria-hidden>✓</span>}
              </button>
            ))}
          </fieldset>
          <label className="grid gap-1.5 text-sm">
            Nota (opcional)
            <Input
              value={note}
              maxLength={200}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex.: dia de praia com a Ana"
            />
          </label>
          <div className="flex items-center justify-between gap-2">
            {current ? (
              <Button
                type="button"
                variant="ghost"
                onClick={() => void deleteDay(t.id, date).then(onClose, fail)}
              >
                Limpar dia
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" className="rounded-2xl" disabled={!state}>
              Salvar
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function StateDialog({
  tracker: t,
  state,
  onClose,
}: {
  tracker: Tracker;
  state: TrackerState | null;
  onClose: () => void;
}) {
  const [label, setLabel] = useState(state?.label ?? "");
  const [color, setColor] = useState<string>(
    state?.color ?? TRACKER_COLORS[(t.states.length * 3) % TRACKER_COLORS.length]!,
  );
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{state ? "Editar cor" : "Nova cor"}</DialogTitle>
          <DialogDescription>
            A cor e o que ela significa, como aparecem na grade e na legenda.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            const p = state
              ? updateState(t.id, state.id, { label, color })
              : createState(t.id, label, color);
            void p.then(onClose, fail);
          }}
        >
          <label className="grid gap-1.5 text-sm">
            O que significa
            <Input
              autoFocus
              value={label}
              maxLength={30}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Ex.: Dor de cabeça"
            />
          </label>
          <fieldset>
            <legend className="mb-1.5 text-sm">Cor</legend>
            <div className="grid grid-cols-10 gap-1.5" role="radiogroup" aria-label="Cor">
              {TRACKER_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={color === c}
                  aria-label={`Cor ${c}`}
                  onClick={() => setColor(c)}
                  className={`aspect-square rounded-md ${color === c ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : ""}`}
                  style={{ background: c }}
                />
              ))}
            </div>
          </fieldset>
          <div className="flex items-center justify-between gap-2">
            {state ? (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive"
                disabled={t.states.length <= 1}
                onClick={() => {
                  if (
                    window.confirm(
                      `Apagar a cor "${state.label}"? Os dias marcados com ela ficam em branco.`,
                    )
                  )
                    void deleteState(t.id, state.id).then(onClose, fail);
                }}
              >
                Apagar
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" className="rounded-2xl" disabled={!label.trim()}>
              Salvar
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RenameDialog({ tracker: t, onClose }: { tracker: Tracker; onClose: () => void }) {
  const [name, setName] = useState(t.name);
  const [emoji, setEmoji] = useState(t.emoji);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Editar tracker</DialogTitle>
          <DialogDescription>O nome e o emoji do tracker.</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void updateTracker(t.id, { name, emoji }).then(onClose, fail);
          }}
        >
          <div className="grid grid-cols-[4.5rem_1fr] gap-2">
            <label className="grid gap-1.5 text-sm">
              Emoji
              <Input
                value={emoji}
                maxLength={8}
                onChange={(e) => setEmoji(e.target.value)}
                className="text-center"
              />
            </label>
            <label className="grid gap-1.5 text-sm">
              Nome
              <Input
                autoFocus
                value={name}
                maxLength={40}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
          </div>
          <div className="flex justify-end">
            <Button type="submit" className="rounded-2xl" disabled={!name.trim()}>
              Salvar
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
