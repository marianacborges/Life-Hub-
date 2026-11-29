import { useEffect, useState } from "react";
import { Pause, Play, RotateCcw, SkipForward, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { restFinishedAlert, unlockAudio } from "@/lib/workout-alerts";
import {
  formatClock,
  pauseRest,
  restRemainingMs,
  restartRest,
  resumeRest,
  updateSession,
  type RestTimer,
  type WorkoutSettings,
} from "@/lib/workouts";

/** Relógio que se atualiza enquanto o descanso corre e na volta ao app (tela bloqueada / minimizado). */
function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    const id = active ? window.setInterval(tick, 250) : undefined;
    return () => {
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("focus", tick);
      if (id) window.clearInterval(id);
    };
  }, [active]);
  return now;
}

export function RestTimerCard({ rest, settings }: { rest: RestTimer; settings: WorkoutSettings }) {
  const now = useNow(rest.state === "running");
  const remaining = restRemainingMs(rest, now);
  const finished = rest.state === "running" && remaining === 0;
  const percent = rest.duration_sec ? 100 - (remaining / (rest.duration_sec * 1000)) * 100 : 100;

  // Aviso uma única vez por descanso; "alerted" fica gravado para não repetir ao recarregar.
  useEffect(() => {
    if (!finished || rest.alerted) return;
    restFinishedAlert(settings);
    void updateSession((s) => (s.rest ? { ...s, rest: { ...s.rest, alerted: true } } : s));
  }, [finished, rest.alerted, settings]);

  const act = (fn: (r: RestTimer) => RestTimer | null) => {
    unlockAudio();
    void updateSession((s) => ({ ...s, rest: s.rest ? fn(s.rest) : null }));
  };

  return (
    <section
      aria-label="Cronômetro de descanso"
      className={`panel rounded-2xl p-5 ${finished ? "ring-2 ring-primary" : ""}`}
    >
      <div className="flex items-center gap-2 text-xs tracking-[0.18em] text-gold uppercase">
        <Timer className="size-4" />
        {finished
          ? "Descanso terminado"
          : rest.kind === "exercise"
            ? "Descanso entre exercícios"
            : "Descanso entre séries"}
      </div>
      <p
        className="font-display mt-2 text-6xl font-semibold tabular-nums"
        aria-live="polite"
        role="timer"
      >
        {formatClock(remaining)}
      </p>
      <div
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-label="Tempo de descanso"
        aria-valuenow={Math.round(percent)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-200"
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        A seguir: <span className="text-foreground">{rest.next_label}</span>
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {finished ? (
          <Button onClick={() => act(() => null)}>Voltar ao treino</Button>
        ) : rest.state === "running" ? (
          <Button variant="outline" onClick={() => act((r) => pauseRest(r))}>
            <Pause className="size-4" /> Pausar
          </Button>
        ) : (
          <Button onClick={() => act((r) => resumeRest(r))}>
            <Play className="size-4" /> {rest.state === "ready" ? "Iniciar descanso" : "Continuar"}
          </Button>
        )}
        <Button variant="outline" onClick={() => act((r) => restartRest(r))}>
          <RotateCcw className="size-4" /> Reiniciar
        </Button>
        {!finished && (
          <Button variant="ghost" onClick={() => act(() => null)}>
            <SkipForward className="size-4" /> Pular descanso
          </Button>
        )}
      </div>
    </section>
  );
}
