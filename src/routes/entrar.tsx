import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Eye, EyeOff } from "lucide-react";

import { AppearanceProvider } from "@/components/appearance-provider";
import { SyncEngine } from "@/components/sync-status";
import {
  changePassword,
  sendPasswordReset,
  signIn,
  signInWithGoogle,
  signUp,
  supabaseClient,
  useSyncState,
} from "@/lib/cloud-sync";
import { setDisplayName } from "@/lib/mutations";
import gatoEntrar from "@/assets/login/gato-entrar.png";
import gatoCriar from "@/assets/login/gato-criar.png";
import flores from "@/assets/login/flores.jpg";

/**
 * Tela de entrar / criar conta: gatinho espiando por cima de um cartão com as flores do Life Hub.
 * Entrar com o Google ou com e-mail e senha, "Esqueci a senha" (link por e-mail) e a tela de
 * senha nova que esse link abre. Depois de entrar, volta para onde a pessoa estava (`?volta=`).
 */
export const Route = createFileRoute("/entrar")({
  ssr: false,
  head: () => ({ meta: [{ title: "Entrar — Life Hub" }] }),
  component: Entrar,
});

type Mode = "entrar" | "criar" | "esqueci" | "enviado" | "confirmar" | "nova";

const VOLTA_KEY = "life-hub:volta";
const INK = "#7a3b73";

function destino(): string {
  const v =
    new URLSearchParams(window.location.search).get("volta") ?? sessionStorage.getItem(VOLTA_KEY);
  return v && v.startsWith("/") && !v.startsWith("//") ? v : "/painel";
}

function GoogleG() {
  return (
    <svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z"
      />
      <path
        fill="#FBBC05"
        d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.8l7.9-6.2z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.1 1.4-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.6 42.6 14.6 48 24 48z"
      />
    </svg>
  );
}

function Field(props: {
  id: string;
  label: string;
  type?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoComplete?: string;
  password?: boolean;
}) {
  const [show, setShow] = useState(false);
  const type = props.password ? (show ? "text" : "password") : (props.type ?? "text");
  return (
    <div className="relative mt-4">
      <label
        htmlFor={props.id}
        className="block text-[13px] font-semibold tracking-wide"
        style={{ color: "#9a5c8f", fontFamily: "Fredoka, system-ui, sans-serif" }}
      >
        {props.label.toUpperCase()}
      </label>
      <input
        id={props.id}
        type={type}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        placeholder={props.placeholder}
        autoComplete={props.autoComplete}
        required
        minLength={props.password ? 6 : undefined}
        className="mt-1 w-full border-0 border-b-2 bg-transparent px-0 py-2 pr-10 text-base outline-none placeholder:text-[#b08aa7] focus:border-[#7a3b73]"
        style={{ borderColor: "#c48bb6", color: "#4a2545" }}
      />
      {props.password && (
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? "Esconder a senha" : "Mostrar a senha"}
          aria-pressed={show}
          className="absolute right-0 bottom-1.5 grid size-9 place-items-center rounded-full hover:bg-white/50"
          style={{ color: "#9a5c8f" }}
        >
          {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
        </button>
      )}
    </div>
  );
}

function Entrar() {
  const navigate = useNavigate();
  const sync = useSyncState();
  const params = new URLSearchParams(typeof window === "undefined" ? "" : window.location.search);
  const [mode, setMode] = useState<Mode>(
    params.get("nova-senha") ? "nova" : params.get("criar") ? "criar" : "entrar",
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inApp = typeof navigator !== "undefined" && navigator.userAgent.includes("LifeHubApp");

  useEffect(() => {
    const v = params.get("volta");
    if (v) sessionStorage.setItem(VOLTA_KEY, v);
    // O link de "Esqueci a senha" chega com a sessão de recuperação: abre a senha nova.
    const { data } = supabaseClient().auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setMode("nova");
    });
    return () => data.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Já entrou (inclusive voltando do Google): segue para onde estava.
  const connected = sync.status !== "off" && sync.status !== "needs-login" && !!sync.email;
  useEffect(() => {
    if (connected && mode !== "nova" && mode !== "confirmar") {
      const to = destino();
      sessionStorage.removeItem(VOLTA_KEY);
      const [path, hash] = to.split("#");
      void navigate(hash ? { to: path ?? "/painel", hash } : { to: path ?? "/painel" });
    }
  }, [connected, mode, navigate]);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não deu certo. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "entrar") void run(() => signIn(email, password));
    else if (mode === "criar")
      void run(async () => {
        const needsConfirm = await signUp(email, password);
        if (name.trim()) await setDisplayName(name.trim());
        if (needsConfirm) setMode("confirmar");
      });
    else if (mode === "esqueci")
      void run(async () => {
        await sendPasswordReset(email);
        setMode("enviado");
      });
    else if (mode === "nova")
      void run(async () => {
        if (password !== again) throw new Error("As duas senhas não são iguais.");
        await changePassword(password);
        setMode("entrar");
        setPassword("");
        setAgain("");
        void navigate({ to: destino() });
      });
  };

  const cat = mode === "criar" ? gatoCriar : gatoEntrar;
  const title: Record<Mode, [string, string]> = {
    entrar: ["Entrar", "Que bom te ver de novo ✦"],
    criar: ["Criar conta", "Planner, hábitos, listas e metas num lugar só"],
    esqueci: ["Esqueci a senha", "Mandamos um link para você criar uma senha nova"],
    enviado: [
      "Confira seu e-mail",
      `Enviamos o link para ${email}. Abra o e-mail e toque no link.`,
    ],
    confirmar: [
      "Confirme seu e-mail",
      `Enviamos um link de confirmação para ${email}. Depois de tocar nele, volte e entre.`,
    ],
    nova: ["Senha nova", "Escolha a senha nova da sua conta"],
  };
  const link = "font-semibold underline underline-offset-2";

  return (
    <>
      <AppearanceProvider />
      <SyncEngine />
      <main
        className="min-h-svh w-full"
        style={{
          background: "#fff6f2",
          fontFamily: "Nunito, system-ui, sans-serif",
          color: "#4a2545",
        }}
      >
        <div className="mx-auto flex min-h-svh w-full max-w-[440px] flex-col">
          <header className="px-6 pt-10 text-center">
            <p
              style={{ fontFamily: "Pacifico, cursive", color: "#b0679e" }}
              className="text-[22px]"
            >
              Boas-vindas ao
            </p>
            <h1
              style={{ fontFamily: "Fredoka, system-ui, sans-serif", color: INK }}
              className="text-[46px] leading-none font-semibold tracking-wide"
            >
              LIFE HUB
            </h1>
          </header>
          <img
            src={cat}
            alt=""
            aria-hidden="true"
            className="relative z-10 mx-auto mt-6 -mb-[3px] w-[62%] max-w-[250px]"
          />
          <section
            className="relative flex-1 overflow-hidden rounded-t-[30px] px-7 pt-6 pb-10"
            style={{ background: "#f1e3ee" }}
            aria-labelledby="entrar-titulo"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-[0.14]"
              style={{ background: `url(${flores}) center/cover no-repeat` }}
            />
            <div className="relative">
              <h2
                id="entrar-titulo"
                className="text-center text-sm font-semibold tracking-[0.2em]"
                style={{ fontFamily: "Fredoka, system-ui, sans-serif", color: INK }}
              >
                {title[mode][0].toUpperCase()}
              </h2>
              <p className="mt-2 mb-5 text-center text-sm" style={{ color: "#8c5d85" }}>
                {title[mode][1]}
              </p>

              {(mode === "entrar" || mode === "criar") && !inApp && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void run(signInWithGoogle)}
                    className="flex w-full items-center gap-3 rounded-2xl bg-white px-4 py-3 text-[15px] font-semibold shadow-[0_2px_6px_#7a3b7322] disabled:opacity-60"
                    style={{ fontFamily: "Fredoka, system-ui, sans-serif", color: "#5a3d57" }}
                  >
                    <GoogleG /> {mode === "criar" ? "Criar com o Google" : "Entrar com o Google"}
                  </button>
                  <div
                    className="my-4 flex items-center gap-3 text-xs"
                    style={{ color: "#8c5d85" }}
                  >
                    <span className="h-px flex-1" style={{ background: "#d7bcd0" }} /> ou com e-mail
                    <span className="h-px flex-1" style={{ background: "#d7bcd0" }} />
                  </div>
                </>
              )}

              {mode !== "enviado" && mode !== "confirmar" && (
                <form onSubmit={submit} noValidate={false}>
                  {mode === "criar" && (
                    <Field
                      id="entrar-nome"
                      label="Seu nome"
                      value={name}
                      onChange={setName}
                      placeholder="Nome que aparece no app"
                      autoComplete="nickname"
                    />
                  )}
                  {mode !== "nova" && (
                    <Field
                      id="entrar-email"
                      label="E-mail"
                      type="email"
                      value={email}
                      onChange={setEmail}
                      placeholder="seu@email.com"
                      autoComplete="email"
                    />
                  )}
                  {mode !== "esqueci" && (
                    <Field
                      id="entrar-senha"
                      label={mode === "nova" ? "Senha nova" : "Senha"}
                      value={password}
                      onChange={setPassword}
                      placeholder={mode === "entrar" ? "••••••••" : "pelo menos 6 caracteres"}
                      autoComplete={mode === "entrar" ? "current-password" : "new-password"}
                      password
                    />
                  )}
                  {mode === "nova" && (
                    <Field
                      id="entrar-senha-2"
                      label="Repita a senha nova"
                      value={again}
                      onChange={setAgain}
                      autoComplete="new-password"
                      password
                    />
                  )}
                  {mode === "entrar" && (
                    <p className="mt-2 text-right text-sm">
                      <button
                        type="button"
                        className={link}
                        style={{ color: INK }}
                        onClick={() => {
                          setMode("esqueci");
                          setError(null);
                        }}
                      >
                        Esqueci a senha
                      </button>
                    </p>
                  )}
                  {error && (
                    <p
                      role="alert"
                      className="mt-4 rounded-xl bg-white/70 px-3 py-2 text-sm"
                      style={{ color: "#a0283e" }}
                    >
                      {error}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={busy}
                    className="mx-auto mt-6 block w-[85%] rounded-full py-3.5 text-base font-semibold shadow-[0_4px_12px_#7a3b7355] disabled:opacity-60"
                    style={{
                      background: INK,
                      color: "#fff6f2",
                      fontFamily: "Fredoka, system-ui, sans-serif",
                    }}
                  >
                    {busy
                      ? "Um instante…"
                      : {
                          entrar: "Entrar no Life Hub",
                          criar: "Criar minha conta",
                          esqueci: "Mandar o link",
                          nova: "Salvar senha nova",
                          enviado: "",
                          confirmar: "",
                        }[mode]}
                  </button>
                </form>
              )}

              <p className="mt-5 text-center text-sm" style={{ color: "#6d4a68" }}>
                {mode === "entrar" ? (
                  <>
                    Ainda não tem conta?{" "}
                    <button
                      type="button"
                      className={link}
                      style={{ color: INK }}
                      onClick={() => {
                        setMode("criar");
                        setError(null);
                      }}
                    >
                      Criar conta
                    </button>
                  </>
                ) : mode === "nova" ? null : (
                  <>
                    {mode === "criar" ? "Já tem conta? " : ""}
                    <button
                      type="button"
                      className={link}
                      style={{ color: INK }}
                      onClick={() => {
                        setMode("entrar");
                        setError(null);
                      }}
                    >
                      {mode === "criar" ? "Entrar" : "Voltar para entrar"}
                    </button>
                  </>
                )}
              </p>
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
