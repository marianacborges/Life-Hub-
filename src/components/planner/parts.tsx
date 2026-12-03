import { createContext, useContext, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Check, ChevronLeft, ChevronRight, Copy, Minus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAreas } from "@/lib/queries";
import { savePlannerItem, shift, type PlannerItem, type PlannerView } from "@/lib/planner";

/** Estilo com a cor da área (ou a cor padrão do papel, sem área). */
export function useAreaStyle() {
  const areas = useAreas();
  return (areaId: string | null): CSSProperties => {
    const token = areas.find((a) => a.id === areaId)?.token;
    return (token ? { "--area": `var(--${token})` } : {}) as CSSProperties;
  };
}

/** Visão e data atuais, para as setinhas da barra de baixo da janela. */
export const PlannerNavContext = createContext<{ view: PlannerView; date: string } | null>(null);

/**
 * Janelinha retrô rosa (barra de título com ✕ ❐ − e barra de rolagem embaixo).
 * As setinhas da barra de baixo levam ao anterior/próximo da visão atual.
 */
export function Paper({
  children,
  sticker,
  className = "",
  label,
  arrows = true,
}: {
  children: ReactNode;
  sticker?: StickerKind;
  className?: string;
  label?: string;
  arrows?: boolean;
}) {
  const nav = useContext(PlannerNavContext);
  const arrow = "grid h-full w-8 place-items-center text-[var(--win-line)]";
  return (
    <section aria-label={label} className={`planner-paper ${className}`}>
      <div aria-hidden className="win-bar">
        <X className="size-4" strokeWidth={2.25} />
        <Copy className="size-3.5" strokeWidth={2.25} />
        <Minus className="size-4" strokeWidth={2.25} />
      </div>
      <div className="win-body">
        {sticker && <Sticker kind={sticker} />}
        {children}
      </div>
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

export type StickerKind = "star" | "heart" | "moon";
export function Sticker({ kind }: { kind: StickerKind }) {
  const path = {
    star: (
      <path
        d="M20 3l4.6 10.6L36 15l-8.6 7.6L30 34l-10-5.8L10 34l2.6-11.4L4 15l11.4-1.4z"
        fill="#f6c94c"
        stroke="#7a5a12"
        strokeWidth="1.5"
      />
    ),
    heart: (
      <path
        d="M20 35S5 25 5 14a8 8 0 0 1 15-4 8 8 0 0 1 15 4c0 11-15 21-15 21z"
        fill="#f49ac1"
        stroke="#8a2f5b"
        strokeWidth="1.5"
      />
    ),
    moon: (
      <path
        d="M27 5a15 15 0 1 0 8 23A13 13 0 0 1 27 5z"
        fill="#c9b6ff"
        stroke="#5b3fa8"
        strokeWidth="1.5"
      />
    ),
  }[kind];
  return (
    <svg aria-hidden className="sticker" viewBox="0 0 40 40">
      {path}
    </svg>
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
  item,
  compact = false,
  onDone,
}: {
  date: string;
  item?: PlannerItem;
  compact?: boolean;
  onDone?: () => void;
}) {
  const areas = useAreas();
  const [title, setTitle] = useState(item?.title ?? "");
  const [time, setTime] = useState(item?.time ?? "");
  const [area, setArea] = useState(item?.area ?? "");
  const [notes, setNotes] = useState(item?.notes ?? "");
  const [open, setOpen] = useState(!compact || !!item);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await savePlannerItem({
        id: item?.id,
        date: item?.date ?? date,
        title,
        time: time || null,
        area: area || null,
        notes,
      });
      if (!item) {
        setTitle("");
        setTime("");
        setNotes("");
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
      className={`mt-2 grid gap-2 ${compact ? "" : "rounded-xl border border-dashed border-[#cdbfe6] p-3"}`}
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
