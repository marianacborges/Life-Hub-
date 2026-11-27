import { createServerFn } from "@tanstack/react-start";
import Anthropic from "@anthropic-ai/sdk";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const SYSTEM_PROMPT =
  "Você é uma coach gentil e prática, falando português do Brasil. Com base na reflexão da pessoa e nas metas e hábitos dela (até 31/12), sugira de 3 a 5 próximos passos concretos, pequenos e realizáveis nesta semana. Cite as metas/hábitos pelo nome quando fizer sentido. Comece com uma frase curta de acolhimento. Use lista numerada, sem títulos, texto curto.";

interface CoachInput {
  reflection: string;
  goals: {
    title: string;
    area: string;
    status: string;
    due_date: string | null;
    done: number;
    total: number;
    pending: string[];
  }[];
  habits: { name: string; streak: number; done_today: boolean }[];
}

export const suggestNextSteps = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: CoachInput) => {
    const reflection = String(input.reflection ?? "")
      .trim()
      .slice(0, 4000);
    if (!reflection) throw new Error("Escreva sua reflexão primeiro.");
    return {
      reflection,
      goals: (input.goals ?? []).slice(0, 40),
      habits: (input.habits ?? []).slice(0, 40),
    };
  })
  .handler(async ({ data }): Promise<{ text: string } | { error: string }> => {
    const context = JSON.stringify({ metas: data.goals, habitos: data.habits });
    if (!process.env["ANTHROPIC_API_KEY"]) {
      console.error("[coach] ANTHROPIC_API_KEY não definida.");
      return { error: "O coach de IA ainda não foi configurado." };
    }
    try {
      // Lê ANTHROPIC_API_KEY do ambiente do servidor; a chave nunca vai para o navegador.
      const client = new Anthropic();
      const res = await client.beta.messages.create({
        model: "claude-opus-5-5",
        max_tokens: 2000,
        output_config: { effort: "low" },
        // Se um filtro de segurança recusar o pedido, o servidor tenta outro modelo automaticamente.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: `Reflexão: ${data.reflection}\n\nDados: ${context}` }],
      });
      if (res.stop_reason === "refusal")
        return {
          error: "Não consegui gerar sugestões para esse texto. Tente escrever de outro jeito.",
        };
      const text = res.content
        .map((c) => (c.type === "text" ? c.text : ""))
        .join("")
        .trim();
      return text ? { text } : { error: "Não consegui gerar sugestões agora. Tente de novo." };
    } catch (e) {
      console.error(e);
      if (e instanceof Anthropic.RateLimitError)
        return { error: "Muitos pedidos seguidos. Espere um pouco e tente de novo." };
      if (
        e instanceof Anthropic.AuthenticationError ||
        e instanceof Anthropic.PermissionDeniedError
      )
        return { error: "A chave da IA é inválida. Confira a configuração do servidor." };
      if (e instanceof Anthropic.APIError && e.status === 402)
        return { error: "Os créditos de IA acabaram. Recarregue para continuar." };
      return { error: "Não consegui gerar sugestões agora. Tente de novo." };
    }
  });
