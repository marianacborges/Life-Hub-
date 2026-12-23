import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { ReminderLists } from "@/components/checklists";
import { checklistsQueryOptions } from "@/lib/checklists";

// Página aberta só pelo cartão Lembretes do Painel (não fica no menu).
export const Route = createFileRoute("/_app/lembretes")({
  head: () => ({
    meta: [
      { title: "Lembretes — Life Hub" },
      { name: "description", content: "Suas listas de lembretes, que também aparecem no Painel." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(checklistsQueryOptions()),
  component: Lembretes,
});

function Lembretes() {
  return (
    <div className="mx-auto w-full max-w-3xl pt-8 lg:max-w-6xl">
      <Link
        to="/painel"
        className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Painel
      </Link>
      <ReminderLists />
    </div>
  );
}
