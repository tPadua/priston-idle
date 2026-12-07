import { MENU_BRANDING } from './menu-branding.mjs';

export const LOCAL_MENU_SESSION_KEY='priston.menu.local-qa.v1';
export const MENU_GAME_BOOTSTRAP_KEY='priston.menu.bootstrap.v1';
export const SOURCE_CLASSES=Object.freeze([
  {id:'mechanician',name:'Mechanician',jobCode:2,faction:'Tempskron'},{id:'fighter',name:'Fighter',jobCode:1,faction:'Tempskron'},{id:'pikeman',name:'Pikeman',jobCode:4,faction:'Tempskron'},{id:'archer',name:'Archer',jobCode:3,faction:'Tempskron'},{id:'assassin',name:'Assassin',jobCode:9,faction:'Tempskron',menuArtwork:'SOURCE_DERIVED_CURRENT_CLASS_EXTENSION'},
  {id:'knight',name:'Knight',jobCode:6,faction:'Morion'},{id:'atalanta',name:'Atalanta',jobCode:5,faction:'Morion'},{id:'priestess',name:'Priestess',jobCode:8,faction:'Morion'},{id:'magician',name:'Magician',jobCode:7,faction:'Morion'},{id:'shaman',name:'Shaman',jobCode:10,faction:'Morion',menuArtwork:'SOURCE_DERIVED_CURRENT_CLASS_EXTENSION'}
]);
export const LOCAL_SERVERS=Object.freeze(Object.entries(MENU_BRANDING.serverDisplayNames).map(([id,name])=>({id,name,channels:[name]})));
export function defaultLocalSession(){return{kind:'LOCAL_QA_SESSION',authenticated:false,accountAlias:'',serverId:null,selectedCharacterId:null,characters:[]};}
export function sanitizeSession(value){
  const base=defaultLocalSession();if(!value||value.kind!=='LOCAL_QA_SESSION')return base;
  const characters=Array.isArray(value.characters)?value.characters.slice(0,5).filter(c=>SOURCE_CLASSES.some(k=>k.id===c.classId)&&!(c.id==='qa-fighter'&&c.name==='SourceFighter'&&c.classId==='fighter')).map(c=>({id:String(c.id),name:String(c.name).slice(0,15),classId:String(c.classId),level:Math.max(1,Number(c.level)||1),head:Math.max(0,Math.min(2,Number(c.head)||0)),body:0})):base.characters;
  const requestedId=typeof value.selectedCharacterId==='string'?value.selectedCharacterId:null;
  const selectedCharacterId=characters.some(character=>character.id===requestedId)?requestedId:characters[0]?.id??null;
  return{...base,authenticated:Boolean(value.authenticated),accountAlias:String(value.accountAlias??'').slice(0,30),serverId:LOCAL_SERVERS.some(s=>s.id===value.serverId)?value.serverId:null,selectedCharacterId,characters};
}
export function validateCharacterName(name,characters=[]){const value=String(name??'').trim();if(!value)return{valid:false,reason:'NAME_REQUIRED'};if(value.length>15)return{valid:false,reason:'NAME_TOO_LONG'};if(!/^[A-Za-z0-9]+$/.test(value))return{valid:false,reason:'NAME_INVALID_CHARACTERS'};if(characters.some(c=>String(c.name).toLowerCase()===value.toLowerCase()))return{valid:false,reason:'NAME_DUPLICATE'};return{valid:true,value};}
export function createLocalCharacter(session,input){const current=sanitizeSession(session);if(current.characters.length>=5)return{session:current,error:'CHARACTER_SLOTS_FULL'};const valid=validateCharacterName(input.name,current.characters);if(!valid.valid)return{session:current,error:valid.reason};if(!SOURCE_CLASSES.some(c=>c.id===input.classId))return{session:current,error:'CLASS_INVALID'};const character={id:`local-${input.classId}-${valid.value.toLowerCase()}`,name:valid.value,classId:input.classId,level:1,head:Math.max(0,Math.min(2,Number(input.head)||0)),body:0};return{session:{...current,characters:[...current.characters,character],selectedCharacterId:character.id},character,error:null};}
export function deleteLocalCharacter(session,id){const current=sanitizeSession(session);return{...current,characters:current.characters.filter(c=>c.id!==id),selectedCharacterId:current.selectedCharacterId===id?null:current.selectedCharacterId};}
export function gameplayBootstrap(session){const current=sanitizeSession(session),character=current.characters.find(c=>c.id===current.selectedCharacterId);if(!current.authenticated||!current.serverId||!character)return null;return{contractVersion:1,sessionType:'LOCAL_QA_SESSION',adapter:'LOCAL_QA_SESSION',characterId:character.id,characterName:character.name,classId:character.classId,level:character.level,head:character.head,body:character.body,mapId:19};}
