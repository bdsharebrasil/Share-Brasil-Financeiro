import { useSyncExternalStore } from "react";

export type SelecaoDiarioFlutuante = { aeronaveId: string; matricula: string; ano: number; mes: number };

type EstadoDiarioFlutuante = { aberta: boolean; selecao: SelecaoDiarioFlutuante | null };

let estado: EstadoDiarioFlutuante = { aberta: false, selecao: null };
const ouvintes = new Set<() => void>();

function atualizar(proximo: EstadoDiarioFlutuante) {
  estado = proximo;
  ouvintes.forEach((ouvinte) => ouvinte());
}

function inscrever(ouvinte: () => void) {
  ouvintes.add(ouvinte);
  return () => {
    ouvintes.delete(ouvinte);
  };
}

export function publicarSelecaoDiarioFlutuante(selecao: SelecaoDiarioFlutuante) {
  const atual = estado.selecao;
  if (atual && atual.aeronaveId === selecao.aeronaveId && atual.matricula === selecao.matricula && atual.ano === selecao.ano && atual.mes === selecao.mes) return;
  atualizar({ ...estado, selecao });
}

export function abrirDiarioFlutuante() {
  atualizar({ ...estado, aberta: true });
}

export function fecharDiarioFlutuante() {
  atualizar({ ...estado, aberta: false });
}

export function useDiarioFlutuante() {
  return useSyncExternalStore(inscrever, () => estado);
}
