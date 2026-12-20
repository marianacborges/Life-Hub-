import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Check, Pencil, Plus, RotateCcw, Star, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  KIND_LABEL,
  addChecklistItem,
  checklistsQueryOptions,
  createChecklist,
  deleteChecklist,
  deleteChecklistItem,
  favoriteChecklist,
  isChecked,
  kindOf,
  renameChecklist,
  restartChecklist,
  toggleChecklistItem,
  type ChecklistKind,
  type StoredChecklist,
} from "@/lib/checklists";

const fail = (e: unknown) =>
  toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");

/* ------------------------------ listas ------------------------------ */

/** Checklists diários no topo de Hábitos (todas as listas ficam na aba Listas). */
export function DailyChecklistsTop() {
  const { data: lists } = useSuspenseQuery(checklistsQueryOptions());
  const daily = lists.filter((l) => kindOf(l) === "diario");
  if (daily.length === 0) return null;
  return (
    <section aria-label="Checklist diário" className="mt-6 grid gap-4 sm:grid-cols-2">
      {daily.map((l) => (
        <ChecklistCard key={l.id} list={l} />
      ))}
    </section>
  );
}

/** Todas as listas (diárias e de reset) com o formulário de criar; usado na aba Listas. */
export function Checklists() {
  const { data: lists } = useSuspenseQuery(checklistsQueryOptions());
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<ChecklistKind>("diario");
  const daily = lists.filter((l) => kindOf(l) === "diario");
  const reset = lists.filter((l) => kindOf(l) !== "diario");

  async function create(e: React.FormEvent) {
    e.preventDefault();
    try {
      await createChecklist(title, kind);
      setTitle("");
    } catch (err) {
      fail(err);
    }
  }

  return (
    <>
      <form onSubmit={create} className="panel mt-6 flex flex-wrap gap-2 rounded-2xl p-4">
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={60}
          placeholder="Nome da lista. Ex.: Rotina da manhã"
          aria-label="Nome da nova lista"
          className="min-w-48 flex-1"
        />
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as ChecklistKind)}
          aria-label="Tipo da lista"
          className="rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="diario">{KIND_LABEL.diario}</option>
          <option value="reset">{KIND_LABEL.reset}</option>
        </select>
        <Button type="submit" className="rounded-2xl" disabled={!title.trim()}>
          <Plus className="size-4" /> Criar lista
        </Button>
      </form>

      {lists.length === 0 && (
        <p className="panel mt-4 rounded-2xl p-8 text-center text-sm text-muted-foreground">
          Nenhuma lista ainda. Crie a primeira acima.
        </p>
      )}
      <ListGroup
        id="listas-diarias"
        title="Diárias"
        note="Desmarcam sozinhas a cada dia e também aparecem no topo de Hábitos."
        lists={daily}
      />
      <ListGroup
        id="listas-reset"
        title="Reset"
        note="Ficam marcadas até você recomeçar."
        lists={reset}
      />
    </>
  );
}

function ListGroup({
  id,
  title,
  note,
  lists,
}: {
  id: string;
  title: string;
  note: string;
  lists: StoredChecklist[];
}) {
  if (lists.length === 0) return null;
  return (
    <section aria-labelledby={id} className="mt-8">
      <h2 id={id} className="font-display text-2xl font-semibold">
        {title}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">{note}</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {lists.map((l) => (
          <ChecklistCard key={l.id} list={l} />
        ))}
      </div>
    </section>
  );
}

export function ChecklistCard({ list }: { list: StoredChecklist }) {
  const [draft, setDraft] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(list.title);
  const kind = kindOf(list);
  const done = list.items.filter((i) => isChecked(list, i)).length;

  async function saveName() {
    try {
      await renameChecklist(list.id, name);
      setRenaming(false);
    } catch (err) {
      fail(err);
    }
  }

  return (
    <article aria-label={list.title} className="panel min-w-0 rounded-2xl p-5">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          {renaming ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void saveName();
              }}
              className="flex gap-1.5"
            >
              <Input
                autoFocus
                value={name}
                maxLength={60}
                onChange={(e) => setName(e.target.value)}
                aria-label="Novo nome da lista"
                className="h-8"
              />
              <Button
                type="submit"
                size="icon"
                variant="ghost"
                aria-label="Salvar nome"
                className="size-8"
              >
                <Check className="size-4" />
              </Button>
            </form>
          ) : (
            <h3 className="font-display truncate text-lg font-medium">{list.title}</h3>
          )}
          <p className="mt-0.5 text-xs text-muted-foreground">
            <span
              className={`mr-1.5 rounded-full px-2 py-0.5 ${kind === "diario" ? "bg-primary/15 text-primary" : "bg-muted"}`}
            >
              {KIND_LABEL[kind]}
            </span>
            {done}/{list.items.length} {kind === "diario" ? "feitos hoje" : "feitos"}
          </p>
        </div>
        <div className="flex shrink-0">
          <Button
            size="icon"
            variant="ghost"
            className="size-8"
            aria-label={
              list.favorite ? `Tirar ${list.title} dos favoritos` : `Favoritar ${list.title}`
            }
            aria-pressed={!!list.favorite}
            title={list.favorite ? "Favorita: aparece no Painel" : "Favoritar (mostrar no Painel)"}
            onClick={() => void favoriteChecklist(list.id, !list.favorite)}
          >
            <Star className={`size-4 ${list.favorite ? "fill-primary text-primary" : ""}`} />
          </Button>
          {!renaming && (
            <Button
              size="icon"
              variant="ghost"
              className="size-8"
              aria-label={`Renomear ${list.title}`}
              title="Renomear"
              onClick={() => {
                setName(list.title);
                setRenaming(true);
              }}
            >
              <Pencil className="size-4" />
            </Button>
          )}
          {kind === "reset" && (
            <Button
              size="icon"
              variant="ghost"
              className="size-8"
              aria-label={`Recomeçar ${list.title}`}
              title="Recomeçar (desmarcar tudo)"
              disabled={done === 0}
              onClick={() => void restartChecklist(list.id)}
            >
              <RotateCcw className="size-4" />
            </Button>
          )}
          <Button
            size="icon"
            variant="ghost"
            className="size-8"
            aria-label={`Apagar ${list.title}`}
            title="Apagar lista"
            onClick={() => {
              if (window.confirm(`Apagar a lista "${list.title}"?`)) void deleteChecklist(list.id);
            }}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      </div>

      <ul className="mt-3 space-y-1.5">
        {list.items.map((item) => {
          const checked = isChecked(list, item);
          return (
            <li key={item.id} className="group flex items-center gap-2">
              <button
                type="button"
                role="checkbox"
                aria-checked={checked}
                aria-label={item.text}
                onClick={() => void toggleChecklistItem(list.id, item.id)}
                className={`grid size-5 shrink-0 place-items-center rounded-md border ${checked ? "border-transparent bg-primary text-primary-foreground" : "border-input"}`}
              >
                {checked && <Check className="size-3.5" />}
              </button>
              <span
                className={`min-w-0 flex-1 text-sm break-words ${checked ? "text-muted-foreground line-through" : ""}`}
              >
                {item.text}
              </span>
              <button
                type="button"
                aria-label={`Remover ${item.text}`}
                onClick={() => void deleteChecklistItem(list.id, item.id)}
                className="text-muted-foreground opacity-60 hover:text-destructive group-hover:opacity-100"
              >
                <X className="size-3.5" />
              </button>
            </li>
          );
        })}
      </ul>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          void addChecklistItem(list.id, draft).then(() => setDraft(""));
        }}
        className="mt-3 flex gap-2"
      >
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={120}
          placeholder="Adicionar item"
          aria-label={`Novo item em ${list.title}`}
          className="h-8"
        />
        <Button
          type="submit"
          size="icon"
          variant="outline"
          className="size-8 shrink-0"
          aria-label="Adicionar item"
        >
          <Plus className="size-4" />
        </Button>
      </form>
    </article>
  );
}

/** Listas favoritas, mostradas no Painel. */
export function FavoriteLists() {
  const { data: lists } = useSuspenseQuery(checklistsQueryOptions());
  const favorites = lists.filter((l) => l.favorite);
  if (favorites.length === 0) return null;
  return (
    <section aria-labelledby="listas-favoritas" className="mt-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="listas-favoritas" className="font-display text-lg font-medium">
          Listas favoritas
        </h2>
        <Link to="/listas" className="text-sm text-primary hover:underline">
          ver todas
        </Link>
      </div>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        {favorites.map((l) => (
          <ChecklistCard key={l.id} list={l} />
        ))}
      </div>
    </section>
  );
}
