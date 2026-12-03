import { Flame, Leaf, Wallet, Sparkles } from "lucide-react";

export type AreaId = string;

export const COOL_COLORS = [
  { token: "saude", label: "Verde menta", className: "bg-saude" },
  { token: "carreira", label: "Lavanda", className: "bg-carreira" },
  { token: "financas", label: "Azul", className: "bg-financas" },
  { token: "pessoal", label: "Lilás", className: "bg-pessoal" },
  { token: "ciano", label: "Ciano", className: "bg-ciano" },
  { token: "petroleo", label: "Verde petróleo", className: "bg-petroleo" },
] as const;

export type ColorToken = (typeof COOL_COLORS)[number]["token"];
export interface StoredArea { id: string; label: string; token: ColorToken; /** Ícone em pixel art (src/lib/area-icons.ts); sem ícone, mostra a bolinha da cor. */ image?: string | null | undefined }
export function areaColor(areas: Pick<Area, "id" | "token">[], id: string): string {
  return COOL_COLORS.find((c) => c.token === areas.find((a) => a.id === id)?.token)?.className ?? "bg-carreira";
}

export interface Area {
  id: AreaId;
  label: string;
  hint: string;
  icon: typeof Flame;
  /** Semantic token defined in src/styles.css — never a raw hex. */
  token: ColorToken;
}

export const AREAS: Area[] = [
  {
    id: "saude",
    label: "Saúde",
    hint: "Corpo, sono, movimento",
    icon: Leaf,
    token: "saude",
  },
  {
    id: "carreira",
    label: "Carreira e estudos",
    hint: "Trabalho, cursos, projetos",
    icon: Flame,
    token: "carreira",
  },
  {
    id: "financas",
    label: "Finanças",
    hint: "Guardar, quitar, investir",
    icon: Wallet,
    token: "financas",
  },
  {
    id: "pessoal",
    label: "Pessoal e relações",
    hint: "Casa, família, amizades",
    icon: Sparkles,
    token: "pessoal",
  },
];

export const AREA_BY_ID: Record<AreaId, Area> = Object.fromEntries(
  AREAS.map((a) => [a.id, a]),
) as Record<AreaId, Area>;

export function isAreaId(value: unknown): value is AreaId {
  return typeof value === "string" && value in AREA_BY_ID;
}
