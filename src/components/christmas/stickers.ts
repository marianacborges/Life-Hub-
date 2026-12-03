import arvores from "@/assets/natal-stickers/arvores.png";
import biscoito from "@/assets/natal-stickers/biscoito.png";
import bonecoDeNeve from "@/assets/natal-stickers/boneco-de-neve.png";
import cartinha from "@/assets/natal-stickers/cartinha.png";
import estrelaDourada from "@/assets/natal-stickers/estrela-dourada.png";
import estrelaVermelha from "@/assets/natal-stickers/estrela-vermelha.png";
import fitaCassete from "@/assets/natal-stickers/fita-cassete.png";
import gatinho from "@/assets/natal-stickers/gatinho.png";
import globoLivros from "@/assets/natal-stickers/globo-livros.png";
import guirlanda from "@/assets/natal-stickers/guirlanda.png";
import joy from "@/assets/natal-stickers/joy.png";
import merryChristmas from "@/assets/natal-stickers/merry-christmas.png";
import presente from "@/assets/natal-stickers/presente.png";

/** Adesivos de Natal nos cantos de cada parte do planner (no lugar dos adesivos de sempre). */
export const NATAL_DECOR: Record<
  "ano" | "mes" | "habitos" | "semana" | "dia",
  { left: string; right: string; washi?: boolean }
> = {
  ano: { left: estrelaDourada, right: guirlanda },
  mes: { left: arvores, right: presente },
  habitos: { left: bonecoDeNeve, right: gatinho },
  semana: { left: fitaCassete, right: globoLivros },
  dia: { left: biscoito, right: estrelaVermelha },
};

/** Adesivos ao lado do título de algumas páginas. */
export const NATAL_PAGE = { habitos: joy, metas: cartinha, vitorias: merryChristmas };
