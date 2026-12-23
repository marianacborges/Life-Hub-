import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Check, ChevronDown, Pencil, Plus, RotateCcw, Star, Trash2, X } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { CreateDialog, MoreMenu, PageHeader } from "@/components/page-header";
import { PriorityPicker } from "@/components/priority";
import iconLembretes from "@/assets/planner-stickers/brilhos.png";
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
  isReminderList,
  reminderLayout,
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
  const daily = lists.filter((l) => kindOf(l) === "diario" && !isReminderList(l));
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
  const { data: all } = useSuspenseQuery(checklistsQueryOptions());
  const lists = all.filter((l) => !isReminderList(l));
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

function NewListForm({
  onDone,
  group,
  placeholder = "Ex.: Mercado",
}: {
  onDone: () => void;
  group?: StoredChecklist["group"];
  placeholder?: string;
}) {
  const [title, setTitle] = useState("");
  async function create(e: React.FormEvent) {
    e.preventDefault();
    try {
      // Listas novas não têm tipo para escolher: ficam marcadas até você recomeçar.
      await createChecklist(title, "reset", group);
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
          placeholder={placeholder}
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
          {!isReminderList(list) && (
            <Button
              size="icon"
              variant="ghost"
              className="size-8"
              aria-label={
                list.favorite ? `Tirar ${list.title} dos favoritos` : `Favoritar ${list.title}`
              }
              aria-pressed={!!list.favorite}
              title={
                list.favorite ? "Favorita: aparece no Painel" : "Favoritar (mostrar no Painel)"
              }
              onClick={() => void favoriteChecklist(list.id, !list.favorite)}
            >
              <Star className={`size-4 ${list.favorite ? "fill-current text-link" : ""}`} />
            </Button>
          )}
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
        {(isReminderList(list) ? list.items : itemsByPriority(list.items)).map((item) => {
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
              {!isReminderList(list) && (
                <PriorityPicker
                  value={item.priority}
                  itemLabel={item.text}
                  onChange={(p) => void setChecklistItemPriority(list.id, item.id, p)}
                />
              )}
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
  const favorites = lists.filter((l) => l.favorite && !isReminderList(l));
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

/* ------------------------------- Lembretes ------------------------------- */

/** Página Lembretes (aberta só pelo Painel): as listas de lembretes e o botão de criar. */
export function ReminderLists() {
  const { data: all } = useSuspenseQuery(checklistsQueryOptions());
  const lists = all.filter(isReminderList);
  const open = lists.reduce((n, l) => n + l.items.filter((i) => !isChecked(l, i)).length, 0);
  return (
    <>
      <PageHeader
        tab="/lembretes"
        icon={iconLembretes}
        title="Lembretes"
        subtitle={
          lists.length === 0
            ? "Crie uma lista de lembretes; ela aparece no Painel."
            : `${open} ${open === 1 ? "lembrete pendente" : "lembretes pendentes"} · tudo aparece no Painel`
        }
        action={
          <CreateDialog label="Nova lista" title="Nova lista de lembretes">
            {(close) => (
              <NewListForm
                onDone={close}
                group="lembretes"
                placeholder="Ex.: Ligar, pagar, comprar"
              />
            )}
          </CreateDialog>
        }
      />
      {lists.length === 0 ? (
        <p className="panel mt-6 rounded-2xl p-8 text-center text-sm text-muted-foreground">
          Nenhuma lista de lembretes ainda. Toque em “Nova lista” para criar a primeira.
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

/** Cartão do Painel: os lembretes pendentes de todas as listas (sem prioridade, na ordem em que foram criados), com o atalho para a página Lembretes. */
const REMINDER_GRID: Record<number, string> = {
  1: "grid-cols-1",
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-2 lg:grid-cols-3",
  4: "sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
  5: "sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5",
};
const PER_COLUMN = 8;

const PICK_KEY = "life-hub:lembrete-painel";
const readPick = () => {
  try {
    return localStorage.getItem(PICK_KEY);
  } catch {
    return null;
  }
};

export function RemindersCard() {
  const { data: all } = useSuspenseQuery(checklistsQueryOptions());
  const lists = all.filter(isReminderList);
  const { cols, fontPx } = reminderLayout(lists.length);
  // No celular aparece uma lista por vez (a escolhida neste aparelho, ou a primeira).
  const [pickId, setPickId] = useState<string | null>(readPick);
  const picked = lists.find((l) => l.id === pickId) ?? lists[0];
  function pick(id: string) {
    setPickId(id);
    try {
      localStorage.setItem(PICK_KEY, id);
    } catch {
      /* sem armazenamento: vale só até fechar */
    }
  }

  return (
    <section aria-labelledby="painel-lembretes" className="panel mt-4 rounded-[1.75rem] p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 id="painel-lembretes" className="font-display flex items-center gap-2 text-lg">
          <img src={iconLembretes} alt="" className="size-7 object-contain" /> Lembretes
        </h2>
        <Link to="/lembretes" className="text-sm text-link hover:underline">
          {lists.length === 0 ? "Criar lembretes ›" : "Abrir lembretes ›"}
        </Link>
      </div>
      {lists.length === 0 || !picked ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Guarde aqui o que não pode esquecer. Crie suas listas na página Lembretes.
        </p>
      ) : (
        <>
          {/* Celular: uma lista, com o título que troca a lista mostrada */}
          <div className="reminder-cols mt-4 sm:hidden">
            <ReminderColumn
              list={picked}
              title={
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="flex min-w-0 items-center gap-1 text-left text-link"
                      aria-label={`Lista mostrada: ${picked.title}. Trocar lista`}
                    >
                      <span className="truncate">{picked.title}</span>
                      <ChevronDown className="size-4 shrink-0" aria-hidden />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="min-w-56">
                    {lists.map((l) => (
                      <DropdownMenuItem key={l.id} onSelect={() => pick(l.id)}>
                        <Check
                          className={`size-4 ${l.id === picked.id ? "" : "invisible"}`}
                          aria-hidden
                        />
                        <span className="flex-1">{l.title}</span>
                        <span className="text-xs text-muted-foreground">
                          {l.items.filter((i) => !isChecked(l, i)).length}
                        </span>
                      </DropdownMenuItem>
                    ))}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link to="/lembretes">Ver e criar listas</Link>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              }
            />
          </div>
          {/* Tablet e computador: uma coluna por lista */}
          <div
            className={`reminder-cols mt-4 hidden gap-x-6 gap-y-5 sm:grid ${REMINDER_GRID[cols]}`}
            style={{ "--reminder-fs": `${fontPx}px` } as React.CSSProperties}
          >
            {lists.map((l) => (
              <ReminderColumn key={l.id} list={l} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function ReminderColumn({ list: l, title }: { list: StoredChecklist; title?: React.ReactNode }) {
  const pending = l.items.filter((i) => !isChecked(l, i));
  const shown = pending.slice(0, PER_COLUMN);
  return (
    <div className="min-w-0" role="group" aria-label={l.title}>
      <h3 className="flex items-baseline justify-between gap-2 border-b border-border pb-1.5 font-semibold">
        {title ?? <span className="truncate">{l.title}</span>}
        <span className="shrink-0 text-xs font-normal text-muted-foreground">{pending.length}</span>
      </h3>
      {pending.length === 0 ? (
        <p className="mt-2 text-muted-foreground">Nada pendente ✓</p>
      ) : (
        <ul className="mt-1.5 space-y-0.5">
          {shown.map((item) => (
            <li key={item.id} className="flex min-h-9 items-center gap-2.5">
              <button
                type="button"
                role="checkbox"
                aria-checked={false}
                aria-label={item.text}
                onClick={() => void toggleChecklistItem(l.id, item.id)}
                className="size-5 shrink-0 rounded-full border-2 border-muted-foreground"
              />
              <span className="min-w-0 flex-1 leading-snug break-words">{item.text}</span>
            </li>
          ))}
          {pending.length > shown.length && (
            <li className="pt-1">
              <Link to="/lembretes" className="text-link hover:underline">
                + {pending.length - shown.length}
              </Link>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
