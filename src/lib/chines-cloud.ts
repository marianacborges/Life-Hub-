import { queryOptions } from "@tanstack/react-query";
import { useEffect } from "react";
import { connectedUserId, supabaseClient } from "./cloud-sync";
import { queryClient } from "./query-client";
import { parseResumo, type Resumo } from "./chines";

/**
 * Leitura do resumo do estudo de chinês (tabelas `chines_ligacao` e `chines_resumo`).
 * O Life Hub só lê: o envio é feito pelo estudo-chines.html com o código de ligação.
 * O último resumo fica guardado no aparelho para aparecer sem internet.
 */

export type ChinesEstado =
  | { estado: "sem-conta" }
  | { estado: "sem-ligacao" }
  | { estado: "sem-resumo"; ligadoEm: string }
  | { estado: "ok"; resumo: Resumo; recebidoEm: string; offline?: boolean }
  | { estado: "erro"; mensagem: string };

const CACHE = "life-hub:chines-resumo";
const KEY = ["chines"] as const;

interface Cache {
  user: string;
  resumo: unknown;
  recebidoEm: string;
}

function readCache(user: string): Cache | null {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE) ?? "null") as Cache | null;
    return c && c.user === user ? c : null;
  } catch {
    return null;
  }
}

async function load(): Promise<ChinesEstado> {
  const user = connectedUserId();
  if (!user) return { estado: "sem-conta" };
  const sb = supabaseClient();
  const fromCache = (): ChinesEstado | null => {
    const c = readCache(user);
    const r = c && parseResumo(c.resumo);
    return r ? { estado: "ok", resumo: r, recebidoEm: c.recebidoEm, offline: true } : null;
  };
  try {
    const [lig, res] = await Promise.all([
      sb.from("chines_ligacao").select("criado_em").eq("user_id", user).maybeSingle(),
      sb.from("chines_resumo").select("resumo, recebido_em").eq("user_id", user).maybeSingle(),
    ]);
    if (lig.error) throw lig.error;
    if (res.error) throw res.error;
    if (!lig.data) {
      localStorage.removeItem(CACHE);
      return { estado: "sem-ligacao" };
    }
    const row = res.data as { resumo: unknown; recebido_em: string } | null;
    const resumo = row ? parseResumo(row.resumo) : null;
    if (!row || !resumo)
      return { estado: "sem-resumo", ligadoEm: (lig.data as { criado_em: string }).criado_em };
    localStorage.setItem(
      CACHE,
      JSON.stringify({ user, resumo: row.resumo, recebidoEm: row.recebido_em } satisfies Cache),
    );
    return { estado: "ok", resumo, recebidoEm: row.recebido_em };
  } catch (e) {
    return (
      fromCache() ?? {
        estado: "erro",
        mensagem: e instanceof Error ? e.message : "Não foi possível ler o resumo.",
      }
    );
  }
}

export function chinesQueryOptions() {
  return queryOptions({ queryKey: KEY, queryFn: load, staleTime: 30_000 });
}

const refresh = () => queryClient.invalidateQueries({ queryKey: KEY });

/** Atualiza sozinho quando chega um resumo novo (Realtime) ou quando a internet volta. */
export function useChinesAoVivo(conta: string | null) {
  useEffect(() => {
    const user = conta ? connectedUserId() : null;
    window.addEventListener("online", refresh);
    if (!user) return () => window.removeEventListener("online", refresh);
    const sb = supabaseClient();
    const ch = sb
      .channel(`chines-${user}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chines_resumo", filter: `user_id=eq.${user}` },
        () => void refresh(),
      )
      .subscribe();
    return () => {
      window.removeEventListener("online", refresh);
      void sb.removeChannel(ch);
    };
  }, [conta]);
}

/** Gera um código novo (o antigo deixa de valer). O código aparece só agora. */
export async function gerarCodigoChines(): Promise<string> {
  const { data, error } = await supabaseClient().rpc("gerar_codigo_chines");
  if (error) throw new Error("Não foi possível gerar o código. Confira se a conta está conectada.");
  await refresh();
  return data as string;
}

/** Desliga: apaga a ligação e o resumo. */
export async function desligarChines(): Promise<void> {
  const { error } = await supabaseClient().rpc("desligar_chines");
  if (error) throw new Error("Não foi possível desligar agora.");
  localStorage.removeItem(CACHE);
  await refresh();
}

export const ENVIO_URL = (base: string) => `${base}/rest/v1/rpc/enviar_resumo_estudo`;
