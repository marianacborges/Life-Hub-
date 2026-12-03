import { WishList } from "@/components/wish-list";
import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { readData, writeData } from "@/lib/store";
import { z } from "zod";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { VictoryButton } from "@/components/victory-ticket";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { areaColor, type AreaId } from "@/lib/areas";
import { formatDateBR, isOverdue } from "@/lib/dates";
import {
  goalProgress,
  goalsQueryOptions,
  type GoalWithSteps,
  useAreas,
  settingsQueryOptions,
} from "@/lib/queries";
import { createGoal } from "@/lib/mutations";
import { countdownsQueryOptions } from "@/lib/countdowns";
import { queryClient } from "@/lib/query-client";
import { ChristmasTitleSticker } from "@/components/christmas/christmas";

const searchSchema = z.object({
  area: z.string().optional(),
  status: z.enum(["todas", "ativas", "pausadas", "concluidas"]).optional(),
});

export const Route = createFileRoute("/_app/metas")({
  head: () => ({
    meta: [
      { title: "Metas — Life Hub" },
      { property: "og:title", content: "Metas — Life Hub" },
      { property: "og:description", content: "Organize metas, datas e etapas nas suas áreas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "description",
        content:
          "Crie metas por área, divida cada uma em etapas e acompanhe o progresso.",
      },
    ],
  }),
  validateSearch: (search) => searchSchema.parse(search),
  loader: async ({ context }) => {
    await Promise.all([context.queryClient.ensureQueryData(goalsQueryOptions()), context.queryClient.ensureQueryData(settingsQueryOptions())]);
  },
  component: Metas,
});

function Metas() {
  const areas = useAreas();
  const search = useSearch({ from: "/_app/metas" });
  const { data: goals = [] } = useQuery(goalsQueryOptions());
  const [creating, setCreating] = useState(false);

  const areaFilter = areas.some((a) => a.id === search.area) ? search.area : undefined;
  const statusFilter = search.status ?? "todas";

  const shown = goals.filter((g) => {
    if (areaFilter && g.area !== areaFilter) return false;
    if (statusFilter === "ativas") return g.status === "ativa";
    if (statusFilter === "pausadas") return g.status === "pausada";
    if (statusFilter === "concluidas") return g.status === "concluida";
    return true;
  });

  return (
    <div className="mx-auto w-full max-w-5xl pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold sm:text-4xl">Metas <ChristmasTitleSticker page="metas" /></h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {areaFilter
              ? `Área: ${areas.find((a) => a.id === areaFilter)?.label}`
              : "Todas as áreas"}
            {" · "}
            {shown.length} {shown.length === 1 ? "meta" : "metas"}
          </p>
          <GoalsSummary />
        </div>
        <Button
          onClick={() => setCreating((v) => !v)}
          className="rounded-2xl"
          variant={creating ? "secondary" : "default"}
        >
          <Plus className="size-4" /> Nova meta
        </Button>
      </div>

      {creating && <NewGoalForm onDone={() => setCreating(false)} />}

      <ul className="mt-7 space-y-3">
        {shown.map((goal) => (
          <GoalCard key={goal.id} goal={goal} />
        ))}
        {shown.length === 0 && (
          <li className="panel rounded-2xl px-6 py-8 text-center text-sm text-muted-foreground">
            Nenhuma meta aqui ainda.
          </li>
        )}
      </ul>

      <WishList />
    </div>
  );
}

function NewGoalForm({ onDone }: { onDone: () => void }) {
  const areas = useAreas();
  const { data: settings } = useQuery(settingsQueryOptions());
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [area, setArea] = useState<AreaId>("");
  // Começa na primeira área existente (as áreas podem ser renomeadas ou removidas).
  const chosenArea = areas.some((a) => a.id === area) ? area : (areas[0]?.id ?? "");
  const [start, setStart] = useState(settings?.period.start_date ?? "");
  const [due, setDue] = useState(settings?.period.end_date ?? "");
  const [busy, setBusy] = useState(false);
  const { data: countdowns = [] } = useQuery(countdownsQueryOptions());
  const [countdownId, setCountdownId] = useState("none");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await createGoal({
        title: title.trim(),
        description: description.trim(),
        area: chosenArea,
        countdown_id: countdownId === "none" ? null : countdownId,
        start_date: start || null,
        due_date: due || null,
      });
      toast.success("Meta criada!");
      setTitle("");
      setDescription("");
      setDue("");
      onDone();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não deu para criar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="panel mt-6 grid gap-4 rounded-[1.5rem] p-6 sm:grid-cols-2"
    >
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor="title">Título</Label>
        <Input
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ex.: correr 5 km sem parar"
          required
        />
      </div>

      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor="desc">Como vou saber que deu certo?</Label>
        <Textarea
          id="desc"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={2}
          placeholder="Uma frase basta."
        />
      </div>

      <div className="space-y-1.5">
        <Label>Área</Label>
        <Select value={chosenArea} onValueChange={(v) => setArea(v as AreaId)}>
          <SelectTrigger className="w-full rounded-xl">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {areas.map((a) => (
              <SelectItem key={a.id} value={a.id}>
                {a.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label>Contagem</Label>
        <Select value={countdownId} onValueChange={setCountdownId}>
          <SelectTrigger className="w-full rounded-xl">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Nenhuma</SelectItem>
            {countdowns.filter((c) => !c.ended).map((c) => (
              <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="start">Início da meta</Label>
        <Input id="start" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="due">Fim da meta</Label>
        <Input
          id="due"
          type="date"
          min={start || undefined}
          value={due}
          onChange={(e) => setDue(e.target.value)}
        />
      </div>

      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" disabled={busy} className="rounded-2xl">
          {busy ? "Salvando…" : "Salvar meta"}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone} className="rounded-2xl">
          Cancelar
        </Button>
      </div>
    </form>
  );
}

function GoalCard({ goal }: { goal: GoalWithSteps }) {
  const areas = useAreas();
  const pct = goalProgress(goal);
  const late = goal.status === "ativa" && isOverdue(goal.due_date);

  async function remove() {
    if (!window.confirm("Apagar esta meta e suas etapas?")) return;
    try {
      const { deleteGoal } = await import("@/lib/mutations");
      await deleteGoal(goal.id);
      toast.success("Meta apagada.");
    } catch {
      toast.error("Não deu para apagar.");
    }
  }

  return (
    <li className="panel group rounded-2xl p-5 transition-transform hover:-translate-y-0.5">
      <div className="flex items-start justify-between gap-4">
        <Link
          to="/metas/$goalId"
          params={{ goalId: goal.id }}
          className="min-w-0 flex-1"
        >
          <div className="flex items-center gap-2.5">
            <span
              className={`size-2.5 shrink-0 rounded-full ${areaColor(areas, goal.area)}`}
              aria-hidden
            />
            <p className="font-display truncate text-lg font-medium group-hover:text-primary">
              {goal.title}
            </p>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {formatDateBR(goal.due_date)}
            {late && <span className="ml-2 text-destructive">atrasada</span>}
            {goal.status === "pausada" && (
              <span className="ml-2 text-gold">pausada — o progresso está guardado</span>
            )}
            {goal.steps.length > 0 && (
              <span className="ml-2">
                {goal.steps.filter((s) => s.done).length}/{goal.steps.length} etapas
              </span>
            )}
          </p>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={`h-full rounded-full ${areaColor(areas, goal.area)} ${
                goal.status === "pausada" ? "opacity-40" : ""
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </Link>
        <button
          type="button"
          onClick={() => void remove()}
          className="shrink-0 text-xs text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100"
        >
          apagar
        </button>
      </div>
      <div className="mt-4 flex flex-wrap gap-2"><VictoryButton goal={goal} /></div>
    </li>
  );
}

const goalsSummaryQuery = () =>
  queryOptions({ queryKey: ["goals-summary"], queryFn: async () => readData().goals_summary ?? "" });

/** Frase-resumo opcional das metas, salva neste navegador (e no backup/sincronização). */
function GoalsSummary() {
  const { data: saved = "" } = useQuery(goalsSummaryQuery());
  const [text, setText] = useState(saved);
  useEffect(() => setText(saved), [saved]);
  function save() {
    const t = text.trim().slice(0, 160);
    if (t === saved) return;
    writeData((d) => {
      if (t) d.goals_summary = t;
      else delete d.goals_summary;
    });
    void queryClient.invalidateQueries({ queryKey: ["goals-summary"] });
  }
  return (
    <input
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
      }}
      maxLength={160}
      aria-label="Frase-resumo das metas"
      placeholder="Escreva uma frase-resumo das suas metas (opcional)"
      className="mt-2 w-full min-w-0 border-0 border-b border-dashed border-transparent bg-transparent px-0 py-0.5 text-sm text-foreground italic outline-none placeholder:text-muted-foreground/70 hover:border-border focus:border-primary sm:min-w-[26rem]"
    />
  );
}
