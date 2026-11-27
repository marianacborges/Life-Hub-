import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import computer from "@/assets/login-computer.png";

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Entrar — Life Hub" },
      { name: "description", content: "Entre com sua conta Google para ver suas metas em qualquer aparelho." },
      { property: "og:title", content: "Entrar — Life Hub" },
      { property: "og:description", content: "Suas metas, hábitos e diário sincronizados entre celular e notebook." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/painel", replace: true });
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) navigate({ to: "/painel", replace: true });
    });
    return () => sub.subscription.unsubscribe();
  }, [navigate]);

  async function signIn() {
    setBusy(true);
    // Redireciona para o Google; ao voltar para /auth o onAuthStateChange leva ao painel.
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin + import.meta.env.BASE_URL + "auth" },
    });
    if (error) {
      toast.error("Não foi possível entrar com o Google. Tente de novo.");
      setBusy(false);
    }
  }

  return (
    <div className="sky-field flex min-h-screen items-center justify-center px-4">
      <div className="panel w-full max-w-sm rounded-3xl p-8 text-center">
        <img src={computer} alt="Computador e teclado em pixel art" className="mx-auto w-44" />
        <h1 className="font-display mt-5 text-2xl font-semibold tracking-wide">GIRLS DO IT BETTER</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Entre para ver suas metas em qualquer aparelho. Cada conta tem o seu próprio céu.
        </p>
        <button
          onClick={signIn}
          disabled={busy}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
        >
          {busy ? "Abrindo o Google…" : "Entrar com Google"}
        </button>
      </div>
    </div>
  );
}
