import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { countdownsQueryOptions, setGoalCountdown } from "@/lib/countdowns";
import { goalProgress, goalsQueryOptions } from "@/lib/queries";
import { CountdownCard } from "./contagens";

export const Route = createFileRoute("/_app/contagens_/$countdownId")({
  head: () => ({ meta: [
    { title: "Contagem — Life Hub" },
    { name: "description", content: "As metas ligadas a esta contagem e o progresso de cada uma." },
    { property: "og:title", content: "Contagem — Life Hub" },
    { property: "og:description", content: "Metas e progresso de uma contagem regressiva." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(countdownsQueryOptions()), context.queryClient.ensureQueryData(goalsQueryOptions())]),
  component: CountdownDetail,
});

function CountdownDetail() {
  const { countdownId } = Route.useParams();
  const { data: list } = useSuspenseQuery(countdownsQueryOptions());
  const { data: goals } = useSuspenseQuery(goalsQueryOptions());
  const c = list.find((x) => x.id === countdownId);
  if (!c) return <div className="pt-8"><p>Contagem não encontrada.</p><Link to="/contagens" className="text-primary">Voltar</Link></div>;
  const linked = goals.filter((g) => g.countdown_id === c.id);
  const others = goals.filter((g) => g.countdown_id !== c.id);
  return (
    <div className="mx-auto w-full max-w-4xl pt-8">
      <Link to="/contagens" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Contagens</Link>
      <h1 className="font-display mt-3 text-3xl font-semibold">{c.label}</h1>
      <div className="mt-5"><CountdownCard c={c} /></div>
      <section className="mt-8">
        <h2 className="font-display text-xl">Metas desta contagem</h2>
        {linked.length === 0 && <p className="mt-3 text-sm text-muted-foreground">Nenhuma meta ligada ainda. Escolha abaixo.</p>}
        <ul className="mt-4 space-y-3">{linked.map((g) => { const p = goalProgress(g); return (
          <li key={g.id} className="panel rounded-2xl p-4">
            <div className="flex items-center justify-between gap-3"><Link to="/metas/$goalId" params={{ goalId: g.id }} className="min-w-0 truncate hover:underline">{g.title}</Link><span className="text-sm text-muted-foreground">{p.toFixed(0)}%</span></div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${p}%` }} /></div>
            <Button size="sm" variant="ghost" className="mt-2" onClick={() => void setGoalCountdown(g.id, null)}>Desligar</Button>
          </li>); })}</ul>
      </section>
      {others.length > 0 && <section className="mt-8">
        <h2 className="font-display text-xl">Ligar metas</h2>
        <ul className="mt-4 flex flex-wrap gap-2">{others.map((g) => <li key={g.id}><Button size="sm" variant="outline" onClick={() => void setGoalCountdown(g.id, c.id)}>+ {g.title}</Button></li>)}</ul>
      </section>}
    </div>
  );
}
