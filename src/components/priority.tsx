import { Flag } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PRIORITIES, priorityLabel, type Priority } from "@/lib/priority";

/** Etiqueta colorida da prioridade (Alta, Média, Baixa). Não mostra nada sem prioridade. */
export function PriorityBadge({
  p,
  className = "",
}: {
  p: Priority | null | undefined;
  className?: string;
}) {
  const label = priorityLabel(p);
  if (!label) return null;
  return (
    <span
      data-p={p}
      title={`Prioridade ${p}ª: ${label}`}
      aria-label={`Prioridade ${label}`}
      className={`prio-badge ${className}`}
    >
      {label}
    </span>
  );
}

/** Botão que abre a escolha de prioridade (usado nos itens das listas). */
export function PriorityPicker({
  value,
  onChange,
  itemLabel,
}: {
  value: Priority | null | undefined;
  onChange: (p: Priority | null) => void;
  itemLabel: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Prioridade de ${itemLabel}: ${priorityLabel(value) ?? "nenhuma"}`}
          title="Prioridade"
          className="shrink-0"
        >
          {value ? (
            <PriorityBadge p={value} />
          ) : (
            <Flag
              className="size-3.5 text-muted-foreground opacity-60 hover:opacity-100"
              aria-hidden
            />
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {PRIORITIES.map((x) => (
          <DropdownMenuItem key={x.value} onSelect={() => onChange(x.value)}>
            <span className="prio-badge" data-p={x.value}>
              {x.label}
            </span>
            {x.value}ª prioridade
          </DropdownMenuItem>
        ))}
        <DropdownMenuItem onSelect={() => onChange(null)}>Sem prioridade</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
