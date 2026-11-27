import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { loadCloudData } from "@/lib/store";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";

import { AppearanceProvider } from "@/components/appearance-provider";
import { VictoryTicket } from "@/components/victory-ticket";
import { CustomizeProvider, EditModeToggle, EditToolbar, EditableText } from "@/components/edit-mode";

// App shell. Client-only because everything is saved in this browser.
export const Route = createFileRoute("/_app")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    await loadCloudData(data.user.id);
  },
  component: AppLayout,
});

function AppLayout() {
  return (
    <SidebarProvider className="sky-field min-h-svh w-full">
      <AppearanceProvider />
      <VictoryTicket />
      <CustomizeProvider />
      <EditToolbar />
      <AppSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border/60 bg-background/70 px-4 backdrop-blur-md">
          <SidebarTrigger className="size-8" />
          <span className="font-display text-sm font-medium tracking-wide text-muted-foreground">
            <EditableText id="header.tagline" fallback="GIRLS DO IT BETTER" />
          </span>
          <EditModeToggle />
        </header>
        <main className="flex-1 px-4 pb-20 sm:px-8 lg:px-12">
          <Outlet />
        </main>
      </div>
    </SidebarProvider>
  );
}
