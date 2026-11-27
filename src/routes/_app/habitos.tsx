import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Check, Flame, Trash2 } from "lucide-react";

import { CalendarButton } from "@/components/calendar-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { areaColor, type AreaId } from "@/lib/areas";
import { todayISO } from "@/lib/dates";
import { habitsQueryOptions, settingsQueryOptions, useAreas } from "@/lib/queries";
import { createHabit, deleteHabit, removeHabitLog, toggleHabitLog } from "@/lib/mutations";

export const Route = createFileRoute("/_app/habitos")({
  head: () => ({
    meta: [
      { title: "Hábitos — Life Hub" },
      { property: "og:title", content: "Hábitos — Life Hub" },
      { property: "og:description", content: "Seus hábitos diários e dias seguidos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "description", content: "Checklist dos hábitos de hoje com dias seguidos." },
    ],
  }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(habitsQueryOptions()), context.queryClient.ensureQueryData(settingsQueryOptions())]),
  component: Habitos,
});

function Habitos() {
  const areas = useAreas();
  const { data: habits } = useSuspenseQuery(habitsQueryOptions());
  const [name, setName] = useState("");
  const [area, setArea] = useState<AreaId>("saude");

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await createHabit({ name: name.trim(), area, reminder_time: null, reminder_enabled: false });
    setName("");
  }

  return (
    <div className="mx-auto w-full max-w-3xl pt-8">
      <h1 className="font-display text-3xl font-semibold">Hábitos de hoje</h1>
      <form onSubmit={add} className="panel mt-6 flex flex-wrap gap-2 rounded-2xl p-4">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ex.: beber 2 litros de água"
          className="min-w-48 flex-1"
        />
        <select
          value={area}
          onChange={(e) => setArea(e.target.value as AreaId)}
          className="rounded-md border border-input bg-background px-3 text-sm"
        >
          {areas.map((a) => (
            <option key={a.id} value={a.id}>{a.label}</option>
          ))}
        </select>
        <Button type="submit" className="rounded-2xl">Adicionar</Button>
      </form>

      <ul className="mt-6 space-y-2">
        {habits.map((h) => (
          <li key={h.id} className="panel flex flex-wrap items-center gap-3 rounded-2xl p-4">
            <button
              type="button"
              aria-pressed={h.done_today}
              aria-label={`Marcar ${h.name}`}
              onClick={() =>
                void (h.done_today ? removeHabitLog(h.id, todayISO()) : toggleHabitLog(h.id, todayISO()))
              }
              className={`grid size-7 place-items-center rounded-full border ${
                h.done_today ? `border-transparent ${areaColor(areas, h.area)} text-background` : "border-input"
              }`}
            >
              {h.done_today && <Check className="size-4" />}
            </button>
            <span className={`flex-1 ${h.done_today ? "text-muted-foreground line-through" : ""}`}>
              {h.name}
            </span>
            <div className="w-full order-last"><CalendarButton title={h.name} details={`${areas.find(a=>a.id===h.area)?.label ?? ""}\nHábito diário · Life Hub`} daily /></div>
            <span className="flex items-center gap-1 text-xs text-gold">
              <Flame className="size-3.5" /> {h.streak} {h.streak === 1 ? "dia" : "dias"}
            </span>
            <button
              type="button"
              aria-label="Apagar hábito"
              onClick={() => window.confirm("Apagar este hábito?") && void deleteHabit(h.id)}
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
        {habits.length === 0 && (
          <li className="panel rounded-2xl p-8 text-center text-sm text-muted-foreground">
            Nenhum hábito ainda. Adicione o primeiro acima.
          </li>
        )}
      </ul>
    </div>
  );
}
