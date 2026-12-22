import { useCallback, useEffect, useRef, useState } from "react";
import { userFacingMessage } from "@/lib/errors";
import {
  buscarAeronavesShare,
  buscarCotistasAeronave,
  buscarOpcoesEnvioPagamento,
  type CotistaAeronave,
} from "@/lib/colaborador-api";
import {
  buscarDashboardCotista,
  buscarOpcoesLancamento,
  type DashboardCotista,
  type OpcoesLancamento,
} from "@/lib/financeiro-share-api";
import type { OpcaoEdicao } from "./LancamentosDespesaCotista";
import type { PeriodoCotista } from "@/lib/financeiro-cotista-periodo";

export type AeronaveOpcao = {
  id: string;
  base?: string | null;
  matricula_registro: string;
  fabricante: string;
  modelo: string;
  url_imagem?: string | null;
};

export function useFinanceiroCotistaDados({
  aeronaveId,
  periodo,
  meses,
}: {
  aeronaveId: string;
  periodo: PeriodoCotista;
  meses: string[];
}) {
  const [opcoes, setOpcoes] = useState<OpcoesLancamento | null>(null);
  const [categoriasClienteEdicao, setCategoriasClienteEdicao] = useState<OpcaoEdicao[]>([]);
  const [dashboard, setDashboard] = useState<DashboardCotista | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erroDashboard, setErroDashboard] = useState<string | null>(null);
  const [aeronaves, setAeronaves] = useState<AeronaveOpcao[]>([]);
  const [carregandoAeronaves, setCarregandoAeronaves] = useState(true);
  const [erroAeronaves, setErroAeronaves] = useState<string | null>(null);
  const [cotistasAeronave, setCotistasAeronave] = useState<CotistaAeronave[]>([]);
  const [carregandoCotistas, setCarregandoCotistas] = useState(true);
  const dashboardRequestId = useRef(0);
  const cotistasRequestId = useRef(0);
  const aeronaveAtualRef = useRef(aeronaveId);

  const carregar = useCallback(async (propagarErro = false) => {
    const requestId = ++dashboardRequestId.current;
    if (!aeronaveId) {
      setDashboard(null);
      setErroDashboard(null);
      setCarregando(false);
      return;
    }

    setCarregando(true);
    setErroDashboard(null);
    try {
      const resultado = await buscarDashboardCotista(
        periodo.inicio,
        periodo.fim,
        aeronaveId,
        undefined,
        meses,
      );
      if (requestId === dashboardRequestId.current) setDashboard(resultado);
    } catch (error) {
      if (requestId === dashboardRequestId.current) {
        setDashboard(null);
        setErroDashboard(userFacingMessage(error, "Falha inesperada ao carregar o financeiro."));
      }
      if (propagarErro) throw error;
    } finally {
      if (requestId === dashboardRequestId.current) setCarregando(false);
    }
  }, [aeronaveId, periodo, meses]);

  const carregarAeronaves = useCallback(async () => {
    setCarregandoAeronaves(true);
    setErroAeronaves(null);
    try {
      const resp = await buscarAeronavesShare("ativa");
      setAeronaves(resp.aeronaves || []);
    } catch (error) {
      setAeronaves([]);
      setErroAeronaves(userFacingMessage(error, "Não foi possível carregar as aeronaves."));
    } finally {
      setCarregandoAeronaves(false);
    }
  }, []);

  const carregarCotistas = useCallback(async (id: string) => {
    const requestId = ++cotistasRequestId.current;
    if (!id) {
      setCotistasAeronave([]);
      setCarregandoCotistas(false);
      return;
    }
    setCotistasAeronave([]);
    setCarregandoCotistas(true);
    try {
      const resp = await buscarCotistasAeronave(id);
      if (requestId === cotistasRequestId.current && aeronaveAtualRef.current === id) {
        setCotistasAeronave(resp.cotistas || []);
      }
    } catch {
      if (requestId === cotistasRequestId.current && aeronaveAtualRef.current === id) {
        setCotistasAeronave([]);
      }
    } finally {
      if (requestId === cotistasRequestId.current && aeronaveAtualRef.current === id) {
        setCarregandoCotistas(false);
      }
    }
  }, []);

  useEffect(() => {
    void buscarOpcoesLancamento().then(setOpcoes).catch(() => setOpcoes(null));
    void carregarAeronaves();
  }, [carregarAeronaves]);

  useEffect(() => {
    let ativo = true;
    void buscarOpcoesEnvioPagamento().catch(() => null).then((opcoesEnvio) => {
      if (!ativo) return;
      setCategoriasClienteEdicao(
        (opcoesEnvio?.categorias_cliente ?? []).map((categoria) => ({
          id: String(categoria.id),
          label: String(categoria.nome),
        })),
      );
    });
    return () => {
      ativo = false;
    };
  }, []);

  useEffect(() => {
    aeronaveAtualRef.current = aeronaveId;
    setDashboard(null);
  }, [aeronaveId]);

  useEffect(() => {
    const atualizar = () => void carregar();
    const externo = (event: StorageEvent) => {
      if (event.key === "financeiro-atualizado") atualizar();
    };
    window.addEventListener("financeiro-atualizado", atualizar);
    window.addEventListener("storage", externo);
    return () => {
      window.removeEventListener("financeiro-atualizado", atualizar);
      window.removeEventListener("storage", externo);
    };
  }, [carregar]);

  useEffect(() => {
    void carregar();
    void carregarCotistas(aeronaveId);
  }, [aeronaveId, carregar, carregarCotistas]);

  return {
    opcoes,
    categoriasClienteEdicao,
    dashboard,
    carregando,
    erroDashboard,
    aeronaves,
    carregandoAeronaves,
    erroAeronaves,
    cotistasAeronave,
    carregandoCotistas,
    carregar,
    carregarAeronaves,
  };
}