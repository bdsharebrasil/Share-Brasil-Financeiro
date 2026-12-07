import { instalarRecuperacaoRecursos } from "@/lib/recuperar-recursos";
import { instalarMonitorUpload } from "@/lib/upload-progress";
import { instalarVerificacaoVersao } from "@/lib/verificar-versao";
import { AvisoNovaVersao } from "@/components/aviso-nova-versao";
import "@/hooks/useInstallPrompt";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import App from "./App";
import { ErrorBoundary } from "@/components/error-boundary";
import "./index.css";
import "./styles/erp-system.css";
import "./styles/theme-unificado.css";
import "./styles/operacoes-mobile.css";
import "./styles/padroes-mobile-tabelas.css";

// Proteção global de cota do Google Maps Platform (Tier 1)
(window as Window & { gm_authFailure?: () => void }).gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent("gmp-quota-exceeded"));
};
const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  origConsoleError.apply(console, args);
  const msg = args.map((a) => String(a)).join(" ");
  if (msg.includes("OverQuotaMapError") || msg.includes("QuotaExceededError")) {
    window.dispatchEvent(new CustomEvent("gmp-quota-exceeded"));
  }
};

instalarRecuperacaoRecursos();
instalarMonitorUpload();
instalarVerificacaoVersao();
const queryClient = new QueryClient();

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).then((registration) => {
      const verificarAtualizacao = () => { void registration.update().catch((error: unknown) => console.warn("Não foi possível verificar atualização do aplicativo.", error)); };
      verificarAtualizacao();
      document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") verificarAtualizacao(); });
      window.setInterval(verificarAtualizacao, 60 * 60 * 1000);
    }).catch(error=>console.warn("Não foi possível registrar o aplicativo.",error));
  });
}

createRoot(document.getElementById("root")!, {
  onCaughtError: (error, errorInfo) => {
    console.error(error, errorInfo.componentStack);
  },
}).render(
  <ErrorBoundary>
    <BrowserRouter>
      <QueryClientProvider client={queryClient}>
        <App />
        <AvisoNovaVersao />
      </QueryClientProvider>
    </BrowserRouter>
  </ErrorBoundary>,
);
