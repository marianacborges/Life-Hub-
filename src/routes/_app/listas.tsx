import { createFileRoute } from "@tanstack/react-router";

import { Checklists } from "@/components/checklists";
import { checklistsQueryOptions } from "@/lib/checklists";

export const Route = createFileRoute("/_app/listas")({
  head: () => ({
    meta: [
      { title: "Listas — Life Hub" },
      { property: "og:title", content: "Listas — Life Hub" },
      { name: "description", content: "Suas listas diárias e de reset, num lugar só." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(checklistsQueryOptions()),
  component: Listas,
});

function Listas() {
  return (
    <div className="mx-auto w-full max-w-3xl pt-8">
      <h1 className="font-display text-3xl font-semibold">Listas</h1>
      <Checklists />
    </div>
  );
}
