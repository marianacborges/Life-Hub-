import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Flag, Undo2, X } from "lucide-react";
import { toast } from "sonner";
import { RestTimerCard } from "@/components/rest-timer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { celebrate } from "@/lib/celebrations";
import { unlockAudio } from "@/lib/workout-alerts";
import {
  discardWorkout,
  finishWorkout,
  formatDuration,
  goToExercise,
  nextPendingIndex,
  plannedRepsNumber,
  recordSet,
  sessionProgress,
  setsDoneFor,
  undoLastSet,
  updateSession,
  workoutSessionQueryOptions,
  workoutSettingsQueryOptions,
  type StoredExercise,
  type WorkoutSession,
} from "@/lib/workouts";

export const Route = createFileRoute("/_app/treinos_/executar")({
  head: () => ({
    meta: [
      { title: "Treino em andamento — Life Hub" },
      { property: "og:title", content: "Treino em andamento — Life Hub" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(workoutSessionQueryOptions()),
      context.queryClient.ensureQueryData(workoutSettingsQueryOptions()),
    ]),
  component: RunWorkout,
});

function useClock() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

function RunWorkout() {
  const { data: session } = useSuspenseQuery(workoutSessionQueryOptions());
  const { data: settings } = useSuspenseQuery(workoutSettingsQueryOptions());
  const navigate = useNavigate();
  const now = useClock();

  if (!session) {
    return (
      <div className="mx-auto w-full max-w-3xl pt-8">
        <h1 className="font-display text-3xl font-semibold">Treino em andamento</h1>
        <p className="panel mt-6 rounded-2xl p-8 text-center text-muted-foreground">
          Nenhum treino em andamento. Escolha um treino e toque em "Iniciar".
        </p>
        <Button asChild variant="outline" className="mt-4">
          <Link to="/treinos">
            <ArrowLeft className="size-4" /> Treinos
          </Link>
        </Button>
      </div>
    );
  }

  const progress = sessionProgress(session);
  const current = session.exercises[session.current_index]!;
  const doneHere = setsDoneFor(session, current.id);
  const currentDone = doneHere >= current.sets;
  const upcomingIndex = nextPendingIndex(session);
  const upcoming = upcomingIndex === null ? null : session.exercises[upcomingIndex]!;
  const elapsed = Math.max(0, Math.round((now - new Date(session.started_at).getTime()) / 1000));

  async function finish() {
    if (
      !progress.finished &&
      !window.confirm(
        "Ainda há séries por fazer. Finalizar e salvar o que já foi feito no histórico?",
      )
    )
      return;
    const log = await finishWorkout();
    if (log && log.exercises.length > 0) {
      if (log.completed) celebrate();
      toast.success(`Treino salvo no histórico · ${formatDuration(log.duration_sec)}`);
      void navigate({ to: "/treinos/historico" });
    } else {
      toast("Nenhuma série feita: nada foi salvo no histórico.");
      void navigate({ to: "/treinos" });
    }
  }

  async function discard() {
    if (!window.confirm("Descartar este treino? O progresso dele não vai para o histórico."))
      return;
    await discardWorkout();
    void navigate({ to: "/treinos" });
  }

  return (
    <div className="mx-auto w-full max-w-3xl pt-8">
      <Link
        to="/treinos"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Treinos
      </Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-3xl font-semibold">{session.workout_name}</h1>
        <p className="text-sm text-muted-foreground tabular-nums">
          Tempo total: {formatDuration(elapsed)}
        </p>
      </div>

      <div className="mt-4">
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>Progresso do treino</span>
          <span>
            {progress.done} de {progress.total} séries · {progress.percent}%
          </span>
        </div>
        <div
          className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label="Progresso do treino"
          aria-valuenow={progress.percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-gold transition-[width]"
            style={{ width: `${progress.percent}%` }}
          />
        </div>
      </div>

      {progress.finished ? (
        <section className="panel mt-6 rounded-2xl p-6 text-center">
          <CheckCircle2 className="mx-auto size-10 text-gold" />
          <h2 className="font-display mt-3 text-2xl font-semibold">Treino concluído!</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {progress.total} séries em {formatDuration(elapsed)}.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button onClick={() => void finish()}>
              <Flag className="size-4" /> Salvar no histórico
            </Button>
            <Button variant="ghost" onClick={() => void updateSession((s) => undoLastSet(s))}>
              <Undo2 className="size-4" /> Desfazer última série
            </Button>
          </div>
        </section>
      ) : (
        <>
          {session.rest && (
            <div className="mt-6">
              <RestTimerCard rest={session.rest} settings={settings} />
            </div>
          )}

          <section aria-label="Exercício atual" className="panel mt-6 rounded-2xl p-5">
            <p className="text-xs tracking-[0.18em] text-gold uppercase">
              Exercício {session.current_index + 1} de {session.exercises.length}
            </p>
            <h2 className="font-display mt-1 text-2xl font-semibold">{current.name}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {[current.muscle_group, current.equipment].filter(Boolean).join(" · ")}
            </p>

            <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat
                label="Séries feitas"
                value={`${Math.min(doneHere, current.sets)} de ${current.sets}`}
              />
              <Stat label="Restantes" value={String(Math.max(0, current.sets - doneHere))} />
              <Stat label="Repetições" value={current.reps || "—"} />
              <Stat
                label={current.duration_sec !== null ? "Tempo" : "Carga"}
                value={
                  current.duration_sec !== null
                    ? formatDuration(current.duration_sec)
                    : current.load_kg !== null
                      ? `${current.load_kg} kg`
                      : "—"
                }
              />
            </dl>

            <div className="mt-3 flex gap-1.5" aria-hidden>
              {Array.from({ length: current.sets }, (_, i) => (
                <span
                  key={i}
                  className={`h-1.5 flex-1 rounded-full ${i < doneHere ? "bg-primary" : "bg-muted"}`}
                />
              ))}
            </div>

            {current.instructions && <p className="mt-4 text-sm">{current.instructions}</p>}
            {current.notes && (
              <p className="mt-1 text-sm text-muted-foreground italic">{current.notes}</p>
            )}

            {currentDone ? (
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <p className="flex items-center gap-1.5 text-sm text-gold">
                  <Check className="size-4" /> Exercício concluído
                </p>
                {upcoming && (
                  <Button
                    onClick={() => void updateSession((s) => goToExercise(s, upcomingIndex!))}
                  >
                    Próximo exercício <ArrowRight className="size-4" />
                  </Button>
                )}
              </div>
            ) : (
              <SetForm key={`${current.id}-${doneHere}`} session={session} exercise={current} />
            )}
          </section>

          {upcoming && (
            <p className="mt-4 text-sm text-muted-foreground">
              Próximo exercício: <span className="text-foreground">{upcoming.name}</span> —{" "}
              {upcoming.sets}×{upcoming.reps}
            </p>
          )}
        </>
      )}

      <section aria-label="Exercícios do treino" className="mt-6">
        <h2 className="font-display text-lg font-medium">Exercícios</h2>
        <ol className="mt-2 space-y-1.5">
          {session.exercises.map((e, i) => {
            const done = setsDoneFor(session, e.id);
            return (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => void updateSession((s) => goToExercise(s, i))}
                  aria-current={i === session.current_index ? "step" : undefined}
                  className={`panel flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-left text-sm ${i === session.current_index ? "ring-1 ring-primary" : ""}`}
                >
                  <span
                    className={`grid size-6 shrink-0 place-items-center rounded-full border text-xs ${done >= e.sets ? "border-transparent bg-primary text-primary-foreground" : "border-input"}`}
                  >
                    {done >= e.sets ? <Check className="size-3.5" /> : i + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{e.name}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {Math.min(done, e.sets)}/{e.sets}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="mt-6 flex flex-wrap gap-2 pb-6">
        <Button
          variant="outline"
          disabled={session.current_index === 0}
          onClick={() => void updateSession((s) => goToExercise(s, s.current_index - 1))}
        >
          <ArrowLeft className="size-4" /> Anterior
        </Button>
        <Button
          variant="outline"
          disabled={session.current_index >= session.exercises.length - 1}
          onClick={() => void updateSession((s) => goToExercise(s, s.current_index + 1))}
        >
          Próximo <ArrowRight className="size-4" />
        </Button>
        <Button
          variant="ghost"
          disabled={session.sets.length === 0}
          onClick={() => void updateSession((s) => undoLastSet(s))}
        >
          <Undo2 className="size-4" /> Desfazer última série
        </Button>
        {!progress.finished && (
          <Button variant="outline" onClick={() => void finish()}>
            <Flag className="size-4" /> Finalizar treino
          </Button>
        )}
        <Button variant="ghost" onClick={() => void discard()}>
          <X className="size-4" /> Descartar
        </Button>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-muted/50 px-3 py-2">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-display text-lg tabular-nums">{value}</dd>
    </div>
  );
}

/** Repetições e carga da série; já vêm preenchidas com o previsto e podem ser ajustadas antes de concluir. */
function SetForm({ session, exercise }: { session: WorkoutSession; exercise: StoredExercise }) {
  const lastLoad = [...session.sets].reverse().find((s) => s.exercise_id === exercise.id)?.load_kg;
  const [reps, setReps] = useState(String(plannedRepsNumber(exercise.reps) ?? ""));
  const [load, setLoad] = useState(String(lastLoad ?? exercise.load_kg ?? ""));
  const done = setsDoneFor(session, exercise.id);
  const toNum = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));

  return (
    <form
      className="mt-5 flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        unlockAudio();
        const r = toNum(reps);
        const l = toNum(load);
        if (
          (r !== null && (!Number.isFinite(r) || r < 0)) ||
          (l !== null && (!Number.isFinite(l) || l < 0))
        ) {
          toast.error("Use números positivos para repetições e carga.");
          return;
        }
        void updateSession((s, cfg) => recordSet(s, cfg, { reps: r, load_kg: l }));
      }}
    >
      <div className="w-28 space-y-1.5">
        <Label htmlFor="set-reps">Repetições</Label>
        <Input
          id="set-reps"
          type="number"
          inputMode="numeric"
          min={0}
          value={reps}
          onChange={(e) => setReps(e.target.value)}
        />
      </div>
      <div className="w-28 space-y-1.5">
        <Label htmlFor="set-load">Carga (kg)</Label>
        <Input
          id="set-load"
          type="number"
          inputMode="decimal"
          min={0}
          step="0.5"
          value={load}
          onChange={(e) => setLoad(e.target.value)}
          placeholder="—"
        />
      </div>
      <Button type="submit" size="lg" className="flex-1 sm:flex-none">
        <Check className="size-4" /> Concluir série {done + 1}
      </Button>
    </form>
  );
}
