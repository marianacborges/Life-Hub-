import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ImagePlus, Pencil, RotateCcw, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { appearanceQueryOptions, FONTS, saveAppearance, THEMES, type FontName } from "@/lib/preferences";
import { DEFAULT_CUSTOMIZATION, imageToDataUrl, saveCustomization, setEditMode, useCustomization, useEditMode } from "@/lib/customize";

/** Applies size, card corners and background chosen in edit mode. */
export function CustomizeProvider() {
  const c = useCustomization();
  useEffect(() => {
    const r = document.documentElement;
    r.style.fontSize = `${16 * c.fontScale}px`;
    r.style.setProperty("--card-radius", `${c.radius * 2}px`);
    r.style.setProperty("--radius", `${c.radius / 16}rem`);
    if (c.bgColor) r.style.setProperty("--background", c.bgColor); else r.style.removeProperty("--background");
    if (c.bgImage) { r.dataset["customBg"] = ""; r.style.setProperty("--custom-bg-image", `url("${c.bgImage}")`); }
    else { delete r.dataset["customBg"]; r.style.removeProperty("--custom-bg-image"); }
  }, [c.fontScale, c.radius, c.bgColor, c.bgImage]);
  return null;
}

/** Liga/desliga o modo de edição. Fica só em Configurações; para sair, use "Concluir" aqui ou o X do painel de edição. */
export function EditModeToggle() {
  const on = useEditMode();
  return <Button variant={on ? "default" : "outline"} onClick={() => setEditMode(!on)}>{on ? <Check className="size-4" /> : <Pencil className="size-4" />}{on ? "Concluir edição" : "Personalizar o app"}</Button>;
}

/** Text that becomes editable in edit mode; saved by id. */
export function EditableText({ id, fallback }: { id: string; fallback: string }) {
  const on = useEditMode(); const c = useCustomization();
  const value = c.texts[id]?.trim() || fallback;
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  if (!on) return <>{value}</>;
  const save = () => void saveCustomization((x) => { if (draft.trim() && draft.trim() !== fallback) x.texts[id] = draft.trim(); else delete x.texts[id]; });
  return <input aria-label={`Editar texto: ${fallback}`} value={draft} maxLength={80} onChange={(e) => setDraft(e.target.value)} onBlur={save} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} className="w-full min-w-0 rounded-md border border-dashed border-primary bg-background/50 px-2 font-[inherit] text-[length:inherit]" />;
}

export function EditToolbar() {
  const on = useEditMode(); const c = useCustomization();
  const { data: a } = useQuery(appearanceQueryOptions());
  const bgRef = useRef<HTMLInputElement>(null);
  if (!on || !a) return null;
  const sel = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm";
  return (
    <aside aria-label="Modo de edição" className="panel fixed right-4 bottom-4 z-50 max-h-[80svh] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl p-4 shadow-xl">
      <div className="flex items-center justify-between"><h2 className="font-display text-base">✦ Modo de edição</h2><Button size="icon" variant="ghost" aria-label="Fechar" onClick={() => setEditMode(false)}><X className="size-4" /></Button></div>
      <p className="mt-1 text-xs text-muted-foreground">Clique nos títulos e nas abas do menu para mudar nomes e ícones.</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {([["titleFont", "Fonte dos títulos"], ["bodyFont", "Fonte dos textos"]] as const).map(([k, l]) => <div key={k} className="space-y-1"><Label htmlFor={`em-${k}`} className="text-xs">{l}</Label><select id={`em-${k}`} className={sel} value={a[k]} onChange={(e) => void saveAppearance({ [k]: e.target.value as FontName })}>{(Object.keys(FONTS) as FontName[]).map((f) => <option key={f} value={f}>{FONTS[f].label}</option>)}</select></div>)}
      </div>
      <div className="mt-4 space-y-2"><Label className="text-xs">Tamanho das letras · {Math.round(c.fontScale * 100)}%</Label><Slider min={85} max={130} step={5} value={[c.fontScale * 100]} onValueChange={([v]) => void saveCustomization((x) => { x.fontScale = (v ?? 100) / 100; })} /></div>
      <div className="mt-4 space-y-2"><Label className="text-xs">Arredondamento dos cartões · {c.radius}px</Label><Slider min={0} max={32} step={2} value={[c.radius]} onValueChange={([v]) => void saveCustomization((x) => { x.radius = v ?? 14; })} /></div>
      <div className="mt-4 space-y-1"><Label htmlFor="em-theme" className="text-xs">Tema de cores</Label><select id="em-theme" className={sel} value={a.theme} onChange={(e) => void saveAppearance({ theme: e.target.value as typeof a.theme })}>{THEMES.map((t) => <option key={t} value={t}>{{ noite: "Noite Estrelada", pink: "Pink Y2K", menta: "Matcha & Menta", azul: "Azul Meia-Noite" }[t]}</option>)}</select></div>
      <div className="mt-4 flex items-center gap-3"><Label htmlFor="em-bgcolor" className="text-xs">Cor do fundo</Label><input id="em-bgcolor" type="color" value={c.bgColor ?? "#05050a"} onChange={(e) => void saveCustomization((x) => { x.bgColor = e.target.value; })} className="h-8 w-12 rounded border border-input bg-transparent" />{c.bgColor && <Button size="sm" variant="ghost" onClick={() => void saveCustomization((x) => { x.bgColor = null; })}>Padrão</Button>}</div>
      <div className="mt-4 space-y-1"><Label htmlFor="em-bgstyle" className="text-xs">Estilo do fundo</Label><select id="em-bgstyle" className={sel} value={a.background} onChange={(e) => void saveAppearance({ background: e.target.value as typeof a.background })}><option value="estrelado">Céu estrelado</option><option value="damasco">Damasco retrô</option><option value="liso">Liso</option></select></div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => bgRef.current?.click()}><ImagePlus className="size-4" />Imagem de fundo</Button>
        {c.bgImage && <Button size="sm" variant="ghost" onClick={() => void saveCustomization((x) => { x.bgImage = null; })}>Tirar imagem</Button>}
        <input ref={bgRef} type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; try { const url = await imageToDataUrl(f, 1600, "image/jpeg"); await saveCustomization((x) => { x.bgImage = url; }); } catch { toast.error("Não consegui usar essa imagem."); } }} />
      </div>
      <Button size="sm" variant="ghost" className="mt-4 w-full" onClick={() => { if (confirm("Voltar tudo do modo de edição ao padrão?")) void saveCustomization((x) => Object.assign(x, structuredClone(DEFAULT_CUSTOMIZATION))); }}><RotateCcw className="size-4" />Restaurar padrão</Button>
    </aside>
  );
}
