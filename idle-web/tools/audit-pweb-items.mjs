import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const root=process.cwd(),snapshot=path.resolve(root,'../../PWEB_LIVE/2026-11-06');
const manifest=JSON.parse(fs.readFileSync(path.join(snapshot,'manifest.json')));
const entry=manifest.files.find(row=>row.url==='https://cdn.pweb.world/assets/items.json'&&row.status===200);
if(!entry)throw new Error('Catálogo ausente no snapshot');
const bytes=fs.readFileSync(path.join(snapshot,entry.file));
if(crypto.createHash('sha256').update(bytes).digest('hex')!==entry.sha256)throw new Error('Hash divergente');
const published=JSON.parse(bytes),local=JSON.parse(fs.readFileSync('game-data/items.json'));
const grouped=new Map();for(const item of local){if(!grouped.has(item.code))grouped.set(item.code,[]);grouped.get(item.code).push(item);}
const fields={attackSpeed:item=>item.stats?.attackSpeed,critical:item=>item.stats?.critical};
const rows=published.map(item=>{const candidates=grouped.get(item.code)??[];const differences=[];
  if(candidates.length===1){const old=candidates[0];if(old.name!==item.name)differences.push({field:'name',local:old.name,pweb:item.name});
    for(const [field,read]of Object.entries(fields))if(item[field]!==undefined&&read(old)!==item[field])differences.push({field,local:read(old)??null,pweb:item[field]});
  }
  return {code:item.code,name:item.name,status:!candidates.length?'MISSING_LOCAL':candidates.length>1?'AMBIGUOUS_LOCAL':differences.length?'DIFFERENT':'NO_DIFFERENCE_IN_CHECKED_FIELDS',localCandidates:candidates.length,differences};});
const report={source:entry.url,sha256:entry.sha256,generatedAt:new Date().toISOString(),counts:{publicRecords:published.length,localRecords:local.length,...Object.fromEntries([...new Set(rows.map(row=>row.status))].map(status=>[status,rows.filter(row=>row.status===status).length]))},checkedFields:['name',...Object.keys(fields)],limitations:'Não verifica atributos rolados, preços de NPC, requisitos, ícones nem renderização. Igualdade nos campos verificados não declara paridade do item.',rows};
fs.writeFileSync('../docs/gameplay/pweb-item-audit-current.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report.counts));
