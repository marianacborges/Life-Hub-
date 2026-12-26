import { useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";

import { AppearanceProvider } from "@/components/appearance-provider";
import { CustomizeProvider } from "@/components/edit-mode";
import { SyncEngine } from "@/components/sync-status";
import { VictoryTicket } from "@/components/victory-ticket";
import { MonthProgress, TodayCard, WeekRecap } from "@/components/dashboard-blocks";
import { FavoriteLists, RemindersCard } from "@/components/checklists";
import { CountdownsMini, GoalsMini } from "@/components/mini-blocks";
import { InboxCard } from "@/components/inbox";
import { ChinesCard } from "@/components/chines";
import { checklistsQueryOptions } from "@/lib/checklists";
import { habitsQueryOptions, profileQueryOptions, settingsQueryOptions } from "@/lib/queries";
import { greetingLine } from "@/lib/motivation";
import { periodStats } from "@/lib/dates";
import { defaultPeriod } from "@/lib/store";
import { MINI_TEXT, miniSettingsQueryOptions, type MiniBlockId } from "@/lib/mini";
import { queryClient } from "@/lib/query-client";

/**
 * Mini Painel: a parte "do dia" do Painel numa tela estreita, para deixar aberta num canto
 * da tela do notebook como um widget (janela pequena do app instalado).
 * O que aparece, em que ordem e o tamanho do texto vêm de Configurações → Mini Painel.
 */
export const Route = createFileRoute("/mini")({
  ssr: false,
  head: () => ({ meta: [{ title: "Mini Painel — Life Hub" }] }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(checklistsQueryOptions()),
      context.queryClient.ensureQueryData(habitsQueryOptions()),
      context.queryClient.ensureQueryData(settingsQueryOptions()),
      context.queryClient.ensureQueryData(miniSettingsQueryOptions()),
    ]),
  component: MiniPainel,
});

const BLOCK: Record<MiniBlockId, () => React.ReactNode> = {
  caixa: () => <InboxCard />,
  chines: () => <ChinesCard mini />,
  hoje: () => <TodayCard />,
  lembretes: () => <RemindersCard />,
  favorita: () => <FavoriteLists />,
  semana: () => <WeekRecap />,
  mes: () => <MonthProgress />,
  contagens: () => <CountdownsMini />,
  metas: () => <GoalsMini />,
};

function MiniPainel() {
  const { data: mini } = useSuspenseQuery(miniSettingsQueryOptions());
  const { data: settings } = useQuery(settingsQueryOptions());
  const { data: profile } = useQuery(profileQueryOptions());
  const period = settings?.period ?? defaultPeriod();
  const left = periodStats(period.start_date, period.end_date).daysLeft;
  const today = new Date().toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const shown = mini.blocks.filter((b) => b.on);

  // O que muda na janela principal (mesmo navegador) aparece aqui na hora.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === "constelacao:v1") void queryClient.invalidateQueries();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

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
      <div style={{ zoom: MINI_TEXT[mini.text] }}>
        <header className="flex items-start justify-between gap-2 px-1">
          <div className="min-w-0">
            {mini.greeting && (
              <p className="font-display text-lg leading-tight font-semibold">
                {greetingLine(profile?.display_name)}
              </p>
            )}
            {mini.date && (
              <>
                <p className="truncate text-sm text-muted-foreground first-letter:uppercase">
                  {today}
                </p>
                <p className="text-xs font-semibold text-gold">
                  ✦ {left} {left === 1 ? "dia" : "dias"}
                </p>
              </>
            )}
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
        <div className="mt-3 space-y-3 [&_section]:!mt-0 [&>div>section]:!mt-0">
          {shown.length === 0 ? (
            <p className="panel rounded-2xl p-6 text-center text-sm text-muted-foreground">
              Nenhum bloco escolhido. Escolha o que aparece aqui em Configurações → Mini Painel.
            </p>
          ) : (
            shown.map((b) => <div key={b.id}>{BLOCK[b.id]()}</div>)
          )}
        </div>
      </div>
    </div>
  );
}
