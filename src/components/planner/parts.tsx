import { PRIORITIES, type Priority } from "@/lib/priority";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Link } from "@tanstack/react-router";
import { Check, ChevronLeft, ChevronRight, Copy, Minus, X } from "lucide-react";
import { toast } from "sonner";
import stkBorboleta from "@/assets/planner-stickers/borboleta.png";
import stkBrilhos from "@/assets/planner-stickers/brilhos.png";
import stkEstrela from "@/assets/planner-stickers/estrela.png";
import stkJesus from "@/assets/planner-stickers/jesus.png";
import stkLivros from "@/assets/planner-stickers/livros.png";
import stkLua from "@/assets/planner-stickers/lua.png";
import stkPeixe from "@/assets/planner-stickers/peixe.png";
import stkSapo from "@/assets/planner-stickers/sapo.png";
import stkSaturno from "@/assets/planner-stickers/saturno.png";
import stkTotoro from "@/assets/planner-stickers/totoro.png";
import washiEstrelas from "@/assets/planner-stickers/washi-estrelas.png";
import { NATAL_DECOR } from "@/components/christmas/stickers";
import { Button } from "@/components/ui/button";
import { useAreas } from "@/lib/queries";
import {
  ALERT_OPTIONS,
  REPEAT_OPTIONS,
  WEEKDAYS_SHORT,
  parseISO,
  plannerItemsQueryOptions,
  plannerSettingsQueryOptions,
  savePlannerItem,
  shift,
  splitEntryId,
  type PlannerItem,
  type PlannerView,
  type RepeatFreq,
} from "@/lib/planner";
import { useQuery } from "@tanstack/react-query";
import { PixelHolly } from "@/components/christmas/pixel-art";
import { useChristmas } from "@/components/christmas/christmas";

/** Estilo com a cor da área (ou a cor padrão do papel, sem área). */
export function useAreaStyle() {
  const areas = useAreas();
  return (areaId: string | null): CSSProperties => {
    const token = areas.find((a) => a.id === areaId)?.token;
    return (token ? { "--area": `var(--${token})` } : {}) as CSSProperties;
  };
}

export type PlannerPart = "ano" | "mes" | "habitos" | "semana" | "dia";

/** Cada adesivo aparece uma vez só, nos cantos de cima de uma parte do planner (sorteado uma vez). */
const DECOR: Record<PlannerPart, { left: string; right: string; washi?: boolean }> = {
  ano: { left: stkTotoro, right: stkEstrela },
  mes: { left: stkJesus, right: stkSapo, washi: true },
  habitos: { left: stkBorboleta, right: stkLua },
  semana: { left: stkBrilhos, right: stkLivros },
  dia: { left: stkPeixe, right: stkSaturno },
};

function Decorations({ part, natal }: { part: PlannerPart; natal: boolean }) {
  const d = natal ? NATAL_DECOR[part] : DECOR[part];
  return (
    <>
      {d.washi && <img src={washiEstrelas} alt="" aria-hidden className="deco-washi" />}
      <img src={d.left} alt="" aria-hidden className="deco deco-left" />
      <img src={d.right} alt="" aria-hidden className="deco deco-right" />
    </>
  );
}

/** Visão e data atuais, para as setinhas da barra de baixo da janela. */
export const PlannerNavContext = createContext<{ view: PlannerView; date: string } | null>(null);

/**
 * Janelinha retrô rosa (barra de título com ✕ ❐ − e barra de rolagem embaixo).
 * As setinhas da barra de baixo levam ao anterior/próximo da visão atual.
 */
export function Paper({
  children,
  part,
  className = "",
  label,
  arrows = true,
}: {
  children: ReactNode;
  part: PlannerPart;
  className?: string;
  label?: string;
  arrows?: boolean;
}) {
  const nav = useContext(PlannerNavContext);
  const natal = useChristmas();
  const arrow = "grid h-full w-8 place-items-center text-[var(--win-line)]";
  return (
    <section aria-label={label} className={`planner-paper ${className}`}>
      <Decorations part={part} natal={natal} />
      <div aria-hidden className="win-bar">
        <X className="size-4" strokeWidth={2.25} />
        <Copy className="size-3.5" strokeWidth={2.25} />
        <Minus className="size-4" strokeWidth={2.25} />
        {natal && <PixelHolly className="ml-auto mr-10 w-7" />}
      </div>
      <div className="win-body">{children}</div>
      <div className="win-foot">
        {arrows && nav ? (
          <Link
            to="/planner"
            search={{ v: nav.view, d: shift(nav.view, nav.date, -1) }}
            aria-label="Anterior"
            className={arrow}
          >
            <ChevronLeft className="size-5" strokeWidth={1.75} />
          </Link>
        ) : (
          <span aria-hidden className={arrow}>
            <ChevronLeft className="size-5" strokeWidth={1.75} />
          </span>
        )}
        <span aria-hidden className="win-thumb" />
        <span className="flex-1" />
        {arrows && nav ? (
          <Link
            to="/planner"
            search={{ v: nav.view, d: shift(nav.view, nav.date, 1) }}
            aria-label="Próximo"
            className={arrow}
          >
            <ChevronRight className="size-5" strokeWidth={1.75} />
          </Link>
        ) : (
          <span aria-hidden className={arrow}>
            <ChevronRight className="size-5" strokeWidth={1.75} />
          </span>
        )}
      </div>
    </section>
  );
}

export function PaperCheck({
  checked,
  label,
  onToggle,
  round = false,
  style,
}: {
  checked: boolean;
  label: string;
  onToggle: () => void;
  round?: boolean;
  style?: CSSProperties;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      style={style}
      className={`paper-check grid size-4 shrink-0 place-items-center ${round ? "rounded-full" : "rounded"} ${round && checked ? "!border-[var(--area)] !bg-[var(--area)]" : ""}`}
    >
      {checked && <Check className="size-3" strokeWidth={3} />}
    </button>
  );
}

export const viewSearch = (v: PlannerView, d: string) => ({ v, d });

/** Formulário de compromisso/tarefa: título, horário opcional, área e observação. */
export function ItemForm({
  date,
  item: entry,
  compact = false,
  onDone,
}: {
  date: string;
  item?: PlannerItem;
  compact?: boolean;
  onDone?: () => void;
}) {
  const areas = useAreas();
  const { data: stored = [] } = useQuery(plannerItemsQueryOptions());
  const { data: settings } = useQuery(plannerSettingsQueryOptions());
  // Ao editar um dia de uma repetição, edita-se a série inteira.
  const item = entry
    ? (stored.find((s) => s.id === splitEntryId(entry.id)[0]) ?? entry)
    : undefined;
  const [title, setTitle] = useState(item?.title ?? "");
  const [time, setTime] = useState(item?.time ?? "");
  const [area, setArea] = useState(item?.area ?? "");
  const [notes, setNotes] = useState(item?.notes ?? "");
  const [day, setDay] = useState(item?.date ?? date);
  const [freq, setFreq] = useState<RepeatFreq | "none">(item?.repeat?.freq ?? "none");
  const [days, setDays] = useState<number[]>(
    item?.repeat?.days ?? [parseISO(item?.date ?? date).getDay()],
  );
  const [until, setUntil] = useState(item?.repeat?.until ?? "");
  const [alert, setAlert] = useState<string>(
    item
      ? String(item.alert ?? "")
      : String(settings?.alerts_enabled ? (settings.default_alert ?? "") : ""),
  );
  const [priority, setPriority] = useState<string>(item?.priority ? String(item.priority) : "");
  const [open, setOpen] = useState(!compact || !!item);
  const [alertTouched, setAlertTouched] = useState(false);
  // Item novo: quando as configurações chegam, usa o aviso padrão (se ninguém mexeu ainda).
  const defaultAlert = settings?.alerts_enabled ? String(settings.default_alert ?? "") : "";
  useEffect(() => {
    if (!item && !alertTouched) setAlert(defaultAlert);
  }, [item, alertTouched, defaultAlert]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await savePlannerItem({
        id: item?.id,
        date: day,
        title,
        time: time || null,
        area: area || null,
        notes,
        repeat: freq === "none" ? null : { freq, days, until: until || null },
        alert: alert === "" ? null : Number(alert),
        // A forma rápida (compacta) não mostra prioridade: não mexe na que já existe.
        ...(compact ? {} : { priority: priority === "" ? null : (Number(priority) as Priority) }),
      });
      if (!item) {
        setTitle("");
        setTime("");
        setNotes("");
        setFreq("none");
        setUntil("");
        setPriority("");
        if (compact) setOpen(false);
      }
      onDone?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar.");
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-2 text-left text-xs font-medium text-[var(--paper-accent)] hover:underline"
      >
        + adicionar
      </button>
    );
  }

  const field = "h-8 rounded-md border px-2 text-sm";
  return (
    <form
      onSubmit={submit}
      aria-label={item ? `Editar ${item.title}` : "Novo compromisso ou tarefa"}
      className={`mt-2 grid gap-2 ${compact ? "" : "rounded-xl border border-dashed border-[var(--paper-rule)] p-3"}`}
    >
      <input
        autoFocus={compact}
        required
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={120}
        placeholder="Compromisso ou tarefa"
        aria-label="Título"
        className={`${field} min-w-0 w-full`}
      />
      <div className={compact ? "grid gap-2" : "flex flex-wrap gap-2"}>
        <input
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
          aria-label="Horário (opcional)"
          title="Horário (opcional)"
          className={`${field} ${compact ? "w-full" : "w-[6.5rem]"}`}
        />
        <select
          value={area}
          onChange={(e) => setArea(e.target.value)}
          aria-label="Área (opcional)"
          className={`${field} min-w-0 ${compact ? "w-full" : "flex-1"}`}
        >
          <option value="">Sem área</option>
          {areas.map((a) => (
            <option key={a.id} value={a.id}>
              {a.label}
            </option>
          ))}
        </select>
      </div>
      {!compact && (
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={400}
          rows={2}
          placeholder="Observação (opcional)"
          aria-label="Observação"
          className="rounded-md border px-2 py-1 text-sm"
        />
      )}
      {!compact && (
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="grid gap-1 text-xs">
            <span className="paper-muted">{freq === "none" ? "Dia" : "Começa em"}</span>
            <input
              type="date"
              required
              value={day}
              onChange={(e) => setDay(e.target.value)}
              aria-label={freq === "none" ? "Dia" : "Começa em"}
              className={field}
            />
          </label>
          <label className="grid gap-1 text-xs">
            <span className="paper-muted">Avisar</span>
            <select
              value={alert}
              onChange={(e) => {
                setAlert(e.target.value);
                setAlertTouched(true);
              }}
              aria-label="Avisar"
              className={field}
            >
              {ALERT_OPTIONS.map((o) => (
                <option key={o.label} value={o.minutes === null ? "" : String(o.minutes)}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs">
            <span className="paper-muted">Prioridade</span>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              aria-label="Prioridade"
              className={field}
            >
              <option value="">Sem prioridade</option>
              {PRIORITIES.map((x) => (
                <option key={x.value} value={String(x.value)}>
                  {x.value}ª · {x.label}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs">
            <span className="paper-muted">Repetir</span>
            <select
              value={freq}
              onChange={(e) => setFreq(e.target.value as RepeatFreq | "none")}
              aria-label="Repetir"
              className={field}
            >
              {REPEAT_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          {freq !== "none" && (
            <label className="grid gap-1 text-xs">
              <span className="paper-muted">Até (opcional)</span>
              <input
                type="date"
                value={until}
                min={day}
                onChange={(e) => setUntil(e.target.value)}
                aria-label="Repetir até"
                className={field}
              />
            </label>
          )}
          {(freq === "weekly" || freq === "biweekly") && (
            <fieldset className="sm:col-span-2">
              <legend className="paper-muted mb-1 text-xs">Nos dias</legend>
              <div className="flex flex-wrap gap-1">
                {WEEKDAYS_SHORT.map((w, i) => {
                  const on = days.includes(i);
                  return (
                    <button
                      key={w}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setDays(on ? days.filter((x) => x !== i) : [...days, i])}
                      className={`h-7 rounded-md border px-2 text-xs ${on ? "paper-today border-transparent" : ""}`}
                    >
                      {w}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}
          {alert !== "" && !settings?.alerts_enabled && (
            <p className="paper-muted text-xs sm:col-span-2">
              Para receber o aviso, ligue os avisos em Configurações → Planner.
            </p>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        <Button type="submit" size="sm" disabled={!title.trim()}>
          {item ? "Salvar" : "Adicionar"}
        </Button>
        {(compact || item) && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="text-[var(--paper-ink)] hover:bg-black/5"
            onClick={() => {
              setOpen(!compact);
              onDone?.();
            }}
          >
            Cancelar
          </Button>
        )}
      </div>
    </form>
  );
}
