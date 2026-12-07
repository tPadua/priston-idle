'use client';

import CombinedCharacterViewer from './CombinedCharacterViewer';
import master from '../generated-assets/game/playable-character-master-catalog.json';
import recovery from '../generated-assets/game/playable-character-recovery-catalog.json';
import headVariants from '../generated-assets/game/menu-character-head-variants.json';

function asset(entry:any,part:'body'|'head'){
  const generated=entry?.generated?.[part];if(!generated)return null;
  const motions=(entry.motions??[]).map((motion:any,index:number)=>({...motion,name:motion.name==='STAND'?'Stand':motion.name==='WALK'?'Walk':motion.name==='RUN'?'Run':motion.name,selectionId:`${motion.id??motion.name}:${motion.index??index}`,selectionName:motion.name,start:motion.start,end:motion.end,frameUnit:motion.frameUnit??1,type:motion.loop?'looping':'one-shot'}));
  return{assetBase:entry.runtimeAssetBase??entry.id,bind:{model:generated.model,hash:generated.hash},runtimeData:generated.runtimeData,motionCatalog:motions};
}
export default function MenuCharacterPreview({classId,head=0}:{classId:string;head?:number}){
  const entries=[...master.entries.filter((entry:any)=>!['assassin','shaman'].includes(entry.id)),...recovery.entries];
  const entry=entries.find((candidate:any)=>candidate.id===classId)??entries[0],body=asset(entry,'body'),headAsset=asset(entry,'head');
  if(!body||!headAsset)return <div className="menu-character-unavailable">Character preview is temporarily unavailable.</div>;
  const variant=(headVariants.classes as any)[classId]?.faces?.[Math.max(0,Math.min(2,head))];
  const previewHead=variant?{...headAsset,bind:{...headAsset.bind,model:variant.model,hash:variant.hash},runtimeData:variant.runtimeData}:headAsset;
  return <div className="menu-character-preview" data-testid="menu-character-preview" data-class-id={classId} data-head-index={head}><CombinedCharacterViewer bodyAsset={body} headAsset={previewHead} presentation/></div>;
}
