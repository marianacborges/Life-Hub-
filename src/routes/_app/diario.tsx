import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { journalQueryOptions } from "@/lib/queries";
import { addJournalEntry, deleteJournalEntry } from "@/lib/mutations";

const MOODS = ["🌟", "🙂", "😐", "😔", "🔥"];

export const Route = createFileRoute("/_app/diario")({
  head: () => ({
    meta: [
      { title: "Diário — Life Hub" },
      { property: "og:title", content: "Diário — Life Hub" },
      { property: "og:description", content: "Reflexões e registros da sua jornada." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "description", content: "Reflexões sobre a sua jornada até o fim do ano." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(journalQueryOptions()),
  component: Diario,
});

function Diario() {
  const { data: entries } = useSuspenseQuery(journalQueryOptions());
  const [body, setBody] = useState("");
  const [mood, setMood] = useState<string>("🙂");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    await addJournalEntry(body.trim(), mood);
    setBody("");
  }

  return (
    <div className="mx-auto w-full max-w-3xl pt-8">
      <h1 className="font-display text-3xl font-semibold">Diário</h1>
      <form onSubmit={save} className="panel mt-6 space-y-3 rounded-2xl p-5">
        <Textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={4}
          placeholder="Como foi hoje? O que aprendeu?"
        />
        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-1">
            {MOODS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMood(m)}
                className={`rounded-lg px-2 py-1 text-lg ${mood === m ? "bg-accent" : ""}`}
              >
                {m}
              </button>
            ))}
          </div>
          <Button type="submit" className="rounded-2xl">Guardar</Button>
        </div>
      </form>
      <ul className="mt-6 space-y-3">
        {entries.map((e) => (
          <li key={e.id} className="panel group rounded-2xl p-5">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>
                {e.mood} {new Date(e.created_at).toLocaleDateString("pt-BR")}
              </span>
              <button
                type="button"
                onClick={() => window.confirm("Apagar esta anotação?") && void deleteJournalEntry(e.id)}
                className="hover:text-destructive"
              >
                apagar
              </button>
            </div>
            <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap">{e.body}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
