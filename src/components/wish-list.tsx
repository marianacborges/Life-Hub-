import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Heart, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { celebrate } from "@/lib/celebrations";
import {
  WISH_CATEGORIES,
  addWish,
  deleteWish,
  toggleWish,
  wishesQueryOptions,
  type WishCategory,
} from "@/lib/wishes";

/** Lista de desejos da aba Metas: livros, filmes, lugares, compras… */
export function WishList() {
  const { data: wishes = [] } = useQuery(wishesQueryOptions());
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [category, setCategory] = useState<WishCategory>("livros");
  const [filter, setFilter] = useState<WishCategory | "todas">("todas");
  const [showDone, setShowDone] = useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    try {
      await addWish({ title, category, note });
      setTitle("");
      setNote("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível adicionar.");
    }
  }

  const visible = wishes.filter(
    (w) => (filter === "todas" || w.category === filter) && (showDone || !w.done),
  );
  const doneCount = wishes.filter((w) => w.done).length;
  const label = (id: WishCategory) => WISH_CATEGORIES.find((c) => c.id === id)?.label ?? id;
  const chip = (on: boolean) =>
    `rounded-full border px-3 py-1 text-xs ${on ? "border-transparent bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:text-foreground"}`;

  return (
    <section aria-labelledby="desejos" className="mt-12">
      <h2 id="desejos" className="font-display flex items-center gap-2 text-2xl font-semibold">
        <Heart className="size-5 text-primary" /> Desejos
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Livros para ler, filmes, lugares para conhecer, coisas para comprar. Marque quando
        conseguir.
      </p>

      <form
        onSubmit={add}
        className="panel mt-4 grid gap-2 rounded-2xl p-4 sm:grid-cols-[1fr_auto_auto]"
        aria-label="Novo desejo"
      >
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          placeholder="Ex.: Ler Torto Arado, conhecer Lisboa…"
          aria-label="Desejo"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as WishCategory)}
          aria-label="Categoria"
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          {WISH_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <Button type="submit" className="rounded-2xl" disabled={!title.trim()}>
          <Plus className="size-4" /> Adicionar
        </Button>
        <Input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={200}
          placeholder="Observação ou link (opcional)"
          aria-label="Observação"
          className="sm:col-span-3"
        />
      </form>

      <div
        className="mt-4 flex flex-wrap items-center gap-1.5"
        role="group"
        aria-label="Filtrar desejos"
      >
        <button
          type="button"
          aria-pressed={filter === "todas"}
          className={chip(filter === "todas")}
          onClick={() => setFilter("todas")}
        >
          Todos
        </button>
        {WISH_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={filter === c.id}
            className={chip(filter === c.id)}
            onClick={() => setFilter(c.id)}
          >
            {c.label}
          </button>
        ))}
        {doneCount > 0 && (
          <button
            type="button"
            aria-pressed={showDone}
            className={`ml-auto ${chip(showDone)}`}
            onClick={() => setShowDone(!showDone)}
          >
            {showDone ? "Esconder conquistados" : `Ver conquistados (${doneCount})`}
          </button>
        )}
      </div>

      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {visible.map((w) => (
          <li key={w.id} className="panel group flex items-start gap-3 rounded-2xl p-4">
            <button
              type="button"
              role="checkbox"
              aria-checked={w.done}
              aria-label={`Conquistei: ${w.title}`}
              onClick={() =>
                void toggleWish(w.id).then((done) => {
                  if (done) celebrate();
                })
              }
              className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border ${w.done ? "border-transparent bg-primary text-primary-foreground" : "border-input"}`}
            >
              {w.done && <Check className="size-3.5" />}
            </button>
            <div className="min-w-0 flex-1">
              <p className={`break-words ${w.done ? "text-muted-foreground line-through" : ""}`}>
                {w.title}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {label(w.category)}
                {w.note && (
                  <>
                    {" "}
                    ·{" "}
                    {/^https?:\/\//.test(w.note) ? (
                      <a
                        href={w.note}
                        target="_blank"
                        rel="noreferrer"
                        className="text-primary underline"
                      >
                        link
                      </a>
                    ) : (
                      w.note
                    )}
                  </>
                )}
              </p>
            </div>
            <button
              type="button"
              aria-label={`Apagar ${w.title}`}
              onClick={() => {
                if (window.confirm(`Apagar "${w.title}"?`)) void deleteWish(w.id);
              }}
              className="text-muted-foreground opacity-60 hover:text-destructive group-hover:opacity-100"
            >
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
        {visible.length === 0 && (
          <li className="panel rounded-2xl p-6 text-center text-sm text-muted-foreground sm:col-span-2">
            {wishes.length === 0
              ? "Nenhum desejo ainda. Adicione o primeiro acima."
              : "Nada nesta categoria."}
          </li>
        )}
      </ul>
    </section>
  );
}
