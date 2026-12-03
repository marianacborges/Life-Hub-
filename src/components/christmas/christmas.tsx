import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { appearanceQueryOptions } from "@/lib/preferences";
import { NATAL_CARD } from "./stickers";

export function useChristmas(): boolean {
  const { data } = useQuery(appearanceQueryOptions());
  return !!data?.natal;
}

/** Neve em pixel art caindo por cima do fundo (não pega cliques; parada para quem prefere menos movimento). */
export function Snowfall() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let w = 0,
      h = 0,
      raf = 0;
    type Flake = { x: number; y: number; s: number; v: number; drift: number; phase: number };
    let flakes: Flake[] = [];
    const resize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
      const n = Math.round(Math.min(110, (w * h) / 14000));
      flakes = Array.from({ length: n }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        s: [2, 3, 4][Math.floor(Math.random() * 3)]!,
        v: 0.25 + Math.random() * 0.6,
        drift: 0.3 + Math.random() * 0.6,
        phase: Math.random() * 6.28,
      }));
    };
    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        if (!still) {
          f.y += f.v;
          f.x += Math.sin(t / 1400 + f.phase) * f.drift * 0.4;
          if (f.y > h + 6) {
            f.y = -6;
            f.x = Math.random() * w;
          }
        }
        ctx.fillStyle = `rgba(255,255,255,${0.45 + f.s * 0.1})`;
        const x = Math.round(f.x),
          y = Math.round(f.y);
        ctx.fillRect(x, y, f.s, f.s);
        if (f.s === 4) {
          ctx.fillRect(x - 2, y + 1, 2, 2);
          ctx.fillRect(x + 4, y + 1, 2, 2);
          ctx.fillRect(x + 1, y - 2, 2, 2);
          ctx.fillRect(x + 1, y + 4, 2, 2);
        }
      }
      if (!still) raf = requestAnimationFrame(draw);
    };
    resize();
    draw(0);
    window.addEventListener("resize", resize);
    const onVis = () => {
      cancelAnimationFrame(raf);
      if (!still && document.visibilityState === "visible") raf = requestAnimationFrame(draw);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-[5]" />;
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
      className="panel xmas-card relative mt-8 flex items-center gap-5 rounded-[1.75rem] px-6 py-5"
    >
      <img src={NATAL_CARD.left} alt="" aria-hidden className="xmas-sticker -top-6 -left-3 -rotate-12" />
      <img src={NATAL_CARD.right} alt="" aria-hidden className="xmas-sticker -top-6 -right-3 rotate-6" />
      <img
        src={NATAL_CARD.title}
        alt="Merry Christmas"
        className="w-28 shrink-0 drop-shadow-md sm:w-36"
      />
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
