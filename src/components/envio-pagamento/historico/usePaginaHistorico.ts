import { useCallback, useEffect, useState } from "react";

const PARAMETRO = "pagamentos";
const VALOR = "historico";
const EVENTO = "pagamentos:navegacao";
const estaNoHistorico = () => typeof window !== "undefined" && new URL(window.location.href).searchParams.get(PARAMETRO) === VALOR;

/** Página exclusiva, com URL, voltar/avançar e recarga, sem exigir um router específico. */
export function usePaginaHistorico() {
  const [historico, setHistorico] = useState(estaNoHistorico);
  useEffect(() => {
    const sincronizar = () => setHistorico(estaNoHistorico());
    window.addEventListener("popstate", sincronizar);
    window.addEventListener(EVENTO, sincronizar);
    return () => {
      window.removeEventListener("popstate", sincronizar);
      window.removeEventListener(EVENTO, sincronizar);
    };
  }, []);

  const navegar = useCallback((abrir: boolean, id?: string) => {
    const url = new URL(window.location.href);
    const atual = url.searchParams.get(PARAMETRO);
    if ((abrir && atual === VALOR) || (!abrir && atual !== VALOR)) {
      if (abrir && id) {
        url.searchParams.set("pagamentoId", id);
        window.history.pushState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
        window.dispatchEvent(new Event(EVENTO));
      }
      return;
    }
    if (abrir) url.searchParams.set(PARAMETRO, VALOR);
    else url.searchParams.delete(PARAMETRO);
    if (id) url.searchParams.set("pagamentoId", id);
    // Preserva o estado interno do router e os demais parâmetros da página.
    window.history.pushState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    window.dispatchEvent(new Event(EVENTO));
    setHistorico(abrir);
  }, []);

  return { historico, abrirHistorico: useCallback((id?: string) => navegar(true, id), [navegar]), fecharHistorico: useCallback(() => navegar(false), [navegar]) };
}
