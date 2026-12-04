import { fmtNumber } from "@/lib/books";

/**
 * Gráficos em SVG puro (sem biblioteca externa). Cada um tem título, legenda, valor exato no
 * tooltip (passar o mouse ou focar com o teclado mostra a dica nativa) e um resumo em texto
 * para leitores de tela.
 */

interface Point {
  label: string;
  /** Nome completo para o tooltip e o texto alternativo (ex.: "janeiro"). */
  full?: string;
  value: number;
}

function ChartCard({
  title,
  legend,
  summary,
  children,
}: {
  title: string;
  legend: string;
  summary: string;
  children: React.ReactNode;
}) {
  return (
    <figure className="rp-card flex min-w-0 flex-col p-4 sm:p-5">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-base font-semibold sm:text-lg">{title}</h3>
        <span className="flex items-center gap-1.5 text-xs rp-muted">
          <i
            aria-hidden
            className="inline-block size-2.5 rounded-sm"
            style={{ background: "var(--rp-accent)" }}
          />
          {legend}
        </span>
      </figcaption>
      <div role="img" aria-label={`${title}. ${summary}`} className="mt-3 min-w-0">
        {children}
      </div>
    </figure>
  );
}

const summaryOf = (points: Point[], unit: (n: number) => string) => {
  const non = points.filter((p) => p.value > 0);
  return non.length
    ? non.map((p) => `${p.full ?? p.label}: ${unit(p.value)}`).join("; ") + "."
    : "Sem dados neste ano.";
};

/** Barras verticais (ex.: livros por mês). */
export function ColumnChart({
  title,
  legend,
  points,
  unit,
}: {
  title: string;
  legend: string;
  points: Point[];
  unit: (n: number) => string;
}) {
  const W = 360;
  const H = 170;
  const pad = { l: 26, r: 6, t: 14, b: 22 };
  const max = Math.max(1, ...points.map((p) => p.value));
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1]!;
  const bw = (W - pad.l - pad.r) / points.length;
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / top);
  return (
    <ChartCard title={title} legend={legend} summary={summaryOf(points, unit)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" aria-hidden>
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={pad.l}
              x2={W - pad.r}
              y1={y(t)}
              y2={y(t)}
              stroke="var(--rp-line)"
              strokeWidth="1"
            />
            <text x={pad.l - 5} y={y(t) + 3.5} textAnchor="end" fontSize="9" fill="var(--rp-muted)">
              {fmtNumber(t)}
            </text>
          </g>
        ))}
        {points.map((p, i) => {
          const h = y(0) - y(p.value);
          const x = pad.l + i * bw + bw * 0.18;
          return (
            <g key={p.label} tabIndex={-1}>
              <title>{`${p.full ?? p.label}: ${unit(p.value)}`}</title>
              <rect
                x={pad.l + i * bw}
                y={pad.t}
                width={bw}
                height={H - pad.t - pad.b}
                fill="transparent"
              />
              {p.value > 0 && (
                <rect
                  x={x}
                  y={y(p.value)}
                  width={bw * 0.64}
                  height={h}
                  rx="3"
                  fill="var(--rp-accent)"
                />
              )}
              {p.value > 0 && (
                <text
                  x={x + bw * 0.32}
                  y={y(p.value) - 3}
                  textAnchor="middle"
                  fontSize="9"
                  fontWeight="700"
                  fill="var(--rp-ink)"
                >
                  {fmtNumber(p.value)}
                </text>
              )}
              <text
                x={pad.l + i * bw + bw / 2}
                y={H - 7}
                textAnchor="middle"
                fontSize="9"
                fill="var(--rp-muted)"
              >
                {p.label}
              </text>
            </g>
          );
        })}
      </svg>
    </ChartCard>
  );
}

/** Área (ex.: páginas por mês). */
export function AreaChart({
  title,
  legend,
  points,
  unit,
}: {
  title: string;
  legend: string;
  points: Point[];
  unit: (n: number) => string;
}) {
  const W = 360;
  const H = 170;
  const pad = { l: 34, r: 8, t: 14, b: 22 };
  const max = Math.max(1, ...points.map((p) => p.value));
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1]!;
  const step = (W - pad.l - pad.r) / (points.length - 1);
  const x = (i: number) => pad.l + i * step;
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / top);
  const line = points
    .map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`)
    .join(" ");
  const area = `${line} L${x(points.length - 1)} ${y(0)} L${x(0)} ${y(0)} Z`;
  return (
    <ChartCard title={title} legend={legend} summary={summaryOf(points, unit)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" aria-hidden>
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={pad.l}
              x2={W - pad.r}
              y1={y(t)}
              y2={y(t)}
              stroke="var(--rp-line)"
              strokeWidth="1"
            />
            <text x={pad.l - 5} y={y(t) + 3.5} textAnchor="end" fontSize="9" fill="var(--rp-muted)">
              {fmtNumber(t)}
            </text>
          </g>
        ))}
        <path d={area} fill="var(--rp-accent)" opacity="0.18" />
        <path
          d={line}
          fill="none"
          stroke="var(--rp-accent)"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {points.map((p, i) => (
          <g key={p.label}>
            <title>{`${p.full ?? p.label}: ${unit(p.value)}`}</title>
            <rect
              x={x(i) - step / 2}
              y={pad.t}
              width={step}
              height={H - pad.t - pad.b}
              fill="transparent"
            />
            <circle
              cx={x(i)}
              cy={y(p.value)}
              r={p.value > 0 ? 3.5 : 2}
              fill={p.value > 0 ? "var(--rp-accent)" : "var(--rp-line)"}
            />
            <text x={x(i)} y={H - 7} textAnchor="middle" fontSize="9" fill="var(--rp-muted)">
              {p.label}
            </text>
          </g>
        ))}
      </svg>
    </ChartCard>
  );
}

/** Barras horizontais (ex.: gênero, formato, avaliação). Em HTML, para o texto quebrar bem no celular. */
export function BarList({
  title,
  legend,
  points,
  unit,
  empty = "Sem dados neste ano.",
}: {
  title: string;
  legend: string;
  points: Point[];
  unit: (n: number) => string;
  empty?: string;
}) {
  const max = Math.max(1, ...points.map((p) => p.value));
  const total = points.reduce((s, p) => s + p.value, 0);
  return (
    <ChartCard title={title} legend={legend} summary={summaryOf(points, unit)}>
      {total === 0 ? (
        <p className="py-6 text-center text-sm rp-muted">{empty}</p>
      ) : (
        <ul className="space-y-2.5" aria-hidden>
          {points.map((p) => (
            <li
              key={p.label}
              title={`${p.full ?? p.label}: ${unit(p.value)}`}
              className="grid grid-cols-[minmax(0,7.5rem)_1fr_auto] items-center gap-2 text-sm"
            >
              <span className="truncate">{p.full ?? p.label}</span>
              <span className="rp-bar-track h-3">
                <span
                  className="rp-bar-fill block"
                  style={{ width: `${(p.value / max) * 100}%` }}
                />
              </span>
              <span className="min-w-[4.5rem] text-right tabular-nums">
                <b>{fmtNumber(p.value)}</b>
                <span className="rp-muted"> ({Math.round((p.value / total) * 100)}%)</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </ChartCard>
  );
}

/** Marcas do eixo: 0 e mais 3 ou 4 valores "redondos" até passar do máximo. */
function niceTicks(max: number): number[] {
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const s = Math.max(1, Math.ceil(step));
  const out: number[] = [];
  for (let v = 0; v <= max + s - 1e-9; v += s) out.push(v);
  if (out.length < 2) out.push(s);
  return out;
}
