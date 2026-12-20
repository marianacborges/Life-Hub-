import { CreateDialog, PageHeader } from "@/components/page-header";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { COOL_COLORS, type ColorToken } from "@/lib/areas";
import { countdownColor, countdownsQueryOptions, deleteCountdown, saveCountdown, type CountdownView } from "@/lib/countdowns";
import { formatDateBR, toISODate } from "@/lib/dates";

export const Route = createFileRoute("/_app/contagens")({
  head: () => ({ meta: [
    { title: "Contagens — Life Hub" },
    { name: "description", content: "Crie várias contagens regressivas e separe suas metas por cada uma." },
    { property: "og:title", content: "Contagens — Life Hub" },
    { property: "og:description", content: "Várias contagens regressivas integradas às suas metas." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(countdownsQueryOptions()),
  component: CountdownsPage,
});

function CountdownsPage() {
  const { data } = useSuspenseQuery(countdownsQueryOptions());
  const [editing, setEditing] = useState<string | null>(null);
  const [showHidden, setShowHidden] = useState(false);
  const list = data.filter((c) => showHidden || !(c.ended && c.hidden));
  return (
    <div className="mx-auto w-full max-w-5xl pt-8">
      <PageHeader
        tab="/contagens"
        title="Contagens"
        subtitle={`${data.filter((c) => !c.ended).length} em andamento`}
        action={
          <CreateDialog label="Nova contagem" title="Nova contagem">
            {(close) => <CountdownForm onDone={close} />}
          </CreateDialog>
        }
      />
      <p className="mt-2 text-sm text-muted-foreground">A contagem principal fica em Configurações. Aqui você cria as outras e liga metas a cada uma.</p>
      <div className="mt-4 flex items-center gap-2"><Switch id="show-hidden" checked={showHidden} onCheckedChange={setShowHidden} /><Label htmlFor="show-hidden">Mostrar encerradas escondidas</Label></div>
      {list.length === 0 && <p className="panel mt-6 rounded-2xl p-8 text-center text-muted-foreground">Nenhuma contagem ainda. Crie uma para uma viagem, prova ou projeto.</p>}
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {list.map((c) => editing === c.id
          ? <CountdownForm key={c.id} initial={c} onDone={() => setEditing(null)} />
          : <CountdownCard key={c.id} c={c} onEdit={() => setEditing(c.id)} />)}
      </div>
    </div>
  );
}

export function CountdownCard({ c, onEdit, compact = false }: { c: CountdownView; onEdit?: () => void; compact?: boolean }) {
  return (
    <article className={`panel min-w-0 rounded-2xl ${compact ? "p-4" : "p-5"}`}>
      <div className="flex items-center gap-2">
        <span className={`size-2.5 shrink-0 rounded-full ${countdownColor(c.token)}`} aria-hidden />
        <Link to="/contagens/$countdownId" params={{ countdownId: c.id }} className="truncate font-medium hover:underline">{c.label}</Link>
        {c.ended && <span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">Encerrada</span>}
      </div>
      <p className="font-display mt-2 text-3xl text-gold">{c.daysLeft}<span className="ml-1.5 text-sm text-muted-foreground">{c.daysLeft === 1 ? "dia" : "dias"} {c.beforeStart ? "para começar" : "restantes"}</span></p>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={`Progresso de ${c.label}`} aria-valuenow={Math.round(c.percent)} aria-valuemin={0} aria-valuemax={100}>
        <div className={`h-full rounded-full ${countdownColor(c.token)}`} style={{ width: `${c.percent}%` }} />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{formatDateBR(c.start_date)} — {formatDateBR(c.end_date)} · {c.goalsDone}/{c.goalsTotal} metas concluídas</p>
      {onEdit && <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={onEdit}><Pencil className="size-4" /> Editar</Button>
        {c.ended && <Button size="sm" variant="ghost" onClick={() => void saveCountdown({ ...c, hidden: !c.hidden })}>{c.hidden ? "Mostrar" : "Esconder"}</Button>}
        <Button size="sm" variant="ghost" onClick={() => { if (confirm(`Apagar "${c.label}"? Suas metas continuam salvas.`)) void deleteCountdown(c.id).then(() => toast.success("Contagem apagada. Metas preservadas.")); }}><Trash2 className="size-4" /> Apagar</Button>
      </div>}
    </article>
  );
}

function CountdownForm({ initial, onDone }: { initial?: CountdownView; onDone: () => void }) {
  const [label, setLabel] = useState(initial?.label ?? "");
  const [start, setStart] = useState(initial?.start_date ?? toISODate(new Date()));
  const [end, setEnd] = useState(initial?.end_date ?? "");
  const [token, setToken] = useState<ColorToken>(initial?.token ?? "ciano");
  return (
    <form aria-label={initial ? `Editar ${initial.label}` : "Nova contagem"} className={initial ? "panel mt-6 grid gap-4 rounded-2xl p-5 sm:col-span-2 sm:grid-cols-2" : "grid gap-4 sm:grid-cols-2"} onSubmit={async (e) => {
      e.preventDefault();
      try { await saveCountdown({ id: initial?.id, label, start_date: start, end_date: end, token, hidden: initial?.hidden }); toast.success("Contagem salva."); onDone(); }
      catch (err) { toast.error(err instanceof Error ? err.message : "Não foi possível salvar."); }
    }}>
      <div className="space-y-2 sm:col-span-2"><Label htmlFor="cd-label">Nome</Label><Input id="cd-label" required maxLength={60} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ex.: Viagem, Prova, Semestre" /></div>
      <div className="space-y-2"><Label htmlFor="cd-start">Início</Label><Input id="cd-start" type="date" required value={start} onChange={(e) => setStart(e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="cd-end">Fim</Label><Input id="cd-end" type="date" required min={start} value={end} onChange={(e) => setEnd(e.target.value)} /></div>
      <fieldset className="sm:col-span-2"><legend className="mb-2 text-sm">Cor</legend><div className="flex flex-wrap gap-2">
        {COOL_COLORS.map((color) => <Button key={color.token} type="button" variant="ghost" size="icon" aria-label={color.label} aria-pressed={token === color.token} onClick={() => setToken(color.token)} className="size-9 rounded-full p-1">
          <span className={`flex size-7 items-center justify-center rounded-full ${color.className} ${token === color.token ? "ring-2 ring-ring ring-offset-2 ring-offset-background" : ""}`}>{token === color.token && <Check className="size-4 text-background" />}</span>
        </Button>)}
      </div></fieldset>
      <div className="flex gap-2 sm:col-span-2"><Button type="submit">Salvar contagem</Button><Button type="button" variant="ghost" onClick={onDone}>Cancelar</Button></div>
    </form>
  );
}
