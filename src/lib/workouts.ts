import { queryOptions } from "@tanstack/react-query";
import { newId, nowISO, readData, writeData, type StoredData } from "./store";
import { queryClient } from "./query-client";

/* ------------------------------ tipos ------------------------------ */

export interface StoredExercise {
  id: string;
  name: string;
  muscle_group: string;
  instructions: string;
  sets: number;
  /** Texto livre para aceitar "10–12" ou "10 por lado". */
  reps: string;
  load_kg: number | null;
  /** Tempo de execução em segundos, quando o exercício é por tempo. */
  duration_sec: number | null;
  /** Descanso entre séries deste exercício; null usa o padrão das configurações. */
  rest_sec: number | null;
  equipment: string;
  notes: string;
}

export interface StoredWorkout {
  id: string;
  name: string;
  /** 0 = domingo … 6 = sábado */
  weekdays: number[];
  exercises: StoredExercise[];
  created_at: string;
  updated_at: string;
}

export interface WorkoutSettings {
  rest_between_sets: number;
  rest_between_exercises: number;
  auto_start_timer: boolean;
  auto_advance: boolean;
  sound: boolean;
  vibration: boolean;
}

export const DEFAULT_WORKOUT_SETTINGS: WorkoutSettings = {
  rest_between_sets: 60,
  rest_between_exercises: 90,
  auto_start_timer: true,
  auto_advance: true,
  sound: true,
  vibration: true,
};

/**
 * Cronômetro baseado em horário de término (não em contagem de ticks), por isso
 * continua certo com o app minimizado ou a tela bloqueada.
 */
export interface RestTimer {
  duration_sec: number;
  state: "ready" | "running" | "paused";
  /** Horário (ms) em que termina; só vale com state "running". */
  ends_at: number | null;
  /** Tempo que faltava ao pausar (ou o total, se ainda não começou). */
  remaining_ms: number;
  kind: "set" | "exercise";
  next_label: string;
  alerted: boolean;
}

export interface SetLog {
  exercise_id: string;
  reps: number | null;
  load_kg: number | null;
  done_at: string;
}

export interface WorkoutSession {
  id: string;
  workout_id: string;
  workout_name: string;
  started_at: string;
  /** Cópia dos exercícios no início: editar o treino não bagunça o que está em andamento. */
  exercises: StoredExercise[];
  current_index: number;
  sets: SetLog[];
  rest: RestTimer | null;
}

export interface WorkoutLogExercise {
  name: string;
  muscle_group: string;
  planned_sets: number;
  planned_reps: string;
  sets: { reps: number | null; load_kg: number | null }[];
}

export interface WorkoutLog {
  id: string;
  workout_id: string;
  workout_name: string;
  started_at: string;
  finished_at: string;
  duration_sec: number;
  completed: boolean;
  exercises: WorkoutLogExercise[];
}

export const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] as const;
export const MUSCLE_GROUPS = [
  "Pernas",
  "Glúteos",
  "Costas",
  "Peito",
  "Ombros",
  "Bíceps",
  "Tríceps",
  "Abdômen",
  "Lombar",
  "Corpo inteiro",
  "Cardio",
  "Mobilidade",
] as const;

/* --------------------------- treinos iniciais --------------------------- */

function ex(
  id: string,
  name: string,
  muscle_group: string,
  sets: number,
  reps: string,
  equipment: string,
  instructions: string,
): StoredExercise {
  return {
    id,
    name,
    muscle_group,
    instructions,
    sets,
    reps,
    load_kg: null,
    duration_sec: null,
    rest_sec: null,
    equipment,
    notes: "",
  };
}

/** Exemplos editáveis. IDs fixos para que a primeira leitura e a primeira gravação coincidam. */
export function seedWorkouts(now = nowISO()): StoredWorkout[] {
  return [
    {
      id: "treino-a",
      name: "Treino A — Pernas, costas e abdômen",
      weekdays: [1, 4],
      created_at: now,
      updated_at: now,
      exercises: [
        ex(
          "treino-a-1",
          "Agachamento até a cadeira",
          "Pernas",
          3,
          "10–12",
          "Cadeira",
          "Pés na largura do quadril. Leve o quadril para trás até encostar de leve na cadeira e suba empurrando o chão.",
        ),
        ex(
          "treino-a-2",
          "Remada com halteres",
          "Costas",
          3,
          "12",
          "Halteres",
          "Tronco inclinado à frente, costas retas. Puxe os halteres em direção ao quadril aproximando as escápulas.",
        ),
        ex(
          "treino-a-3",
          "Elevação de quadril",
          "Glúteos",
          3,
          "12",
          "Colchonete",
          "Deitada de barriga para cima, joelhos dobrados. Suba o quadril contraindo os glúteos e desça devagar.",
        ),
        ex(
          "treino-a-4",
          "Remada com faixa elástica",
          "Costas",
          2,
          "12",
          "Faixa elástica",
          "Faixa presa à frente na altura do peito. Puxe os cotovelos para trás mantendo os ombros baixos.",
        ),
        ex(
          "treino-a-5",
          "Bird dog",
          "Abdômen",
          2,
          "10 por lado",
          "Colchonete",
          "Em quatro apoios, estenda braço e perna opostos mantendo o tronco parado. Alterne os lados.",
        ),
      ],
    },
    {
      id: "treino-b",
      name: "Treino B — Corpo inteiro",
      weekdays: [2, 5],
      created_at: now,
      updated_at: now,
      exercises: [
        ex(
          "treino-b-1",
          "Levantamento terra romeno",
          "Pernas",
          3,
          "10",
          "Halteres",
          "Joelhos levemente dobrados. Desça os halteres rente às pernas levando o quadril para trás e volte contraindo os glúteos.",
        ),
        ex(
          "treino-b-2",
          "Supino com halteres",
          "Peito",
          2,
          "10",
          "Halteres e banco ou colchonete",
          "Deitada, empurre os halteres para cima alinhados ao peito e desça controlando.",
        ),
        ex(
          "treino-b-3",
          "Elevação lateral",
          "Ombros",
          2,
          "12",
          "Halteres",
          "Braços levemente dobrados. Eleve os halteres para os lados até a altura dos ombros.",
        ),
        ex(
          "treino-b-4",
          "Abdução de quadril com faixa elástica",
          "Glúteos",
          2,
          "12 por lado",
          "Faixa elástica",
          "Faixa acima dos joelhos. Afaste a perna para o lado sem girar o quadril. Alterne os lados.",
        ),
        ex(
          "treino-b-5",
          "Marcha abdominal em pé",
          "Abdômen",
          2,
          "12 por lado",
          "Nenhum",
          "Em pé, abdômen firme. Suba um joelho de cada vez até a altura do quadril, sem inclinar o tronco.",
        ),
      ],
    },
  ];
}

/* ------------------------------ leitura ------------------------------ */

type WorkoutData = Pick<
  StoredData,
  "workouts" | "workout_settings" | "workout_session" | "workout_history"
>;

/** Dados antigos (sem a aba Treinos) recebem os exemplos uma única vez; excluir tudo continua vazio. */
export function workoutsOf(d: WorkoutData): StoredWorkout[] {
  return d.workouts ?? seedWorkouts();
}
export function settingsOf(d: WorkoutData): WorkoutSettings {
  return { ...DEFAULT_WORKOUT_SETTINGS, ...d.workout_settings };
}

/** Descanso que vale para este exercício entre séries. */
export function restFor(exercise: StoredExercise, s: WorkoutSettings): number {
  return exercise.rest_sec ?? s.rest_between_sets;
}

/* ------------------------------ edição ------------------------------ */

function ensure(d: StoredData): StoredWorkout[] {
  d.workouts ??= seedWorkouts();
  return d.workouts;
}

function cleanExercise(e: StoredExercise): StoredExercise {
  const name = e.name.trim();
  if (!name) throw new Error("Dê um nome ao exercício.");
  const sets = Math.round(Number(e.sets));
  if (!Number.isFinite(sets) || sets < 1 || sets > 50) throw new Error("Use de 1 a 50 séries.");
  const nonNeg = (v: number | null, label: string) => {
    if (v === null) return null;
    if (!Number.isFinite(v) || v < 0) throw new Error(`${label} precisa ser um número positivo.`);
    return v;
  };
  return {
    ...e,
    name,
    muscle_group: e.muscle_group.trim(),
    instructions: e.instructions.trim(),
    reps: e.reps.trim(),
    equipment: e.equipment.trim(),
    notes: e.notes.trim(),
    sets,
    load_kg: nonNeg(e.load_kg, "A carga"),
    duration_sec: nonNeg(e.duration_sec, "O tempo de execução"),
    rest_sec: nonNeg(e.rest_sec, "O descanso"),
  };
}

export function upsertWorkout(
  d: StoredData,
  input: { id?: string | undefined; name: string; weekdays: number[] },
): string {
  const name = input.name.trim();
  if (!name) throw new Error("Dê um nome ao treino.");
  const weekdays = [...new Set(input.weekdays)].filter((n) => n >= 0 && n <= 6).sort();
  const list = ensure(d);
  const now = nowISO();
  const existing = input.id ? list.find((w) => w.id === input.id) : undefined;
  if (existing) {
    Object.assign(existing, { name, weekdays, updated_at: now });
    return existing.id;
  }
  const id = newId();
  list.push({ id, name, weekdays, exercises: [], created_at: now, updated_at: now });
  return id;
}

export function removeWorkout(d: StoredData, id: string): void {
  d.workouts = ensure(d).filter((w) => w.id !== id);
}

export function copyWorkout(d: StoredData, id: string): string {
  const list = ensure(d);
  const source = list.find((w) => w.id === id);
  if (!source) throw new Error("Treino não encontrado.");
  const now = nowISO();
  const copy: StoredWorkout = {
    ...structuredClone(source),
    id: newId(),
    name: `${source.name} (cópia)`,
    created_at: now,
    updated_at: now,
  };
  copy.exercises = copy.exercises.map((e) => ({ ...e, id: newId() }));
  list.splice(list.indexOf(source) + 1, 0, copy);
  return copy.id;
}

function workoutIn(d: StoredData, id: string): StoredWorkout {
  const w = ensure(d).find((x) => x.id === id);
  if (!w) throw new Error("Treino não encontrado.");
  return w;
}

export function upsertExercise(
  d: StoredData,
  workoutId: string,
  input: Omit<StoredExercise, "id"> & { id?: string | undefined },
): string {
  const w = workoutIn(d, workoutId);
  const value = cleanExercise({ ...input, id: input.id ?? newId() });
  const i = w.exercises.findIndex((e) => e.id === value.id);
  if (i >= 0) w.exercises[i] = value;
  else w.exercises.push(value);
  w.updated_at = nowISO();
  return value.id;
}

export function removeExercise(d: StoredData, workoutId: string, exerciseId: string): void {
  const w = workoutIn(d, workoutId);
  w.exercises = w.exercises.filter((e) => e.id !== exerciseId);
  w.updated_at = nowISO();
}

export function shiftExercise(
  d: StoredData,
  workoutId: string,
  exerciseId: string,
  dir: -1 | 1,
): void {
  const w = workoutIn(d, workoutId);
  const i = w.exercises.findIndex((e) => e.id === exerciseId);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= w.exercises.length) return;
  [w.exercises[i], w.exercises[j]] = [w.exercises[j]!, w.exercises[i]!];
  w.updated_at = nowISO();
}

/* --------------------------- cronômetro --------------------------- */

export function restRemainingMs(rest: RestTimer, now = Date.now()): number {
  if (rest.state === "running" && rest.ends_at !== null) return Math.max(0, rest.ends_at - now);
  return Math.max(0, rest.remaining_ms);
}

export function newRest(
  duration_sec: number,
  kind: RestTimer["kind"],
  next_label: string,
  autoStart: boolean,
  now = Date.now(),
): RestTimer {
  const ms = Math.max(0, duration_sec) * 1000;
  return {
    duration_sec: Math.max(0, duration_sec),
    state: autoStart ? "running" : "ready",
    ends_at: autoStart ? now + ms : null,
    remaining_ms: ms,
    kind,
    next_label,
    alerted: false,
  };
}

export function pauseRest(rest: RestTimer, now = Date.now()): RestTimer {
  if (rest.state !== "running") return rest;
  return { ...rest, state: "paused", remaining_ms: restRemainingMs(rest, now), ends_at: null };
}

export function resumeRest(rest: RestTimer, now = Date.now()): RestTimer {
  if (rest.state === "running") return rest;
  return { ...rest, state: "running", ends_at: now + rest.remaining_ms };
}

export function restartRest(rest: RestTimer, now = Date.now()): RestTimer {
  const ms = rest.duration_sec * 1000;
  return { ...rest, state: "running", ends_at: now + ms, remaining_ms: ms, alerted: false };
}

/* ----------------------------- sessão ----------------------------- */

export function setsDoneFor(session: WorkoutSession, exerciseId: string): number {
  return session.sets.filter((s) => s.exercise_id === exerciseId).length;
}

export function sessionProgress(session: WorkoutSession) {
  const total = session.exercises.reduce((n, e) => n + e.sets, 0);
  const done = session.exercises.reduce(
    (n, e) => n + Math.min(e.sets, setsDoneFor(session, e.id)),
    0,
  );
  return {
    done,
    total,
    percent: total ? Math.round((done / total) * 100) : 0,
    finished: total > 0 && done >= total,
  };
}

function exerciseComplete(session: WorkoutSession, e: StoredExercise) {
  return setsDoneFor(session, e.id) >= e.sets;
}

/** Próximo exercício (diferente do atual) que ainda tem séries a fazer: procura depois do atual e depois volta ao início. */
export function nextPendingIndex(
  session: WorkoutSession,
  from = session.current_index,
): number | null {
  const n = session.exercises.length;
  for (let k = 1; k < n; k++) {
    const i = (from + k) % n;
    if (!exerciseComplete(session, session.exercises[i]!)) return i;
  }
  return null;
}

export function beginSession(workout: StoredWorkout, now = nowISO()): WorkoutSession {
  if (workout.exercises.length === 0)
    throw new Error("Adicione pelo menos um exercício antes de começar.");
  return {
    id: newId(),
    workout_id: workout.id,
    workout_name: workout.name,
    started_at: now,
    exercises: structuredClone(workout.exercises),
    current_index: 0,
    sets: [],
    rest: null,
  };
}

/**
 * Registra uma série do exercício atual e prepara o descanso:
 * entre séries usa o descanso do exercício; ao terminar o exercício usa o descanso entre exercícios
 * e, com avanço automático, já passa para o próximo.
 */
export function recordSet(
  session: WorkoutSession,
  s: WorkoutSettings,
  done: { reps: number | null; load_kg: number | null },
  now = Date.now(),
): WorkoutSession {
  const current = session.exercises[session.current_index];
  if (!current) return session;
  if (exerciseComplete(session, current)) return session;
  const next: WorkoutSession = {
    ...session,
    sets: [
      ...session.sets,
      {
        exercise_id: current.id,
        reps: done.reps,
        load_kg: done.load_kg,
        done_at: new Date(now).toISOString(),
      },
    ],
  };
  const doneHere = setsDoneFor(next, current.id);
  if (doneHere < current.sets) {
    next.rest = newRest(
      restFor(current, s),
      "set",
      `${current.name} — série ${doneHere + 1} de ${current.sets}`,
      s.auto_start_timer,
      now,
    );
    return next;
  }
  const upcoming = nextPendingIndex(next);
  if (upcoming === null) {
    next.rest = null;
    return next;
  }
  const target = next.exercises[upcoming]!;
  next.rest = newRest(s.rest_between_exercises, "exercise", target.name, s.auto_start_timer, now);
  if (s.auto_advance) next.current_index = upcoming;
  return next;
}

/** Desfaz a última série registrada (de qualquer exercício) e volta para ele. */
export function undoLastSet(session: WorkoutSession): WorkoutSession {
  const last = session.sets.at(-1);
  if (!last) return session;
  const index = session.exercises.findIndex((e) => e.id === last.exercise_id);
  return {
    ...session,
    sets: session.sets.slice(0, -1),
    rest: null,
    current_index: index >= 0 ? index : session.current_index,
  };
}

export function goToExercise(session: WorkoutSession, index: number): WorkoutSession {
  if (index < 0 || index >= session.exercises.length) return session;
  return { ...session, current_index: index };
}

export function toLog(session: WorkoutSession, now = new Date()): WorkoutLog {
  const started = new Date(session.started_at).getTime();
  return {
    id: session.id,
    workout_id: session.workout_id,
    workout_name: session.workout_name,
    started_at: session.started_at,
    finished_at: now.toISOString(),
    duration_sec: Math.max(0, Math.round((now.getTime() - started) / 1000)),
    completed: sessionProgress(session).finished,
    exercises: session.exercises
      .map((e) => ({
        name: e.name,
        muscle_group: e.muscle_group,
        planned_sets: e.sets,
        planned_reps: e.reps,
        sets: session.sets
          .filter((s) => s.exercise_id === e.id)
          .map(({ reps, load_kg }) => ({ reps, load_kg })),
      }))
      .filter((e) => e.sets.length > 0),
  };
}

/** Primeiro número das repetições previstas ("10–12" → 10), para preencher a série. */
export function plannedRepsNumber(reps: string): number | null {
  const m = /\d+/.exec(reps);
  return m ? Number(m[0]) : null;
}

export function formatClock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function formatDuration(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h) return `${h} h ${m} min`;
  if (m) return `${m} min${s ? ` ${s} s` : ""}`;
  return `${s} s`;
}

/* ----------------------- consultas e gravações ----------------------- */

export function workoutsQueryOptions() {
  return queryOptions({ queryKey: ["workouts"], queryFn: async () => workoutsOf(readData()) });
}
export function workoutSettingsQueryOptions() {
  return queryOptions({
    queryKey: ["workout-settings"],
    queryFn: async () => settingsOf(readData()),
  });
}
export function workoutSessionQueryOptions() {
  return queryOptions({
    queryKey: ["workout-session"],
    queryFn: async () => readData().workout_session ?? null,
  });
}
export function workoutHistoryQueryOptions() {
  return queryOptions({
    queryKey: ["workout-history"],
    queryFn: async () =>
      [...(readData().workout_history ?? [])].sort((a, b) =>
        b.started_at.localeCompare(a.started_at),
      ),
  });
}

const refresh = (...keys: string[]) =>
  Promise.all(keys.map((k) => queryClient.invalidateQueries({ queryKey: [k] })));

/** Roda uma alteração pura; um erro de validação desfaz tudo (nada é gravado). */
function apply<T>(fn: (d: StoredData) => T): T {
  let result: T | undefined;
  let thrown: unknown;
  let ok = false;
  writeData((d) => {
    const draft = structuredClone(d);
    try {
      result = fn(draft);
      ok = true;
    } catch (e) {
      thrown = e;
      return;
    }
    Object.assign(d, draft);
  });
  if (!ok) throw thrown;
  return result as T;
}

export async function saveWorkout(input: Parameters<typeof upsertWorkout>[1]) {
  const id = apply((d) => upsertWorkout(d, input));
  await refresh("workouts");
  return id;
}
export async function deleteWorkout(id: string) {
  apply((d) => removeWorkout(d, id));
  await refresh("workouts");
}
export async function duplicateWorkout(id: string) {
  const copy = apply((d) => copyWorkout(d, id));
  await refresh("workouts");
  return copy;
}
export async function saveExercise(workoutId: string, input: Parameters<typeof upsertExercise>[2]) {
  const id = apply((d) => upsertExercise(d, workoutId, input));
  await refresh("workouts");
  return id;
}
export async function deleteExercise(workoutId: string, exerciseId: string) {
  apply((d) => removeExercise(d, workoutId, exerciseId));
  await refresh("workouts");
}
export async function moveExercise(workoutId: string, exerciseId: string, dir: -1 | 1) {
  apply((d) => shiftExercise(d, workoutId, exerciseId, dir));
  await refresh("workouts");
}

export async function saveWorkoutSettings(patch: Partial<WorkoutSettings>) {
  const clean = { ...patch };
  for (const k of ["rest_between_sets", "rest_between_exercises"] as const) {
    const v = clean[k];
    if (v !== undefined && (!Number.isFinite(v) || v < 0 || v > 3600))
      throw new Error("Use um descanso entre 0 e 3600 segundos.");
  }
  apply((d) => {
    d.workout_settings = { ...settingsOf(d), ...clean };
  });
  await refresh("workout-settings");
}

export async function startWorkout(workoutId: string) {
  apply((d) => {
    const w = workoutsOf(d).find((x) => x.id === workoutId);
    if (!w) throw new Error("Treino não encontrado.");
    d.workout_session = beginSession(w);
  });
  await refresh("workout-session");
}

/** Atualiza a sessão em andamento (cada mudança é gravada na hora, então nada se perde ao recarregar). */
export async function updateSession(
  fn: (s: WorkoutSession, settings: WorkoutSettings) => WorkoutSession,
) {
  apply((d) => {
    if (d.workout_session) d.workout_session = fn(d.workout_session, settingsOf(d));
  });
  await refresh("workout-session");
}

export async function finishWorkout(): Promise<WorkoutLog | null> {
  const log = apply((d) => {
    const s = d.workout_session;
    if (!s) return null;
    const entry = toLog(s);
    if (entry.exercises.length > 0) (d.workout_history ??= []).push(entry);
    d.workout_session = null;
    return entry;
  });
  await refresh("workout-session", "workout-history");
  return log;
}

export async function discardWorkout() {
  apply((d) => {
    d.workout_session = null;
  });
  await refresh("workout-session");
}

export async function deleteWorkoutLog(id: string) {
  apply((d) => {
    d.workout_history = (d.workout_history ?? []).filter((l) => l.id !== id);
  });
  await refresh("workout-history");
}
