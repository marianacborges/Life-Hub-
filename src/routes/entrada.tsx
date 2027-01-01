import { useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { X } from "lucide-react";

import { AppearanceProvider } from "@/components/appearance-provider";
import { CustomizeProvider } from "@/components/edit-mode";
import { SyncEngine } from "@/components/sync-status";
import { InboxCard } from "@/components/inbox";
import { checklistsQueryOptions } from "@/lib/checklists";
import { settingsQueryOptions } from "@/lib/queries";
import { queryClient } from "@/lib/query-client";

/**
 * Página mínima só com a Caixa de entrada, aberta pelo widget do Android numa janelinha
 * por cima da tela inicial. O app chama `window.LifeHubWidget.close()` para fechar (quando existe).
 */
export const Route = createFileRoute("/entrada")({
  ssr: false,
  head: () => ({ meta: [{ title: "Caixa de entrada — Life Hub" }] }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(checklistsQueryOptions()),
      context.queryClient.ensureQueryData(settingsQueryOptions()),
    ]),
  component: Entrada,
});

declare global {
  interface Window {
    LifeHubWidget?: { close: () => void };
  }
}

function close() {
  if (window.LifeHubWidget) window.LifeHubWidget.close();
  else history.back();
}

function Entrada() {
  useEffect(() => {
    // Cursor já no campo, para escrever direto.
    const t = setTimeout(
      () =>
        document.querySelector<HTMLInputElement>('input[aria-label="Caixa de entrada"]')?.focus(),
      300,
    );
    const onStorage = (e: StorageEvent) => {
      if (e.key === "constelacao:v1") void queryClient.invalidateQueries();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      clearTimeout(t);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  return (
    <>
      <AppearanceProvider />
      <CustomizeProvider />
      <SyncEngine />
      <div className="sky-field min-h-svh p-3">
        <div className="mx-auto max-w-lg">
          <div className="mb-2 flex justify-end">
            <button
              type="button"
              onClick={close}
              aria-label="Fechar"
              className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-accent/40 hover:text-foreground"
            >
              <X className="size-5" />
            </button>
          </div>
          <InboxCard />
        </div>
      </div>
    </>
  );
}
