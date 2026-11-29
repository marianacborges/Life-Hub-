import { beforeEach, describe, expect, it } from "vitest";
import { readData } from "@/lib/store";
import {
  DEFAULT_WORKOUT_SETTINGS,
  beginSession,
  deleteWorkout,
  duplicateWorkout,
  finishWorkout,
  goToExercise,
  moveExercise,
  nextPendingIndex,
  newRest,
  pauseRest,
  plannedRepsNumber,
  recordSet,
  restRemainingMs,
  restartRest,
  resumeRest,
  saveExercise,
  saveWorkout,
  saveWorkoutSettings,
  seedWorkouts,
  sessionProgress,
  startWorkout,
  undoLastSet,
  updateSession,
  workoutsOf,
  type StoredExercise,
  type StoredWorkout,
} from "@/lib/workouts";

beforeEach(() => localStorage.clear());

const blank: Omit<StoredExercise, "id"> = {
  name: "Prancha",
  muscle_group: "Abdômen",
  instructions: "",
  sets: 2,
  reps: "1",
  load_kg: null,
  duration_sec: 30,
  rest_sec: 45,
  equipment: "",
  notes: "",
};

function workout(exercises: Partial<StoredExercise>[]): StoredWorkout {
  return {
    id: "w",
    name: "Teste",
    weekdays: [],
    created_at: "",
    updated_at: "",
    exercises: exercises.map((e, i) => ({
      ...blank,
      id: `e${i}`,
      name: `Ex ${i}`,
      rest_sec: null,
      ...e,
    })),
  };
}

describe("treinos iniciais", () => {
  it("traz Treino A e B editáveis com os exercícios pedidos", () => {
    const [a, b] = workoutsOf(readData());
    expect(a?.name).toBe("Treino A — Pernas, costas e abdômen");
    expect(a?.exercises.map((e) => `${e.name} ${e.sets}×${e.reps}`)).toEqual([
      "Agachamento até a cadeira 3×10–12",
      "Remada com halteres 3×12",
      "Elevação de quadril 3×12",
      "Remada com faixa elástica 2×12",
      "Bird dog 2×10 por lado",
    ]);
    expect(b?.exercises.map((e) => e.name)).toContain("Marcha abdominal em pé");
  });

  it("excluir os exemplos não faz eles voltarem", async () => {
    await deleteWorkout("treino-a");
    await deleteWorkout("treino-b");
    expect(workoutsOf(readData())).toEqual([]);
  });
});

describe("gerenciamento", () => {
  it("cria, edita, duplica e exclui treinos", async () => {
    const id = await saveWorkout({ name: "  Treino C ", weekdays: [3, 1, 3] });
    let w = workoutsOf(readData()).find((x) => x.id === id)!;
    expect(w.name).toBe("Treino C");
    expect(w.weekdays).toEqual([1, 3]);

    await saveWorkout({ id, name: "Treino C editado", weekdays: [0] });
    await saveExercise(id, blank);
    const copyId = await duplicateWorkout(id);
    const copy = workoutsOf(readData()).find((x) => x.id === copyId)!;
    w = workoutsOf(readData()).find((x) => x.id === id)!;
    expect(copy.name).toBe("Treino C editado (cópia)");
    expect(copy.exercises[0]?.name).toBe("Prancha");
    expect(copy.exercises[0]?.id).not.toBe(w.exercises[0]?.id);

    await deleteWorkout(id);
    expect(workoutsOf(readData()).some((x) => x.id === id)).toBe(false);
    expect(workoutsOf(readData()).some((x) => x.id === copyId)).toBe(true);
  });

  it("rejeita treino sem nome e exercício inválido sem gravar nada", async () => {
    await expect(saveWorkout({ name: "  ", weekdays: [] })).rejects.toThrow();
    await expect(saveExercise("treino-a", { ...blank, name: "" })).rejects.toThrow();
    await expect(saveExercise("treino-a", { ...blank, sets: 0 })).rejects.toThrow();
    expect(readData().workouts).toBeUndefined();
  });

  it("edita e reorganiza exercícios", async () => {
    const first = workoutsOf(readData())[0]!.exercises[0]!;
    await saveExercise("treino-a", { ...first, load_kg: 8, notes: "Joelho alinhado" });
    await moveExercise("treino-a", first.id, 1);
    const a = workoutsOf(readData())[0]!;
    expect(a.exercises[1]).toMatchObject({ id: first.id, load_kg: 8, notes: "Joelho alinhado" });
    expect(a.exercises[0]?.name).toBe("Remada com halteres");
  });
});

describe("cronômetro de descanso", () => {
  it("conta pelo horário: continua certo depois de minimizar", () => {
    const rest = newRest(60, "set", "x", true, 1_000);
    expect(restRemainingMs(rest, 1_000)).toBe(60_000);
    expect(restRemainingMs(rest, 46_000)).toBe(15_000); // voltou 45 s depois
    expect(restRemainingMs(rest, 999_000)).toBe(0);
  });

  it("pausa, continua e reinicia", () => {
    let rest = newRest(60, "set", "x", true, 0);
    rest = pauseRest(rest, 20_000);
    expect(restRemainingMs(rest, 500_000)).toBe(40_000); // pausado não anda
    rest = resumeRest(rest, 500_000);
    expect(restRemainingMs(rest, 510_000)).toBe(30_000);
    rest = restartRest(rest, 510_000);
    expect(restRemainingMs(rest, 510_000)).toBe(60_000);
  });

  it("sem início automático fica pronto até tocar em iniciar", () => {
    const rest = newRest(30, "set", "x", false, 0);
    expect(rest.state).toBe("ready");
    expect(restRemainingMs(rest, 99_000)).toBe(30_000);
  });
});

describe("execução", () => {
  const s = DEFAULT_WORKOUT_SETTINGS;

  it("usa o descanso do exercício entre séries e o padrão entre exercícios, avançando sozinho", () => {
    let session = beginSession(workout([{ sets: 2, rest_sec: 45 }, { sets: 1 }]));
    session = recordSet(session, s, { reps: 10, load_kg: 5 }, 0);
    expect(session.rest).toMatchObject({
      duration_sec: 45,
      kind: "set",
      next_label: "Ex 0 — série 2 de 2",
    });
    expect(session.current_index).toBe(0);

    session = recordSet(session, s, { reps: 9, load_kg: 5 }, 1000);
    expect(session.rest).toMatchObject({ duration_sec: 90, kind: "exercise", next_label: "Ex 1" });
    expect(session.current_index).toBe(1);

    session = recordSet(session, s, { reps: 12, load_kg: null }, 2000);
    expect(session.rest).toBeNull();
    expect(sessionProgress(session)).toMatchObject({ done: 3, total: 3, finished: true });
  });

  it("sem avanço automático fica no exercício até avançar manualmente", () => {
    let session = beginSession(workout([{ sets: 1 }, { sets: 1 }]));
    session = recordSet(session, { ...s, auto_advance: false }, { reps: 1, load_kg: null });
    expect(session.current_index).toBe(0);
    expect(session.rest?.next_label).toBe("Ex 1");
    session = recordSet(session, s, { reps: 1, load_kg: null }); // exercício já completo: ignora
    expect(session.sets).toHaveLength(1);
    session = goToExercise(session, 1);
    expect(session.current_index).toBe(1);
  });

  it("próximo exercício nunca é o atual", () => {
    let session = beginSession(workout([{ sets: 1 }, { sets: 2 }]));
    session = recordSet(session, s, { reps: 1, load_kg: null });
    expect(session.current_index).toBe(1);
    expect(nextPendingIndex(session)).toBeNull();
    expect(nextPendingIndex(goToExercise(session, 0))).toBe(1);
  });

  it("desfaz a última série", () => {
    let session = beginSession(workout([{ sets: 1 }, { sets: 1 }]));
    session = recordSet(session, s, { reps: 1, load_kg: null });
    session = undoLastSet(session);
    expect(session.sets).toHaveLength(0);
    expect(session.current_index).toBe(0);
  });

  it("guarda o treino em andamento e retoma depois de recarregar", async () => {
    await saveWorkoutSettings({ rest_between_sets: 30 });
    await startWorkout("treino-a");
    await updateSession((sess, cfg) => recordSet(sess, cfg, { reps: 11, load_kg: null }));

    // "Recarregar": tudo vem do localStorage.
    const reloaded = readData().workout_session!;
    expect(reloaded.workout_name).toBe("Treino A — Pernas, costas e abdômen");
    expect(reloaded.sets).toHaveLength(1);
    expect(reloaded.rest?.duration_sec).toBe(30);
    expect(restRemainingMs(reloaded.rest!)).toBeGreaterThan(0);

    const log = await finishWorkout();
    expect(log?.completed).toBe(false);
    expect(log?.exercises).toEqual([
      {
        name: "Agachamento até a cadeira",
        muscle_group: "Pernas",
        planned_sets: 3,
        planned_reps: "10–12",
        sets: [{ reps: 11, load_kg: null }],
      },
    ]);
    expect(readData().workout_session).toBeNull();
    expect(readData().workout_history).toHaveLength(1);
  });

  it("não começa treino vazio", () => {
    expect(() => beginSession(workout([]))).toThrow();
  });
});

describe("utilidades", () => {
  it("lê o número de repetições previsto", () => {
    expect(plannedRepsNumber("10–12")).toBe(10);
    expect(plannedRepsNumber("12 por lado")).toBe(12);
    expect(plannedRepsNumber("até a falha")).toBeNull();
  });

  it("exemplos têm IDs estáveis", () => {
    expect(seedWorkouts().map((w) => w.id)).toEqual(["treino-a", "treino-b"]);
  });
});
