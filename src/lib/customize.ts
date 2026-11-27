import { queryOptions, useQuery } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { readData, writeData } from "./store";
import { queryClient } from "./query-client";

export interface TabCustom { label?: string; icon?: string | null; hidden?: boolean }
export interface Customization {
  tabs: Record<string, TabCustom>;
  order: string[];
  texts: Record<string, string>;
  fontScale: number;
  radius: number;
  bgColor: string | null;
  bgImage: string | null;
}
export const DEFAULT_CUSTOMIZATION: Customization = { tabs: {}, order: [], texts: {}, fontScale: 1, radius: 14, bgColor: null, bgImage: null };

export interface NavItem { title: string; url: string }

/** Applies saved order, names, icons and visibility to the menu. Unknown/new tabs keep their default position at the end. */
export function arrangeTabs<T extends NavItem>(nav: readonly T[], c: Customization, includeHidden = false) {
  const pos = (url: string) => { const i = c.order.indexOf(url); return i === -1 ? c.order.length + nav.findIndex((n) => n.url === url) : i; };
  return [...nav]
    .sort((a, b) => pos(a.url) - pos(b.url))
    .map((n) => ({ ...n, label: c.tabs[n.url]?.label?.trim() || n.title, icon: c.tabs[n.url]?.icon ?? null, hidden: !!c.tabs[n.url]?.hidden }))
    .filter((n) => includeHidden || !n.hidden);
}

export function moveTab(order: string[], all: string[], url: string, dir: -1 | 1): string[] {
  const full = [...order.filter((u) => all.includes(u)), ...all.filter((u) => !order.includes(u))];
  const i = full.indexOf(url); const j = i + dir;
  if (i < 0 || j < 0 || j >= full.length) return full;
  [full[i], full[j]] = [full[j]!, full[i]!];
  return full;
}

export const clampScale = (n: number) => Math.min(1.3, Math.max(0.85, n));
export const clampRadius = (n: number) => Math.min(32, Math.max(0, n));

export function customizeQueryOptions() {
  return queryOptions({ queryKey: ["customize"], queryFn: async (): Promise<Customization> => ({ ...DEFAULT_CUSTOMIZATION, ...readData().customize }) });
}
export function useCustomization() { return useQuery(customizeQueryOptions()).data ?? DEFAULT_CUSTOMIZATION; }

export async function saveCustomization(update: (c: Customization) => void) {
  writeData((d) => { const c: Customization = structuredClone({ ...DEFAULT_CUSTOMIZATION, ...d.customize }); update(c); c.fontScale = clampScale(c.fontScale); c.radius = clampRadius(c.radius); d.customize = c; });
  await queryClient.invalidateQueries({ queryKey: ["customize"] });
}

// Edit mode on/off (session only)
let editMode = false;
const listeners = new Set<() => void>();
export function setEditMode(v: boolean) { editMode = v; listeners.forEach((l) => l()); }
export function useEditMode() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => editMode, () => false);
}

/** Resize an image file to a data URL. */
export function imageToDataUrl(file: File, max: number, type = "image/png"): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      const ctx = c.getContext("2d"); if (!ctx) { URL.revokeObjectURL(url); reject(new Error("canvas")); return; }
      ctx.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); resolve(c.toDataURL(type, 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Imagem inválida")); };
    img.src = url;
  });
}
