import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
const source='../src/Language/Brazil/b_sinSkill_Info.h',tableSource='../src/sinbaram/sinSkill_Info.cpp';
const text=new TextDecoder('windows-1252').decode(fs.readFileSync(source));
const clean=new TextDecoder('windows-1252').decode(fs.readFileSync(tableSource)).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,'');
const tables={};
for(const match of clean.matchAll(/(?:int|float|short)\s+(\w+)\s*((?:\[\s*\d*\s*\])+?)\s*=\s*(\{)/g)){
 let i=match.index+match[0].length,depth=1;while(i<clean.length&&depth){if(clean[i]==='{')depth++;if(clean[i]==='}')depth--;i++;}
 const body=clean.slice(match.index+match[0].length-1,i).replaceAll('{','[').replaceAll('}',']').replace(/,\s*\]/g,']').replace(/(\d)\.[fF]\b/g,'$1.0').replace(/(\d)[fF]\b/g,'$1');
 try{const value=JSON.parse(body);if(value.length===10)tables[match[1]]=value;}catch{}
}
const starts=[...text.matchAll(/\{\s*"([^"\n]+)"\s*,\s*"([^"\n]*)"\s*,\s*(\d+)\s*,/g)];
const classes=['mechanician','fighter','pikeman','archer','knight','atalanta','priestess','magician'];
const normalize=s=>s.replace(/[^a-z0-9]/gi,'').toLowerCase();
const rows=[];
for(let i=0;i<Math.min(128,starts.length);i++){
 const m=starts[i],chunk=text.slice(m.index,starts[i+1]?.index??text.length),tail=chunk.match(/\b(F_\w+)\s*,\s*(SKILL_\w+)\s*,\s*(SIN_SKILL_USE_\w+)\s*,\s*(\w*)\s*\}/);
 if(!tail)throw new Error('Unparsed skill '+m[1]);
 const numbers=chunk.slice(m[0].length).match(/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/),weaponGroup=[...chunk.matchAll(/\{([^{}]*)\}/g)][1]?.[1]??'';
 const classId=classes[Math.floor(i/16)],sourceRank=i%16+1,rank=tail[2]==='SKILL_DIVINE_PIERCING'?16:tail[2]==='SKILL_SWORD_OF_JUSTICE'?13:sourceRank,base=tail[4].replace(/_?(UseMana|Mana)$/i,'');
 const prefix=normalize(base&&base!=='0'?base:tail[1].slice(2));
 const related=Object.keys(tables).filter(k=>normalize(k).startsWith(prefix));
 const wikiPath=`public/data/pweb/quests/skill.${{fighter:1,mechanician:2,archer:3,pikeman:4,atalanta:5,knight:6,magician:7,priestess:8}[classId]}.${String(rank).padStart(2,'0')}.json`;
 const wiki=fs.existsSync(wikiPath)?JSON.parse(fs.readFileSync(wikiPath,'utf8')):null;
 rows.push({classId,rank,tier:Math.floor((rank-1)/4)+1,name:wiki?.title??m[1],description:m[2],reqLevel:Number(m[3]),skillCode:tail[2],code:tail[1],passive:tail[3]==='SIN_SKILL_USE_NOT',weapons:[...weaponGroup.matchAll(/sin([A-Z]+\d)/g)].map(x=>x[1]),staminaBase:Number(numbers?.[1]??0),staminaPerPoint:Number(numbers?.[2]??0),requireMastery:[Number(numbers?.[3]??0),Number(numbers?.[4]??0)],mana:tables[tail[4]]??Array(10).fill(0),tablePrefix:base,tables:related,sourceLine:text.slice(0,m.index).split('\n').length});
}
if(rows.length!==128||classes.some(id=>rows.filter(r=>r.classId===id).length!==16))throw new Error('Expected 16 source skills for each of eight classes');
const result={schema:'PRISTON_EIGHT_CLASS_SKILLS_V1',source,sourceSha256:crypto.createHash('sha256').update(fs.readFileSync(source)).digest('hex'),tableSource,tables,skills:rows};
fs.writeFileSync('game-data/class-skills.json',JSON.stringify(result,null,2));console.log(JSON.stringify({skills:rows.length,tables:Object.keys(tables).length,classes:Object.fromEntries(classes.map(id=>[id,rows.filter(s=>s.classId===id).length]))}));
