import { readData } from './store';
import { fireConfetti } from '@/components/confetti';
export function playChime(victory = false) {
 if (typeof window === 'undefined' || !readData().appearance?.sound || !window.AudioContext) return;
 try {
 const audio = new AudioContext();
 const notes = victory ? [523.25, 659.25, 783.99, 1046.5] : [659.25, 880];
 notes.forEach((frequency, i) => {
  const oscillator = audio.createOscillator(); const gain = audio.createGain();
  oscillator.type = 'triangle'; oscillator.frequency.value = frequency;
  const t = audio.currentTime + i * .09;
  gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(.045, t+.01); gain.gain.exponentialRampToValueAtTime(.001, t+.2);
  oscillator.connect(gain); gain.connect(audio.destination); oscillator.start(t); oscillator.stop(t+.22);
 });
 window.setTimeout(() => { void audio.close(); }, 900);
 } catch { /* Audio is optional; marking progress must always work. */ }
}
export function celebrate(goalId?: string) {
 fireConfetti(); playChime(true);
 if (goalId && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('girls-hub:victory', { detail: goalId }));
}
