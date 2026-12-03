import test from 'node:test';
import assert from 'node:assert/strict';
import { rateioDoCotista, rateiosComValoresProporcionais } from '../src/lib/financeiro-cotista-lancamentos.ts';
const lancamento = {
  tipoRateio: 'VARIAVEL_POR_VOO', valorCentavos: 388046,
  rateios: [
    { cotistaId: 'a', cotista: 'A', percentual: 63.38, valorCentavos: 194023, valorPagoRealCentavos: 388046 },
    { cotistaId: 'b', cotista: 'B', percentual: 36.62, valorCentavos: 194023, valorPagoRealCentavos: 0 },
  ],
};
test('63,38% e 36,62% resultam em valores proporcionais preservando centavos e pagamento real', () => {
  const linhas = rateiosComValoresProporcionais(lancamento);
  assert.deepEqual(linhas.map(l => l.valorCentavos), [245944, 142102]);
  assert.equal(linhas.reduce((s,l) => s+l.valorCentavos,0), 388046);
  assert.equal(linhas[0].valorPagoRealCentavos, 388046);
  assert.equal(lancamento.rateios[0].valorCentavos, 194023);
  assert.equal(rateioDoCotista(lancamento, {id:'b',nome:'B'}, []).valorCentavos, 142102);
});
test('filtro de cotista usa total original, mesmo recebendo somente uma linha de rateio', () => {
  const linhas = rateiosComValoresProporcionais({...lancamento, valorTotalCentavos: 388046, valorCentavos: 194023, rateios: [lancamento.rateios[0]]});
  assert.equal(linhas[0].valorCentavos, 245944);
});
test('rateio fixo mantém valores registrados e rateio zero não vira total', () => {
  assert.deepEqual(rateiosComValoresProporcionais({...lancamento,tipoRateio:'FIXO'}), lancamento.rateios);
  assert.equal(rateioDoCotista({rateios:[],participanteId:'a',valorRateadoCentavos:0,valorCentavos:100}, {id:'a',nome:'A'}, []).valorCentavos,0);
});
