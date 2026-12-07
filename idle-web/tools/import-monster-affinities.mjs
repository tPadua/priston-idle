import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

// The local original server corpus is CP949; only undead classification is consumed by skills today.
const folder='../bin/Server/GameServer/Monster', result={};
const decoder=new TextDecoder('euc-kr');
for(const file of fs.readdirSync(folder).filter(f=>/\.inf$/i.test(f)).sort()){
  const text=decoder.decode(fs.readFileSync(path.join(folder,file)));
  const number=key=>Number(text.match(new RegExp('^\\*'+key+'\\s+(-?\\d+)','m'))?.[1]??0);
  result['bin/Server/GameServer/Monster/'+file]={
    kind:/^\*몬스터종족\s+언데드/m.test(text)?'undead':/^\*몬스터종족\s+\uB514\uBA3C/m.test(text)?'demon':'other',
    resistances:{fire:number('불'),ice:number('얼음'),lightning:number('번개'),poison:number('독'),magic:number('매직')},
  };
}
const target='game-data/monster-affinities.json';
if(process.argv.includes('--check'))assert.deepEqual(result,JSON.parse(fs.readFileSync(target,'utf8')));
else fs.writeFileSync(target,JSON.stringify(result));
console.log(JSON.stringify({monsters:Object.keys(result).length,undead:Object.values(result).filter(r=>r.kind==='undead').length,mode:process.argv.includes('--check')?'verified':'generated'}));
