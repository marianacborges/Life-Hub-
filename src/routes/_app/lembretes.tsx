import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { reminderSettingsQueryOptions, type ReminderSettings } from "@/lib/queries";
import { saveReminderSettings } from "@/lib/mutations";

const WEEKDAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

export const Route = createFileRoute("/_app/lembretes")({
  head: () => ({
    meta: [
      { title: "Lembretes — Life Hub" },
      { property: "og:title", content: "Lembretes — Life Hub" },
      { property: "og:description", content: "Metas e hábitos no Google Agenda, com horários flexíveis." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "description", content: "Organize lembretes de metas e hábitos no Google Agenda." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(reminderSettingsQueryOptions()),
  component: Lembretes,
});

function Lembretes() {
 return <div className="mx-auto w-full max-w-2xl pt-8"><h1 className="font-display text-3xl">Lembretes</h1><div className="mt-6 divide-y divide-border"><section className="py-5"><h2 className="font-display text-xl">Metas</h2><p className="mt-3 text-sm text-muted-foreground">Dia inteiro ou horário escolhido no Google Agenda.</p><Button asChild variant="outline" className="mt-4"><Link to="/metas">Minhas metas</Link></Button></section><section className="py-5"><h2 className="font-display text-xl">Hábitos diários</h2><p className="mt-3 text-sm text-muted-foreground">Eventos com repetição diária na sua agenda.</p><Button asChild variant="outline" className="mt-4"><Link to="/habitos">Meus hábitos</Link></Button></section></div></div>;
}
