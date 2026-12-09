import test from "node:test";import assert from "node:assert/strict";
import { selecionarTripulacaoAtiva } from "../src/components/agendamento/tripulacaoAgenda.ts";
test("deduplica CANAC e mantém somente ativos",()=>{const t=(id,canac,status,origem="tripulacao")=>({id,canac,status,origem,nome_completo:id});assert.deepEqual(selecionarTripulacaoAtiva([t("f","00123","ativo","freelancer"),t("a","123","ATIVO"),t("b","456","inativo")]).map(x=>x.id),["a"]);});
