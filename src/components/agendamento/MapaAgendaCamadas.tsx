import type { StyleSpecification } from "react-map-gl/maplibre";
import { Layers3 } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { API_BASE } from "@/lib/api";

export type ModoMapaAgenda = "terrestre" | "satelite" | "alta" | "baixa";
export const modosMapaAgenda = [
  { id: "terrestre", nome: "Terrestre" },
  { id: "satelite", nome: "Satélite" },
  { id: "alta", nome: "Carta de rota de alta altitude (ENRC-H)" },
  { id: "baixa", nome: "Carta de rota de baixa altitude (ENRC-L)" },
] as const;
const TILES_ENRC = (modo: "alta" | "baixa") => `${API_BASE}/api/cartas/enrc/${modo}/{z}/{x}/{y}`;
export function cartaDisponivel(modo: ModoMapaAgenda) {
  return modo === "alta" || modo === "baixa";
}
export function estiloMapaAgenda(modo: ModoMapaAgenda): StyleSpecification {
  const raster = (tiles: string, attribution: string, maxzoom = 19) => ({ type: "raster" as const, tiles: [tiles], tileSize: 256, maxzoom, attribution });
  if (modo === "alta" || modo === "baixa") {
    const legenda = modo === "alta" ? "ENRC-H" : "ENRC-L";
    return { version: 8, sources: { carta: raster(TILES_ENRC(modo), `Carta ${legenda} · GeoAISWEB/DECEA`, 18) }, layers: [{ id: "carta", type: "raster", source: "carta" }] };
  }
  if (modo === "terrestre") return { version: 8, sources: { base: raster("https://tile.openstreetmap.org/{z}/{x}/{y}.png", "© OpenStreetMap contributors") }, layers: [{ id: "base", type: "raster", source: "base" }] };
  return { version: 8, sources: { imagem: raster("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", "Imagens © Esri"), rotulos: raster("https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", "Rótulos © Esri") }, layers: [{ id: "satelite", type: "raster", source: "imagem" }, { id: "nomes", type: "raster", source: "rotulos" }] };
}
export function SeletorMapaAgenda({ modo, aoMudar }: { modo: ModoMapaAgenda; aoMudar: (m: ModoMapaAgenda) => void }) {
  return (
    <Select value={modo} onValueChange={valor => aoMudar(valor as ModoMapaAgenda)}>
      <SelectTrigger aria-label="Modo de visualização do mapa" className="w-[min(21rem,calc(100vw-5rem))] gap-2 text-left">
        <Layers3 size={16} className="shrink-0 text-muted-foreground" aria-hidden />
        <span className="min-w-0 flex-1 truncate"><SelectValue /></span>
      </SelectTrigger>
      <SelectContent>
        {modosMapaAgenda.map(m => <SelectItem key={m.id} value={m.id}>{m.nome}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
export function AvisoCartaAgenda({ modo, erro }: { modo: ModoMapaAgenda; erro?: boolean }) {
  if ((modo !== "alta" && modo !== "baixa") || !erro) return null;
  const nome = modo === "alta" ? "ENRC-H" : "ENRC-L";
  return <div role="status" className="absolute inset-x-3 top-12 z-10 rounded-lg border border-[color:var(--app-warning-line)] bg-[var(--app-warning-soft)] p-3 text-xs text-[color:var(--app-warning)]">Não foi possível carregar a camada {nome}. Como alternativa, consulte as cartas individuais em <strong>Plano de Voo → Aeródromos</strong> ou acesse a carta vigente no <a href="https://geoaisweb.decea.mil.br/" target="_blank" rel="noopener noreferrer" className="font-semibold underline">GeoAISWEB</a>.</div>;
}
