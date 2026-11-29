import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Pencil, Play, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  MUSCLE_GROUPS,
  WEEKDAYS,
  deleteExercise,
  discardWorkout,
  formatDuration,
  moveExercise,
  saveExercise,
  saveWorkout,
  startWorkout,
  workoutSessionQueryOptions,
  workoutSettingsQueryOptions,
  workoutsQueryOptions,
  type StoredExercise,
  type StoredWorkout,
} from "@/lib/workouts";

export const Route = createFileRoute("/_app/treinos_/$workoutId")({
  head: () => ({
    meta: [
      { title: "Editar treino — Life Hub" },
      { property: "og:title", content: "Editar treino — Life Hub" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(workoutsQueryOptions()),
      context.queryClient.ensureQueryData(workoutSettingsQueryOptions()),
      context.queryClient.ensureQueryData(workoutSessionQueryOptions()),
    ]),
  component: WorkoutEditor,
});

function WorkoutEditor() {
  const { workoutId } = Route.useParams();
  const { data: workouts } = useSuspenseQuery(workoutsQueryOptions());
  const { data: session } = useSuspenseQuery(workoutSessionQueryOptions());
  const navigate = useNavigate();
  const workout = workouts.find((w) => w.id === workoutId);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);

  if (!workout) {
    return (
      <div className="mx-auto w-full max-w-3xl pt-8">
        <p className="panel rounded-2xl p-8 text-center text-muted-foreground">
          Esse treino não existe mais.
        </p>
        <Button asChild variant="outline" className="mt-4">
          <Link to="/treinos">
            <ArrowLeft className="size-4" /> Voltar aos treinos
          </Link>
        </Button>
      </div>
    );
  }

  async function start() {
    if (!workout) return;
    if (
      session &&
      !window.confirm(
        `"${session.workout_name}" está em andamento. Descartar o progresso dele e começar este?`,
      )
    )
      return;
    try {
      if (session) await discardWorkout();
      await startWorkout(workout.id);
      void navigate({ to: "/treinos/executar" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível começar o treino.");
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl pt-8">
      <Link
        to="/treinos"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Treinos
      </Link>
      <WorkoutForm key={workout.id} workout={workout} />

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-medium">Exercícios</h2>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setAdding(true);
              setEditing(null);
            }}
            disabled={adding}
          >
            <Plus className="size-4" /> Adicionar exercício
          </Button>
          <Button onClick={() => void start()} disabled={workout.exercises.length === 0}>
            <Play className="size-4" /> Iniciar treino
          </Button>
        </div>
      </div>

      {adding && <ExerciseForm workoutId={workout.id} onDone={() => setAdding(false)} />}

      <ol className="mt-4 space-y-3">
        {workout.exercises.map((e, i) =>
          editing === e.id ? (
            <li key={e.id}>
              <ExerciseForm workoutId={workout.id} initial={e} onDone={() => setEditing(null)} />
            </li>
          ) : (
            <li key={e.id} className="panel flex gap-3 rounded-2xl p-4">
              <span className="font-display w-6 shrink-0 pt-0.5 text-lg text-gold">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{e.name}</p>
                <p className="text-sm text-muted-foreground">
                  {[
                    e.muscle_group,
                    `${e.sets}×${e.reps || "—"}`,
                    e.load_kg !== null && `${e.load_kg} kg`,
                    e.duration_sec !== null && `${formatDuration(e.duration_sec)} de execução`,
                    e.rest_sec !== null
                      ? `descanso ${formatDuration(e.rest_sec)}`
                      : "descanso padrão",
                    e.equipment,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {e.instructions && <p className="mt-1.5 text-sm">{e.instructions}</p>}
                {e.notes && <p className="mt-1 text-sm text-muted-foreground italic">{e.notes}</p>}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-start">
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`Subir ${e.name}`}
                  disabled={i === 0}
                  onClick={() => void moveExercise(workout.id, e.id, -1)}
                >
                  <ArrowUp className="size-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`Descer ${e.name}`}
                  disabled={i === workout.exercises.length - 1}
                  onClick={() => void moveExercise(workout.id, e.id, 1)}
                >
                  <ArrowDown className="size-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`Editar ${e.name}`}
                  onClick={() => {
                    setEditing(e.id);
                    setAdding(false);
                  }}
                >
                  <Pencil className="size-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`Excluir ${e.name}`}
                  onClick={() => {
                    if (window.confirm(`Excluir "${e.name}" deste treino?`))
                      void deleteExercise(workout.id, e.id);
                  }}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </li>
          ),
        )}
        {workout.exercises.length === 0 && !adding && (
          <li className="panel rounded-2xl p-8 text-center text-sm text-muted-foreground">
            Nenhum exercício ainda. Toque em "Adicionar exercício".
          </li>
        )}
      </ol>
    </div>
  );
}

function WorkoutForm({ workout }: { workout: StoredWorkout }) {
  const [name, setName] = useState(workout.name);
  const [days, setDays] = useState<number[]>(workout.weekdays);
  const dirty = name !== workout.name || days.join() !== workout.weekdays.join();
  return (
    <form
      aria-label="Dados do treino"
      className="panel mt-4 space-y-4 rounded-2xl p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await saveWorkout({ id: workout.id, name, weekdays: days });
          toast.success("Treino salvo.");
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Não foi possível salvar.");
        }
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="w-name">Nome do treino</Label>
        <Input
          id="w-name"
          required
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <fieldset>
        <legend className="mb-2 text-sm">Dias da semana</legend>
        <div className="flex flex-wrap gap-1.5">
          {WEEKDAYS.map((d, i) => {
            const on = days.includes(i);
            return (
              <Button
                key={d}
                type="button"
                size="sm"
                variant={on ? "default" : "outline"}
                aria-pressed={on}
                onClick={() => setDays(on ? days.filter((x) => x !== i) : [...days, i].sort())}
              >
                {d}
              </Button>
            );
          })}
        </div>
      </fieldset>
      <Button type="submit" disabled={!dirty}>
        <Save className="size-4" /> Salvar treino
      </Button>
    </form>
  );
}

const num = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));
const str = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v));

function ExerciseForm({
  workoutId,
  initial,
  onDone,
}: {
  workoutId: string;
  initial?: StoredExercise;
  onDone: () => void;
}) {
  const { data: settings } = useSuspenseQuery(workoutSettingsQueryOptions());
  const [f, setF] = useState({
    name: initial?.name ?? "",
    muscle_group: initial?.muscle_group ?? "",
    instructions: initial?.instructions ?? "",
    sets: str(initial?.sets ?? 3),
    reps: initial?.reps ?? "12",
    load_kg: str(initial?.load_kg),
    duration_sec: str(initial?.duration_sec),
    rest_sec: str(initial?.rest_sec),
    equipment: initial?.equipment ?? "",
    notes: initial?.notes ?? "",
  });
  const set =
    (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setF({ ...f, [k]: e.target.value });
  const id = initial?.id ?? "novo";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await saveExercise(workoutId, {
        id: initial?.id,
        name: f.name,
        muscle_group: f.muscle_group,
        instructions: f.instructions,
        sets: Number(f.sets),
        reps: f.reps,
        load_kg: num(f.load_kg),
        duration_sec: num(f.duration_sec),
        rest_sec: num(f.rest_sec),
        equipment: f.equipment,
        notes: f.notes,
      });
      toast.success(initial ? "Exercício atualizado." : "Exercício adicionado.");
      onDone();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar o exercício.");
    }
  }

  return (
    <form
      aria-label={initial ? `Editar ${initial.name}` : "Novo exercício"}
      onSubmit={submit}
      className="panel mt-4 grid gap-4 rounded-2xl p-5 sm:grid-cols-2"
    >
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor={`${id}-name`}>Nome do exercício</Label>
        <Input
          id={`${id}-name`}
          required
          maxLength={80}
          value={f.name}
          onChange={set("name")}
          placeholder="Ex.: Agachamento livre"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${id}-group`}>Grupo muscular</Label>
        <Input
          id={`${id}-group`}
          list="muscle-groups"
          maxLength={40}
          value={f.muscle_group}
          onChange={set("muscle_group")}
          placeholder="Ex.: Pernas"
        />
        <datalist id="muscle-groups">
          {MUSCLE_GROUPS.map((g) => (
            <option key={g} value={g} />
          ))}
        </datalist>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${id}-equip`}>Equipamentos</Label>
        <Input
          id={`${id}-equip`}
          maxLength={80}
          value={f.equipment}
          onChange={set("equipment")}
          placeholder="Ex.: Halteres, faixa elástica"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${id}-sets`}>Séries</Label>
        <Input
          id={`${id}-sets`}
          type="number"
          inputMode="numeric"
          min={1}
          max={50}
          required
          value={f.sets}
          onChange={set("sets")}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${id}-reps`}>Repetições</Label>
        <Input
          id={`${id}-reps`}
          maxLength={30}
          value={f.reps}
          onChange={set("reps")}
          placeholder="Ex.: 10–12 ou 10 por lado"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${id}-load`}>Carga (kg)</Label>
        <Input
          id={`${id}-load`}
          type="number"
          inputMode="decimal"
          min={0}
          step="0.5"
          value={f.load_kg}
          onChange={set("load_kg")}
          placeholder="Opcional"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${id}-dur`}>Tempo de execução (segundos)</Label>
        <Input
          id={`${id}-dur`}
          type="number"
          inputMode="numeric"
          min={0}
          value={f.duration_sec}
          onChange={set("duration_sec")}
          placeholder="Quando for por tempo"
        />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor={`${id}-rest`}>Descanso entre séries (segundos)</Label>
        <Input
          id={`${id}-rest`}
          type="number"
          inputMode="numeric"
          min={0}
          max={3600}
          value={f.rest_sec}
          onChange={set("rest_sec")}
          placeholder={`Vazio = padrão (${settings.rest_between_sets} s)`}
        />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor={`${id}-inst`}>Descrição / instruções de execução</Label>
        <Textarea
          id={`${id}-inst`}
          maxLength={600}
          value={f.instructions}
          onChange={set("instructions")}
        />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor={`${id}-notes`}>Observações pessoais</Label>
        <Textarea id={`${id}-notes`} maxLength={600} value={f.notes} onChange={set("notes")} />
      </div>
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit">
          <Save className="size-4" /> Salvar exercício
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
