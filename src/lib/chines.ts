/**
 * Estudo de chinês: o app local `estudo-chines.html` envia um resumo para o Supabase
 * (função `enviar_resumo_estudo`) e o Life Hub só lê. Aqui ficam as regras puras:
 * limpar o resumo (ignorar o que não conhece, não quebrar se faltar algo, só links https)
 * e montar a vista do dia, inclusive quando o resumo é de outro dia.
 */

export interface Licao {
  id: string;
  nivel: number | null;
  numero: number | null;
  titulo: string;
  pinyin: string;
  traducao: string;
}
export interface Passo {
  numero: number | null;
  total: number | null;
  nome: string;
  descricao: string;
}
export type TipoProximo = "passo" | "pinyin" | "prova" | "fim";
export interface Proximo {
  tipo: TipoProximo;
  licao: Licao | null;
  passo: Passo | null;
  prova: { nivel: number | null; numero: number | null } | null;
}
export interface Livro {
  tipo: "livro" | "caderno" | string;
  arquivo: string;
  paginaPdf: number | null;
  paginaImpressa: number | null;
}
export interface LinkEstudo {
  nome: string;
  url: string;
}
export interface Palavra {
  zh: string;
  pinyin: string;
  pt: string;
}
export interface Resumo {
  versao: number;
  enviadoEm: string;
  dia: string | null;
  proximo: Proximo | null;
  usar: { livro: Livro | null; links: LinkEstudo[] };
  palavras: Palavra[];
  flashcards: {
    revisoes: Record<string, number>;
    novasPorDia: number | null;
    novasHoje: number | null;
    novasEsperando: number | null;
  };
  habito: { minutos: number | null; itens: { nome: string; feito: boolean }[] };
  feitoHoje: { licao: string; passo: number | null; nome: string }[];
  imersao: { titulo: string; tipo: string; minutos: number | null }[];
  progresso: {
    inicio: string | null;
    diasComEstudo: number | null;
    niveis: { nivel: number | null; feitas: number; total: number }[];
    palavrasDominadas: number | null;
    palavrasTotal: number | null;
  };
}

/* ------------------------------ limpeza ------------------------------ */

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null;
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown, max = 300): string => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Só aceita endereços https:// bem formados. */
export function safeUrl(v: unknown): string | null {
  if (typeof v !== "string") return null;
  try {
    const u = new URL(v);
    return u.protocol === "https:" ? u.href : null;
  } catch {
    return null;
  }
}

function licao(v: unknown): Licao | null {
  const o = obj(v);
  if (!o) return null;
  return {
    id: str(o["id"], 60),
    nivel: num(o["nivel"]),
    numero: num(o["numero"]),
    titulo: str(o["titulo"], 120),
    pinyin: str(o["pinyin"], 200),
    traducao: str(o["traducao"], 200),
  };
}

function proximo(v: unknown): Proximo | null {
  const o = obj(v);
  if (!o) return null;
  const tipo = o["tipo"];
  if (tipo !== "passo" && tipo !== "pinyin" && tipo !== "prova" && tipo !== "fim") return null;
  const p = obj(o["passo"]);
  const pr = obj(o["prova"]);
  return {
    tipo,
    licao: licao(o["licao"]),
    passo: p
      ? {
          numero: num(p["numero"]),
          total: num(p["total"]),
          nome: str(p["nome"], 120),
          descricao: str(p["descricao"], 500),
        }
      : null,
    prova: pr ? { nivel: num(pr["nivel"]), numero: num(pr["numero"]) } : null,
  };
}

/** Transforma o JSON recebido num resumo seguro. Devolve null se não for um resumo. */
export function parseResumo(raw: unknown): Resumo | null {
  const o = obj(raw);
  if (!o || num(o["versao"]) === null || typeof o["enviadoEm"] !== "string") return null;
  if (Number.isNaN(Date.parse(o["enviadoEm"]))) return null;
  const usar = obj(o["usar"]) ?? {};
  const livroO = obj(usar["livro"]);
  const fc = obj(o["flashcards"]) ?? {};
  const revisoes: Record<string, number> = {};
  for (const [k, v] of Object.entries(obj(fc["revisoes"]) ?? {}))
    if (ISO_DAY.test(k) && typeof v === "number" && v > 0) revisoes[k] = v;
  const hab = obj(o["habito"]) ?? {};
  const prog = obj(o["progresso"]) ?? {};
  const dia = typeof o["dia"] === "string" && ISO_DAY.test(o["dia"]) ? o["dia"] : null;

  return {
    versao: num(o["versao"])!,
    enviadoEm: o["enviadoEm"],
    dia,
    proximo: proximo(o["proximo"]),
    usar: {
      livro: livroO
        ? {
            tipo: str(livroO["tipo"], 20) || "livro",
            arquivo: str(livroO["arquivo"], 200),
            paginaPdf: num(livroO["paginaPdf"]),
            paginaImpressa: num(livroO["paginaImpressa"]),
          }
        : null,
      links: arr(usar["links"])
        .map((l) => {
          const lo = obj(l);
          const url = safeUrl(lo?.["url"]);
          return url ? { nome: str(lo?.["nome"], 120) || url, url } : null;
        })
        .filter((l): l is LinkEstudo => l !== null)
        .slice(0, 20),
    },
    palavras: arr(o["palavras"])
      .map((p) => {
        const po = obj(p);
        return po
          ? { zh: str(po["zh"], 40), pinyin: str(po["pinyin"], 80), pt: str(po["pt"], 120) }
          : null;
      })
      .filter((p): p is Palavra => !!p && !!p.zh)
      .slice(0, 100),
    flashcards: {
      revisoes,
      novasPorDia: num(fc["novasPorDia"]),
      novasHoje: num(fc["novasHoje"]),
      novasEsperando: num(fc["novasEsperando"]),
    },
    habito: {
      minutos: num(hab["minutos"]),
      itens: arr(hab["itens"])
        .map((i) => {
          const io = obj(i);
          return io ? { nome: str(io["nome"], 120), feito: io["feito"] === true } : null;
        })
        .filter((i): i is { nome: string; feito: boolean } => !!i && !!i.nome)
        .slice(0, 10),
    },
    feitoHoje: arr(o["feitoHoje"])
      .map((f) => {
        const fo = obj(f);
        return fo
          ? { licao: str(fo["licao"], 120), passo: num(fo["passo"]), nome: str(fo["nome"], 120) }
          : null;
      })
      .filter((f): f is Resumo["feitoHoje"][number] => !!f)
      .slice(0, 30),
    imersao: arr(o["imersao"])
      .map((i) => {
        const io = obj(i);
        return io
          ? {
              titulo: str(io["titulo"], 160),
              tipo: str(io["tipo"], 40),
              minutos: num(io["minutos"]),
            }
          : null;
      })
      .filter((i): i is Resumo["imersao"][number] => !!i && !!i.titulo)
      .slice(0, 20),
    progresso: {
      inicio:
        typeof prog["inicio"] === "string" && ISO_DAY.test(prog["inicio"]) ? prog["inicio"] : null,
      diasComEstudo: num(prog["diasComEstudo"]),
      niveis: arr(prog["niveis"])
        .map((n) => {
          const no = obj(n);
          const total = num(no?.["total"]);
          return no && total
            ? { nivel: num(no["nivel"]), feitas: num(no["feitas"]) ?? 0, total }
            : null;
        })
        .filter((n): n is Resumo["progresso"]["niveis"][number] => !!n)
        .slice(0, 12),
      palavrasDominadas: num(prog["palavrasDominadas"]),
      palavrasTotal: num(prog["palavrasTotal"]),
    },
  };
}

/* ------------------------------ vista do dia ------------------------------ */

export interface VistaDia {
  /** O resumo é de hoje (o app de estudo já foi aberto hoje). */
  deHoje: boolean;
  revisarHoje: number;
  novasHoje: number;
  habito: { nome: string; feito: boolean }[];
  feitoHoje: Resumo["feitoHoje"];
}

export function vistaDoDia(r: Resumo, hoje: string): VistaDia {
  const deHoje = r.dia === hoje;
  const revisarHoje = Object.entries(r.flashcards.revisoes)
    .filter(([d]) => d <= hoje)
    .reduce((n, [, v]) => n + v, 0);
  const { novasHoje, novasPorDia, novasEsperando } = r.flashcards;
  const novas = deHoje
    ? (novasHoje ?? 0)
    : Math.min(novasPorDia ?? 0, novasEsperando ?? novasPorDia ?? 0);
  return {
    deHoje,
    revisarHoje,
    novasHoje: Math.max(0, novas),
    habito: r.habito.itens.map((i) => ({ nome: i.nome, feito: deHoje && i.feito })),
    feitoHoje: deHoje ? r.feitoHoje : [],
  };
}

const pad = (n: number) => String(n).padStart(2, "0");
const localDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** O app de estudo é uma página do mesmo site, fora das rotas do Life Hub (public/estudo-chines.html). */
export const ESTUDO_URL = `${import.meta.env.BASE_URL}estudo-chines.html`;

/** "Atualizado hoje, 09:15", "Atualizado ontem, 22:10" ou "Atualizado em 20/12, 08:00". */
export function atualizadoEm(enviadoEm: string, agora = new Date()): string {
  const d = new Date(enviadoEm);
  if (Number.isNaN(d.getTime())) return "";
  const hora = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const ontem = new Date(agora);
  ontem.setDate(ontem.getDate() - 1);
  if (localDay(d) === localDay(agora)) return `Atualizado hoje, ${hora}`;
  if (localDay(d) === localDay(ontem)) return `Atualizado ontem, ${hora}`;
  return `Atualizado em ${pad(d.getDate())}/${pad(d.getMonth() + 1)}, ${hora}`;
}

/** Título curto do próximo passo (para o cartão do Painel e o Mini Painel). */
export function tituloProximo(p: Proximo | null): { zh: string; linha: string } {
  if (!p) return { zh: "", linha: "Abra o app de estudo" };
  if (p.tipo === "pinyin") return { zh: "拼音", linha: "Preparação: pinyin antes da lição 1" };
  if (p.tipo === "prova")
    return {
      zh: "考试",
      linha: `Prova simulada${p.prova?.nivel ? ` · HSK ${p.prova.nivel}` : ""}${p.prova?.numero ? ` · nº ${p.prova.numero}` : ""}`,
    };
  if (p.tipo === "fim")
    return {
      zh: p.licao?.titulo ?? "",
      linha: `Nível${p.licao?.nivel ? ` HSK ${p.licao.nivel}` : ""} concluído — escolha o próximo no app de estudo`,
    };
  const passo = p.passo;
  return {
    zh: p.licao?.titulo ?? "",
    linha: [
      p.licao?.nivel ? `HSK ${p.licao.nivel}` : "",
      p.licao?.numero ? `Lição ${p.licao.numero}` : "",
      passo?.numero && passo.total ? `Passo ${passo.numero} de ${passo.total}` : "",
      passo?.nome ?? "",
    ]
      .filter(Boolean)
      .join(" · "),
  };
}

/** Uma palavra da lição para o Painel: fica a mesma o dia todo e muda de um dia para o outro. */
export function palavraDoDia(r: Resumo, hoje: string): Palavra | null {
  if (r.palavras.length === 0) return null;
  let h = 0;
  for (const c of hoje) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return r.palavras[h % r.palavras.length] ?? null;
}
