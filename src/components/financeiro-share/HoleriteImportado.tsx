import type { HoleriteLido } from '@/lib/holerite-parser'
import { formatCentavos } from '@/lib/money'

export function HoleriteImportado({ dados }: { dados: HoleriteLido }) {
  const valor = (n?: number | null) => n == null ? 'Não informado' : formatCentavos(n)
  const totais = [
    ['Vencimentos', dados.totalVencimentosCentavos], ['Descontos', dados.totalDescontosCentavos],
    ['Líquido', dados.totalLiquidoCentavos], ['Salário-base', dados.salarioBaseCentavos],
    ['Base INSS', dados.baseInssCentavos], ['Base FGTS', dados.baseFgtsCentavos],
    ['FGTS', dados.fgtsCentavos], ['Base IRRF', dados.baseIrrfCentavos],
  ] as const
  return <section className="rounded-lg border border-border bg-muted/20 p-3 text-foreground" aria-label="Dados do holerite">
    <div className="mb-3 flex flex-wrap items-start justify-between gap-2 text-xs">
      <div><h3 className="font-bold">Holerite importado · {String(dados.mes).padStart(2,'0')}/{dados.ano}</h3><p className="mt-1">{dados.nomeColaborador || 'Nome não identificado'}</p></div>
      <span className="text-muted-foreground">O líquido compõe o pagamento uma única vez.</span>
    </div>
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">{totais.map(([rotulo,n]) => <div key={rotulo}><dt className="text-[11px] text-muted-foreground">{rotulo}</dt><dd className="mt-1 text-xs font-bold tabular-nums">{valor(n)}</dd></div>)}</dl>
    {!!dados.avisos?.length && <ul className="mt-3 space-y-1 text-xs" role="status">{dados.avisos.map((aviso,i)=><li key={i}>{aviso}</li>)}</ul>}
    <details className="mt-3 border-t border-border pt-3">
      <summary className="cursor-pointer text-xs font-semibold">Ver dados completos e rubricas ({dados.rubricas?.length ?? 0})</summary>
      <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
        {([['Empresa',dados.empresaNome],['CNPJ',dados.cnpj],['CPF',dados.cpf],['Matrícula',dados.matricula],['Tipo',dados.tipoPagamento?.replaceAll('_',' ')],['Parcela do 13º',dados.parcelaDecimoTerceiro],...(dados.camposAdicionais || []).map(c=>[c.rotulo,c.valor])] as Array<[string,string|null|undefined]>).map(([k,v],i)=><div key={`${k}-${i}`}><dt className="text-muted-foreground">{k}</dt><dd className="mt-1 break-words font-medium">{v || 'Não informado'}</dd></div>)}
      </dl>
      <div className="mt-3 overflow-x-auto rounded-md border border-border">
        <table className="w-full min-w-[520px] text-xs"><thead className="bg-muted/40"><tr><th className="p-2 text-left">Código</th><th className="p-2 text-left">Rubrica</th><th className="p-2 text-left">Referência</th><th className="p-2 text-right">Vencimentos</th><th className="p-2 text-right">Descontos</th></tr></thead>
          <tbody className="divide-y divide-border">{(dados.rubricas || []).map((r,i)=><tr key={i}><td className="p-2">{r.codigo || '—'}</td><td className="p-2">{r.descricao}</td><td className="p-2">{r.referencia || '—'}</td><td className="p-2 text-right tabular-nums">{r.vencimentosCentavos == null ? '—' : valor(r.vencimentosCentavos)}</td><td className="p-2 text-right tabular-nums">{r.descontosCentavos == null ? '—' : valor(r.descontosCentavos)}</td></tr>)}</tbody>
        </table>
      </div>
    </details>
  </section>
}
