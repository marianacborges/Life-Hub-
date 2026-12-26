import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, Minus, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CreateDialog, MoreMenu, PageHeader } from "@/components/page-header";
import { todayISO } from "@/lib/dates";
import {
  TEMPLATES,
  createPart,
  createPlan,
  deletePart,
  deletePlan,
  planStats,
  readingPlansQueryOptions,
  savePartProgress,
  updatePart,
  updatePlan,
  type PlanPart,
  type ReadingPlan,
  type TemplateId,
} from "@/lib/reading-plans";
import iconPlanos from "@/assets/planner-stickers/estrela.png";

export const Route = createFileRoute("/_app/diario_/planos")({
  validateSearch: (s: Record<string, unknown>): { plano?: string } =>
    typeof s["plano"] === "string" ? { plano: s["plano"] } : {},
  head: () => ({
    meta: [
      { title: "Planos de leitura — Life Hub" },
      {
        name: "description",
        content: "Planos de leitura montados do seu jeito, com ritmo para terminar no prazo.",
      },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(readingPlansQueryOptions()),
  component: PlanosPage,
});

const fail = (e: unknown) =>
  toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
const fmt = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const dateBR = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

function PlanosPage() {
  const { data: plans } = useSuspenseQuery(readingPlansQueryOptions());
  const { plano } = Route.useSearch();
  const open = plans.find((p) => p.id === plano);
  return (
    <div className="mx-auto w-full max-w-5xl pt-8 pb-10">
      {open ? <PlanDetail plan={open} /> : <PlanList plans={plans} />}
    </div>
  );
}

/* ------------------------------ lista ------------------------------ */

function PlanList({ plans }: { plans: ReadingPlan[] }) {
  const today = todayISO();
  return (
    <>
      <Link
        to="/diario"
        className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Diário
      </Link>
      <PageHeader
        tab="/diario"
        icon={iconPlanos}
        title="Planos de leitura"
        subtitle={
          plans.length === 0
            ? "Monte um plano do seu jeito."
            : `${plans.length} ${plans.length === 1 ? "plano" : "planos"}`
        }
        action={
          <CreateDialog label="Novo plano" title="Novo plano de leitura">
            {(close) => <NewPlanForm onDone={close} />}
          </CreateDialog>
        }
      />
      {plans.length === 0 ? (
        <p className="panel mt-6 rounded-2xl p-8 text-center text-sm text-muted-foreground">
          Nenhum plano ainda. Toque em “Novo plano”: comece em branco ou use um modelo (Bíblia, Novo
          Testamento, um livro).
        </p>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {plans.map((p) => {
            const s = planStats(p, today);
            return (
              <Link
                key={p.id}
                to="/diario/planos"
                search={{ plano: p.id }}
                className="panel group rounded-2xl p-5 transition-colors hover:bg-accent/40"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="font-display truncate text-xl font-medium">{p.title}</h2>
                  <span className="shrink-0 font-semibold text-link">{fmt(s.percent)}%</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${s.percent}%` }}
                  />
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  {fmt(s.done)} de {fmt(s.total)} {p.unit}
                  {s.remaining > 0 ? ` · faltam ${fmt(s.remaining)}` : " · concluído ✓"}
                </p>
                {s.perDay !== null && s.remaining > 0 && (
                  <p className="text-sm">
                    Ritmo: <b>{fmt(s.perDay)}</b> {p.unit} por dia até {dateBR(p.target!)}
                  </p>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}

function NewPlanForm({ onDone }: { onDone: () => void }) {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [template, setTemplate] = useState<TemplateId>("branco");
  const [unit, setUnit] = useState<string>(TEMPLATES.branco.unit);
  const [pages, setPages] = useState(300);
  const [target, setTarget] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const id = await createPlan({ title, unit, target: target || null, template, pages });
      onDone();
      void navigate({ to: "/diario/planos", search: { plano: id } });
    } catch (err) {
      fail(err);
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="grid gap-4">
      <label className="grid gap-1.5 text-sm">
        Nome
        <Input
          autoFocus
          value={title}
          maxLength={80}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ex.: Bíblia em 2027"
        />
      </label>
      <fieldset className="grid gap-2 text-sm">
        <legend className="mb-1.5">Começar com</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {(Object.keys(TEMPLATES) as TemplateId[]).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={template === id}
              onClick={() => {
                setTemplate(id);
                setUnit(TEMPLATES[id].unit);
              }}
              className={`rounded-xl border p-3 text-left ${template === id ? "border-primary bg-primary/15" : "border-input hover:bg-accent/40"}`}
            >
              <span className="block font-semibold">{TEMPLATES[id].label}</span>
              <span className="block text-xs text-muted-foreground">{TEMPLATES[id].hint}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm">
          Unidade (o que você conta)
          <Input
            value={unit}
            maxLength={30}
            onChange={(e) => setUnit(e.target.value)}
            placeholder="capítulos, páginas, aulas…"
          />
        </label>
        {template === "livro" ? (
          <label className="grid gap-1.5 text-sm">
            Total de páginas
            <Input
              type="number"
              min={1}
              value={pages}
              onChange={(e) => setPages(Number(e.target.value))}
            />
          </label>
        ) : (
          <label className="grid gap-1.5 text-sm">
            Terminar até (opcional)
            <Input type="date" value={target} onChange={(e) => setTarget(e.target.value)} />
          </label>
        )}
      </div>
      {template === "livro" && (
        <label className="grid gap-1.5 text-sm">
          Terminar até (opcional)
          <Input type="date" value={target} onChange={(e) => setTarget(e.target.value)} />
        </label>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" className="rounded-2xl" disabled={!title.trim()}>
          Criar plano
        </Button>
      </div>
    </form>
  );
}

/* ------------------------------ um plano ------------------------------ */

function PlanDetail({ plan }: { plan: ReadingPlan }) {
  const navigate = useNavigate();
  const today = todayISO();
  const s = planStats(plan, today);
  const [editing, setEditing] = useState(false);
  const [notes, setNotes] = useState(plan.notes);
  const groups = [...new Set(plan.parts.map((p) => p.group ?? ""))];
  const R = 34;
  const C = 2 * Math.PI * R;

  return (
    <>
      <Link
        to="/diario/planos"
        className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Planos de leitura
      </Link>
      <PageHeader
        tab="/diario"
        icon={iconPlanos}
        title={plan.title}
        subtitle={`${fmt(s.done)} de ${fmt(s.total)} ${plan.unit}${plan.target ? ` · prazo ${dateBR(plan.target)}` : ""}`}
        action={
          <MoreMenu
            label={`Mais ações de ${plan.title}`}
            items={[
              {
                label: "Editar plano",
                icon: <Pencil className="size-4" />,
                onSelect: () => setEditing(true),
              },
              {
                label: "Apagar plano",
                icon: <Trash2 className="size-4" />,
                danger: true,
                onSelect: () => {
                  if (
                    window.confirm(`Apagar o plano "${plan.title}"? O progresso dele será perdido.`)
                  )
                    void deletePlan(plan.id).then(() =>
                      navigate({ to: "/diario/planos", search: {} }),
                    );
                },
              },
            ]}
          />
        }
      />

      <section
        aria-label="Resumo do plano"
        className="panel mt-6 grid grid-cols-2 items-center gap-4 rounded-[1.75rem] p-5 sm:grid-cols-[auto_1fr_1fr_1fr]"
      >
        <svg
          viewBox="0 0 80 80"
          className="size-20"
          role="img"
          aria-label={`${fmt(s.percent)}% concluído`}
        >
          <circle cx="40" cy="40" r={R} fill="none" stroke="var(--muted)" strokeWidth="8" />
          <circle
            cx="40"
            cy="40"
            r={R}
            fill="none"
            stroke="var(--link)"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${(s.percent / 100) * C} ${C}`}
            transform="rotate(-90 40 40)"
          />
          <text
            x="40"
            y="45"
            textAnchor="middle"
            fontSize="15"
            fontWeight="600"
            fill="currentColor"
          >
            {Math.round(s.percent)}%
          </text>
        </svg>
        <Stat label={`${plan.unit} faltam`} value={s.remaining === 0 ? "✓" : fmt(s.remaining)} />
        <Stat
          label={
            s.perDay === null
              ? "defina um prazo para ver o ritmo"
              : `${plan.unit} por dia até ${dateBR(plan.target!)}`
          }
          value={s.perDay === null ? "—" : fmt(s.perDay)}
        />
        <Stat
          label={s.readingDays === 1 ? "dia de leitura" : "dias de leitura"}
          value={fmt(s.readingDays)}
        />
      </section>

      {plan.parts.length === 0 && (
        <p className="panel mt-6 rounded-2xl p-6 text-center text-sm text-muted-foreground">
          Este plano ainda não tem partes. Adicione abaixo: um livro, um capítulo, um módulo — o que
          fizer sentido para você.
        </p>
      )}
      {groups.map((g) => {
        const parts = plan.parts.filter((p) => (p.group ?? "") === g);
        const gDone = parts.reduce((n, p) => n + Math.min(p.done, p.total), 0);
        const gTotal = parts.reduce((n, p) => n + p.total, 0);
        const tiles = (
          <div className="panel divide-y divide-border rounded-[1.5rem] px-4 sm:px-5">
            {parts.map((p) => (
              <PartRow key={p.id} plan={plan} part={p} today={today} />
            ))}
          </div>
        );
        return g ? (
          <details key={g} open className="group/g mt-6">
            <summary className="font-display mb-3 flex cursor-pointer list-none items-baseline gap-2 text-xl font-semibold">
              <span
                className="text-muted-foreground transition-transform group-open/g:rotate-90"
                aria-hidden
              >
                ›
              </span>
              {g}
              <span className="text-sm font-normal text-muted-foreground">
                {fmt(gDone)} de {fmt(gTotal)} {plan.unit}
              </span>
            </summary>
            {tiles}
          </details>
        ) : (
          <section key="_" aria-label="Partes" className="mt-6">
            {tiles}
          </section>
        );
      })}

      <NewPartForm plan={plan} groups={groups.filter(Boolean)} />

      <section aria-labelledby="anotacoes" className="panel mt-6 rounded-[1.75rem] p-5">
        <h2 id="anotacoes" className="font-display text-lg">
          Anotações e reflexões
        </h2>
        <Textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={() => notes !== plan.notes && void updatePlan(plan.id, { notes }).catch(fail)}
          rows={6}
          placeholder="Versículos, ideias, o que você quiser guardar deste plano…"
          className="mt-3"
          aria-labelledby="anotacoes"
        />
        <p className="mt-1 text-xs text-muted-foreground">
          Salva sozinho quando você sai do campo.
        </p>
      </section>

      <EditPlanDialog plan={plan} open={editing} onClose={() => setEditing(false)} />
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="font-display text-3xl leading-none font-semibold">{value}</p>
      <p className="mt-1 text-sm text-muted-foreground">{label}</p>
    </div>
  );
}

/** Até este total a parte mostra um quadradinho por unidade; acima, uma barra com − e +. */
const MAX_SQUARES = 200;

function PartRow({ plan, part, today }: { plan: ReadingPlan; part: PlanPart; today: string }) {
  const [edit, setEdit] = useState(false);
  const [name, setName] = useState(part.name);
  const [total, setTotal] = useState(part.total);
  const complete = part.done >= part.total;
  const set = (n: number) => void savePartProgress(plan.id, part.id, n, today).catch(fail);
  const squares = part.total <= MAX_SQUARES;

  return (
    <article aria-label={part.name} className="py-3">
      <div className="flex items-center gap-2">
        <h3
          className={`min-w-0 flex-1 truncate text-sm font-medium ${complete ? "text-link" : ""}`}
        >
          {part.name}
          {complete && " ✓"}
        </h3>
        <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
          {part.done}/{part.total}
        </span>
        <MoreMenu
          label={`Mais ações de ${part.name}`}
          items={[
            {
              label: "Editar nome e total",
              icon: <Pencil className="size-4" />,
              onSelect: () => {
                setName(part.name);
                setTotal(part.total);
                setEdit(true);
              },
            },
            ...(part.done > 0
              ? [
                  {
                    label: "Desmarcar tudo",
                    icon: <Minus className="size-4" />,
                    onSelect: () => set(0),
                  },
                ]
              : []),
            {
              label: "Apagar parte",
              icon: <Trash2 className="size-4" />,
              danger: true,
              onSelect: () => {
                if (window.confirm(`Apagar "${part.name}" do plano?`))
                  void deletePart(plan.id, part.id);
              },
            },
          ]}
        />
      </div>
      {edit ? (
        <form
          className="mt-2 grid gap-2 sm:grid-cols-[1fr_8rem_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            void updatePart(plan.id, part.id, { name, total }).then(() => setEdit(false), fail);
          }}
        >
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label="Nome da parte"
            maxLength={60}
          />
          <Input
            type="number"
            min={1}
            value={total}
            onChange={(e) => setTotal(Number(e.target.value))}
            aria-label={`Total de ${plan.unit}`}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" size="sm" variant="ghost" onClick={() => setEdit(false)}>
              Cancelar
            </Button>
            <Button type="submit" size="sm">
              Salvar
            </Button>
          </div>
        </form>
      ) : squares ? (
        <div
          className="mt-1.5 flex flex-wrap gap-[3px]"
          role="group"
          aria-label={`${plan.unit} de ${part.name}`}
        >
          {Array.from({ length: part.total }, (_, i) => {
            const on = i < part.done;
            return (
              <button
                key={i}
                type="button"
                aria-pressed={on}
                aria-label={`${part.name} ${i + 1}`}
                title={`${i + 1}`}
                // Tocar num quadradinho marca até ele; tocar no último marcado desmarca só ele.
                onClick={() => set(i + 1 === part.done ? i : i + 1)}
                className={`size-3.5 rounded-[3px] transition-colors ${on ? "bg-link" : "bg-muted hover:bg-primary/60"}`}
              />
            );
          })}
        </div>
      ) : (
        <div className="mt-2 flex items-center gap-2">
          <Button
            size="icon"
            variant="outline"
            className="size-8 rounded-full"
            aria-label={`Menos 1 em ${part.name}`}
            disabled={part.done === 0}
            onClick={() => set(part.done - 1)}
          >
            <Minus className="size-4" />
          </Button>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-link"
              style={{ width: `${(part.done / part.total) * 100}%` }}
            />
          </div>
          <input
            type="number"
            min={0}
            max={part.total}
            key={part.done}
            defaultValue={part.done}
            onBlur={(e) => Number(e.target.value) !== part.done && set(Number(e.target.value))}
            onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
            aria-label={`${plan.unit} lidos em ${part.name}`}
            className="w-16 rounded-md border border-input bg-transparent px-1 text-right text-sm"
          />
          <Button
            size="icon"
            className="size-8 rounded-full"
            aria-label={`Mais 1 em ${part.name}`}
            disabled={complete}
            onClick={() => set(part.done + 1)}
          >
            <Plus className="size-4" />
          </Button>
        </div>
      )}
    </article>
  );
}

function NewPartForm({ plan, groups }: { plan: ReadingPlan; groups: string[] }) {
  const [name, setName] = useState("");
  const [total, setTotal] = useState(10);
  const [group, setGroup] = useState(groups.at(-1) ?? "");
  return (
    <form
      aria-label="Adicionar parte"
      className="panel mt-6 grid gap-2 rounded-2xl p-4 sm:grid-cols-[1fr_7rem_1fr_auto]"
      onSubmit={(e) => {
        e.preventDefault();
        void createPart(plan.id, name, total, group).then(() => setName(""), fail);
      }}
    >
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={60}
        placeholder="Nova parte (ex.: Salmos, Capítulo 1, Módulo 2)"
        aria-label="Nome da nova parte"
      />
      <Input
        type="number"
        min={1}
        value={total}
        onChange={(e) => setTotal(Number(e.target.value))}
        aria-label={`Total de ${plan.unit}`}
        title={`Total de ${plan.unit}`}
      />
      <Input
        value={group}
        onChange={(e) => setGroup(e.target.value)}
        maxLength={40}
        placeholder="Grupo (opcional)"
        aria-label="Grupo"
        list={`grupos-${plan.id}`}
      />
      <datalist id={`grupos-${plan.id}`}>
        {groups.map((g) => (
          <option key={g} value={g} />
        ))}
      </datalist>
      <Button type="submit" className="rounded-2xl" disabled={!name.trim()}>
        <Plus className="size-4" /> Adicionar
      </Button>
    </form>
  );
}

function EditPlanDialog({
  plan,
  open,
  onClose,
}: {
  plan: ReadingPlan;
  open: boolean;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(plan.title);
  const [unit, setUnit] = useState(plan.unit);
  const [target, setTarget] = useState(plan.target ?? "");
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Editar plano</DialogTitle>
          <DialogDescription>
            Nome, unidade e prazo. As partes você edita no próprio plano.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void updatePlan(plan.id, { title, unit, target: target || null }).then(onClose, fail);
          }}
        >
          <label className="grid gap-1.5 text-sm">
            Nome
            <Input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="grid gap-1.5 text-sm">
            Unidade
            <Input value={unit} maxLength={30} onChange={(e) => setUnit(e.target.value)} />
          </label>
          <label className="grid gap-1.5 text-sm">
            Terminar até (deixe vazio para sem prazo)
            <Input type="date" value={target} onChange={(e) => setTarget(e.target.value)} />
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" className="rounded-2xl">
              Salvar
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
