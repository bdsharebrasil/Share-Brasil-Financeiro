import { useEffect, useMemo, useRef, useState } from "react";
import { LancamentosDespesaCotista, SeletorMesesCotista } from "@/components/FinanceiroCotista/LancamentosDespesaCotista";
import { buscarAeronavesShare, buscarCotistasAeronave, type AeronaveShare, type CotistaAeronave } from "@/lib/colaborador-api";
import { buscarDashboardCotista, type LancamentoEconomico } from "@/lib/financeiro-share-api";
import { mesAtualLocal, periodoDoMes } from "@/lib/financeiro-cotista-periodo";

const semAcao = () => undefined;
const semAcaoAsync = async () => undefined;

function periodoDosMeses(meses: string[]) {
  const ordenados = [...meses].sort();
  return {
    inicio: periodoDoMes(ordenados[0])?.inicio ?? "",
    fim: periodoDoMes(ordenados[ordenados.length - 1])?.fim ?? "",
  };
}

export function EspelhoLancamentosCotista() {
  const [meses, setMeses] = useState<string[]>(() => [mesAtualLocal()]);
  const [aeronaves, setAeronaves] = useState<AeronaveShare[]>([]);
  const [lancamentos, setLancamentos] = useState<LancamentoEconomico[]>([]);
  const [cotistas, setCotistas] = useState<CotistaAeronave[]>([]);
  const [aeronaveFiltro, setAeronaveFiltro] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const requisicaoAtual = useRef(0);

  useEffect(() => {
    const requisicao = ++requisicaoAtual.current;
    const periodo = periodoDosMeses(meses);
    setCarregando(true);
    setErro(null);

    async function carregar() {
      try {
        const resposta = await buscarAeronavesShare("ativa");
        const listaAeronaves = resposta.aeronaves || [];
        const porAeronave = await Promise.all(
          listaAeronaves.map(async (aeronave) => {
            const [dashboard, resumoCotistas] = await Promise.all([
              buscarDashboardCotista(periodo.inicio, periodo.fim, aeronave.id, undefined, meses),
              buscarCotistasAeronave(aeronave.id),
            ]);
            return {
              lancamentos: (dashboard.lancamentos || []).filter(
                (lancamento) =>
                  lancamento.aeronaveId === aeronave.id && meses.includes(lancamento.data.slice(0, 7)),
              ),
              cotistas: resumoCotistas.cotistas || [],
            };
          }),
        );
        if (requisicao !== requisicaoAtual.current) return;
        const cotistasUnicos = new Map(
          porAeronave.flatMap((item) => item.cotistas).map((cotista) => [cotista.id, cotista] as const),
        );
        setAeronaves(listaAeronaves);
        setLancamentos(porAeronave.flatMap((item) => item.lancamentos));
        setCotistas([...cotistasUnicos.values()]);
      } catch {
        if (requisicao === requisicaoAtual.current) {
          setErro("Não foi possível carregar os lançamentos mensais do Financeiro Cotista.");
        }
      } finally {
        if (requisicao === requisicaoAtual.current) setCarregando(false);
      }
    }

    void carregar();
  }, [meses]);

  const lancamentosVisiveis = useMemo(
    () => (aeronaveFiltro ? lancamentos.filter((lancamento) => lancamento.aeronaveId === aeronaveFiltro) : lancamentos),
    [aeronaveFiltro, lancamentos],
  );
  const cotistasVisiveis = useMemo(
    () => (aeronaveFiltro ? cotistas.filter((cotista) => cotista.aeronave_id === aeronaveFiltro) : cotistas),
    [aeronaveFiltro, cotistas],
  );

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs text-muted-foreground">Financeiro Cotista · {aeronaveFiltro ? "aeronave selecionada" : "todas as aeronaves"}</p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            Aeronave
            <select
              aria-label="Filtrar por aeronave"
              value={aeronaveFiltro}
              onChange={(evento) => setAeronaveFiltro(evento.target.value)}
              className="h-9 min-w-48 rounded-lg border border-input bg-background px-3 text-xs font-medium text-foreground"
            >
              <option value="">Todas as aeronaves</option>
              {aeronaves.map((aeronave) => (
                <option key={aeronave.id} value={aeronave.id}>
                  {aeronave.matricula_registro} · {aeronave.modelo}
                </option>
              ))}
            </select>
          </label>
          <div className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            Período
            <SeletorMesesCotista
              mesesSelecionados={meses}
              aoAlternar={(mes) =>
                setMeses((atual) => {
                  const proximos = atual.includes(mes)
                    ? atual.filter((item) => item !== mes)
                    : [...atual, mes];
                  return proximos.length ? [...proximos].sort() : atual;
                })
              }
              aoSelecionarMesAtual={() => setMeses([mesAtualLocal()])}
              aoSelecionarAno={(ano) =>
                setMeses(Array.from({ length: 12 }, (_, indice) => `${ano}-${String(indice + 1).padStart(2, "0")}`))
              }
            />
          </div>
        </div>
      </header>
      {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
      <LancamentosDespesaCotista
        lancamentos={lancamentosVisiveis}
        cotistasAeronave={cotistasVisiveis}
        aoNovo={semAcao}
        aoAtualizar={semAcaoAsync}
        aoAtualizarFornecedores={semAcao}
        mesesSelecionados={meses}
        fornecedoresEdicao={[]}
        categoriasClienteEdicao={[]}
        carregando={carregando}
        somenteLeitura
      />
    </section>
  );
}
