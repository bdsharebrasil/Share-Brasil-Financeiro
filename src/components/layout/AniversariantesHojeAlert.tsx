import { useEffect, useState } from "react";
import { Cake, CalendarDays, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { baixarFotoAniversariante } from "@/lib/colaborador-api";
import type { AniversarioShare } from "@/lib/colaborador-api";

const baloes = [
  { left: "8%", color: "bg-rose-400", delay: "0s", duration: "7s" },
  { left: "23%", color: "bg-amber-300", delay: "1.8s", duration: "8s" },
  { left: "42%", color: "bg-sky-300", delay: "3.2s", duration: "6.5s" },
  { left: "64%", color: "bg-fuchsia-400", delay: "0.8s", duration: "7.5s" },
  { left: "84%", color: "bg-emerald-300", delay: "2.5s", duration: "8.5s" },
];

function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  return (partes.length > 1 ? `${partes[0][0]}${partes.at(-1)?.[0]}` : partes[0]?.slice(0, 2) || "AN").toUpperCase();
}

function horaAtual() {
  return new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(new Date());
}

export default function AniversariantesHojeAlert({
  aniversariantes,
  aniversarianteAtual,
  onClose,
}: {
  aniversariantes: AniversarioShare[];
  aniversarianteAtual?: AniversarioShare | null;
  onClose: () => void;
}) {
  const [fotosPrivadas, setFotosPrivadas] = useState<Record<string, string>>({});
  const [fotosFalhas, setFotosFalhas] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let cancelado = false;
    const urlsCriadas: string[] = [];
    setFotosPrivadas({});
    setFotosFalhas({});
    const carregarFotos = async () => {
      const entradas = await Promise.all(aniversariantes
        .filter((item) => item.url_avatar && !/^https?:\/\//i.test(item.url_avatar))
        .map(async (item) => {
          try {
            const blob = await baixarFotoAniversariante(item.id);
            const url = URL.createObjectURL(blob);
            urlsCriadas.push(url);
            return [item.id, url] as const;
          } catch {
            return [item.id, ""] as const;
          }
        }));
      if (!cancelado) {
        setFotosPrivadas(Object.fromEntries(entradas.filter(([, url]) => url)));
        setFotosFalhas(Object.fromEntries(entradas.filter(([, url]) => !url).map(([id]) => [id, true])));
      }
    };
    void carregarFotos();
    return () => {
      cancelado = true;
      urlsCriadas.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [aniversariantes]);

  if (!aniversariantes.length) return null;
  const eAniversariante = Boolean(aniversarianteAtual);

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/35 p-4 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-labelledby="aniversariantes-hoje-titulo">
      <div className="relative w-full max-w-lg overflow-hidden rounded-[24px] border border-white/35 bg-slate-950/75 text-white shadow-2xl shadow-cyan-950/30 backdrop-blur-2xl animate-in fade-in slide-in-from-bottom-5 duration-500">
        {eAniversariante && <>
          <style>{`@keyframes share-brasil-balao-subindo { 0% { transform: translateY(18px) rotate(-5deg); opacity: 0; } 12% { opacity: .9; } 85% { opacity: .75; } 100% { transform: translateY(-330px) rotate(8deg); opacity: 0; } }`}</style>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 top-0 overflow-hidden" aria-hidden="true">
            {baloes.map((balao) => (
              <div key={balao.left} className="absolute bottom-[-24px] h-7 w-5 rounded-[50%] shadow-lg shadow-black/20" style={{ left: balao.left, animation: `share-brasil-balao-subindo ${balao.duration} ease-in ${balao.delay} infinite` }}>
                <span className={`absolute inset-0 rounded-[50%] ${balao.color}`} />
                <span className="absolute left-1/2 top-6 h-28 w-px -translate-x-1/2 bg-white/40" />
              </div>
            ))}
          </div>
        </>}
        <div className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-cyan-400/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-16 h-48 w-48 rounded-full bg-fuchsia-400/20 blur-3xl" />
        <div className="relative border-b border-white/10 bg-[rgba(7,13,22,0.73)] px-5 pb-4 pt-5 sm:px-6">
          <button type="button" onClick={onClose} aria-label="Fechar aviso" className="absolute right-4 top-4 rounded-full p-1.5 text-white/60 transition hover:bg-white/10 hover:text-white"><X size={18} /></button>
          <div className="flex items-center gap-3">
            <div className="grid size-12 shrink-0 place-items-center rounded-2xl border border-white/20 bg-white/10 shadow-inner shadow-white/10"><Cake size={24} className="text-cyan-200" /></div>
            <div>
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-cyan-200">Share Brasil</p>
              <h2 id="aniversariantes-hoje-titulo" className="mt-1 text-xl font-bold tracking-tight">{eAniversariante ? `Feliz aniversário, ${aniversarianteAtual?.nome}!` : `Aniversariante${aniversariantes.length > 1 ? "s" : ""} do dia`}</h2>
            </div>
            <span className="ml-auto self-start pt-1 text-xs tabular-nums text-white/60">{horaAtual()}</span>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-white/75">{eAniversariante ? "Que seu novo ciclo seja cheio de alegrias, saúde e conquistas. Aproveite muito o seu dia!" : "Hoje é dia de celebrar quem faz parte da nossa equipe. Deixe uma mensagem especial!"}</p>
        </div>
        <div className="relative space-y-2 bg-[rgba(3,3,10,1)] p-4 sm:p-5">
          {aniversariantes.map((item) => {
            const avatar = item.url_avatar && (/^https?:\/\//i.test(item.url_avatar) ? item.url_avatar : fotosPrivadas[item.id]);
            return (
              <div key={`${item.origem}:${item.id}`} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.08] p-3 shadow-lg shadow-black/10">
                {avatar && !fotosFalhas[item.id] ? <img src={avatar} alt={`Foto de ${item.nome}`} onError={() => setFotosFalhas((falhas) => ({ ...falhas, [item.id]: true }))} className="size-12 rounded-xl object-cover ring-1 ring-white/20" /> : <div className="grid size-12 place-items-center rounded-xl bg-gradient-to-br from-cyan-300/30 to-fuchsia-300/30 text-sm font-bold ring-1 ring-white/20">{iniciais(item.nome)}</div>}
                <div className="min-w-0 flex-1"><p className="truncate font-semibold">{item.nome}</p><p className="mt-0.5 truncate text-xs text-white/60">{item.empresa || "Equipe Share Brasil"}</p></div>
                <CalendarDays size={17} className="shrink-0 text-cyan-200" />
              </div>
            );
          })}
          <Button type="button" onClick={onClose} className="mt-2 h-10 w-full rounded-xl border border-white/15 bg-white/15 text-sm font-bold text-white shadow-lg transition hover:bg-white/25">Continuar para o app</Button>
        </div>
      </div>
    </div>
  );
}
