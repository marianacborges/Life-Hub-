import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, ChevronDown, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  deleteWorkoutLog,
  formatDuration,
  workoutHistoryQueryOptions,
  type WorkoutLog,
} from "@/lib/workouts";

export const Route = createFileRoute("/_app/treinos_/historico")({
  head: () => ({
    meta: [
      { title: "Histórico de treinos — Life Hub" },
      { property: "og:title", content: "Histórico de treinos — Life Hub" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(workoutHistoryQueryOptions()),
  component: HistoryPage,
});

const when = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

function HistoryPage() {
  const { data: history } = useSuspenseQuery(workoutHistoryQueryOptions());
  return (
    <div className="mx-auto w-full max-w-3xl pt-8">
      <Link
        to="/treinos"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Treinos
      </Link>
      <h1 className="font-display mt-2 text-3xl font-semibold">Histórico de treinos</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {history.length} {history.length === 1 ? "treino registrado" : "treinos registrados"}
      </p>
      {history.length === 0 && (
        <p className="panel mt-6 rounded-2xl p-8 text-center text-sm text-muted-foreground">
          Os treinos que você finalizar aparecem aqui.
        </p>
      )}
      <ul className="mt-6 space-y-3">
        {history.map((log) => (
          <LogItem key={log.id} log={log} />
        ))}
      </ul>
    </div>
  );
}

function LogItem({ log }: { log: WorkoutLog }) {
  const sets = log.exercises.reduce((n, e) => n + e.sets.length, 0);
  const reps = log.exercises.reduce((n, e) => n + e.sets.reduce((m, s) => m + (s.reps ?? 0), 0), 0);
  return (
    <li className="panel rounded-2xl">
      <details className="group">
        <summary className="flex cursor-pointer list-none items-start gap-3 p-4 [&::-webkit-details-marker]:hidden">
          <div className="min-w-0 flex-1">
            <p className="font-medium">{log.workout_name}</p>
            <p className="text-sm text-muted-foreground first-letter:uppercase">
              {when(log.started_at)}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {formatDuration(log.duration_sec)} · {log.exercises.length}{" "}
              {log.exercises.length === 1 ? "exercício" : "exercícios"} · {sets} séries · {reps}{" "}
              repetições
            </p>
          </div>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${log.completed ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"}`}
          >
            {log.completed ? "Completo" : "Parcial"}
          </span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
        </summary>
        <div className="border-t border-border px-4 pt-3 pb-4">
          <ul className="space-y-3">
            {log.exercises.map((e, i) => (
              <li key={`${e.name}-${i}`}>
                <p className="text-sm font-medium">
                  {e.name}{" "}
                  <span className="font-normal text-muted-foreground">
                    · {e.sets.length} de {e.planned_sets} séries (previsto {e.planned_reps || "—"})
                  </span>
                </p>
                <ol className="mt-1 flex flex-wrap gap-1.5">
                  {e.sets.map((s, j) => (
                    <li key={j} className="rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums">
                      {j + 1}ª: {s.reps ?? "—"} rep{s.load_kg !== null ? ` × ${s.load_kg} kg` : ""}
                    </li>
                  ))}
                </ol>
              </li>
            ))}
          </ul>
          <Button
            size="sm"
            variant="ghost"
            className="mt-3"
            onClick={() => {
              if (window.confirm("Apagar este registro do histórico?"))
                void deleteWorkoutLog(log.id);
            }}
          >
            <Trash2 className="size-4" /> Apagar registro
          </Button>
        </div>
      </details>
    </li>
  );
}
