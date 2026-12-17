import { useState } from "react";
import AnexosDinamicos from "@/components/ui/AnexosDinamicos";
import { rotuloFinanceiro } from "@/lib/rotulos-financeiros";
import { cn } from "@/lib/utils";

interface FlipCardBaixaProps {
  conta: any;
  onSalvar: (dados: any) => Promise<void>;
  userId?: string;
  userNomeExibicao?: string;
}

function FlipCardBaixa({ conta, onSalvar, userId, userNomeExibicao }: FlipCardBaixaProps) {
  const [virada, setVirada] = useState<'frente' | 'verso'>('frente');
  const [dadosForm, setDadosForm] = useState<{
    descricao: string;
    valor: string;
    dataPagamento: string;
    bancoPagamento: string;
    formaPagamento: string;
    comprovanteUrl?: string;
    observacoes?: string;
    registradoPorId?: string;
    registradoPorNome?: string;
    rateio: any;
  }>({
    descricao: conta.descricao || '',
    valor: (conta.valor || '0').toString(),
    dataPagamento: new Date().toISOString().slice(0, 10),
    bancoPagamento: '',
    formaPagamento: 'PIX',
    rateio: { tipo: 'FIXO', percentuais: {} },
  });

  const handleSalvar = async () => {
    await onSalvar({ ...dadosForm, userId, userNomeExibicao });
  };

  return (
    <div
      className="flip-card"
      onClick={() => setVirada((v) => (v === 'frente' ? 'verso' : 'frente'))}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setVirada((v) => (v === 'frente' ? 'verso' : 'verso'));
        }
      }}
    >
      <div className="flip-card-inner" role="grid" aria-label="Card de baixa - clique para virar">
        {/* --- FRONTE --- */}
        <div className="flip-card-front">
          <div className="frente-conteudo">
            {/* Dados da despesa (frente) */}
            <div className="frente-despesa">
              <h3 className="frente-titulo">{rotuloFinanceiro(conta.descricao || 'Baixa')}</h3>
              <p className="frente-detalhe">{conta.fornecedor || 'Fornecedor não informado'}</p>
              <dl className="frente-fatos">
                <div>
                  <dt>Valor</dt>
                  <dd>{conta.valor?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</dd>
                </div>
                <div>
                  <dt>Data</dt>
                  <dd>
                    {dadosForm.dataPagamento === new Date().toISOString().slice(0, 10)
                      ? 'Hoje'
                      : new Date(dadosForm.dataPagamento).toLocaleDateString('pt-BR')}
                  </dd>
                </div>
                <div>
                  <dt>Quem paga</dt>
                  <dd>
                    {dadosForm.registradoPorNome || 'Não informado'}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Dados de banco pagamento */}
            <div className="frente-banco">
              <h4 className="frente-sub-titulo">Dados do Pagamento</h4>
              <dl className="frente-fatos">
                <div>
                  <dt>Banco</dt>
                  <dd>{dadosForm.bancoPagamento || conta.bancoPagamento || 'Não informado'}</dd>
                </div>
                <div>
                  <dt>Conta</dt>
                  <dd>
                    {conta.contaBancariaId
                      ? 'Conta selecionada'
                      : 'Não informada'}
                  </dd>
                </div>
                <div>
                  <dt>Forma</dt>
                  <dd>{dadosForm.formaPagamento || 'Não informada'}</dd>
                </div>
              </dl>
            </div>

            {/* Anexos com ícone de expandir */}
            <div className="frente-anexos">
              <h4 className="frente-sub-titulo">Anexos</h4>
              <AnexosDinamicos
                inline
                label="Comprovante"
                file={null} // placeholder - will be managed by parent
                disabled
                existingUrl={conta.comprovantePagamentoUrl || null}
                existingName={conta.comprovantePagamentoUrl ? 'Comprovante anexado' : null}
                accept="application/pdf, image/jpeg, image/png, image/webp"
                maxSizeMb={10}
                onFileChange={async (file: any) => {
                  if (file) {
                    try {
                      const resultado = await (async () => {
                        if (conta.fonteLancamento === true && (conta.lancamentoId ?? conta.id) === conta.id) {
                          return await (async () => {
                            const formData = new FormData();
                            formData.append('arquivo', file);
                            const res = await fetch('/api/financeiro/comprovante', {
                              method: 'POST',
                              body: formData,
                            });
                            const data = await res.json();
                            return data;
                          })();
                        }
                        return { url: '', nome: '' };
                      })();
                      // Atualizar estado local
                      setDadosForm((prev) => ({ ...prev, comprovanteUrl: resultado.url }));
                    } catch (error) {
                      console.error('Erro ao upload comprovante:', error);
                    }
                  }
                }}
              />
              {conta.comprovantePagamentoUrl && (
                <p className="frente-anexo-link">
                  <span className="cursor-pointer underline text-primary hover:opacity-80">
                    Ver comprovante
                  </span>
                </p>
              )}
            </div>
          </div>

          {/* --- VERSO (Rateio) --- */}
        </div>

        <div className="flip-card-back">
          <div className="verso-conteudo">
            <h3 className="verso-titulo">Rateio</h3>
            <p className="verso-subtitulo">
              Despesa {'100%' in (dadosForm.rateio.percentuais || {}) ? 'para um único cotista' : 'compartilhada'}
            </p>

            <dl className="verso-fatos">
              {/* Mostrar rateio completo - mesmo 100% para um, zerar os demais */}
              {Object.entries(dadosForm.rateio.percentuais || {}).map(
                ([id, percentual], index) => (
                  <div key={id} className="verso-rateio-item">
                    <span className="verso-cotista">
                      {id === 'principal'
                        ? 'Principal (100%)'
                        : `Cotista ${index + 1}`}
                    </span>
                    <span className="verso-percentual">
                      {percentual || '0'}%
                    </span>
                  </div>
                )
              )}
            </dl>

            {/* Resumo das percentuais */}
            <div className="verso-resumo">
              <strong>Total:</strong> {Object.values(dadosForm.rateio.percentuais || {}).reduce(
                (sum: number, p: string | number) => sum + (Number(p) || 0),
                0 as number
              ).toFixed(1)}%
            </div>

            {/* Botão para editar rateio */}
            <button
              className="verso-editar-btn"
              onClick={() =>
                setDadosForm((prev) => ({
                  ...prev,
                  rateio: {
                    tipo: prev.rateio.tipo,
                    percentuais: {
                      ...prev.rateio.percentuais,
                      // Garantir que totalize 100%
                    },
                  },
                }))
              }
            >
              Editar rateio
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export { FlipCardBaixa };