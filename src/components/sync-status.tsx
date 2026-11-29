import { useEffect } from "react";
import { CloudAlert, CloudCheck, CloudOff, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { connectDrive, startSyncEngine, syncNow, useSyncState } from "@/lib/drive-sync";

/** Liga a sincronização com o Drive enquanto o app está aberto. */
export function SyncEngine() {
  useEffect(() => startSyncEngine(), []);
  return null;
}

const time = (iso: string | null) =>
  iso ? new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";

/** Indicador no topo: só aparece com a sincronização ligada. */
export function SyncStatusButton() {
  const s = useSyncState();
  if (s.status === "unconfigured" || s.status === "off") return null;

  if (s.status === "needs-login") {
    return (
      <Button
        size="sm"
        variant="outline"
        className="h-8 gap-1.5"
        onClick={() =>
          void connectDrive().catch((e: unknown) =>
            toast.error(e instanceof Error ? e.message : "Não foi possível reconectar."),
          )
        }
      >
        <CloudOff className="size-4" /> Reconectar Drive
      </Button>
    );
  }

  const label =
    s.status === "syncing"
      ? "Sincronizando…"
      : s.status === "error"
        ? `Erro ao sincronizar: ${s.error ?? ""}`
        : `Sincronizado com o Google Drive às ${time(s.last_synced_at)}`;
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
