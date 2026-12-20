import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";

import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <div className="sky-field flex min-h-screen items-center justify-center px-4">
      <div className="panel max-w-md rounded-3xl p-10 text-center">
        <h1 className="font-display text-7xl font-semibold text-gold">404</h1>
        <h2 className="font-display mt-4 text-xl font-medium">
          Essa estrela não está no mapa
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          A página que você procurou não existe ou mudou de lugar.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Voltar ao início
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  return (
    <div className="sky-field flex min-h-screen items-center justify-center px-4">
      <div className="panel max-w-md rounded-3xl p-8">
        <h1 className="font-display text-xl font-medium">
          Esta tela não carregou
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Algo deu errado do nosso lado. Você pode tentar de novo ou voltar ao
          início.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Tentar de novo
          </button>
          <a
            href={import.meta.env.BASE_URL}
            className="inline-flex items-center justify-center rounded-xl border border-input px-4 py-2 text-sm font-medium transition-colors hover:bg-accent"
          >
            Ir para o início
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "theme-color", content: "#13101c" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "Life Hub" },
      { title: "Life Hub — metas e objetivos até o fim do ano" },
      {
        name: "description",
        content:
          "Organize metas, hábitos e reflexões por área da vida e acompanhe sua contagem regressiva até 31 de dezembro.",
      },
      { name: "author", content: "Life Hub" },
      {
        property: "og:title",
        content: "Life Hub — metas e objetivos até o fim do ano",
      },
      {
        property: "og:description",
        content:
          "Metas por área, hábitos diários com sequência, diário e lembretes configuráveis. Tudo num só lugar, até 31/12.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: import.meta.env.BASE_URL + "favicon.png", type: "image/png" },
      { rel: "manifest", href: import.meta.env.BASE_URL + "manifest.webmanifest" },
      { rel: "apple-touch-icon", href: import.meta.env.BASE_URL + "icons/apple-touch-icon.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600;700&family=Nunito:wght@400;600&family=Quicksand:wght@400;600&family=Lora:wght@400;600&family=Playfair+Display:wght@400;600&family=Pixelify+Sans:wght@400;600&family=VT323&family=Pacifico&family=Space+Grotesk:wght@400;600&display=swap" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className="dark">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  // Permite instalar como app (Chrome/Android) e abrir sem internet. Só no site publicado.
  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register(import.meta.env.BASE_URL + "sw.js", { scope: import.meta.env.BASE_URL }).catch(() => {});
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
      <Toaster position="top-center" richColors />
    </QueryClientProvider>
  );
}
