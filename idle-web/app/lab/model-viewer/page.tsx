import catalog from '../../../generated-assets/game/monster-master-catalog.json';
import characterCatalog from '../../../generated-assets/game/playable-character-master-catalog.json';
import recoveryCharacterCatalog from '../../../generated-assets/game/playable-character-recovery-catalog.json';
import ModelViewerTypeLab from '../../../components/ModelViewerTypeLab';
export default function Page(){const characters={...characterCatalog,entries:[...characterCatalog.entries.filter((entry:any)=>!['assassin','shaman'].includes(entry.id)),...recoveryCharacterCatalog.entries],summary:{...characterCatalog.summary,classes:10,recoveryQaPassed:recoveryCharacterCatalog.entries.length}};return <><h1>Model Viewer / QA Lab</h1><p className="muted">The existing Model Viewer is reused for source-backed playable characters; Assassin and Shaman now carry browser-validated recovery provenance.</p><ModelViewerTypeLab monsterCatalog={catalog} characterCatalog={characters}/></>;} 
