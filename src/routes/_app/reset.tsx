import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Plus, Trash2, RotateCcw, X } from "lucide-react";
import { playChime } from "@/lib/celebrations";
import { Button } from "@/components/ui/button";
import { newId, nowISO, readData, writeData } from "@/lib/store";

export const Route = createFileRoute("/_app/reset")({
  head: () => ({
    meta: [
      { title: "Reset — Life Hub" },
      { name: "description", content: "Crie listas de checagem livres, sem transformá-las em metas." },
      { property: "og:title", content: "Reset — Life Hub" },
      { property: "og:description", content: "Listas simples para organizar o dia, separadas das suas metas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResetPage,
});

const KEY = ["checklists"];

function ResetPage() {
  const qc = useQueryClient();
  const { data: lists = [] } = useQuery({ queryKey: KEY, queryFn: async () => readData().checklists ?? [] });
  const [title, setTitle] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  function update(fn: (l: NonNullable<ReturnType<typeof readData>["checklists"]>) => void) {
    writeData((d) => {
      d.checklists = d.checklists ?? [];
      fn(d.checklists);
    });
    qc.invalidateQueries({ queryKey: KEY });
  }

  function addList() {
    const t = title.trim();
    if (!t) return;
    update((l) => l.unshift({ id: newId(), title: t, items: [], created_at: nowISO() }));
    setTitle("");
  }

  function addItem(listId: string) {
    const text = (drafts[listId] ?? "").trim();
    if (!text) return;
    update((l) => l.find((x) => x.id === listId)?.items.push({ id: newId(), text, done: false }));
    setDrafts((d) => ({ ...d, [listId]: "" }));
  }

  return (
    <div className="mx-auto max-w-4xl py-8">
      <h1 className="font-display text-3xl font-semibold">Reset</h1>
      <p className="mt-1 text-sm text-muted-foreground">Listas de checagem livres — não viram metas nem contam no progresso.</p>

      <form onSubmit={(e) => { e.preventDefault(); addList(); }} className="mt-6 flex gap-2">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nome da lista (ex.: Reset de domingo)" className="flex-1 rounded-xl border border-input bg-background/60 px-3 py-2 text-sm" />
        <Button className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
          <Plus className="size-4" /> Nova lista
        </Button>
      </form>

      {lists.length === 0 && <p className="mt-10 text-center text-sm text-muted-foreground">Nenhuma lista ainda. Crie a primeira acima.</p>}

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {lists.map((list) => {
          const done = list.items.filter((i) => i.done).length;
          return (
            <section key={list.id} className="panel rounded-2xl p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-display truncate text-lg font-medium">{list.title}</h2>
                  <p className="text-xs text-muted-foreground">{done}/{list.items.length} feitos</p>
                </div>
                <div className="flex gap-1">
                  <Button title="Desmarcar tudo" onClick={() => update((l) => l.find((x) => x.id === list.id)?.items.forEach((i) => (i.done = false)))} className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent">
                    <RotateCcw className="size-4" />
                  </Button>
                  <Button title="Apagar lista" onClick={() => { if (confirm("Apagar esta lista?")) update((l) => l.splice(l.findIndex((x) => x.id === list.id), 1)); }} className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent">
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
              <ul className="mt-3 space-y-1.5">
                {list.items.map((item) => (
                  <li key={item.id} className="group flex items-center gap-2">
                    <input type="checkbox" checked={item.done} onChange={() => update((l) => { const it = l.find((x) => x.id === list.id)?.items.find((i) => i.id === item.id); if (it) { it.done = !it.done; if (it.done) playChime(); } })} className="size-4 accent-primary" />
                    <span className={`flex-1 text-sm ${item.done ? "text-muted-foreground line-through" : ""}`}>{item.text}</span>
                    <Button title="Remover" onClick={() => update((l) => { const x = l.find((y) => y.id === list.id); if (x) x.items = x.items.filter((i) => i.id !== item.id); })} className="text-muted-foreground opacity-0 group-hover:opacity-100">
                      <X className="size-3.5" />
                    </Button>
                  </li>
                ))}
              </ul>
              <form onSubmit={(e) => { e.preventDefault(); addItem(list.id); }} className="mt-3 flex gap-2">
                <input value={drafts[list.id] ?? ""} onChange={(e) => setDrafts((d) => ({ ...d, [list.id]: e.target.value }))} placeholder="Adicionar item" className="flex-1 rounded-lg border border-input bg-background/60 px-2.5 py-1.5 text-sm" />
                <Button className="rounded-lg border border-input px-2.5 text-sm hover:bg-accent"><Plus className="size-4" /></Button>
              </form>
            </section>
          );
        })}
      </div>
    </div>
  );
}
