export function classCombatProfile(classId,template,{meleeRange=34}={}){
  const family=template?.code?.slice(0,3),ranged=family==='WS1'||family==='WT1',magic=family==='WM1'&&['magician','priestess'].includes(classId);
  return {classId,mode:magic?'magic':ranged?'ranged':'melee',range:Number.isFinite(template?.range)&&template.range>0?template.range:meleeRange,source:Number.isFinite(template?.range)?'PWEB_PUBLIC_TEMPLATE_RANGE':'LOCAL_MELEE_RANGE'};
}
