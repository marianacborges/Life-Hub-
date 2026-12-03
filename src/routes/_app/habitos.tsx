import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Check, Flame, Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { areaColor, type AreaId } from "@/lib/areas";
import { todayISO } from "@/lib/dates";
import { habitsQueryOptions, settingsQueryOptions, useAreas } from "@/lib/queries";
import { createHabit, deleteHabit, removeHabitLog, toggleHabitLog } from "@/lib/mutations";
import {
  KIND_LABEL,
  addChecklistItem,
  checklistsQueryOptions,
  createChecklist,
  deleteChecklist,
  deleteChecklistItem,
  isChecked,
  kindOf,
  renameChecklist,
  restartChecklist,
  toggleChecklistItem,
  type ChecklistKind,
  type StoredChecklist,
} from "@/lib/checklists";
import { ChristmasTitleSticker } from "@/components/christmas/christmas";

export const Route = createFileRoute("/_app/habitos")({
  head: () => ({
    meta: [
      { title: "Hábitos — Life Hub" },
      { property: "og:title", content: "Hábitos — Life Hub" },
      {
        property: "og:description",
        content: "Seus hábitos diários, checklists e listas de reset.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "description",
        content:
          "Checklist dos hábitos de hoje com dias seguidos, checklists diários e listas de reset.",
      },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(habitsQueryOptions()),
      context.queryClient.ensureQueryData(settingsQueryOptions()),
      context.queryClient.ensureQueryData(checklistsQueryOptions()),
    ]),
  component: Habitos,
});

const fail = (e: unknown) =>
  toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");

function Habitos() {
  const areas = useAreas();
  const { data: habits } = useSuspenseQuery(habitsQueryOptions());
  const [name, setName] = useState("");
  const [area, setArea] = useState<AreaId>("");
  const chosenArea = areas.some((a) => a.id === area) ? area : (areas[0]?.id ?? "");

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await createHabit({
      name: name.trim(),
      area: chosenArea,
      reminder_time: null,
      reminder_enabled: false,
    });
    setName("");
  }

  return (
    <div className="mx-auto w-full max-w-3xl pt-8">
      <h1 className="font-display text-3xl font-semibold">
        Hábitos de hoje <ChristmasTitleSticker page="habitos" />
      </h1>
      <DailyChecklistsTop />
      <form onSubmit={add} className="panel mt-6 flex flex-wrap gap-2 rounded-2xl p-4">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ex.: beber 2 litros de água"
          className="min-w-48 flex-1"
        />
        <select
          value={chosenArea}
          onChange={(e) => setArea(e.target.value)}
          aria-label="Área do hábito"
          className="rounded-md border border-input bg-background px-3 text-sm"
        >
          {areas.map((a) => (
            <option key={a.id} value={a.id}>
              {a.label}
            </option>
          ))}
        </select>
        <Button type="submit" className="rounded-2xl">
          Adicionar
        </Button>
      </form>

      <ul className="mt-6 space-y-2">
        {habits.map((h) => (
          <li key={h.id} className="panel flex flex-wrap items-center gap-3 rounded-2xl p-4">
            <button
              type="button"
              aria-pressed={h.done_today}
              aria-label={`Marcar ${h.name}`}
              onClick={() =>
                void (h.done_today
                  ? removeHabitLog(h.id, todayISO())
                  : toggleHabitLog(h.id, todayISO()))
              }
              className={`grid size-7 place-items-center rounded-full border ${
                h.done_today
                  ? `border-transparent ${areaColor(areas, h.area)} text-background`
                  : "border-input"
              }`}
            >
              {h.done_today && <Check className="size-4" />}
            </button>
            <span className={`flex-1 ${h.done_today ? "text-muted-foreground line-through" : ""}`}>
              {h.name}
            </span>
            <span className="text-xs text-muted-foreground" title="Dias concluídos neste mês">
              {h.logs.filter((d) => d.startsWith(todayISO().slice(0, 7))).length} no mês
            </span>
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

      <Checklists />
    </div>
  );
}

/* ------------------------------ listas ------------------------------ */

/** Checklists diários no topo da tela (as listas Reset continuam embaixo, em Listas). */
function DailyChecklistsTop() {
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

function Checklists() {
  const { data: lists } = useSuspenseQuery(checklistsQueryOptions());
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<ChecklistKind>("diario");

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
    <section aria-labelledby="listas" className="mt-10">
      <h2 id="listas" className="font-display text-2xl font-semibold">
        Listas
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        <strong className="font-medium text-foreground">Checklist diário</strong> desmarca sozinho a
        cada dia (ex.: rotina da manhã).{" "}
        <strong className="font-medium text-foreground">Reset</strong> fica marcado até você
        recomeçar (ex.: faxina de domingo).
      </p>

      <form onSubmit={create} className="panel mt-4 flex flex-wrap gap-2 rounded-2xl p-4">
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

      {lists.length === 0 ? (
        <p className="panel mt-4 rounded-2xl p-8 text-center text-sm text-muted-foreground">
          Nenhuma lista ainda. Crie a primeira acima.
        </p>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {lists
            .filter((l) => kindOf(l) !== "diario")
            .map((l) => (
              <ChecklistCard key={l.id} list={l} />
            ))}
        </div>
      )}
    </section>
  );
}

function ChecklistCard({ list }: { list: StoredChecklist }) {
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
