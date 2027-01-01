import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { habitsQueryOptions } from "@/lib/queries";
import { trackersQueryOptions } from "@/lib/trackers";
import iconHabitos from "@/assets/tab-icons/habitos-cha.png";
import iconTracker from "@/assets/tab-icons/habit-tracker.png";

/** Página de entrada dos hábitos: leva ao Habit tracker e aos Hábitos de hoje. */
export const Route = createFileRoute("/_app/habitos")({
  head: () => ({
    meta: [
      { title: "Hábitos — Life Hub" },
      { name: "description", content: "Habit tracker e hábitos de hoje." },
    ],
  }),
  component: HabitosHub,
});

function HabitosHub() {
  const { data: habits = [] } = useQuery(habitsQueryOptions());
  const { data: tr } = useQuery(trackersQueryOptions());
  const done = habits.filter((h) => h.done_today).length;
  const trackers = tr?.trackers.length ?? 0;
  const cards = [
    {
      to: "/habitos/habit-tracker" as const,
      icon: iconTracker,
      title: "Habit tracker",
      text:
        trackers === 0
          ? "Seus hábitos em quadradinhos, com as suas cores e significados."
          : `${trackers} ${trackers === 1 ? "tracker" : "trackers"} · seus hábitos em quadradinhos.`,
    },
    {
      to: "/habitos/hoje" as const,
      icon: iconHabitos,
      title: "Hábitos de hoje",
      text:
        habits.length === 0
          ? "Crie seus hábitos e marque o que fez hoje."
          : `${done} de ${habits.length} feitos hoje.`,
    },
  ];
  return (
    <div className="mx-auto w-full max-w-3xl pt-8">
      <Link
        to="/diario"
        className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Diário
      </Link>
      <PageHeader
        tab="/habitos"
        icon={iconHabitos}
        title="Hábitos"
        subtitle="Seu habit tracker e os hábitos de hoje."
      />
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {cards.map((c) => (
          <Link
            key={c.to}
            to={c.to}
            className="panel group flex items-center gap-4 rounded-2xl p-5 transition-colors hover:bg-accent/40"
          >
            <img src={c.icon} alt="" className="size-14 shrink-0 object-contain" />
            <span className="min-w-0 flex-1">
              <span className="font-display block text-xl font-medium">{c.title}</span>
              <span className="mt-0.5 block text-sm text-muted-foreground">{c.text}</span>
            </span>
            <ArrowRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </Link>
        ))}
      </div>
    </div>
  );
}
