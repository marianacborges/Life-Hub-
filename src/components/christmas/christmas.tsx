import { useQuery } from "@tanstack/react-query";
import { appearanceQueryOptions } from "@/lib/preferences";
import { PixelTree } from "./pixel-art";
import { NATAL_PAGE } from "./stickers";

export function useChristmas(): boolean {
  const { data } = useQuery(appearanceQueryOptions());
  return !!data?.natal;
}

/** Varal de luzinhas piscando no topo. */
export function ChristmasLights() {
  const colors = ["#ff4d5e", "#f6c94c", "#4fd17a", "#5aa9ff", "#ff9ad5"];
  return (
    <div
      aria-hidden
      className="xmas-lights pointer-events-none absolute inset-x-0 -bottom-3 z-30 flex h-5 justify-around overflow-hidden"
    >
      {Array.from({ length: 28 }, (_, i) => (
        <span
          key={i}
          className="xmas-bulb"
          style={
            {
              "--bulb": colors[i % colors.length],
              animationDelay: `${(i % 4) * 0.45}s`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** Contagem para o Natal (e depois para o Ano Novo) no Painel. */
export function christmasCountdown(now = new Date()) {
  const y = now.getFullYear();
  const today = new Date(y, now.getMonth(), now.getDate());
  const days = (target: Date) => Math.round((target.getTime() - today.getTime()) / 86400000);
  const toXmas = days(new Date(y, 11, 25));
  if (toXmas > 0)
    return {
      title: toXmas === 1 ? "Falta 1 dia para o Natal" : `Faltam ${toXmas} dias para o Natal`,
      days: toXmas,
      kind: "natal" as const,
    };
  if (toXmas === 0) return { title: "Feliz Natal!", days: 0, kind: "natal" as const };
  const toNewYear = days(new Date(y + 1, 0, 1));
  return {
    title:
      toNewYear === 1 ? "Falta 1 dia para o Ano Novo" : `Faltam ${toNewYear} dias para o Ano Novo`,
    days: toNewYear,
    kind: "ano-novo" as const,
  };
}

export function ChristmasCard() {
  const c = christmasCountdown();
  return (
    <section
      aria-label="Contagem de Natal"
      className="panel xmas-card mt-6 flex items-center gap-5 rounded-[1.75rem] px-6 py-5"
    >
      <PixelTree className="size-16 shrink-0" label="Árvore de Natal" />
      <div className="min-w-0">
        <p className="text-[11px] tracking-[0.2em] text-gold uppercase">Edição de Natal</p>
        <p className="font-display mt-1 text-2xl">{c.title}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {c.kind === "natal"
            ? "Aproveite o mês para fechar o ano com carinho."
            : "Hora de planejar o ano novo."}
        </p>
      </div>
      {c.days > 0 && (
        <p className="font-display ml-auto hidden text-5xl text-gold sm:block">{c.days}</p>
      )}
    </section>
  );
}

/** Adesivo de Natal ao lado do título de uma página (só com a edição ligada). */
export function ChristmasTitleSticker({ page }: { page: keyof typeof NATAL_PAGE }) {
  const natal = useChristmas();
  if (!natal) return null;
  return <img src={NATAL_PAGE[page]} alt="" aria-hidden className="xmas-title-sticker" />;
}
