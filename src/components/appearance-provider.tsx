import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { appearanceQueryOptions, FONTS } from '@/lib/preferences';
export function AppearanceProvider() {
 const { data } = useQuery(appearanceQueryOptions());
 useEffect(() => {
  if (!data) return;
  const root = document.documentElement;
  root.dataset['theme'] = data.theme; root.dataset['accent'] = data.accent; root.dataset['background'] = data.background;
  root.style.setProperty('--user-font-display', (FONTS[data.titleFont] ?? FONTS.sistema).stack);
  root.style.setProperty('--user-font-sans', (FONTS[data.bodyFont] ?? FONTS.sistema).stack);
  return () => { delete root.dataset['theme']; delete root.dataset['accent']; delete root.dataset['background']; root.style.removeProperty('--user-font-display'); root.style.removeProperty('--user-font-sans'); };
  }, [data?.theme, data?.accent, data?.background, data?.titleFont, data?.bodyFont]);
 return null;
}
