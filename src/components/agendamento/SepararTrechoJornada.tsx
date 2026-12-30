import { useState } from "react";
import { CalendarPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { abrirNovaJornadaNoTrecho, type JornadaVoo, type ResultadoDiarioJornada } from "@/lib/colaborador-api";
import { errorCode, userFacingMessage } from "@/lib/errors";
import { dataAgenda, dataDoTrecho } from "./agendaOperacionalModel";

type Trecho = JornadaVoo["pernas"][number];

/** Encerra a jornada no trecho anterior e abre outra a partir deste, na data informada. */
export default function SepararTrechoJornada({ jornada, trecho, disabled, aoConcluir }: {
  jornada: Pick<JornadaVoo, "id" | "data" | "numero_jornada" | "pernas">;
  trecho: Trecho;
  disabled?: boolean;
  aoConcluir: (diario?: ResultadoDiarioJornada) => Promise<void> | void;
}) {
  const [aberto, setAberto] = useState(false);
  const [data, setData] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [excedente, setExcedente] = useState(false);
  const posicao = jornada.pernas.findIndex(p => p.id === trecho.id);
  const anterior = jornada.pernas[posicao - 1];
  const seguintes = jornada.pernas.length - posicao - 1;

  const abrir = () => {
    setData(dataDoTrecho(trecho, jornada.data));
    setErro("");
    setExcedente(false);
    setAberto(true);
  };
  const confirmar = async () => {
    if (salvando || !data) return;
    setSalvando(true);
    setErro("");
    try {
      const resultado = await abrirNovaJornadaNoTrecho(jornada.id, trecho.id, { data, ...(excedente ? { confirmar_excedente: true } : {}) });
      setAberto(false);
      await aoConcluir(resultado.diario_bordo);
    } catch (e) {
      if (!excedente && errorCode(e)?.startsWith("limite_jornada")) setExcedente(true);
      else setErro(userFacingMessage(e, "Não foi possível abrir a nova jornada."));
    } finally {
      setSalvando(false);
    }
  };

  return <>
    <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={abrir}>
      <CalendarPlus size={14} className="mr-1.5" aria-hidden /> Abrir nova jornada neste trecho
    </Button>
    <Dialog open={aberto} onOpenChange={valor => { if (!salvando) setAberto(valor); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Abrir nova jornada no trecho {trecho.origem} → {trecho.destino}</DialogTitle>
          <DialogDescription>
            A jornada {jornada.numero_jornada} será encerrada no trecho {anterior?.origem} → {anterior?.destino}, com o corte já registrado.
            Este trecho{seguintes > 0 ? ` e ${seguintes === 1 ? "o seguinte" : `os ${seguintes} seguintes`}` : ""} passa para uma nova jornada, com os mesmos horários.
          </DialogDescription>
        </DialogHeader>
        <label className="space-y-1 text-sm font-medium">
          <span>Data do trecho (UTC)</span>
          <Input type="date" value={data} disabled={salvando} onChange={e => { setData(e.target.value); setErro(""); }} />
        </label>
        {excedente && <p role="alert" className="text-sm text-[color:var(--app-warning)]">A jornada {jornada.numero_jornada} ultrapassa o limite configurado para um tripulante. Confirme para encerrá-la mesmo assim.</p>}
        {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={salvando} onClick={() => setAberto(false)}>Cancelar</Button>
          <Button type="button" disabled={salvando || !data} onClick={() => void confirmar()}>
            {salvando ? "Salvando…" : excedente ? "Encerrar mesmo assim" : `Abrir em ${dataAgenda(data)}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}
