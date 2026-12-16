export const EVENTO_NOVA_VERSAO = "share:nova-versao";
let novaVersaoDetectada = false;

export function haNovaVersaoDisponivel() {
  return novaVersaoDetectada;
}

// Lista dos arquivos /assets/ referenciados no HTML (entrada + preloads)
const assetsDe = (html: string) =>
  [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)]
    .map((m) => m[1])
    .sort()
    .join("|");

export function instalarVerificacaoVersao() {
  if (!import.meta.env.PROD) return;

  // Captura já na inicialização, antes de chunks carregados sob demanda alterarem o <head>
  const atual = assetsDe(document.documentElement.outerHTML);
  if (!atual) return;
  let avisado = false;

  const verificar = async () => {
    if (avisado) return;
    try {
      const resposta = await fetch("/", { cache: "no-store" });
      if (!resposta.ok) return;
      const novo = assetsDe(await resposta.text());
      if (novo && novo !== atual) {
        avisado = true;
        novaVersaoDetectada = true;
        window.dispatchEvent(new CustomEvent(EVENTO_NOVA_VERSAO));
      }
    } catch {
      /* sem conexão: tenta de novo depois */
    }
  };

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void verificar();
  });
  window.setTimeout(() => void verificar(), 1000);
  window.setInterval(verificar, 60 * 1000);
}
