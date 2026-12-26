import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, FileCheck2, FileText, FolderOpen } from "lucide-react";
import {
  buscarPagamentosExtratoBancario,
  type PagamentoExtratoBancario,
} from "@/lib/colaborador-api";
import { buscarPagamentosFolha } from "@/lib/pagamentoSalarioApi";
import { userFacingMessage } from "@/lib/errors";
import VisualizadorArquivoPerfil, {
  type ArquivoPerfil,
} from "@/components/VisualizadorArquivoPerfil";
import {
  formatarCentavos,
  formatarData,
  rotuloTipoPagamento,
} from "@/components/RelatorioPagamentosExtrato";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { IconePasta } from "./DocumentosColaborador";
import { VazioColaboradores } from "./ComponentesColaboradores";
import "./documentos-colaborador.css";

const nomesMeses = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

type PastaExtrato = {
  chave: string;
  nome: string;
  pagamentos: PagamentoExtratoBancario[];
  total: number;
};

function nomeDoMes(chave: string) {
  const [ano, mes] = chave.split("-");
  return `${nomesMeses[Number(mes) - 1]} de ${ano}`;
}

function agruparPorMes(pagamentos: PagamentoExtratoBancario[]): PastaExtrato[] {
  const porMes = new Map<string, PagamentoExtratoBancario[]>();
  for (const pagamento of pagamentos) {
    if (!pagamento.data_pagamento) continue;
    const chave = pagamento.data_pagamento.slice(0, 7);
    porMes.set(chave, [...(porMes.get(chave) ?? []), pagamento]);
  }
  return [...porMes.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([chave, itens]) => ({
      chave,
      nome: nomeDoMes(chave),
      pagamentos: itens,
      total: itens.reduce((soma, item) => soma + item.valor_centavos, 0),
    }));
}

function comprovantesDoPagamento(pagamento: PagamentoExtratoBancario) {
  return [
    ...new Set(
      [pagamento.comprovante_url, ...(pagamento.comprovantes ?? []).map((item) => item.url)].filter(
        (url): url is string => Boolean(url),
      ),
    ),
  ];
}

export function ExtratoBancarioColaborador({ colaboradorId }: { colaboradorId: string }) {
  const [pagamentos, setPagamentos] = useState<PagamentoExtratoBancario[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [chaveAberta, setChaveAberta] = useState<string | null>(null);
  const [arquivoAberto, setArquivoAberto] = useState<ArquivoPerfil | null>(null);
  const [holerites, setHolerites] = useState<{ chave: string; arquivos: ArquivoPerfil[] } | null>(null);
  const [erroHolerites, setErroHolerites] = useState<string | null>(null);
  const [anoEscolhido, setAnoEscolhido] = useState("");

  useEffect(() => {
    let ativo = true;
    setCarregando(true);
    setErro(null);
    buscarPagamentosExtratoBancario(colaboradorId)
      .then((resposta) => {
        if (ativo) setPagamentos(resposta.pagamentos.filter((pagamento) => pagamento.colaborador_id === colaboradorId));
      })
      .catch((error) => { if (ativo) setErro(userFacingMessage(error, "Não foi possível carregar o extrato bancário.")); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [colaboradorId]);

  useEffect(() => {
    if (!chaveAberta) return;
    let ativo = true;
    setHolerites(null);
    setErroHolerites(null);
    const [ano, mes] = chaveAberta.split("-");
    buscarPagamentosFolha(Number(ano), Number(mes))
      .then((resposta) => {
        if (!ativo) return;
        const urls = [...new Set(
          resposta.pagamentos
            .filter((pagamento) => pagamento.user_id === colaboradorId && pagamento.holerite_url)
            .map((pagamento) => pagamento.holerite_url as string),
        )];
        setHolerites({
          chave: chaveAberta,
          arquivos: urls.map((url, indice) => ({
            url,
            nome: `Holerite ${nomeDoMes(chaveAberta)}${urls.length > 1 ? ` ${indice + 1}` : ""}`,
            pessoal: true,
          })),
        });
      })
      .catch((error) => { if (ativo) setErroHolerites(userFacingMessage(error, "Não foi possível carregar o holerite deste mês.")); });
    return () => { ativo = false; };
  }, [chaveAberta, colaboradorId]);

  const pastas = useMemo(() => agruparPorMes(pagamentos), [pagamentos]);
  const anos = [...new Set(pastas.map((item) => item.chave.slice(0, 4)))];
  const anoFiltro = anos.includes(anoEscolhido) ? anoEscolhido : (anos[0] ?? "");
  const pastasDoAno = pastas.filter((item) => item.chave.startsWith(anoFiltro));
  const pasta = pastas.find((item) => item.chave === chaveAberta);

  if (pasta) {
    const holeritesDoMes = holerites?.chave === pasta.chave ? holerites.arquivos : null;
    return (
      <>
        <section className="rh-panel rh-documentos-galeria" aria-label="Extrato do mês">
          <header className="rh-panel-head">
            <div className="rh-documentos-titulo">
              <button type="button" className="rh-btn" onClick={() => setChaveAberta(null)}>
                <ChevronLeft size={16} /> Voltar
              </button>
              <div>
                <h3>{pasta.nome}</h3>
                <p>{`${pasta.pagamentos.length} ${pasta.pagamentos.length === 1 ? "pagamento" : "pagamentos"} · ${formatarCentavos(pasta.total)}`}</p>
              </div>
            </div>
          </header>
          <div className="rh-table-wrap">
          <Table className="rh-table min-w-[760px]" data-theme-table="off">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="min-w-[240px]">Descrição</TableHead>
                  <TableHead className="w-[150px]">Pagamento</TableHead>
                  <TableHead className="min-w-[140px]">Banco</TableHead>
                  <TableHead className="w-[150px] text-right">Valor</TableHead>
                  <TableHead className="min-w-[180px]">Comprovante</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pasta.pagamentos.map((pagamento) => {
                  const comprovantes = comprovantesDoPagamento(pagamento);
                  return (
                    <TableRow key={pagamento.id}>
                      <TableCell>
                        <strong>{rotuloTipoPagamento(pagamento.tipo_pagamento)}</strong>
                        {pagamento.descricao && <p className="rh-inline-meta">{pagamento.descricao}</p>}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{formatarData(pagamento.data_pagamento!.slice(0, 10))}</TableCell>
                      <TableCell>{pagamento.banco_pagamento_nome || "—"}</TableCell>
                      <TableCell className="whitespace-nowrap text-right font-semibold">{formatarCentavos(pagamento.valor_centavos)}</TableCell>
                      <TableCell>
                        {comprovantes.length ? (
                          <div className="flex flex-wrap gap-2">
                            {comprovantes.map((url, indice) => (
                              <button
                                key={url}
                                type="button"
                                className="rh-btn whitespace-nowrap text-[11px]"
                                onClick={() => setArquivoAberto({ url, nome: `Comprovante de pagamento ${indice + 1}` })}
                              >
                                <FileCheck2 size={14} /> Comprovante{comprovantes.length > 1 ? ` ${indice + 1}` : ""}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <span className="rh-inline-meta whitespace-nowrap">Sem comprovante</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
          </Table>
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-border/70 px-4 py-3">
            <strong className="shrink-0">Holerite</strong>
            {erroHolerites ? (
              <span className="rh-inline-meta min-w-0 flex-1">{erroHolerites}</span>
            ) : !holeritesDoMes ? (
              <span className="rh-inline-meta min-w-0 flex-1">Carregando holerite...</span>
            ) : holeritesDoMes.length ? (
              holeritesDoMes.map((arquivo) => (
                <button key={arquivo.url} type="button" className="rh-btn" onClick={() => setArquivoAberto(arquivo)}>
                  <FileText size={14} /> {arquivo.nome}
                </button>
              ))
            ) : (
              <span className="rh-inline-meta min-w-0 flex-1">Não há holerite anexado para este mês.</span>
            )}
          </div>
        </section>
        <VisualizadorArquivoPerfil arquivo={arquivoAberto} onClose={() => setArquivoAberto(null)} />
      </>
    );
  }

  return (
    <section className="rh-panel rh-documentos-pastas" aria-label="Meses do extrato bancário">
      <header className="rh-panel-head my-1.5 mx-[23px] flex flex-col items-end justify-center">
        {anos.length > 0 && (
          <Select value={anoFiltro} onValueChange={setAnoEscolhido}>
            <SelectTrigger className="h-9 w-[120px]" aria-label="Filtrar por ano">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {anos.map((ano) => (
                <SelectItem key={ano} value={ano}>
                  {ano}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </header>
      {carregando ? (
        <div className="p-8 text-center text-xs text-muted-foreground">Carregando extrato bancário...</div>
      ) : erro ? (
        <div className="p-8 text-center text-xs text-destructive">{erro}</div>
      ) : pastas.length ? (
        <div className="rh-folder-list rh-enter">
          {pastasDoAno.map((item) => (
            <button type="button" className="rh-folder-item" key={item.chave} onClick={() => setChaveAberta(item.chave)}>
              <IconePasta tom={3} />
              <span>
                <strong>{item.nome}</strong>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <VazioColaboradores
          titulo="Nenhuma movimentação encontrada"
          detalhe="Os pagamentos registrados para o colaborador aparecerão aqui, por mês."
        />
      )}
    </section>
  );
}
