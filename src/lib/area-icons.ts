import borboleta from "@/assets/area-icons/borboleta-amarela.png";
import cerejeira from "@/assets/area-icons/cerejeira.png";
import cisne from "@/assets/area-icons/cisne.png";
import concha from "@/assets/area-icons/concha.png";
import coracao from "@/assets/area-icons/coracao.png";
import gato from "@/assets/area-icons/gato.png";
import lotus from "@/assets/area-icons/lotus.png";
import regador from "@/assets/area-icons/regador.png";
import tartaruga from "@/assets/area-icons/tartaruga.png";

/** Ícones em pixel art que cada área da vida pode usar (a chave fica salva na área). */
export const AREA_ICONS = [
  { id: "coracao", label: "Coração", src: coracao },
  { id: "borboleta", label: "Borboleta", src: borboleta },
  { id: "regador", label: "Regador com flores", src: regador },
  { id: "tartaruga", label: "Tartaruga", src: tartaruga },
  { id: "cisne", label: "Cisne", src: cisne },
  { id: "cerejeira", label: "Cerejeira", src: cerejeira },
  { id: "gato", label: "Gatinho", src: gato },
  { id: "concha", label: "Concha", src: concha },
  { id: "lotus", label: "Lótus", src: lotus },
] as const;

export function areaIconSrc(id: string | null | undefined): string | null {
  return AREA_ICONS.find((i) => i.id === id)?.src ?? null;
}
