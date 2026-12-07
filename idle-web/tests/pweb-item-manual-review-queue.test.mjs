import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';

const queue=JSON.parse(await readFile(new URL('../../ITEMS/REPORTS/PWEB_ITEM_MANUAL_REVIEW_QUEUE_V1.json',import.meta.url),'utf8'));

test('manual review queue keeps technical armor pairs separate from visual template votes',()=>{
  assert.equal(queue.schema,'PWEB_ITEM_MANUAL_REVIEW_QUEUE_V1');
  assert.equal(queue.armor.length,96);
  assert.equal(queue.armor.reduce((sum,row)=>sum+row.technicalResolution.pairCount,0),1056);
  assert.equal(queue.armor.reduce((sum,row)=>sum+row.technicalResolution.visualVariantCount,0),1052);
  assert.ok(queue.armor.every(row=>row.status==='UNKNOWN'&&row.reviewSource===null));
  assert.ok(queue.armor.every(row=>row.technicalResolution.status==='PWEB_DERIVED_FROM_DIRECT_RULE'&&row.jobRuleEvidence.jobs.length===11));
  assert.ok(!queue.armor.some(row=>row.itemCode==='DA416'));
});

test('manual equipment golden queue contains only explicit human-review cases',()=>{
  assert.deepEqual(queue.equipmentGoldens.map(row=>row.itemCode),['DA118','WA108','DS101']);
  assert.ok(queue.equipmentGoldens.every(row=>row.status==='UNKNOWN'&&row.reviewSource===null));
  assert.equal(queue.summary.armorPending,96);
  assert.equal(queue.summary.equipmentGoldenPending,3);
  assert.match(queue.policy,/No votes are generated automatically/);
  assert.deepEqual(queue.equipmentGoldens.map(row=>row.required),[
    ['body','head','weapon','animations','restore'],
    ['bone32','grip','orientation','stand','walk','run','attack','damage','dead','armor change'],
    ['bone12','orientation','stand','walk','attack','damage','dead','two-hand conflict','unequip'],
  ]);
  assert.ok(queue.equipmentGoldens.every(row=>Object.values(row.checklist).every(value=>value===false)));
});

test('review UI provides quick keys, optional sequence, explicit golden checklist and contact sheet previews',async()=>{
  const [component,core,html]=await Promise.all([
    readFile(new URL('../components/PWebFighterParityLab.tsx',import.meta.url),'utf8'),
    readFile(new URL('../components/PWebCoreCertification.tsx',import.meta.url),'utf8'),
    readFile(new URL('../../ITEMS/REPORTS/PWEB_ARMOR_CONTACT_SHEET_V1.html',import.meta.url),'utf8'),
  ]);
  assert.match(component,/event\.key==='ArrowLeft'/);
  assert.match(component,/event\.key==='ArrowRight'/);
  assert.match(component,/\['1','2','3','4'\]/);
  assert.match(component,/EXPAND FULL SEQUENCE/);
  assert.match(component,/goldenChecklist\[item\]/);
  assert.match(component,/contactItem/);
  assert.match(core,/title: 'Item review queue · armor \+ equipment goldens'.*href: '\/lab\/pweb-player'/);
  assert.match(html,/1,052 unique resolved body asset variants/);
  assert.match(html,/Load BEFORE \/ FRONT \/ BACK/);
  assert.match(html,/const base='\/lab\/pweb-player'/);
  assert.match(html,/never assigns or persists a vote/);
});

test('Facade V5 freeze manifest hashes the unchanged implementation and API contract',async()=>{
  const manifest=JSON.parse(await readFile(new URL('../../ITEMS/REPORTS/PWEB_FACADE_V5_FREEZE_MANIFEST_V1.json',import.meta.url),'utf8'));
  assert.equal(manifest.facadeVersion,5);
  assert.equal(manifest.status,'FROZEN');
  assert.equal(manifest.files.length,7);
  for(const file of manifest.files){
    const bytes=await readFile(new URL('../../'+file.path,import.meta.url));
    assert.equal(bytes.length,file.bytes,file.path+' byte length');
    assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256,file.path+' SHA-256');
  }
  const canonical=manifest.files.map(file=>file.path+'\0'+file.sha256+'\n').join('');
  assert.equal(createHash('sha256').update(canonical).digest('hex'),manifest.aggregateSha256);
});
