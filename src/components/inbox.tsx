import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BookOpen, CalendarDays, Inbox, ListChecks, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { checklistsQueryOptions, isReminderList } from "@/lib/checklists";
import { todayISO } from "@/lib/dates";
import { useAreas } from "@/lib/queries";
import { planInbox, saveInbox, undoInboxSave, type InboxDest, type InboxPlan } from "@/lib/inbox";
import { addDaysISO } from "@/lib/inbox-dates";

const WEEK = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

function dayLabel(date: string, today: string) {
  if (date === today) return "hoje";
  if (date === addDaysISO(today, 1)) return "amanhã";
  const wd = WEEK[new Date(`${date}T12:00:00Z`).getUTCDay()];
  return `${wd}, ${date.slice(8, 10)}/${date.slice(5, 7)}`;
}

export function destLabel(dest: InboxDest, today: string) {
  switch (dest.kind) {
    case "agenda":
      return `Agenda · ${dayLabel(dest.date, today)}${dest.time ? ` às ${dest.time}` : ""}`;
    case "lembrete":
      return `Lembretes › ${dest.listTitle}${dest.listId ? "" : " (nova)"}`;
    case "lista":
      return `Listas › ${dest.listTitle}${dest.listId ? "" : " (nova)"}`;
    case "leitura":
      return "Leituras › Quero ler";
  }
}

const KINDS: { kind: InboxDest["kind"]; label: string; icon: typeof Inbox }[] = [
  { kind: "agenda", label: "Agenda", icon: CalendarDays },
  { kind: "lembrete", label: "Lembretes", icon: Sparkles },
  { kind: "lista", label: "Listas", icon: ListChecks },
  { kind: "leitura", label: "Leituras", icon: BookOpen },
];

/** Caixa de entrada do Painel: escreva uma frase e ela vai sozinha para o lugar certo. */
export function InboxCard() {
  const { data: lists = [] } = useQuery(checklistsQueryOptions());
  const areas = useAreas();
  const today = todayISO();
  const [text, setText] = useState("");
  const [override, setOverride] = useState<InboxDest | null>(null);
  const auto = planInbox(text, { today, lists, areas });
  const plan: InboxPlan | null =
    auto && override ? { ...auto, dest: override, reason: "destino escolhido por você" } : auto;
  const reminderLists = lists.filter(isReminderList);
  const normalLists = lists.filter((l) => !isReminderList(l));

  function choose(kind: InboxDest["kind"]) {
    if (!auto) return;
    if (kind === auto.dest.kind) return setOverride(null);
    if (kind === "agenda") setOverride({ kind, date: today, time: null, area: null });
    else if (kind === "leitura") setOverride({ kind });
    else {
      const pool = kind === "lembrete" ? reminderLists : normalLists;
      setOverride({
        kind,
        listId: pool[0]?.id ?? null,
        listTitle: pool[0]?.title ?? (kind === "lembrete" ? "Lembretes" : "Coisas"),
      });
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!plan || !plan.title.trim()) return;
    try {
      const receipt = await saveInbox(plan);
      const where = destLabel(plan.dest, today);
      setText("");
      setOverride(null);
      toast.success(`Guardado em ${where}`, {
        description: plan.title,
        action: { label: "Desfazer", onClick: () => void undoInboxSave(receipt) },
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível guardar.");
    }
  }

  const listPool =
    plan?.dest.kind === "lembrete" ? reminderLists : plan?.dest.kind === "lista" ? normalLists : [];

  return (
    <section aria-labelledby="caixa-entrada" className="panel rounded-[1.75rem] p-5">
      <h2 id="caixa-entrada" className="font-display flex items-center gap-2 text-lg">
        <Inbox className="size-5 text-link" aria-hidden /> Caixa de entrada
      </h2>
      <form onSubmit={(e) => void submit(e)} className="mt-3 flex gap-2">
        <Input
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (!e.target.value.trim()) setOverride(null);
          }}
          maxLength={160}
          placeholder="Escreva e eu guardo: “pagar a luz sexta”, “ler Duna”…"
          aria-label="Caixa de entrada"
          aria-describedby="caixa-destino"
          className="h-11 min-w-0 flex-1"
        />
        <Button
          type="submit"
          className="h-11 rounded-2xl"
          disabled={!plan?.title.trim()}
          aria-label="Guardar"
        >
          <ArrowRight className="size-4" />
        </Button>
      </form>
      <div id="caixa-destino" aria-live="polite" className="mt-2 min-h-5 text-sm">
        {plan ? (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
            <span>
              Vai para <b className="text-link">{destLabel(plan.dest, today)}</b>
              <span className="text-muted-foreground"> · {plan.reason}</span>
            </span>
            <span
              className="flex flex-wrap gap-1.5"
              role="group"
              aria-label="Mandar para outro lugar"
            >
              {KINDS.map(({ kind, label, icon: Icon }) => (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={plan.dest.kind === kind}
                  onClick={() => choose(kind)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs ${plan.dest.kind === kind ? "border-transparent bg-primary font-semibold text-primary-foreground" : "border-input text-muted-foreground hover:text-foreground"}`}
                >
                  <Icon className="size-3.5" aria-hidden /> {label}
                </button>
              ))}
              {listPool.length > 1 &&
                (plan.dest.kind === "lembrete" || plan.dest.kind === "lista") && (
                  <select
                    aria-label="Qual lista"
                    value={plan.dest.listId ?? ""}
                    onChange={(e) => {
                      const l = listPool.find((x) => x.id === e.target.value);
                      if (l && (plan.dest.kind === "lembrete" || plan.dest.kind === "lista"))
                        setOverride({ kind: plan.dest.kind, listId: l.id, listTitle: l.title });
                    }}
                    className="rounded-full border border-input bg-background px-2 py-1 text-xs"
                  >
                    {listPool.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.title}
                      </option>
                    ))}
                  </select>
                )}
            </span>
          </div>
        ) : (
          <p className="text-muted-foreground">
            Dicas: “pagar…”, “ligar…” → Lembretes · “ler…” → Leituras · “estudar…”, “sexta às 15h” →
            Agenda · “comprar…” ou “#lista” → Listas
          </p>
        )}
      </div>
    </section>
  );
}
