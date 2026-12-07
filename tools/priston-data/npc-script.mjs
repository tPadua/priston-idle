// smCharDecode (fileread.cpp): generic Korean directives always apply;
// locale-specific names/chats apply only to that build. Never translate J_CHAT into B_CHAT.
const KEYS={name:'이름',model:'모양파일',level:'레벨',weaponSale:'무기판매',armorSale:'방어구판매',potionSale:'잡화판매',linked:'연결파일',kind:'속성'};
export function parseNpcScript(text,locale='B') {
  const fields={dialogue:[]},variants={};
  for(const [index,raw] of text.split(/\r?\n/).entries()) {
    if(/^\s*\/\//.test(raw))continue;
    const match=/^\s*\*(\S+)\s+(.*?)\s*$/.exec(raw);if(!match)continue;
    const [,key,rawValue]=match,value=rawValue.match(/^"([^"]*)"/)?.[1]??rawValue;
    const localized=/^([A-Z]+)_(NAME|CHAT)$/i.exec(key);
    if(localized){const tag=localized[1].toUpperCase(),kind=localized[2].toUpperCase();const variant=variants[tag]??={dialogue:[],lines:[]};
      if(kind==='NAME'){variant.name=value;if(tag===locale)fields.name=value;}
      else {variant.dialogue.push(value);variant.lines.push(index+1);if(tag===locale)fields.dialogue.push(value);}
    }
    if(key==='대화')fields.dialogue.push(value);
    for(const [field,korean]of Object.entries(KEYS))if(key===korean)fields[field]=value;
  }
  const list=value=>(!value||value==='없음'?[]:value.split(/\s+/).filter(Boolean));
  return {kind:fields.kind??null,name:fields.name??null,model:fields.model??null,level:fields.level!==undefined?Number(fields.level):null,
    sells:{weapons:list(fields.weaponSale),armors:list(fields.armorSale),potions:list(fields.potionSale)},dialogue:fields.dialogue,linkedFile:fields.linked??null,variants};
}
