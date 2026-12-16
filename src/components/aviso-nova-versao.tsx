import { useEffect, useState } from "react";
import { EVENTO_NOVA_VERSAO, haNovaVersaoDisponivel } from "@/lib/verificar-versao";

export function AvisoNovaVersao() {
  const [visivel, setVisivel] = useState(() => haNovaVersaoDisponivel());

  useEffect(() => {
    const mostrar = () => setVisivel(true);
    window.addEventListener(EVENTO_NOVA_VERSAO, mostrar);
    return () => window.removeEventListener(EVENTO_NOVA_VERSAO, mostrar);
  }, []);

  if (!visivel) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-[100] flex items-center gap-3 rounded-2xl border border-white/10 bg-[#101c2e] px-4 py-3 text-sm text-white shadow-2xl"
    >
      <span>Nova versão disponível.</span>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="rounded-full bg-[#38d7ff] px-3 py-1 font-semibold text-[#02111f] hover:bg-[#6be4ff]"
      >
        Atualizar
      </button>
      <button
        type="button"
        onClick={() => setVisivel(false)}
        className="text-white/60 hover:text-white"
      >
        Depois
      </button>
    </div>
  );
}
