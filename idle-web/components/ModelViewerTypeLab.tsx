'use client';

import {useState} from 'react';
import MonsterViewerLab from './MonsterViewerLab';
import PlayableCharacterViewerLab from './PlayableCharacterViewerLab';
import ItemProductionQaViewer from './ItemProductionQaViewer';

export default function ModelViewerTypeLab({monsterCatalog,characterCatalog}:{monsterCatalog:any;characterCatalog:any}) {
  const [type,setType]=useState<'MONSTERS'|'PLAYABLE CHARACTERS'|'ITEMS'>('MONSTERS');
  return <><section className="panel"><label>TYPE<select aria-label="TYPE" value={type} onChange={event=>setType(event.target.value as typeof type)}><option value="MONSTERS">MONSTERS</option><option value="PLAYABLE CHARACTERS">PLAYABLE CHARACTERS</option><option value="ITEMS">ITEMS · PRODUCTION QA</option></select></label></section>{type==='MONSTERS'?<MonsterViewerLab catalog={monsterCatalog}/>:type==='PLAYABLE CHARACTERS'?<PlayableCharacterViewerLab catalog={characterCatalog}/>:<ItemProductionQaViewer characterCatalog={characterCatalog}/>}</>;
}
