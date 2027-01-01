import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowUpRight, Flame } from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { goalsQueryOptions, habitsQueryOptions, settingsQueryOptions, goalProgress } from "@/lib/queries";
import { areaProgress } from "@/lib/area-progress";
import { usePauses } from "@/components/pause-days";
import { areaColor } from "@/lib/areas";
import { areaIconSrc } from "@/lib/area-icons";
import { formatDateBR } from "@/lib/dates";
import tabIcon from "@/assets/tab-icon.png";

export const Route = createFileRoute("/_app/areas/$areaId")({
  loader: async ({ context, params }) => {
    const [settings] = await Promise.all([
      context.queryClient.ensureQueryData(settingsQueryOptions()),
      context.queryClient.ensureQueryData(goalsQueryOptions()),
      context.queryClient.ensureQueryData(habitsQueryOptions()),
    ]);
    return { label: settings.areas.find((area) => area.id === params.areaId)?.label ?? "Área não encontrada" };
  },
  head: ({ loaderData }) => {
    const title = `${loaderData?.label ?? "Área da vida"} — Life Hub`;
    const description = `Metas, hábitos e gráficos de progresso de ${loaderData?.label ?? "sua área da vida"} no Life Hub.`;
    return { meta: [
      { title }, { name: "description", content: description },
      { property: "og:title", content: title }, { property: "og:description", content: description },
      { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
    ] };
  },
  component: AreaPage,
});

function AreaPage() {
  const { areaId } = Route.useParams();
  const { data: settings } = useSuspenseQuery(settingsQueryOptions());
  const { data: goals } = useSuspenseQuery(goalsQueryOptions());
  const { data: habits } = useSuspenseQuery(habitsQueryOptions());
  const [days, setDays] = useState(7);
  const area = settings.areas.find((item) => item.id === areaId);
  const { set: pauses } = usePauses();
  const progress = areaProgress(areaId, goals, habits, days, new Date(), pauses);
  if (!area) return (
    <div className="mx-auto max-w-6xl py-10">
      <h1 className="font-display text-3xl">Área não encontrada</h1>
      <Button asChild variant="outline" className="mt-6"><Link to="/painel"><ArrowLeft /> Voltar ao painel</Link></Button>
    </div>
  );
  const color = areaColor(settings.areas, areaId);
  const chartConfig = { percent: { label: "Hábitos cumpridos (%)", color: `var(--${area.token})` } };
  return (
    <div className="mx-auto w-full max-w-6xl py-8">
      <Button asChild variant="ghost" size="sm" className="mb-5"><Link to="/painel"><ArrowLeft /> Painel</Link></Button>
      <header className="flex items-center gap-4 border-b border-border pb-6">
        <img src={tabIcon} alt="" className="size-12 shrink-0 object-contain" />
        <div className="min-w-0">
          <p className="mb-1 text-sm text-muted-foreground">Área da vida</p>
          <h1 className="flex items-center gap-3 font-display text-3xl sm:text-4xl">{areaIconSrc(area.image) ? <img src={areaIconSrc(area.image)!} alt="" aria-hidden className="size-10 shrink-0 object-contain" /> : <span className={`size-3 shrink-0 rounded-full ${color}`} aria-hidden />}{area.label}</h1>
        </div>
      </header>

      <section aria-label="Resumo do progresso" className="grid gap-8 border-b border-border py-8 md:grid-cols-2">
        <div className="flex items-center gap-5">
          <ProgressRing percent={progress.goalPercent} label="Progresso das metas" token={area.token} />
          <div><h2 className="text-lg">Metas</h2><p className="mt-1 text-sm text-muted-foreground">{progress.completedGoals} de {progress.goals.length} concluídas</p><p className="mt-2 text-xs text-muted-foreground">Média do progresso das metas</p></div>
        </div>
        <div className="flex items-center gap-5">
          <ProgressRing percent={progress.habitPercent} label="Consistência dos hábitos" token={area.token} />
          <div><h2 className="text-lg">Hábitos</h2><p className="mt-1 text-sm text-muted-foreground">{progress.checkIns} registros em {days} dias</p><p className="mt-2 text-xs text-muted-foreground">Consistência desde a criação de cada hábito</p></div>
        </div>
      </section>

      <section aria-label="Gráfico dos hábitos" className="border-b border-border py-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div><h2 className="text-xl">Seu ritmo diário</h2><p className="mt-1 text-sm text-muted-foreground">Hábitos cumpridos por dia · {progress.daily[0]?.label} a {progress.daily.at(-1)?.label}</p></div>
          <div className="flex gap-1" role="group" aria-label="Período do gráfico">
            {[7, 30].map((value) => <Button key={value} variant={days === value ? "secondary" : "ghost"} size="sm" aria-pressed={days === value} onClick={() => setDays(value)}>{value} dias</Button>)}
          </div>
        </div>
        {progress.habits.length ? (
          <ChartContainer config={chartConfig} className="mt-6 h-64 w-full aspect-auto" role="img" aria-label={`Gráfico de hábitos: ${progress.habitPercent}% de consistência nos últimos ${days} dias`}>
            <BarChart accessibilityLayer data={progress.daily} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} />
              <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickFormatter={(value: number) => `${value}%`} tickLine={false} axisLine={false} width={44} />
              <ChartTooltip content={<ChartTooltipContent labelFormatter={(_label, payload) => { const point = payload?.[0]?.payload; return point ? `${point.label} · ${point.done} de ${point.total} hábitos` : ""; }} />} />
              <Bar dataKey="percent" fill="var(--color-percent)" radius={[4, 4, 0, 0]} maxBarSize={42} isAnimationActive={false} />
            </BarChart>
          </ChartContainer>
        ) : <p className="py-12 text-center text-sm text-muted-foreground">Ainda não há hábitos nesta área.</p>}
      </section>

      <div className="grid gap-10 py-8 lg:grid-cols-2">
        <section aria-label="Metas desta área" className="min-w-0">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl">Metas <span className="text-muted-foreground">· {progress.goals.length}</span></h2><Button asChild size="sm" variant="ghost"><Link to="/metas" search={{ area: areaId, status: "todas" }}>Ver metas <ArrowUpRight /></Link></Button></div>
          <ul className="divide-y divide-border">
            {progress.goals.map((goal) => <li key={goal.id} className="py-4 first:pt-0">
              <Link to="/metas/$goalId" params={{ goalId: goal.id }} className="group block">
                <div className="flex items-start justify-between gap-3"><h3 className="min-w-0 break-words group-hover:text-link">{goal.title}</h3><span className="shrink-0 text-sm">{goalProgress(goal)}%</span></div>
                <ProgressBar percent={goalProgress(goal)} color={color} label={`Progresso de ${goal.title}`} />
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground"><span>{goalProgress(goal) === 100 ? "Concluída" : goal.status === "pausada" ? "Pausada" : "Em andamento"}</span><span>{goal.steps.filter((step) => step.done).length}/{goal.steps.length} etapas</span><span>{formatDateBR(goal.due_date)}</span></div>
              </Link>
            </li>)}
          </ul>
          {!progress.goals.length && <p className="py-6 text-sm text-muted-foreground">Ainda não há metas nesta área.</p>}
        </section>
        <section aria-label="Hábitos desta área" className="min-w-0">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl">Hábitos <span className="text-muted-foreground">· {progress.habits.length}</span></h2><Button asChild size="sm" variant="ghost"><Link to="/habitos/hoje">Ver hábitos <ArrowUpRight /></Link></Button></div>
          <ul className="divide-y divide-border">
            {progress.habitsProgress.map((habit) => <li key={habit.id} className="py-4 first:pt-0">
              <div className="flex items-start justify-between gap-3"><h3 className="min-w-0 break-words">{habit.name}</h3><span className="shrink-0 text-sm">{habit.percent}%</span></div>
              <ProgressBar percent={habit.percent} color={color} label={`Consistência de ${habit.name}`} />
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground"><span>{habit.done}/{habit.possible} dias cumpridos</span><span className="inline-flex items-center gap-1"><Flame className="size-3 text-gold" />{habit.streak} dias seguidos</span><span>{habit.done_today ? "Hoje: cumprido" : "Hoje: pendente"}</span></div>
            </li>)}
          </ul>
          {!progress.habits.length && <p className="py-6 text-sm text-muted-foreground">Ainda não há hábitos nesta área.</p>}
        </section>
      </div>
    </div>
  );
}

function ProgressRing({ percent, label, token }: { percent: number; label: string; token: string }) {
  const circumference = 2 * Math.PI * 44;
  return <div className="relative size-28 shrink-0" role="img" aria-label={`${label}: ${percent}%`}>
    <svg viewBox="0 0 112 112" className="size-full -rotate-90" aria-hidden><circle cx="56" cy="56" r="44" fill="none" stroke="var(--muted)" strokeWidth="8" /><circle cx="56" cy="56" r="44" fill="none" stroke={`var(--${token})`} strokeWidth="8" strokeLinecap={percent > 0 ? "round" : "butt"} strokeDasharray={circumference} strokeDashoffset={circumference * (1 - percent / 100)} /></svg>
    <span className="absolute inset-0 grid place-items-center text-2xl">{percent}%</span>
  </div>;
}

function ProgressBar({ percent, color, label }: { percent: number; color: string; label: string }) {
  return <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><div className={`h-full rounded-full ${color}`} style={{ width: `${percent}%` }} /></div>;
}