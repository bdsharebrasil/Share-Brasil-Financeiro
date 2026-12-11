import { lazy, Suspense, useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { AirplaneLoader } from "@/components/ui/airplane-loader";
import { toast } from "sonner";
import { limparNavegacao } from "@/lib/navigation-state";
import { aplicarTema, lerTemaUsuario } from "@/lib/tema-usuario";
import { PONTO_ATIVO_STORAGE } from "@/types/navegacao";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import LayoutInterno from "@/components/layout/LayoutInterno";

const Login = lazy(() => import("@/pages/login"));
const AprovacaoRelatorioViagem = lazy(
  () => import("@/components/relatorio-viagem/AprovacaoRelatorioViagem"),
);

function SessaoColaborador({ usuarioId }: { usuarioId: string }) {
  const [cliente] = useState(() => new QueryClient());
  useEffect(() => () => cliente.clear(), [cliente]);
  return <QueryClientProvider client={cliente}><LayoutInterno usuarioSessaoId={usuarioId} /></QueryClientProvider>;
}

function ProtecaoColaborador() {
  const [usuarioId, setUsuarioId] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setUsuarioId(null);
      return;
    }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_evento, session) => {
      const id = session?.user.id ?? null;
      const chaveSessao = "share:usuario-da-navegacao";
      if (sessionStorage.getItem(chaveSessao) !== id) {
        limparNavegacao(sessionStorage);
        sessionStorage.removeItem("share:relatorio-notificacao");
        localStorage.removeItem(PONTO_ATIVO_STORAGE);
        if (id) sessionStorage.setItem(chaveSessao, id);
        else sessionStorage.removeItem(chaveSessao);
      }
      aplicarTema(id ? lerTemaUsuario(id) : "dark");
      setUsuarioId(id);
    });
    return () => subscription.unsubscribe();
  }, []);

  if (usuarioId === undefined) return <div className="flex min-h-screen items-center justify-center bg-background"><AirplaneLoader size={160} className="max-w-[70vw]" label="Carregando acesso" /></div>;
  return usuarioId ? <SessaoColaborador key={usuarioId} usuarioId={usuarioId} /> : <Navigate to="/login" replace />;
}

export default function App() {


  useEffect(() => {
    const onQuotaExceeded = () => toast.error("Limite de uso do Google Maps atingido.", { duration: 6000 });
    window.addEventListener("gmp-quota-exceeded", onQuotaExceeded);
    return () => window.removeEventListener("gmp-quota-exceeded", onQuotaExceeded);
  }, []);

  return (
    <>
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-background">
            <AirplaneLoader size={180} className="max-w-[90vw]" label="Carregando página" />
          </div>
        }
      >
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/aprovar-relatorio"
            element={<AprovacaoRelatorioViagem />}
          />
          <Route path="*" element={<ProtecaoColaborador />} />
        </Routes>
      </Suspense>
      <Toaster />
    </>
  );
}
