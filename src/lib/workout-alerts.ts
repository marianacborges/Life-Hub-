import type { WorkoutSettings } from "./workouts";

/**
 * Navegadores só deixam tocar som depois de um toque da pessoa. Chamamos unlockAudio()
 * no clique de "Concluir série" para o aviso do fim do descanso poder tocar depois sozinho.
 */
let audio: AudioContext | null = null;

export function unlockAudio(): void {
  if (typeof window === "undefined" || !window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
  } catch {
    /* som é opcional */
  }
}

function beep() {
  unlockAudio();
  if (!audio) return;
  const notes = [880, 880, 1318.5];
  notes.forEach((frequency, i) => {
    const osc = audio!.createOscillator();
    const gain = audio!.createGain();
    osc.type = "triangle";
    osc.frequency.value = frequency;
    const t = audio!.currentTime + i * 0.22;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.12, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(gain);
    gain.connect(audio!.destination);
    osc.start(t);
    osc.stop(t + 0.2);
  });
}

export function canVibrate(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
}

/** Aviso de fim de descanso, respeitando o que foi ligado nas configurações. */
export function restFinishedAlert(settings: Pick<WorkoutSettings, "sound" | "vibration">): void {
  try {
    if (settings.sound) beep();
    if (settings.vibration && canVibrate()) navigator.vibrate([300, 120, 300]);
  } catch {
    /* o treino continua mesmo sem som ou vibração */
  }
}
