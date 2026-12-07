import { useState } from "react";
import { createRoot } from "react-dom/client";
import { SearchableCombobox } from "@/components/ui/searchableCombobox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import AnexosDinamicosField, { type AnexoLinha } from "@/components/ui/AnexosDinamicosField";
import { guardarRascunho, lerRascunho, type RascunhoPlano } from "@/lib/plano-voo";
import "@/index.css";

function BuscarPorTeclado() {
  const [valor, setValor] = useState("");
  return <main><h1>Selecionar aeronave</h1><SearchableCombobox
    items={[{ id: "a1", label: "PT-ABC · Cessna" }, { id: "a2", label: "PT-XYZ · Cirrus" }]}
    value={valor} onChange={setValor} placeholder="Selecione aeronave" searchPlaceholder="Buscar aeronave..."
  /><output aria-label="Aeronave selecionada">{valor}</output></main>;
}

function AbasEmTelaEstreita() {
  return <main><h1>Seções</h1><Tabs defaultValue="geral">
    <TabsList aria-label="Seções de teste" className="w-full max-w-[375px] justify-start overflow-x-auto whitespace-nowrap">
      <TabsTrigger value="geral">Geral</TabsTrigger><TabsTrigger value="documentos">Documentos</TabsTrigger>
      <TabsTrigger value="historico">Histórico completo</TabsTrigger>
    </TabsList>
    <TabsContent value="geral">Conteúdo geral</TabsContent>
    <TabsContent value="documentos">Conteúdo de documentos</TabsContent>
    <TabsContent value="historico">Conteúdo do histórico</TabsContent>
  </Tabs></main>;
}

function Rascunho() {
  const usuario = "browser-regression-user";
  const [origem, setOrigem] = useState(() => lerRascunho(localStorage, usuario)?.formulario?.adep ?? "");
  function salvar(value: string) {
    setOrigem(value);
    const dados = {
      pernas: [], pernaSelecionadaId: "", formulariosPorPerna: {}, formulario: { adep: value, ades: "SBRJ" },
      contexto: null, coordenadas: {}, rotaAisweb: null, minutosReserva: 30, minutosTaxi: 0,
      ventoKt: 0, combustivelABordo: "", consultaAerodromo: "", aerodromoAtivo: "",
    } as unknown as RascunhoPlano;
    guardarRascunho(localStorage, usuario, dados);
  }
  return <main><h1>Rascunho do plano de voo</h1><label>Origem do voo<input aria-label="Origem do voo" value={origem} onChange={(e) => salvar(e.target.value)} /></label></main>;
}

function RetomarUpload() {
  const [anexos, setAnexos] = useState<AnexoLinha[]>([]);
  const [tentativas, setTentativas] = useState(0);
  async function uploadFile(file: File) {
    const tentativa = tentativas + 1;
    setTentativas(tentativa);
    if (tentativa === 1) throw new Error("Conexão interrompida");
    return { url: `https://arquivos.invalid/${file.name}`, key: `uploads/${file.name}` };
  }
  return <main><h1>Retomar upload</h1><output aria-label="Tentativas de upload">{tentativas}</output><AnexosDinamicosField
    anexos={anexos} onChange={setAnexos} uploadFile={uploadFile} filaAnimada maxAttachments={1}
    allowedTypes={["comprovante"]} heading="Comprovante" accept=".pdf,.png" maxSizeMb={2}
  /><output aria-label="URL do anexo">{anexos[0]?.url ?? ""}</output></main>;
}

const view = new URLSearchParams(location.search).get("view");
const Component = view === "tabs" ? AbasEmTelaEstreita : view === "draft" ? Rascunho : view === "upload" ? RetomarUpload : BuscarPorTeclado;
createRoot(document.getElementById("root")!).render(<Component />);
