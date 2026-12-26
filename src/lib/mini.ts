import { queryOptions } from "@tanstack/react-query";
import { readData, writeData } from "./store";
import { queryClient } from "./query-client";

/** Blocos que podem aparecer no Mini Painel, na ordem padrão. */
export const MINI_BLOCKS = [
  { id: "hoje", label: "Hoje", hint: "Compromissos e hábitos do dia, com o anel do dia estrela" },
  { id: "lembretes", label: "Lembretes", hint: "Uma lista de lembretes, trocada pelo título" },
  { id: "favorita", label: "Lista favorita", hint: "As listas marcadas com estrela" },
  { id: "semana", label: "Sua semana", hint: "Gráfico dos hábitos dos últimos 7 dias" },
  { id: "mes", label: "Progresso do mês", hint: "Porcentagem de dias estrela no mês" },
  { id: "contagens", label: "Contagens", hint: "Dias que faltam para as suas contagens" },
  { id: "metas", label: "Metas em foco", hint: "Metas em andamento com a barra de progresso" },
  {
    id: "caixa",
    label: "Caixa de entrada",
    hint: "Escreva uma frase e ela vai para o lugar certo",
  },
  { id: "chines", label: "Mandarim", hint: "O próximo passo do estudo de mandarim" },
] as const;
export type MiniBlockId = (typeof MINI_BLOCKS)[number]["id"];

export const MINI_TEXT = { p: 0.9, m: 1, g: 1.12 } as const;
export const MINI_WIDTH = { estreita: 360, media: 400, larga: 480 } as const;

export interface MiniSettings {
  /** Todos os blocos, na ordem escolhida; `on` diz se aparece. */
  blocks: { id: MiniBlockId; on: boolean }[];
  greeting: boolean;
  date: boolean;
  text: keyof typeof MINI_TEXT;
  width: keyof typeof MINI_WIDTH;
}

const DEFAULT_ON: MiniBlockId[] = ["hoje", "lembretes", "favorita"];
export const DEFAULT_MINI: MiniSettings = {
  blocks: MINI_BLOCKS.map((b) => ({ id: b.id, on: DEFAULT_ON.includes(b.id) })),
  greeting: true,
  date: true,
  text: "m",
  width: "media",
};

const isBlock = (id: unknown): id is MiniBlockId => MINI_BLOCKS.some((b) => b.id === id);

/** Completa o que falta com o padrão (dados antigos ou blocos novos) e ignora o que não existe mais. */
export function miniWithDefaults(saved: Partial<MiniSettings> | undefined): MiniSettings {
  const seen = new Set<string>();
  const blocks: MiniSettings["blocks"] = [];
  for (const b of saved?.blocks ?? []) {
    if (isBlock(b?.id) && !seen.has(b.id)) {
      seen.add(b.id);
      blocks.push({ id: b.id, on: !!b.on });
    }
  }
  for (const b of DEFAULT_MINI.blocks) if (!seen.has(b.id)) blocks.push({ ...b });
  return {
    blocks,
    greeting: saved?.greeting ?? DEFAULT_MINI.greeting,
    date: saved?.date ?? DEFAULT_MINI.date,
    text: saved?.text && saved.text in MINI_TEXT ? saved.text : DEFAULT_MINI.text,
    width: saved?.width && saved.width in MINI_WIDTH ? saved.width : DEFAULT_MINI.width,
  };
}

/** Move um bloco uma posição para cima (-1) ou para baixo (+1). */
export function moveMiniBlock(s: MiniSettings, id: MiniBlockId, dir: -1 | 1): MiniSettings {
  const blocks = [...s.blocks];
  const i = blocks.findIndex((b) => b.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= blocks.length) return s;
  [blocks[i], blocks[j]] = [blocks[j]!, blocks[i]!];
  return { ...s, blocks };
}

export function miniSettingsQueryOptions() {
  return queryOptions({
    queryKey: ["mini-settings"],
    queryFn: async () => miniWithDefaults(readData().mini_painel),
  });
}

export async function saveMiniSettings(next: MiniSettings | null) {
  writeData((d) => {
    if (next) d.mini_painel = next;
    else delete d.mini_painel;
  });
  await queryClient.invalidateQueries({ queryKey: ["mini-settings"] });
}

/** Endereço do Mini Painel (janela pequena para usar como widget). */
export const MINI_URL = `${import.meta.env.BASE_URL}mini`;

/** Abre o Mini Painel numa janela pequena (no app instalado, vira uma janela própria). */
export function openMiniPainel() {
  const s = miniWithDefaults(readData().mini_painel);
  window.open(MINI_URL, "life-hub-mini", `popup,width=${MINI_WIDTH[s.width]},height=780`);
}
