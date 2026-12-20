import { useState, type ReactNode } from "react";
import { MoreHorizontal, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTabIcon } from "@/components/app-sidebar";

/**
 * Cabeçalho padrão das telas: ícone da aba, título, uma frase com o resumo do momento
 * e o botão principal sempre no mesmo canto.
 */
export function PageHeader(props: {
  tab: string;
  /** Ícone próprio da tela (quando não é o da aba, como a câmera da Foto do dia). */
  icon?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  const tabIcon = useTabIcon(props.tab);
  const icon = props.icon ?? tabIcon;
  return (
    <header className={`flex items-center gap-3 sm:gap-4 ${props.className ?? ""}`}>
      <img src={icon} alt="" aria-hidden className="size-11 shrink-0 object-contain sm:size-12" />
      <div className="min-w-0 flex-1">
        <h1 className="font-display text-2xl leading-tight font-semibold sm:text-3xl">
          {props.title}
        </h1>
        {props.subtitle && <p className="mt-0.5 text-sm text-muted-foreground">{props.subtitle}</p>}
      </div>
      {props.action && <div className="shrink-0">{props.action}</div>}
    </header>
  );
}

/** Botão "+ Novo …" que abre uma janela com o formulário de criar. */
export function CreateDialog(props: {
  label: string;
  title: string;
  description?: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)} className="rounded-2xl">
        <Plus className="size-4" aria-hidden />
        <span className="hidden sm:inline">{props.label}</span>
        <span className="sm:hidden">{props.label.split(" ")[0]}</span>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{props.title}</DialogTitle>
            {props.description && <DialogDescription>{props.description}</DialogDescription>}
          </DialogHeader>
          {open && props.children(() => setOpen(false))}
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Menu "⋯" com as ações raras de um cartão (renomear, duplicar, apagar…). */
export function MoreMenu(props: {
  label: string;
  items: {
    label: string;
    icon?: ReactNode;
    onSelect: () => void;
    danger?: boolean;
    disabled?: boolean;
  }[];
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size="icon"
          variant="ghost"
          className="size-8 shrink-0"
          aria-label={props.label}
          title="Mais ações"
        >
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {props.items.map((it) => (
          <DropdownMenuItem
            key={it.label}
            disabled={!!it.disabled}
            onSelect={it.onSelect}
            className={it.danger ? "text-destructive focus:text-destructive" : ""}
          >
            {it.icon}
            {it.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
