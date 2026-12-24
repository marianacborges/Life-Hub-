/** Endereço do Mini Painel (janela pequena com Hoje, Lembretes e a lista favorita). */
export const MINI_URL = `${import.meta.env.BASE_URL}mini`;

/** Abre o Mini Painel numa janela pequena (no app instalado, vira uma janela própria). */
export function openMiniPainel() {
  window.open(MINI_URL, "life-hub-mini", "popup,width=400,height=780");
}
