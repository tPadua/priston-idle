// Public creation table Mm, 2026-11-06 bundle, UTF-16 offsets 12800-14100.
/** @type {Record<string,[number,string,string,string,number]>} */
const rows={fighter:[1,'b001','tmh-b','M1',66],mechanician:[2,'a001','tmh-a','M1',66],archer:[3,'d001','tfh-d','M2',67],pikeman:[4,'c001','tmh-c','M4',58],atalanta:[5,'mb001','mfh-b','M2',67],knight:[6,'ma001','mmh-a','M1',66],magician:[7,'md001','mmh-d','M3',102],priestess:[8,'mc001','mfh-c','M5',95]};
export function getPWebClassProfile(classId,face=1){
  const row=rows[classId];if(!row)return null;
  const [jobCode,bodyPackage,headPrefix,family,bones]=row,selected=Math.max(1,Math.min(3,Math.trunc(Number(face)||1)));
  return {classId,jobCode,jobMask:1<<(jobCode-1),bodyPackage,headPackage:headPrefix+String(selected).padStart(2,'0'),faces:[1,2,3].map(n=>headPrefix+String(n).padStart(2,'0')),family,bones,skeleton:`char/tmabcd/${family.toLowerCase()}bip`,face:selected,requestedFace:face,faceFallback:selected!==face};
}
export const PWEB_CLASS_IDS=Object.freeze(Object.keys(rows));
/** Select only declared clips; raw masks are passed to the exact-selector animation controller. */
export function resolveClassMotion(metadata,profile,state,itemCode='none',map=2){
  const normalized=state==='IDLE'?'stand':state.toLowerCase();
  const item=map===1&&['stand','walk','run'].includes(normalized)?'none':itemCode??'none';
  let matches=metadata.motions.filter(row=>row.state===normalized&&(!row.jobs||(row.jobs&profile.jobMask)!==0)&&(!row.map||(row.map&map)!==0)&&(!row.items?.length||row.items.includes(item))&&!row.skill);
  if(!matches.length&&item!=='none')matches=metadata.motions.filter(row=>row.state===normalized&&(!row.jobs||(row.jobs&profile.jobMask)!==0)&&(!row.map||(row.map&map)!==0)&&(!row.items?.length||row.items.includes('none'))&&!row.skill);
  if(!matches.length&&normalized==='attack'&&map!==2)return resolveClassMotion(metadata,profile,state,itemCode,2);
  const motion=matches[0];if(!motion)return null;
  return {clip:motion.clip,motion,selectors:{...(motion.map===undefined?{}:{map:motion.map}),...(motion.jobs===undefined?{}:{jobs:motion.jobs}),...(motion.items?.length?{item:motion.items.includes(item)?item:'none'}:{})},candidates:matches.map(row=>row.clip)};
}
