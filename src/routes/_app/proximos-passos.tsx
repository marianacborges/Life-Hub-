import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { goalsQueryOptions, habitsQueryOptions, useAreas } from "@/lib/queries";
import { addJournalEntry } from "@/lib/mutations";
import { suggestNextSteps } from "@/lib/coach.functions";

export const Route = createFileRoute("/_app/proximos-passos")({
  head: () => ({
    meta: [
      { title: "Próximos passos — Life Hub" },
      { name: "description", content: "Conte uma dificuldade e receba passos práticos para suas metas." },
      { property: "og:title", content: "Próximos passos — Life Hub" },
      { property: "og:description", content: "Sugestões práticas com base nas suas metas e hábitos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(goalsQueryOptions()),
      context.queryClient.ensureQueryData(habitsQueryOptions()),
    ]);
  },
  component: ProximosPassos,
});

function ProximosPassos() {
  const areas = useAreas();
  const { data: goals } = useSuspenseQuery(goalsQueryOptions());
  const { data: habits } = useSuspenseQuery(habitsQueryOptions());
  const suggest = useServerFn(suggestNextSteps);
  const [text, setText] = useState("");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || loading) return;
    if (import.meta.env["VITE_STATIC_HOST"]) {
      toast.error("O coach de IA precisa de um servidor e não funciona na versão publicada no GitHub Pages.");
      return;
    }
    setLoading(true);
    setResult("");
    try {
      const res = await suggest({
        data: {
          reflection: text.trim(),
          goals: goals.map((g) => ({
            title: g.title,
            area: areas.find((a) => a.id === g.area)?.label ?? g.area,
            status: g.status,
            due_date: g.due_date,
            done: g.steps.filter((s) => s.done).length,
            total: g.steps.length,
            pending: g.steps.filter((s) => !s.done).map((s) => s.title).slice(0, 8),
          })),
          habits: habits.map((h) => ({ name: h.name, streak: h.streak, done_today: h.done_today })),
        },
      });
      if ("error" in res) toast.error(res.error);
      else setResult(res.text);
    } catch {
      toast.error("Não consegui gerar sugestões agora. Tente de novo.");
    } finally {
      setLoading(false);
    }
  }

  async function saveToJournal() {
    await addJournalEntry(`${text.trim()}\n\n✨ Próximos passos:\n${result}`, "🌟");
    toast.success("Guardado no diário");
  }

  return (
    <div className="mx-auto w-full max-w-3xl pt-8">
      <h1 className="font-display text-3xl font-semibold">Próximos passos</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Conte uma reflexão ou dificuldade. Vou olhar suas metas e hábitos e sugerir o que fazer agora.
      </p>
      <form onSubmit={ask} className="panel mt-6 space-y-3 rounded-2xl p-5">
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={5}
          placeholder="Ex.: Estou sem energia para treinar depois do trabalho…"
        />
        <div className="flex justify-end">
          <Button type="submit" className="rounded-2xl" disabled={loading || !text.trim()}>
            {loading ? "Pensando…" : "Sugerir próximos passos"}
          </Button>
        </div>
      </form>
      {result && (
        <div className="panel mt-6 rounded-2xl p-5">
          <p className="text-sm leading-relaxed whitespace-pre-wrap">{result}</p>
          <div className="mt-4 flex justify-end">
            <Button variant="outline" className="rounded-2xl" onClick={() => void saveToJournal()}>
              Guardar no diário
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
