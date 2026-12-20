/** Prioridade de uma tarefa da agenda ou de um item de lista: 1 = Alta, 2 = Média, 3 = Baixa. */
export type Priority = 1 | 2 | 3;

export const PRIORITIES: { value: Priority; label: string }[] = [
  { value: 1, label: "Alta" },
  { value: 2, label: "Média" },
  { value: 3, label: "Baixa" },
];

export const priorityLabel = (p: Priority | null | undefined) =>
  PRIORITIES.find((x) => x.value === p)?.label ?? null;

export const isPriority = (v: unknown): v is Priority => v === 1 || v === 2 || v === 3;

/** Ordem: Alta, Média, Baixa e por último o que não tem prioridade. */
export const priorityRank = (p: Priority | null | undefined) => (isPriority(p) ? p : 4);
