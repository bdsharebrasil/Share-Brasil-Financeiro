import { useEffect, useState } from "react";
import { buscarCotistasAeronave } from "@/lib/colaborador-api";

const ehUuid = (valor: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(valor);

type Props = {
  despesaCliente: boolean;
  pagoPor: string | null;
  registradoPor: string | null;
  aeronaveId: string | null;
};

/** Despesa Share mostra quem registrou; despesa de cliente mostra `lancamentos.pago_por`. */
export function CampoPagoPor({ despesaCliente, pagoPor, registradoPor, aeronaveId }: Props) {
  const valor = (despesaCliente ? pagoPor : registradoPor)?.trim() ?? "";
  const idCotista = despesaCliente && ehUuid(valor);
  const [nomeCotista, setNomeCotista] = useState<string | null>(null);

  useEffect(() => {
    setNomeCotista(null);
    if (!idCotista || !aeronaveId) return;
    let ativo = true;
    void buscarCotistasAeronave(aeronaveId).then(({ cotistas }) => {
      const cotista = cotistas.find((item) =>
        [item.id, item.cliente_id, item.socio_id, ...(item.cotista_ids ?? [])].includes(valor));
      if (ativo) setNomeCotista(cotista?.nome ?? null);
    }).catch(() => { if (ativo) setNomeCotista(null); });
    return () => { ativo = false; };
  }, [idCotista, aeronaveId, valor]);

  const texto = idCotista ? nomeCotista ?? "Cotista não identificado"
    : ehUuid(valor) ? "Usuário não identificado" : valor || "—";

  return <div><dt>Pago por</dt><dd>{texto}</dd></div>;
}
