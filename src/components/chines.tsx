import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { BookOpen, Check, Copy, ExternalLink, RefreshCw, Unlink, WifiOff } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { todayISO } from "@/lib/dates";
import { useSyncState } from "@/lib/cloud-sync";
import {
  ESTUDO_URL,
  atualizadoEm,
  palavraDoDia,
  tituloProximo,
  vistaDoDia,
  type Resumo,
} from "@/lib/chines";
import {
  chinesQueryOptions,
  desligarChines,
  gerarCodigoChines,
  useChinesAoVivo,
  type ChinesEstado,
} from "@/lib/chines-cloud";
import { queryClient } from "@/lib/query-client";

const ZH = { lang: "zh-CN" } as const;

/** Lê o estado e se atualiza quando a conta muda ou chega um resumo novo. */
export function useChines() {
  const sync = useSyncState();
  useChinesAoVivo(sync.status === "ok" || sync.status === "syncing" ? sync.email : null);
  useEffect(() => {
    void queryClient.invalidateQueries({ queryKey: ["chines"] });
  }, [sync.status, sync.email]);
  return useQuery(chinesQueryOptions());
}

function Card({
  title,
  children,
  className = "",
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section aria-label={title} className={`panel rounded-[1.5rem] p-5 ${className}`}>
      <h2 className="font-display text-lg">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function LinkEstudo({ children }: { children: React.ReactNode }) {
  return (
    <a href={ESTUDO_URL} className="text-link underline">
      {children}
    </a>
  );
}

/* ------------------------------ estados sem resumo ------------------------------ */

function Aviso({ estado }: { estado: Exclude<ChinesEstado, { estado: "ok" }> }) {
  if (estado.estado === "sem-conta")
    return (
      <Card title="Entre na sua conta">
        <p className="text-sm text-muted-foreground">
          O resumo do estudo chega pela sua conta do Life Hub. Entre em{" "}
          <Link to="/configuracoes" hash="sincronizacao" className="text-link underline">
            Configurações → Conta e sincronização
          </Link>{" "}
          e volte aqui.
        </p>
      </Card>
    );
  if (estado.estado === "sem-ligacao")
    return (
      <Card title="Ligue o seu app de estudo">
        <ol className="ml-5 list-decimal space-y-1.5 text-sm">
          <li>
            Em{" "}
            <Link to="/configuracoes" hash="chines" className="text-link underline">
              Configurações → Estudo de mandarim
            </Link>
            , toque em <b>Gerar código</b> e copie.
          </li>
          <li>
            <LinkEstudo>Abra o app de estudo</LinkEstudo>, vá em Ajustes e cole o código em{" "}
            <b>Life Hub</b>.
          </li>
          <li>Estude normalmente: o resumo aparece aqui sozinho, também no celular.</li>
        </ol>
      </Card>
    );
  if (estado.estado === "sem-resumo")
    return (
      <Card title="Ligado, esperando o primeiro resumo">
        <p className="text-sm text-muted-foreground">
          <LinkEstudo>Abra o app de estudo</LinkEstudo> e faça qualquer mudança. O resumo aparece
          aqui em seguida.
        </p>
      </Card>
    );
  return (
    <Card title="Não foi possível ler o resumo agora">
      <p className="text-sm text-muted-foreground">Confira a internet e tente de novo.</p>
      <Button
        size="sm"
        variant="outline"
        className="mt-3"
        onClick={() => void queryClient.invalidateQueries({ queryKey: ["chines"] })}
      >
        <RefreshCw className="size-4" /> Tentar de novo
      </Button>
    </Card>
  );
}

/* ------------------------------ página ------------------------------ */

export function ChinesConteudo() {
  const { data, isLoading } = useChines();
  if (isLoading || !data) return <p className="mt-6 text-sm text-muted-foreground">Carregando…</p>;
  if (data.estado !== "ok")
    return (
      <div className="mt-6">
        <Aviso estado={data} />
      </div>
    );
  return <ChinesDia resumo={data.resumo} recebidoEm={data.recebidoEm} offline={!!data.offline} />;
}

function ChinesDia({
  resumo: r,
  offline,
}: {
  resumo: Resumo;
  recebidoEm: string;
  offline: boolean;
}) {
  const hoje = todayISO();
  const v = vistaDoDia(r, hoje);
  const p = r.proximo;
  const t = tituloProximo(p);

  return (
    <div className="mt-6 space-y-4">
      <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        {atualizadoEm(r.enviadoEm)}
        {offline && (
          <span className="inline-flex items-center gap-1">
            · <WifiOff className="size-3.5" aria-hidden /> sem internet, mostrando o último resumo
          </span>
        )}
      </p>

      {/* 1. Próximo passo */}
      <section aria-label="Próximo passo" className="panel rounded-[1.75rem] p-6">
        <p className="text-sm text-muted-foreground">Próximo passo</p>
        {t.zh && (
          <p {...ZH} className="mt-1 text-5xl leading-tight font-semibold sm:text-6xl">
            {t.zh}
          </p>
        )}
        {p?.tipo === "passo" || p?.tipo === "fim" ? (
          <>
            {p.licao?.pinyin && <p className="mt-1 text-lg">{p.licao.pinyin}</p>}
            {p.licao?.traducao && <p className="text-muted-foreground">{p.licao.traducao}</p>}
          </>
        ) : null}
        <p className="mt-3 font-semibold text-link">{t.linha}</p>
        {p?.tipo === "passo" && p.passo?.descricao && (
          <p className="mt-1 text-sm">{p.passo.descricao}</p>
        )}
        {p?.tipo === "passo" && p.passo?.total ? (
          <div className="mt-3 flex gap-1" aria-hidden>
            {Array.from({ length: p.passo.total }, (_, i) => (
              <span
                key={i}
                className={`h-1.5 flex-1 rounded-full ${i + 1 < (p.passo?.numero ?? 0) ? "bg-link" : i + 1 === p.passo?.numero ? "bg-primary" : "bg-muted"}`}
              />
            ))}
          </div>
        ) : null}
        <p className="mt-4 text-xs text-muted-foreground">
          Para marcar o passo, <LinkEstudo>abra o app de estudo</LinkEstudo>.
        </p>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        {/* 2. O que usar hoje */}
        <Card title="O que usar hoje">
          {!r.usar.livro && r.usar.links.length === 0 ? (
            <p className="text-sm text-muted-foreground">Este passo não usa livro.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {r.usar.livro && (
                <li className="flex gap-2">
                  <BookOpen className="mt-0.5 size-4 shrink-0 text-link" aria-hidden />
                  <span>
                    <b>{r.usar.livro.tipo === "caderno" ? "Caderno" : "Livro"}</b>
                    {r.usar.livro.arquivo && <> · {r.usar.livro.arquivo}</>}
                    {r.usar.livro.paginaPdf !== null && (
                      <> · página {r.usar.livro.paginaPdf} do PDF</>
                    )}
                    {r.usar.livro.paginaImpressa !== null && (
                      <> (página {r.usar.livro.paginaImpressa} impressa)</>
                    )}
                  </span>
                </li>
              )}
              {r.usar.links.map((l) => (
                <li key={l.url}>
                  <a
                    href={l.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-link underline"
                  >
                    <ExternalLink className="size-4" aria-hidden /> {l.nome}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* 3. Flashcards */}
        <Card title="Flashcards">
          <div className="flex gap-6">
            <p>
              <span className="font-display block text-3xl font-semibold">{v.revisarHoje}</span>
              <span className="text-sm text-muted-foreground">para revisar</span>
            </p>
            <p>
              <span className="font-display block text-3xl font-semibold">{v.novasHoje}</span>
              <span className="text-sm text-muted-foreground">novas</span>
            </p>
          </div>
        </Card>

        {/* 4. Hábito */}
        {r.habito.itens.length > 0 && (
          <Card title={`Hábito de ${r.habito.minutos ?? 15} minutos`}>
            <ul className="space-y-2 text-sm">
              {v.habito.map((h) => (
                <li key={h.nome} className="flex items-center gap-2">
                  <span
                    className={`grid size-5 shrink-0 place-items-center rounded-md border ${h.feito ? "border-transparent bg-link text-background" : "border-input"}`}
                    aria-hidden
                  >
                    {h.feito && <Check className="size-3.5" />}
                  </span>
                  <span className={h.feito ? "text-muted-foreground line-through" : ""}>
                    {h.nome}
                  </span>
                  <span className="sr-only">{h.feito ? "(feito)" : "(ainda não)"}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {/* 5. Palavras */}
        {r.palavras.length > 0 && (
          <Card title="Palavras da lição">
            <ul className="grid grid-cols-[auto_auto_1fr] items-baseline gap-x-4 gap-y-1.5">
              {r.palavras.map((w, i) => (
                <li key={i} className="contents">
                  <span {...ZH} className="text-2xl">
                    {w.zh}
                  </span>
                  <span className="text-sm">{w.pinyin}</span>
                  <span className="text-sm text-muted-foreground">{w.pt}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {/* 6. Feito hoje e imersão */}
        {v.feitoHoje.length > 0 && (
          <Card title="Feito hoje">
            <ul className="space-y-1.5 text-sm">
              {v.feitoHoje.map((f, i) => (
                <li key={i}>
                  ✓ <span {...ZH}>{f.licao}</span>
                  {f.passo !== null && <> · passo {f.passo}</>}
                  {f.nome && <> · {f.nome}</>}
                </li>
              ))}
            </ul>
          </Card>
        )}
        {r.imersao.length > 0 && (
          <Card title="Em imersão">
            <ul className="space-y-1.5 text-sm">
              {r.imersao.map((m, i) => (
                <li key={i}>
                  <span lang={/[\u3400-\u9fff]/.test(m.titulo) ? "zh-CN" : "en"}>{m.titulo}</span>
                  {m.tipo && <span className="text-muted-foreground"> · {m.tipo}</span>}
                  {m.minutos !== null && (
                    <span className="text-muted-foreground"> · {m.minutos} min</span>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        )}

        {/* 7. Progresso */}
        <Card title="Progresso" className="md:col-span-2">
          <div className="grid gap-3 sm:grid-cols-2">
            {r.progresso.niveis.map((n, i) => (
              <div key={i}>
                <p className="flex justify-between text-sm">
                  <span>HSK {n.nivel ?? "?"}</span>
                  <span className="text-muted-foreground">
                    {n.feitas} de {n.total} lições
                  </span>
                </p>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-link"
                    style={{ width: `${Math.min(100, (n.feitas / n.total) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
            {r.progresso.palavrasTotal ? (
              <p className="text-sm">
                <b>{r.progresso.palavrasDominadas ?? 0}</b> de {r.progresso.palavrasTotal} palavras
                dominadas
              </p>
            ) : null}
            {r.progresso.diasComEstudo !== null && (
              <p className="text-sm">
                <b>{r.progresso.diasComEstudo}</b>{" "}
                {r.progresso.diasComEstudo === 1 ? "dia" : "dias"} com estudo
              </p>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

/* ------------------------------ Painel e Mini Painel ------------------------------ */

/** Cartão pequeno com o próximo passo. Só aparece quando há resumo. */
export function ChinesCard({ mini = false }: { mini?: boolean }) {
  const { data } = useChines();
  if (data?.estado !== "ok") {
    if (!mini) return null;
    return (
      <section
        aria-label="Mandarim"
        className="panel rounded-[1.5rem] p-4 text-sm text-muted-foreground"
      >
        Mandarim: ligue o app de estudo em Configurações → Estudo de mandarim.
      </section>
    );
  }
  const r = data.resumo;
  const hoje = todayISO();
  const t = tituloProximo(r.proximo);
  const v = vistaDoDia(r, hoje);
  const w = palavraDoDia(r, hoje);
  const passo = r.proximo?.passo;
  const detalhe = [
    r.proximo?.licao?.titulo ? null : t.linha,
    passo?.numero && passo.total ? `Passo ${passo.numero} de ${passo.total}` : null,
    `${v.revisarHoje} revisar`,
    `${v.novasHoje} novas`,
  ].filter(Boolean);
  return (
    <section
      aria-label="Mandarim"
      className={`panel flex items-center gap-4 rounded-[1.5rem] ${mini ? "p-3" : "p-4 sm:p-5"}`}
    >
      <span
        {...ZH}
        className={`grid shrink-0 place-items-center rounded-2xl bg-primary/25 font-semibold ${mini ? "size-16 text-3xl" : "size-20 text-4xl sm:size-24 sm:text-5xl"}`}
        aria-hidden={!w}
      >
        {w ? w.zh : t.zh.slice(0, 2) || "中"}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-lg">
            {w ? (
              <>
                <span className="whitespace-nowrap">Mandarim ·</span>{" "}
                <span className="whitespace-nowrap">palavra do dia</span>
              </>
            ) : (
              "Mandarim"
            )}
          </h2>
          <Link to="/chines" className="shrink-0 text-sm text-link hover:underline">
            Ver estudo ›
          </Link>
        </div>
        {w && (
          <p className="mt-0.5">
            {w.pinyin}
            {w.pt && <> — {w.pt}</>}
          </p>
        )}
        <p className="mt-1 text-sm text-muted-foreground">
          {r.proximo?.licao?.titulo && (
            <>
              Lição <span {...ZH}>{r.proximo.licao.titulo}</span> ·{" "}
            </>
          )}
          {detalhe.join(" · ")}
        </p>
      </div>
    </section>
  );
}

/* ------------------------------ Configurações ------------------------------ */

export function ChinesSettings() {
  const { data } = useChines();
  const [codigo, setCodigo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ligado = data && (data.estado === "ok" || data.estado === "sem-resumo");

  async function gerar() {
    if (
      ligado &&
      !window.confirm(
        "Gerar outro código? O código antigo para de valer e você precisa colar o novo no app de estudo.",
      )
    )
      return;
    setBusy(true);
    try {
      setCodigo(await gerarCodigoChines());
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível gerar o código.");
    } finally {
      setBusy(false);
    }
  }
  async function desligar() {
    if (!window.confirm("Desligar o estudo de mandarim? O resumo guardado será apagado.")) return;
    setBusy(true);
    try {
      await desligarChines();
      setCodigo(null);
      toast.success("Estudo de mandarim desligado.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível desligar.");
    } finally {
      setBusy(false);
    }
  }

  if (!data) return <p className="text-sm text-muted-foreground">Carregando…</p>;
  if (data.estado === "sem-conta")
    return (
      <p className="text-sm text-muted-foreground">
        Entre na sua conta em{" "}
        <Link to="/configuracoes" hash="sincronizacao" className="text-link underline">
          Conta e sincronização
        </Link>{" "}
        para ligar o app de estudo.
      </p>
    );

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        O app de estudo envia um resumo para a sua conta e a página Mandarim mostra. O código só
        permite enviar o resumo, nunca ler nada.
      </p>
      <p className="text-sm">
        {data.estado === "ok" ? (
          <>
            Ligado. Último envio: {atualizadoEm(data.resumo.enviadoEm).replace("Atualizado ", "")}.
          </>
        ) : data.estado === "sem-resumo" ? (
          <>Ligado, esperando o primeiro envio.</>
        ) : data.estado === "erro" ? (
          <>Não foi possível conferir a ligação agora.</>
        ) : (
          <>Ainda não ligado.</>
        )}
      </p>

      {codigo && (
        <div className="rounded-2xl border border-primary/50 bg-primary/10 p-4">
          <p className="text-sm font-semibold">Seu código (aparece só agora):</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <code className="rounded-md bg-background px-2 py-1 text-sm break-all select-all">
              {codigo}
            </code>
            <Button
              size="sm"
              onClick={() =>
                void navigator.clipboard.writeText(codigo).then(
                  () => toast.success("Código copiado."),
                  () => toast.error("Não deu para copiar. Selecione e copie à mão."),
                )
              }
            >
              <Copy className="size-4" /> Copiar
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            <LinkEstudo>Abra o app de estudo</LinkEstudo>, vá em Ajustes e cole em <b>Life Hub</b>.
          </p>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void gerar()} disabled={busy}>
          <RefreshCw className="size-4" /> {ligado ? "Gerar outro código" : "Gerar código"}
        </Button>
        {ligado && (
          <Button variant="outline" onClick={() => void desligar()} disabled={busy}>
            <Unlink className="size-4" /> Desligar
          </Button>
        )}
      </div>
    </div>
  );
}
