import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { CalendarDays, Check, ImagePlus, Plus, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { imageToDataUrl } from "@/lib/customize";
import { weekRecap } from "@/lib/motivation";
import { goalsQueryOptions, habitsQueryOptions, useAreas } from "@/lib/queries";
import {
  plannerItemsQueryOptions,
  savePlannerItem,
  sortItems,
  todayISO,
  togglePlannerItem,
} from "@/lib/planner";
import { queryClient } from "@/lib/query-client";
import { newId, nowISO, readData, writeData } from "@/lib/store";

/* --------------------------- Agenda de hoje --------------------------- */

export function TodayAgenda() {
  const { data: items = [] } = useQuery(plannerItemsQueryOptions());
  const areas = useAreas();
  const today = todayISO();
  const list = sortItems(items.filter((i) => i.date === today));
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
          <CalendarDays className="size-5 text-primary" /> Agenda de hoje
        </h2>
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

/* --------------------------- Mural de inspiração --------------------------- */

const MAX_IMAGES = 8;
export function muralQueryOptions() {
  return queryOptions({ queryKey: ["mural"], queryFn: async () => readData().mural ?? [] });
}

export function InspirationBoard() {
  const { data: images = [] } = useQuery(muralQueryOptions());
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function add(files: FileList | null) {
    if (!files?.length) return;
    const room = MAX_IMAGES - images.length;
    if (room <= 0)
      return void toast.error(
        `O mural guarda até ${MAX_IMAGES} imagens. Tire uma para colocar outra.`,
      );
    setBusy(true);
    try {
      const picked = [...files].filter((f) => f.type.startsWith("image/")).slice(0, room);
      // Reduzidas para não pesar no backup nem na sincronização.
      const srcs = await Promise.all(picked.map((f) => imageToDataUrl(f, 640, "image/jpeg")));
      writeData((d) => {
        d.mural = [
          ...(d.mural ?? []),
          ...srcs.map((src) => ({ id: newId(), src, created_at: nowISO() })),
        ];
      });
      await queryClient.invalidateQueries({ queryKey: ["mural"] });
      if (files.length > room) toast(`Só cabiam mais ${room}; o mural guarda até ${MAX_IMAGES}.`);
    } catch {
      toast.error("Não consegui usar essa imagem.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    writeData((d) => {
      d.mural = (d.mural ?? []).filter((m) => m.id !== id);
    });
    await queryClient.invalidateQueries({ queryKey: ["mural"] });
  }

  return (
    <section aria-label="Mural de inspiração" className="panel mt-4 rounded-[1.75rem] p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg">Mural de inspiração</h2>
        {images.length > 0 && images.length < MAX_IMAGES && (
          <Button size="sm" variant="outline" disabled={busy} onClick={() => ref.current?.click()}>
            <ImagePlus className="size-4" /> Adicionar
          </Button>
        )}
      </div>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          void add(e.target.files);
          e.target.value = "";
        }}
      />
      {images.length === 0 ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => ref.current?.click()}
          className="mt-3 flex w-full flex-col items-center gap-2 rounded-2xl border border-dashed border-border px-4 py-8 text-sm text-muted-foreground hover:bg-accent/40"
        >
          <ImagePlus className="size-6" />
          Coloque fotos e imagens que te inspiram (lugares, sonhos, metas). Até {MAX_IMAGES}.
        </button>
      ) : (
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {images.map((m) => (
            <li
              key={m.id}
              className="group relative aspect-[4/3] overflow-hidden rounded-2xl border border-border"
            >
              <img src={m.src} alt="Imagem do mural" className="size-full object-cover" />
              <button
                type="button"
                aria-label="Tirar do mural"
                onClick={() => {
                  if (window.confirm("Tirar esta imagem do mural?")) void remove(m.id);
                }}
                className="absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-full bg-background/80 text-foreground opacity-80 hover:opacity-100"
              >
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
