import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { appearanceQueryOptions, FONTS } from '@/lib/preferences';
export function AppearanceProvider() {
 const { data } = useQuery(appearanceQueryOptions());
 useEffect(() => {
  if (!data) return;
  const root = document.documentElement;
  root.dataset['theme'] = data.theme; root.dataset['background'] = data.background;
  // O app usa sempre a Fredoka (a escolha de fonte foi tirada).
  root.style.setProperty('--user-font-display', FONTS.fredoka.stack);
  root.style.setProperty('--user-font-sans', FONTS.fredoka.stack);
  return () => { delete root.dataset['theme']; delete root.dataset['background']; root.style.removeProperty('--user-font-display'); root.style.removeProperty('--user-font-sans'); };
  }, [data?.theme, data?.background]);
 return null;
}
