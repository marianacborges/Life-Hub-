import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { CloudAlert, CloudCheck, CloudOff, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { startSyncEngine, syncNow, useSyncState } from "@/lib/cloud-sync";

/** Liga a sincronização com a nuvem enquanto o app está aberto. */
export function SyncEngine() {
  useEffect(() => startSyncEngine(), []);
  return null;
}

const time = (iso: string | null) =>
  iso ? new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";

/** Indicador no topo: só aparece com alguém conectado. */
export function SyncStatusButton() {
  const s = useSyncState();
  if (s.status === "off") return null;

  if (s.status === "needs-login") {
    return (
      <Button size="sm" variant="outline" className="h-8 gap-1.5" asChild>
        <Link to="/configuracoes" hash="sincronizacao">
          <CloudOff className="size-4" /> Entrar de novo
        </Link>
      </Button>
    );
  }

  const label =
    s.status === "syncing"
      ? "Sincronizando…"
      : s.status === "error"
        ? `Erro ao sincronizar: ${s.error ?? ""}`
        : `Sincronizado às ${time(s.last_synced_at)}${s.live ? " · tempo real ligado" : ""}`;
  return (
    <Button
      size="icon"
      variant="ghost"
      className="size-8"
      title={label}
      aria-label={label}
      onClick={() => void syncNow()}
    >
      {s.status === "syncing" ? (
        <RefreshCw className="size-4 animate-spin motion-reduce:animate-none" />
      ) : s.status === "error" ? (
        <CloudAlert className="size-4 text-destructive" />
      ) : (
        <CloudCheck className="size-4 text-muted-foreground" />
      )}
    </Button>
  );
}
