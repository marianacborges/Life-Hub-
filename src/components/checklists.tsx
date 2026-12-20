import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Check, Pencil, Plus, RotateCcw, Star, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { CreateDialog, MoreMenu, PageHeader } from "@/components/page-header";
import { PriorityPicker } from "@/components/priority";
import { Input } from "@/components/ui/input";
import {
  addChecklistItem,
  checklistsQueryOptions,
  createChecklist,
  deleteChecklist,
  deleteChecklistItem,
  favoriteChecklist,
  itemsByPriority,
  setChecklistItemPriority,
  isChecked,
  kindOf,
  renameChecklist,
  restartChecklist,
  toggleChecklistItem,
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
    <section
      aria-label="Checklist diário"
      className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-1"
    >
      {daily.map((l) => (
        <ChecklistCard key={l.id} list={l} />
      ))}
    </section>
  );
}

/** Todas as listas juntas, com o formulário de criar; usado na aba Listas. */
export function Checklists() {
  const { data: lists } = useSuspenseQuery(checklistsQueryOptions());
  const favorites = lists.filter((l) => l.favorite).length;

  return (
    <>
      <PageHeader
        tab="/listas"
        title="Listas"
        subtitle={
          lists.length === 0
            ? "Crie uma lista para começar."
            : `${lists.length} ${lists.length === 1 ? "lista" : "listas"}${favorites ? ` · ${favorites} no Painel` : ""}`
        }
        action={
          <CreateDialog label="Nova lista" title="Nova lista">
            {(close) => <NewListForm onDone={close} />}
          </CreateDialog>
        }
      />

      {lists.length === 0 ? (
        <p className="panel mt-6 rounded-2xl p-8 text-center text-sm text-muted-foreground">
          Nenhuma lista ainda. Toque em “Nova lista” para criar a primeira.
        </p>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {lists.map((l) => (
            <ChecklistCard key={l.id} list={l} />
          ))}
        </div>
      )}
    </>
  );
}

function NewListForm({ onDone }: { onDone: () => void }) {
  const [title, setTitle] = useState("");
  async function create(e: React.FormEvent) {
    e.preventDefault();
    try {
      // Listas novas não têm tipo para escolher: ficam marcadas até você recomeçar.
      await createChecklist(title, "reset");
      onDone();
    } catch (err) {
      fail(err);
    }
  }
  return (
    <form onSubmit={(e) => void create(e)} className="grid gap-4">
      <label className="grid gap-1.5 text-sm">
        Nome
        <Input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={60}
          placeholder="Ex.: Mercado"
        />
      </label>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" className="rounded-2xl" disabled={!title.trim()}>
          Criar lista
        </Button>
      </div>
    </form>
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
            <Star className={`size-4 ${list.favorite ? "fill-current text-link" : ""}`} />
          </Button>
          <MoreMenu
            label={`Mais ações da lista ${list.title}`}
            items={[
              {
                label: "Renomear",
                icon: <Pencil className="size-4" />,
                onSelect: () => {
                  setName(list.title);
                  setRenaming(true);
                },
              },
              ...(kind === "reset"
                ? [
                    {
                      label: "Recomeçar (desmarcar tudo)",
                      icon: <RotateCcw className="size-4" />,
                      disabled: done === 0,
                      onSelect: () => void restartChecklist(list.id),
                    },
                  ]
                : []),
              {
                label: "Apagar lista",
                icon: <Trash2 className="size-4" />,
                danger: true,
                onSelect: () => {
                  if (window.confirm(`Apagar a lista "${list.title}"?`))
                    void deleteChecklist(list.id);
                },
              },
            ]}
          />
        </div>
      </div>

      <ul className="mt-3 space-y-1.5">
        {itemsByPriority(list.items).map((item) => {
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
              <PriorityPicker
                value={item.priority}
                itemLabel={item.text}
                onChange={(p) => void setChecklistItemPriority(list.id, item.id, p)}
              />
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
    <section aria-label="Listas favoritas" className="mt-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {favorites.map((l) => (
          <ChecklistCard key={l.id} list={l} />
        ))}
      </div>
    </section>
  );
}
