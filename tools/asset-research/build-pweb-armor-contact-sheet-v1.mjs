import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';

const root=process.cwd();
const queuePath=path.resolve(root,'ITEMS/REPORTS/PWEB_ITEM_MANUAL_REVIEW_QUEUE_V1.json');
const outputPath=path.resolve(root,'ITEMS/REPORTS/PWEB_ARMOR_CONTACT_SHEET_V1.html');
const queue=JSON.parse(await readFile(queuePath,'utf8'));
const variants=queue.armor.flatMap(template=>template.technicalResolution.visualVariants.map(variant=>({
  code:template.itemCode,
  pairCount:template.technicalResolution.pairCount,
  job:variant.representativeJob,
  jobs:variant.jobs,
  bodyAsset:variant.bodyAsset,
  evidenceStatus:template.technicalResolution.status,
  reviewStatus:template.visualTemplateReview.status,
  reviewed:variant.reviewed===true,
})));
const data=JSON.stringify(variants).replaceAll('<','\\u003c');
const html=`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PWEB Armor Visual Contact Sheet V1</title>
<style>
:root{color-scheme:dark;font:14px/1.45 system-ui,sans-serif;background:#0c1217;color:#eaf1f4}*{box-sizing:border-box}body{margin:0;padding:22px;max-width:1500px;margin-inline:auto}h1{margin:0 0 8px;font-size:25px}.lede{color:#b4c3ca;max-width:950px}.top{position:sticky;top:0;z-index:2;background:#0c1217ed;padding:12px 0;border-bottom:1px solid #263740;backdrop-filter:blur(10px)}input,button{font:inherit;color:inherit;background:#19272f;border:1px solid #40535e;border-radius:7px;padding:8px 11px}button{cursor:pointer}button:hover{border-color:#76bfdd}.grid{display:grid;gap:8px;margin-top:14px}.template{border:1px solid #293b45;border-radius:10px;background:#111b21}.template summary{padding:11px;cursor:pointer;font-weight:650}.variant-list{display:grid;gap:6px;padding:0 10px 10px}.variant{display:grid;grid-template-columns:minmax(100px,1.2fr) minmax(80px,.5fr) minmax(200px,2fr) minmax(160px,1fr) auto;align-items:center;gap:10px;padding:9px;border:1px solid #293b45;border-radius:8px;background:#152128;font-size:12px}.path{overflow-wrap:anywhere;color:#b8cbd4}.badge{color:#a6d9be}.preview{margin-top:20px;padding:14px;border:1px solid #38515e;border-radius:10px;background:#111b21}.preview h2{margin:0 0 4px;font-size:18px}.preview p{color:#adbec6}.triptych{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.shot{border:1px solid #2e424c;border-radius:7px;overflow:hidden}.shot h3{margin:0;padding:7px;font-size:12px;background:#18262e}.shot iframe{display:block;width:100%;height:420px;border:0;background:#111a20}.hint{font-size:12px;color:#9fb1ba}.empty{padding:20px;color:#a9bac1}@media(max-width:800px){body{padding:12px}.variant{grid-template-columns:1fr;gap:4px}.triptych{grid-template-columns:1fr}.shot iframe{height:360px}}
</style></head><body>
<h1>PWEB Armor Visual Contact Sheet · V1</h1>
<p class="lede">96 template units · 1,056 technical item/job pairs · ${variants.length.toLocaleString('en-US')} unique resolved body asset variants. Variants sharing a body asset appear once with all matching jobs. Evidence describes resolver status only; this page never assigns or persists a vote.</p>
<div class="top"><label>Filter code, job, or body asset <input id="filter" type="search" placeholder="DA118, job 1, tmabcd/b018…"></label> <span id="count"></span></div>
<div id="grid" class="grid"></div>
<section class="preview" id="preview"><h2>On-demand live thumbnails</h2><p>Select “Load BEFORE / FRONT / BACK” on any asset. The three views use the shared Fighter runtime and do not save votes. Review parity in strict mode.</p><div class="triptych" id="triptych"></div><p class="hint">3D previews are generated on demand in the browser; they are not pre-rendered raster images. Enhanced/global color mode is not applied by this review sheet.</p></section>
<script>
const variants=${data};const base='/lab/pweb-player';const grid=document.querySelector('#grid'),count=document.querySelector('#count'),filter=document.querySelector('#filter'),triptych=document.querySelector('#triptych');
function render(){const q=filter.value.trim().toLowerCase();const rows=variants.filter(v=>!q||[v.code,v.bodyAsset,String(v.job),v.jobs.join(',')].join(' ').toLowerCase().includes(q));count.textContent=rows.length+' / '+variants.length+' asset variants';const byCode=new Map();for(const row of rows){if(!byCode.has(row.code))byCode.set(row.code,[]);byCode.get(row.code).push(row)}grid.replaceChildren(...[...byCode].map(([code,items])=>{const details=document.createElement('details');details.className='template';const summary=document.createElement('summary');summary.textContent=code+' · '+items[0].pairCount+' technical job pairs · '+items.length+' visible asset variants';details.append(summary);const list=document.createElement('div');list.className='variant-list';for(const item of items){const row=document.createElement('div');row.className='variant';const label=document.createElement('strong');label.textContent=item.code+' · job '+item.job;const jobs=document.createElement('span');jobs.textContent='same asset jobs: '+item.jobs.join(', ');const asset=document.createElement('span');asset.className='path';asset.textContent=item.bodyAsset;const evidence=document.createElement('span');evidence.className='badge';evidence.textContent=item.evidenceStatus+' · '+(item.reviewed?'human reviewed':'not reviewed');const button=document.createElement('button');button.textContent='Load BEFORE / FRONT / BACK';button.addEventListener('click',()=>load(item));row.append(label,jobs,asset,evidence,button);list.append(row)}details.append(list);return details}))}
function load(item){document.querySelector('#preview h2').textContent=item.code+' · job '+item.job+' · '+item.bodyAsset;triptych.replaceChildren(...['before','front','back'].map(view=>{const card=document.createElement('div');card.className='shot';const title=document.createElement('h3');title.textContent=view.toUpperCase();const frame=document.createElement('iframe');frame.loading='lazy';frame.title=item.code+' job '+item.job+' '+view;frame.src=base+'?contactItem='+encodeURIComponent(item.code)+'&job='+item.job+'&view='+view;card.append(title,frame);return card}));document.querySelector('#preview').scrollIntoView({behavior:'smooth',block:'start'})}
filter.addEventListener('input',render);render();
</script></body></html>`;
await writeFile(outputPath,html,'utf8');
console.log(`Wrote ${path.relative(root,outputPath)} with ${queue.armor.length} templates and ${variants.length} variants; no votes were changed.`);
