import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Copy, Dumbbell, History, Pencil, Play, Plus, Settings2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  WEEKDAYS,
  deleteWorkout,
  discardWorkout,
  duplicateWorkout,
  saveWorkout,
  sessionProgress,
  startWorkout,
  workoutSessionQueryOptions,
  workoutsQueryOptions,
  type StoredWorkout,
} from "@/lib/workouts";

export const Route = createFileRoute("/_app/treinos")({
  head: () => ({
    meta: [
      { title: "Treinos — Life Hub" },
      {
        name: "description",
        content: "Seus treinos, exercícios, cronômetro de descanso e histórico.",
      },
      { property: "og:title", content: "Treinos — Life Hub" },
      {
        property: "og:description",
        content: "Monte treinos, acompanhe as séries e descanse no tempo certo.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(workoutsQueryOptions()),
      context.queryClient.ensureQueryData(workoutSessionQueryOptions()),
    ]),
  component: TreinosPage,
});

function TreinosPage() {
  const { data: workouts } = useSuspenseQuery(workoutsQueryOptions());
  const { data: session } = useSuspenseQuery(workoutSessionQueryOptions());
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const today = new Date().getDay();

  async function create(e: React.FormEvent) {
    e.preventDefault();
    try {
      const id = await saveWorkout({ name, weekdays: [] });
      setName("");
      void navigate({ to: "/treinos/$workoutId", params: { workoutId: id } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível criar o treino.");
    }
  }

  async function start(w: StoredWorkout) {
    if (
      session &&
      !window.confirm(
        `"${session.workout_name}" está em andamento. Descartar o progresso dele e começar "${w.name}"?`,
      )
    )
      return;
    try {
      if (session) await discardWorkout();
      await startWorkout(w.id);
      void navigate({ to: "/treinos/executar" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível começar o treino.");
    }
  }

  const progress = session ? sessionProgress(session) : null;

  return (
    <div className="mx-auto w-full max-w-5xl pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-semibold">Treinos</h1>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link to="/treinos/historico">
              <History className="size-4" /> Histórico
            </Link>
          </Button>
          <Button asChild variant="ghost">
            <Link to="/configuracoes" hash="treinos">
              <Settings2 className="size-4" /> Descanso e avisos
            </Link>
          </Button>
        </div>
      </div>

      {session && progress && (
        <section className="panel mt-6 flex flex-wrap items-center gap-4 rounded-2xl p-5 ring-1 ring-primary/40">
          <Dumbbell className="size-6 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="text-xs tracking-[0.18em] text-gold uppercase">Treino em andamento</p>
            <p className="font-medium">{session.workout_name}</p>
            <p className="text-sm text-muted-foreground">
              {progress.done} de {progress.total} séries · {progress.percent}%
            </p>
          </div>
          <Button asChild>
            <Link to="/treinos/executar">
              <Play className="size-4" /> Retomar
            </Link>
          </Button>
        </section>
      )}

      <form onSubmit={create} className="panel mt-6 flex flex-wrap gap-2 rounded-2xl p-4">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={80}
          placeholder="Nome do novo treino. Ex.: Treino C — Superiores"
          className="min-w-48 flex-1"
          aria-label="Nome do novo treino"
        />
        <Button type="submit" className="rounded-2xl" disabled={!name.trim()}>
          <Plus className="size-4" /> Novo treino
        </Button>
      </form>

      {workouts.length === 0 && (
        <p className="panel mt-6 rounded-2xl p-8 text-center text-sm text-muted-foreground">
          Nenhum treino ainda. Crie o primeiro acima.
        </p>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {workouts.map((w) => {
          const totalSets = w.exercises.reduce((n, e) => n + e.sets, 0);
          const isToday = w.weekdays.includes(today);
          return (
            <article
              key={w.id}
              className={`panel flex min-w-0 flex-col rounded-2xl p-5 ${isToday ? "ring-1 ring-primary/50" : ""}`}
            >
              <div className="flex items-start gap-2">
                <Link
                  to="/treinos/$workoutId"
                  params={{ workoutId: w.id }}
                  className="min-w-0 flex-1 font-medium hover:underline"
                >
                  {w.name}
                </Link>
                {isToday && (
                  <span className="shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-xs text-primary">
                    Hoje
                  </span>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-1" aria-label="Dias da semana">
                {WEEKDAYS.map((d, i) => (
                  <span
                    key={d}
                    className={`rounded-full px-2 py-0.5 text-xs ${w.weekdays.includes(i) ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                  >
                    {d}
                  </span>
                ))}
              </div>
              <p className="mt-3 text-sm text-muted-foreground">
                {w.exercises.length} {w.exercises.length === 1 ? "exercício" : "exercícios"} ·{" "}
                {totalSets} séries
              </p>
              <ul className="mt-2 flex-1 space-y-0.5 text-sm">
                {w.exercises.slice(0, 5).map((e) => (
                  <li key={e.id} className="truncate">
                    {e.name}{" "}
                    <span className="text-muted-foreground">
                      — {e.sets}×{e.reps}
                    </span>
                  </li>
                ))}
                {w.exercises.length > 5 && (
                  <li className="text-muted-foreground">+ {w.exercises.length - 5}</li>
                )}
              </ul>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button size="sm" onClick={() => void start(w)} disabled={w.exercises.length === 0}>
                  <Play className="size-4" /> Iniciar
                </Button>
                <Button size="sm" variant="outline" asChild>
                  <Link to="/treinos/$workoutId" params={{ workoutId: w.id }}>
                    <Pencil className="size-4" /> Editar
                  </Link>
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    void duplicateWorkout(w.id).then(() => toast.success("Treino duplicado."))
                  }
                >
                  <Copy className="size-4" /> Duplicar
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    if (
                      window.confirm(
                        `Excluir "${w.name}"? O histórico dos treinos já feitos continua salvo.`,
                      )
                    )
                      void deleteWorkout(w.id).then(() => toast.success("Treino excluído."));
                  }}
                >
                  <Trash2 className="size-4" /> Excluir
                </Button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
