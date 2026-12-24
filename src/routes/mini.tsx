import { createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { AppearanceProvider } from "@/components/appearance-provider";
import { CustomizeProvider } from "@/components/edit-mode";
import { SyncEngine } from "@/components/sync-status";
import { VictoryTicket } from "@/components/victory-ticket";
import { TodayCard } from "@/components/dashboard-blocks";
import { FavoriteLists, RemindersCard } from "@/components/checklists";
import { checklistsQueryOptions } from "@/lib/checklists";
import { habitsQueryOptions, profileQueryOptions, settingsQueryOptions } from "@/lib/queries";
import { greetingLine } from "@/lib/motivation";
import { periodStats } from "@/lib/dates";
import { defaultPeriod } from "@/lib/store";
import { useQuery } from "@tanstack/react-query";

/**
 * Mini Painel: a parte "do dia" do Painel numa tela estreita, para deixar aberta num canto
 * da tela do notebook como um widget (janela pequena do app instalado).
 */
export const Route = createFileRoute("/mini")({
  ssr: false,
  head: () => ({ meta: [{ title: "Mini Painel — Life Hub" }] }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(checklistsQueryOptions()),
      context.queryClient.ensureQueryData(habitsQueryOptions()),
      context.queryClient.ensureQueryData(settingsQueryOptions()),
    ]),
  component: MiniPainel,
});

function MiniPainel() {
  const { data: settings } = useQuery(settingsQueryOptions());
  const { data: profile } = useQuery(profileQueryOptions());
  const period = settings?.period ?? defaultPeriod();
  const left = periodStats(period.start_date, period.end_date).daysLeft;
  const today = new Date().toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <div
      className="sky-field min-h-svh px-3 pt-3 pb-6"
      onClickCapture={(e) => {
        // Links (Planner, Lembretes…) abrem no app principal; o Mini Painel continua aberto.
        const a = (e.target as HTMLElement).closest("a");
        if (!a || a.target) return;
        e.preventDefault();
        e.stopPropagation();
        window.open(a.href, "life-hub-principal");
      }}
    >
      <AppearanceProvider />
      <CustomizeProvider />
      <SyncEngine />
      <VictoryTicket />
      <header className="flex items-center justify-between gap-2 px-1">
        <div className="min-w-0">
          <p className="font-display text-lg leading-tight font-semibold">
            {greetingLine(profile?.display_name)}
          </p>
          <p className="truncate text-sm text-muted-foreground first-letter:uppercase">{today}</p>
          <p className="text-xs font-semibold text-gold">
            ✦ {left} {left === 1 ? "dia" : "dias"}
          </p>
        </div>
        <a
          href={`${import.meta.env.BASE_URL}painel`}
          target="life-hub-principal"
          rel="noopener"
          className="inline-flex shrink-0 items-center gap-1 text-sm text-link hover:underline"
        >
          Abrir Life Hub <ArrowUpRight className="size-4" aria-hidden />
        </a>
      </header>
      <div className="mt-3 [&>section]:!mt-3">
        <TodayCard />
        <RemindersCard />
        <FavoriteLists />
      </div>
    </div>
  );
}
