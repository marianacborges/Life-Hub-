import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { PageHeader } from "@/components/page-header";

import iconLivros from "@/assets/planner-stickers/livros.png";
import iconPlanos from "@/assets/planner-stickers/estrela.png";
import iconCamera from "@/assets/tab-icons/camera.png";
import iconHabitos from "@/assets/tab-icons/flores.png";

export const Route = createFileRoute("/_app/diario")({
  head: () => ({
    meta: [
      { title: "Diário — Life Hub" },
      { property: "og:title", content: "Diário — Life Hub" },
      { name: "description", content: "Seu diário: atalhos para leituras e registros pessoais." },
    ],
  }),
  component: Diario,
});

function Diario() {
  return (
    <div className="mx-auto w-full max-w-3xl pt-8">
      <PageHeader
        tab="/diario"
        title="Diário"
        subtitle="Hábitos, foto do dia, leituras e planos de leitura."
      />
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Link
          to="/habitos"
          className="panel group flex items-center gap-4 rounded-2xl p-5 transition-colors hover:bg-accent/40"
        >
          <img src={iconHabitos} alt="" className="size-14 shrink-0 object-contain" />
          <span className="min-w-0 flex-1">
            <span className="font-display block text-xl font-medium">Hábitos</span>
            <span className="mt-0.5 block text-sm text-muted-foreground">
              Seus hábitos de hoje, a sequência e a grade do mês.
            </span>
          </span>
          <ArrowRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </Link>
        <Link
          to="/diario/foto-do-dia"
          className="panel group flex items-center gap-4 rounded-2xl p-5 transition-colors hover:bg-accent/40"
        >
          <img src={iconCamera} alt="" className="size-14 shrink-0 object-contain" />
          <span className="min-w-0 flex-1">
            <span className="font-display block text-xl font-medium">Foto do dia</span>
            <span className="mt-0.5 block text-sm text-muted-foreground">
              Um calendário com uma foto para cada dia do mês.
            </span>
          </span>
          <ArrowRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </Link>
        <Link
          to="/leituras"
          className="panel group flex items-center gap-4 rounded-2xl p-5 transition-colors hover:bg-accent/40"
        >
          <img src={iconLivros} alt="" className="size-14 shrink-0 object-contain" />
          <span className="min-w-0 flex-1">
            <span className="font-display block text-xl font-medium">Leituras</span>
            <span className="mt-0.5 block text-sm text-muted-foreground">
              Seus livros, metas de leitura e a lista do que quer ler.
            </span>
          </span>
          <ArrowRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </Link>
        <Link
          to="/diario/planos"
          className="panel group flex items-center gap-4 rounded-2xl p-5 transition-colors hover:bg-accent/40"
        >
          <img src={iconPlanos} alt="" className="size-14 shrink-0 object-contain" />
          <span className="min-w-0 flex-1">
            <span className="font-display block text-xl font-medium">Planos de leitura</span>
            <span className="mt-0.5 block text-sm text-muted-foreground">
              Monte seu plano do seu jeito, com o ritmo para terminar no prazo.
            </span>
          </span>
          <ArrowRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>
    </div>
  );
}
