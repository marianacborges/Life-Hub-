import { queryOptions } from '@tanstack/react-query';
import { readData, writeData } from './store';
import { queryClient } from './query-client';
export const THEMES = ['noite', 'pink', 'menta', 'azul'] as const;
export type ThemeName = typeof THEMES[number];
export const FONTS = {
  sistema: { label: 'Padrão do sistema', stack: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' },
  nunito: { label: 'Nunito (arredondada)', stack: '"Nunito", system-ui, sans-serif' },
  quicksand: { label: 'Quicksand (leve)', stack: '"Quicksand", system-ui, sans-serif' },
  grotesk: { label: 'Space Grotesk (moderna)', stack: '"Space Grotesk", system-ui, sans-serif' },
  lora: { label: 'Lora (serifada)', stack: '"Lora", Georgia, serif' },
  playfair: { label: 'Playfair (elegante)', stack: '"Playfair Display", Georgia, serif' },
  pixel: { label: 'Pixelify (pixel art)', stack: '"Pixelify Sans", system-ui, sans-serif' },
  vt323: { label: 'VT323 (retrô)', stack: '"VT323", monospace' },
  pacifico: { label: 'Pacifico (manuscrita)', stack: '"Pacifico", cursive' },
} as const;
export type FontName = keyof typeof FONTS;
export interface Appearance { theme: ThemeName; accent: 'tema' | 'lavanda' | 'rosa' | 'menta' | 'ciano' | 'dourado'; background: 'estrelado' | 'damasco' | 'liso'; sound: boolean; titleFont: FontName; bodyFont: FontName }
export const DEFAULT_APPEARANCE: Appearance = { theme: 'noite', accent: 'tema', background: 'estrelado', sound: false, titleFont: 'sistema', bodyFont: 'sistema' };
export function appearanceQueryOptions() { return queryOptions({ queryKey: ['appearance'], queryFn: async (): Promise<Appearance> => ({ ...DEFAULT_APPEARANCE, ...readData().appearance }) }); }
export async function saveAppearance(patch: Partial<Appearance>) {
 writeData(d => { d.appearance = { ...DEFAULT_APPEARANCE, ...d.appearance, ...patch }; });
 await queryClient.invalidateQueries({ queryKey: ['appearance'] });
}
