const COLORS = [
  "var(--color-saude)",
  "var(--color-carreira)",
  "var(--color-financas)",
  "var(--color-pessoal)",
  "var(--color-gold)",
];

/**
 * A short confetti burst from the top of the screen. Called when a goal is
 * finished. No-op outside the browser.
 */
export function fireConfetti(count = 90): void {
  if (typeof document === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText =
    "position:fixed;inset:0;pointer-events:none;z-index:9999;overflow:hidden";

  for (let i = 0; i < count; i += 1) {
    const piece = document.createElement("span");
    const size = 6 + Math.random() * 8;
    const drift = `${(Math.random() - 0.5) * 320}px`;
    piece.style.cssText = [
      `position:absolute;top:0;left:${Math.random() * 100}%`,
      `width:${size}px;height:${size}px`,
      `background:${COLORS[i % COLORS.length]}`,
      `clip-path:${i % 2 ? "polygon(0 20%,20% 20%,20% 0,40% 0,40% 20%,60% 20%,60% 0,80% 0,80% 20%,100% 20%,100% 60%,80% 60%,80% 80%,60% 80%,60% 100%,40% 100%,40% 80%,20% 80%,20% 60%,0 60%)" : "polygon(40% 0,60% 0,60% 30%,100% 30%,100% 50%,80% 50%,80% 70%,100% 100%,60% 80%,40% 80%,0 100%,20% 70%,20% 50%,0 50%,0 30%,40% 30%)"}`,
      `--drift:${drift}`,
      `animation:confetti-fall ${1.6 + Math.random() * 1.4}s cubic-bezier(.2,.6,.4,1) ${Math.random() * 0.5}s forwards`,
    ].join(";");
    layer.appendChild(piece);
  }

  document.body.appendChild(layer);
  window.setTimeout(() => layer.remove(), 3600);
}
