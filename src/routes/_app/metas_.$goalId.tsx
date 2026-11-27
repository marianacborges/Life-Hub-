import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Check, Pause, Play, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { VictoryButton } from "@/components/victory-ticket";
import { CalendarButton } from "@/components/calendar-button";
import { areaColor } from "@/lib/areas";
import { formatDateBR } from "@/lib/dates";
import { goalProgress, goalsQueryOptions, settingsQueryOptions, useAreas } from "@/lib/queries";
import { addStep, changeGoalPeriod, deleteStep, setGoalStatus, toggleStep } from "@/lib/mutations";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_app/metas_/$goalId")({
  head: () => ({
    meta: [
      { title: "Meta — Life Hub" },
      { property: "og:title", content: "Meta — Life Hub" },
      { property: "og:description", content: "Etapas, período e progresso da sua meta." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "description", content: "Etapas, prazo e progresso desta meta." },
    ],
  }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(goalsQueryOptions()), context.queryClient.ensureQueryData(settingsQueryOptions())]),
  component: GoalPage,
});

function GoalPage() {
  const areas = useAreas();
  const { goalId } = Route.useParams();
  const { data: goals } = useSuspenseQuery(goalsQueryOptions());
  const goal = goals.find((g) => g.id === goalId);
  const [stepTitle, setStepTitle] = useState("");
  const [due, setDue] = useState(goal?.due_date ?? "");
  const [start, setStart] = useState(goal?.start_date ?? "");

  if (!goal) {
    return (
      <div className="pt-10 text-center text-muted-foreground">
        Meta não encontrada. <Link to="/metas" className="text-primary">Voltar</Link>
      </div>
    );
  }
  const g = goal;
  const pct = goalProgress(g);
  const paused = g.status === "pausada";

  async function finish() {
    await setGoalStatus(g.id, "concluida");
    toast.success("Meta concluída! 🎉");
  }

  return (
    <div className="mx-auto w-full max-w-3xl pt-8">
      <Link to="/metas" className="text-sm text-muted-foreground hover:text-foreground">← Metas</Link>
      <div className="panel mt-3 rounded-[1.5rem] p-6">
        <p className="text-xs tracking-wide text-gold uppercase">{areas.find((a) => a.id === g.area)?.label ?? "Área"}</p>
        <h1 className="font-display mt-1 text-3xl font-semibold">{g.title}</h1>
        {g.description && <p className="mt-2 text-sm text-muted-foreground">{g.description}</p>}
        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-muted">
          <div className={`h-full rounded-full ${areaColor(areas, g.area)} ${paused ? "opacity-40" : ""}`} style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">
          {pct}% · prazo {formatDateBR(g.due_date)}
          {g.original_due_date && g.original_due_date !== g.due_date && ` (era ${formatDateBR(g.original_due_date)})`}
          {paused && " · pausada — o progresso está guardado"}
        </p>

        <div className="mt-5 flex flex-wrap items-end gap-2">
          <VictoryButton goal={g} />
          <CalendarButton title={g.title} details={[g.description, areas.find(a=>a.id===g.area)?.label, ...g.steps.map(s=>`${s.done ? "✓" : "□"} ${s.title}`), "Life Hub"].filter(Boolean).join("\n")} date={g.due_date} />
          {g.status !== "concluida" && (
            <Button variant="secondary" className="rounded-2xl" onClick={() => void setGoalStatus(g.id, paused ? "ativa" : "pausada")}>
              {paused ? <><Play className="size-4" /> Retomar</> : <><Pause className="size-4" /> Pausar</>}
            </Button>
          )}
          {g.status !== "concluida" ? (
            <Button className="rounded-2xl" onClick={() => void finish()}>
              <Check className="size-4" /> Concluir
            </Button>
          ) : (
            <Button variant="secondary" className="rounded-2xl" onClick={() => void setGoalStatus(g.id, "ativa")}>
              Reabrir
            </Button>
          )}
          <div className="flex w-full flex-wrap items-end gap-3 border-t border-border pt-4">
            <div className="min-w-0 flex-1 space-y-2"><Label htmlFor="goal-start">Início da meta</Label><Input id="goal-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} /></div>
            <div className="min-w-0 flex-1 space-y-2"><Label htmlFor="goal-end">Fim da meta</Label><Input id="goal-end" type="date" min={start || undefined} value={due} onChange={(e) => setDue(e.target.value)} /></div>
            <Button
              variant="outline"
              className="rounded-2xl"
              onClick={async () => {
                try {
                  await changeGoalPeriod(g, start || null, due || null);
                  toast.success("Período alterado. Suas etapas continuam iguais.");
                } catch (err) { toast.error(err instanceof Error ? err.message : "Não foi possível salvar."); }
              }}
            >
              Salvar datas
            </Button>
          </div>
        </div>
      </div>

      <h2 className="font-display mt-8 text-xl font-medium">Etapas</h2>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!stepTitle.trim()) return;
          await addStep(g.id, stepTitle.trim());
          setStepTitle("");
        }}
        className="mt-3 flex gap-2"
      >
        <Input value={stepTitle} onChange={(e) => setStepTitle(e.target.value)} placeholder="Próximo passo…" />
        <Button type="submit" className="rounded-2xl">Adicionar</Button>
      </form>
      <ul className="mt-4 space-y-2">
        {g.steps.map((s) => (
          <li key={s.id} className="panel flex items-center gap-3 rounded-2xl p-3">
            <button
              type="button"
              aria-pressed={s.done}
              aria-label={`Marcar ${s.title}`}
              onClick={() => void toggleStep(s)}
              className={`grid size-6 place-items-center rounded-full border ${s.done ? `border-transparent ${areaColor(areas, g.area)} text-background` : "border-input"}`}
            >
              {s.done && <Check className="size-3.5" />}
            </button>
            <span className={`flex-1 text-sm ${s.done ? "text-muted-foreground line-through" : ""}`}>{s.title}</span>
            <button type="button" aria-label="Apagar etapa" onClick={() => void deleteStep(s.id)} className="text-muted-foreground hover:text-destructive">
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
