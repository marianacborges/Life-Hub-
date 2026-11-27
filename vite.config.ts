import { defineConfig, loadEnv } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import { nitro } from "nitro/vite";

// GitHub Pages: o build estático é servido em https://usuario.github.io/<repositório>/.
const pagesBase = process.env["PAGES_BASE_PATH"];

export default defineConfig(({ mode }) => {
  // Em desenvolvimento, deixa SUPABASE_URL, ANTHROPIC_API_KEY etc. do .env visíveis no servidor.
  for (const [k, v] of Object.entries(loadEnv(mode, process.cwd(), ""))) process.env[k] ??= v;
  if (pagesBase) process.env["VITE_STATIC_HOST"] = "github-pages";
  return {
    base: pagesBase ?? "/",
    server: { port: 3000 },
    resolve: { dedupe: ["react", "react-dom", "@tanstack/react-router", "@tanstack/react-query"] },
    plugins: [
      tsConfigPaths(),
      tailwindcss(),
      // Redireciona o servidor do TanStack Start para src/server.ts (página de erro do SSR).
      tanstackStart({
        server: { entry: "server" },
        // No GitHub Pages não há servidor: gera só a casca do app (SPA) em index.html.
        ...(pagesBase && { spa: { enabled: true, prerender: { outputPath: "/index.html" } } }),
      }),
      // Gera o servidor de produção em .output/ (node .output/server/index.mjs).
      // Para outro provedor (Vercel, Netlify, Cloudflare), defina NITRO_PRESET.
      nitro(),
      viteReact(),
    ],
  };
});
