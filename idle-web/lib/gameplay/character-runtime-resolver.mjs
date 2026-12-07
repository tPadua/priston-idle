export function resolveCharacterRuntime(id, master, recovery) {
  const entry=recovery.entries.find(e=>e.id===id) ?? master.entries.find(e=>e.id===id);
  if(!entry?.generated?.body || !entry?.generated?.head) throw new Error(`Character runtime unavailable: ${id}`);
  const motions={};
  for(const motion of entry.motions ?? []) {
    const name=motion.name.toUpperCase();
    if(!motions[name]) motions[name]={...motion,startFrame:motion.startFrame??motion.start,endFrame:motion.endFrame??motion.end};
  }
  for(const name of ['STAND','WALK','RUN']) if(!motions[name]) throw new Error(`${id}: missing ${name}`);
  const part=name=>({model:entry.generated[name].model,runtime:entry.generated[name].runtimeData,motionsRuntime:entry.generated[name].runtimeData});
  return {id,className:entry.className??entry.displayName,assetBase:entry.runtimeAssetBase??entry.id,stand:motions.STAND,motions,body:part('body'),head:part('head'),sourceStatus:entry.runtimeAssetBase?'SOURCE_LIMITED':'SOURCE_COMPLETE'};
}

// Reuse the existing evaluators through a data-shape boundary adapter.
export function adaptCharacterRuntime(runtime) {
  const motions={};
  for(const [name,value] of Object.entries(runtime.motions??{})) motions[name.toUpperCase()]=Array.isArray(value)?{bones:value}:value;
  motions.STAND??={bones:runtime.bones};
  return {...runtime,motions};
}
