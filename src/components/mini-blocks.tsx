import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { countdownColor, countdownsQueryOptions } from "@/lib/countdowns";
import { goalProgress, goalsQueryOptions, useAreas } from "@/lib/queries";
import { areaColor } from "@/lib/areas";

/** Contagens ativas, compactas (Mini Painel). */
export function CountdownsMini() {
  const { data: countdowns = [] } = useQuery(countdownsQueryOptions());
  const active = countdowns.filter((c) => !c.ended && !c.hidden).slice(0, 5);
  return (
    <section aria-label="Contagens" className="panel rounded-[1.75rem] p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-lg">Contagens</h2>
        <Link to="/contagens" className="text-sm text-link hover:underline">
          Ver todas ›
        </Link>
      </div>
      {active.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Nenhuma contagem em andamento.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {active.map((c) => (
            <li key={c.id}>
              <div className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className={`size-2.5 shrink-0 rounded-full ${countdownColor(c.token)}`}
                    aria-hidden
                  />
                  <span className="truncate text-sm font-medium">{c.label}</span>
                </span>
                <span className="shrink-0 text-sm font-semibold text-gold">
                  {c.daysLeft} {c.daysLeft === 1 ? "dia" : "dias"}
                </span>
              </div>
              <div className="mt-1.5 ml-[18px] h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full rounded-full ${countdownColor(c.token)}`}
                  style={{ width: `${c.percent}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Metas em andamento com a barra de progresso (Mini Painel). */
export function GoalsMini() {
  const { data: goals = [] } = useQuery(goalsQueryOptions());
  const areas = useAreas();
  const live = goals.filter((g) => g.status === "ativa").slice(0, 5);
  return (
    <section aria-label="Metas em foco" className="panel rounded-[1.75rem] p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-lg">Metas em foco</h2>
        <Link to="/metas" className="text-sm text-link hover:underline">
          Ver todas ›
        </Link>
      </div>
      {live.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Nenhuma meta em andamento.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {live.map((g) => {
            const pct = goalProgress(g);
            return (
              <li key={g.id}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className={`size-2 shrink-0 rounded-full ${areaColor(areas, g.area)}`}
                      aria-hidden
                    />
                    <span className="truncate text-sm font-medium">{g.title}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">{pct}%</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full ${areaColor(areas, g.area)}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
