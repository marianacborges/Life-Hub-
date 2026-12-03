/**
 * Desenhos em pixel art da Edição de Natal, feitos com quadradinhos SVG
 * (cada caractere do desenho é um pixel; "." é transparente).
 */
type Palette = Record<string, string>;

function Pixels({
  rows,
  palette,
  className,
  label,
}: {
  rows: string[];
  palette: Palette;
  className?: string | undefined;
  label?: string | undefined;
}) {
  const w = Math.max(...rows.map((r) => r.length));
  return (
    <svg
      viewBox={`0 0 ${w} ${rows.length}`}
      className={className}
      shapeRendering="crispEdges"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {rows.flatMap((row, y) =>
        [...row].map((ch, x) =>
          palette[ch] ? (
            <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={palette[ch]} />
          ) : null,
        ),
      )}
    </svg>
  );
}

const HAT = [
  "...........ww",
  "..........wwww",
  ".........rrww.",
  "......rrrrr...",
  "....rrrrrrr...",
  "...rrrrrrrrr..",
  "..rrrrRrrrrr..",
  ".rrrrrrrrrrrr.",
  "wwwwwwwwwwwwww",
  "wwwwwwwwwwwwww",
];
export function SantaHat({ className }: { className?: string }) {
  return (
    <Pixels
      rows={HAT}
      palette={{ r: "#d42a33", R: "#a51d26", w: "#fbf6ec" }}
      className={className}
    />
  );
}

const TREE = [
  ".....y.....",
  "....yYy....",
  ".....g.....",
  "....ggg....",
  "...gggrg...",
  "....ggg....",
  "...gggggg..",
  "..gbgggggg.",
  "...ggggyg..",
  "..ggggggg..",
  ".ggrgggggg.",
  "gggggggbggg",
  "....ttt....",
  "....ttt....",
];
export function PixelTree({ className, label }: { className?: string; label?: string }) {
  return (
    <Pixels
      rows={TREE}
      palette={{
        y: "#f6c94c",
        Y: "#fff1a8",
        g: "#2f8f4e",
        r: "#e23b45",
        b: "#4f8fe0",
        t: "#7a4a24",
      }}
      className={className}
      label={label}
    />
  );
}

const HOLLY = [".gg....gg.", "gGgg..ggGg", ".gggrrggg.", "..ggrRrgg.", "....rr...."];
export function PixelHolly({ className }: { className?: string }) {
  return (
    <Pixels
      rows={HOLLY}
      palette={{ g: "#2f8f4e", G: "#5fbf6f", r: "#d42a33", R: "#ff6b6b" }}
      className={className}
    />
  );
}
