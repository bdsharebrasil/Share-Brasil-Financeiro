import { lazy, Suspense, useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "@/components/ui/toaster";
import { AirplaneLoader } from "@/components/ui/airplane-loader";
import { UploadLoadingOverlay } from "@/components/ui/upload-loading-overlay";
import { toast } from "sonner";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import LayoutInterno from "@/components/layout/LayoutInterno";

const Login = lazy(() => import("@/pages/login"));
const AprovacaoRelatorioViagem = lazy(
  () => import("@/components/relatorio-viagem/AprovacaoRelatorioViagem"),
);

function ProtecaoColaborador() {
  const [verificando, setVerificando] = useState(true);
  const [autenticado, setAutenticado] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setVerificando(false);
      return;
    }
    let ativo = true;
    void supabase.auth.getSession().then(async ({ data: { session }, error }) => {
      if (!ativo) return;
      if (error) await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
      setAutenticado(Boolean(session) && !error);
      setVerificando(false);
    }).catch(async () => {
      await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
      if (!ativo) return;
      setAutenticado(false);
      setVerificando(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!ativo) return;
      setAutenticado(Boolean(session));
      setVerificando(false);
    });
    return () => {
      ativo = false;
      subscription.unsubscribe();
    };
  }, []);

  if (verificando) return <div className="flex min-h-screen items-center justify-center bg-background"><AirplaneLoader size={160} className="max-w-[70vw]" label="Carregando acesso" /></div>;
  return autenticado ? <LayoutInterno /> : <Navigate to="/login" replace />;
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
      <UploadLoadingOverlay />
      <Toaster />
    </>
  );
}
