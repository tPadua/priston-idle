import catalog from '../../../generated-assets/game/map-master-catalog.json';
import MapQaLab from '../../../components/MapQaLab';
// playerMetadata is intentionally not loaded in Map QA mode; this route is map-only.

export default function Page() {
  return <><h1>Map QA Lab — source fields</h1><p className="warning">Map inspection only. Fighter, movement, combat, click-to-move and gameplay camera are intentionally not loaded.</p><p className="muted">{catalog.summary.fields} source fields / {catalog.summary.stageFound} stage parses / {catalog.summary.productionReady} production-ready / {catalog.summary.sourceAssetLimitations} source limitations.</p><section className="panel"><h2>Pacotes Original por slug</h2><p>Estes mapas usam a identidade pública do snapshot e não ocupam IDs numéricos do catálogo legado.</p><ul><li><a href="/lab/original-map/slab">Inspecionar Laboratório Secreto (Slab)</a></li><li><a href="/lab/original-map/ancientw">Inspecionar Arma Antiga (AncientW)</a></li><li><a href="/lab/original-map/seaa">Inspecionar Abismo do Mar (SeaA)</a></li></ul></section><MapQaLab catalog={catalog}/></>;
}
