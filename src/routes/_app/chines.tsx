import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { ChinesConteudo } from "@/components/chines";

export const Route = createFileRoute("/_app/chines")({
  head: () => ({
    meta: [
      { title: "Chinês — Life Hub" },
      {
        name: "description",
        content: "Prévia do estudo de chinês do dia, vinda do app de estudo.",
      },
    ],
  }),
  component: Chines,
});

function Chines() {
  return (
    <div className="mx-auto w-full max-w-4xl pt-8 pb-10">
      <Link
        to="/diario"
        className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Diário
      </Link>
      <PageHeader
        tab="/chines"
        title="Chinês"
        subtitle="O estudo de hoje, vindo do seu app de estudo."
      />
      <ChinesConteudo />
    </div>
  );
}
