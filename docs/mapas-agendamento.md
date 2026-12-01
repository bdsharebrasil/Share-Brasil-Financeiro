# Camadas da Agenda de Voos

A agenda, o plano de voo e o rastreio usam MapLibre. Terrestre usa OpenStreetMap; satélite usa Esri. ENRC-H e ENRC-L usam cartas oficiais georreferenciadas do GeoAISWEB/DECEA.

## Integração

O frontend solicita os tiles ao Worker configurado em VITE_API_URL (padrão https://api.share-brasil.com):

- GET /api/cartas/camadas: catálogo e disponibilidade por família.
- GET /api/cartas/enrc/alta/{z}/{x}/{y}: ENRC-H.
- GET /api/cartas/enrc/baixa/{z}/{x}/{y}: ENRC-L.

O Worker descobre as camadas em GetCapabilities e solicita GetMap em EPSG:3857, PNG de 256x256. A conversão de coordenadas XYZ para BBOX ocorre no backend. Tiles válidos ficam em cache por 5 minutos; respostas de erro não são cacheadas.

Não é necessário configurar VITE_MAPA_ENRC_ALTA_TILES nem VITE_MAPA_ENRC_BAIXA_TILES. Essas variáveis pertenciam à implementação anterior. A API AISWEB de documentos e o serviço WMS de imagens de mapa têm funções diferentes; a chave AISWEB permanece no backend.

## Diagnóstico

Verificar o status e o campo detail em /api/cartas/camadas. Para testar o mapa, usar /api/cartas/enrc/alta/8/94/145 e /api/cartas/enrc/baixa/8/94/145, que cobrem São Paulo. A resposta deve ser image/png, não JSON nem HTML.

No backend: node --import tsx --test tests/geoaisweb*.test.mjs e node --import tsx scripts/verificar-cartas-enrc.mjs. O segundo comando verifica a fonte oficial pela rede.

HTTP 400 indica coordenadas inválidas; 404 indica família ausente no catálogo; 429 indica limite de consultas; 502 contém detalhes de uma falha na integração ou na origem. Um erro do mapa, por si só, não comprova indisponibilidade geral do DECEA.

Verificar cobertura, ciclo AIRAC, vigência e NOTAM. A seleção preserva a rota e os marcadores.
