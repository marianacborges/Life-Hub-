import { createFileRoute, Outlet } from "@tanstack/react-router";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar, MobileTabBar } from "@/components/app-sidebar";

import { AppearanceProvider } from "@/components/appearance-provider";
import { VictoryTicket } from "@/components/victory-ticket";
import { SyncEngine, SyncStatusButton } from "@/components/sync-status";
import { PlannerAlerts } from "@/components/planner-alerts";
import { ChristmasLights, useChristmas } from "@/components/christmas/christmas";
import { CustomizeProvider, EditToolbar, EditableText } from "@/components/edit-mode";

// App shell. Client-only because everything is saved in this browser (localStorage).
export const Route = createFileRoute("/_app")({
  ssr: false,
  component: AppLayout,
});

function AppLayout() {
  return (
    <SidebarProvider className="sky-field min-h-svh w-full">
      <AppearanceProvider />
      <VictoryTicket />
      <CustomizeProvider />
      <EditToolbar />
      <SyncEngine />
      <PlannerAlerts />
      <AppSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 relative flex h-14 items-center gap-3 border-b border-border/60 bg-background/70 px-4 backdrop-blur-md">
          <SidebarTrigger className="size-8" />
          <span className="font-display text-sm font-medium tracking-wide text-muted-foreground">
            <EditableText
              id="header.tagline"
              fallback=""
              label="Frase do topo"
              placeholder="Escreva uma frase (opcional)"
            />
          </span>
          <div className="ml-auto flex items-center gap-2">
            <SyncStatusButton />
          </div>
          <ChristmasHeaderLights />
        </header>
        <main className="app-main flex-1 px-4 pb-32 sm:px-8 md:pb-20 lg:px-[3cm]">
          <Outlet />
        </main>
        <MobileTabBar />
      </div>
    </SidebarProvider>
  );
}

function ChristmasHeaderLights() {
  return useChristmas() ? <ChristmasLights /> : null;
}
