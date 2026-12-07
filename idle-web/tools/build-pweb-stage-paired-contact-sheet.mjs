import {readFile, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const repoRoot = resolve(import.meta.dirname, '../..');
const reportPath = resolve(repoRoot, 'MAPS/REPORTS/PWEB_STAGE_VISUAL_CERTIFICATION_V4.json');
const outputPath = resolve(repoRoot, 'MAPS/REPORTS/PWEB_STAGE_PAIRED_CONTACT_SHEETS_V1.html');
const report = JSON.parse(await readFile(reportPath, 'utf8'));
if (!Array.isArray(report.rows) || report.rows.length !== 45) throw new Error(`Expected 45 certification rows, found ${report.rows?.length ?? 'none'}`);
const rows = report.rows.map(row => ({
  id: row.id,
  stage: row.stage,
  safe: row.safe,
  textureStatus: row.textureStatus,
  sourceStatus: row.runtime?.status ?? 'UNKNOWN',
  strictReview: row.strictReview?.status ?? 'UNKNOWN',
  enhancedReview: row.enhancedReview?.status ?? 'UNKNOWN',
  thumbnail: row.runtime?.thumbnail ?? row.thumbnail ?? null,
}));
const withoutCapture = rows.filter(row => !row.thumbnail).map(row => row.stage);
if (withoutCapture.length) throw new Error(`Missing Strict source captures for: ${withoutCapture.join(', ')}`);
const embeddedRows = JSON.stringify(rows).replaceAll('<', '\\u003c');

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PWeb Stage Paired Contact Sheets V1</title>
<style>
:root{color-scheme:dark;font:14px/1.4 system-ui,sans-serif;background:#091117;color:#e8f0f3}body{margin:0;padding:22px}h1{margin:0 0 6px}.meta{color:#a8bac3;max-width:1150px}.bar{position:sticky;top:0;background:#091117;padding:10px 0;display:flex;gap:8px;z-index:1;flex-wrap:wrap}.bar button{background:#1c3441;border:1px solid #416070;color:#e8f0f3;border-radius:6px;padding:8px 12px}.bar button[aria-pressed=true]{background:#17645a;border-color:#39a990}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:12px}.card{background:#111c24;border:1px solid #344650;border-radius:8px;overflow:hidden}.card h2{font-size:14px;margin:0;padding:8px 10px}.card img{display:block;width:100%;aspect-ratio:16/9;object-fit:contain;background:#000}.card p{font-size:11px;color:#a8bac3;margin:8px 10px}.triptych{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:2px;background:#000}.triptych figure{min-width:0;margin:0;background:#000}.triptych img{width:100%;aspect-ratio:16/9;object-fit:contain}.triptych figcaption{text-align:center;padding:4px 1px;font-size:10px;font-weight:700;color:#dce9ed;background:#14222a}.badge{color:#e9bf79}.warning{color:#f0bd79}@media(max-width:560px){body{padding:12px}.triptych figcaption{font-size:8px}}
</style></head><body>
<h1>PWeb Stage Paired Contact Sheets V1</h1>
<p class="meta">45 deterministic bounds-camera runtime captures from PWEB_STAGE_VISUAL_CERTIFICATION_V4. Vivid and Crisp are display transforms derived from the exact saved Strict pixels (color controls only; anisotropy is absent). They are contact-sheet previews, never parity PASS evidence. Technical global schedule sample: 23:00; saved batch thumbnail excludes the separate StageNight pass and unknown sky. Strict and Enhanced human votes remain independent and unchanged.</p>
<nav class="bar" aria-label="Contact sheet mode"><button data-mode="TRIPTYCH" aria-pressed="true">45 side-by-side · Strict / Vivid / Crisp</button><button data-mode="STRICT" aria-pressed="false">45 Strict</button><button data-mode="VIVID" aria-pressed="false">45 Vivid</button><button data-mode="CRISP" aria-pressed="false">45 Crisp</button></nav>
<p id="status" class="meta" role="status">Preparing thumbnails…</p><main id="grid" class="grid"></main>
<script>
const rows=${embeddedRows};
const settings={VIVID:{saturation:1.12,contrast:1.06,brightness:1.02,gamma:1,sharpness:0},CRISP:{saturation:1.02,contrast:1.06,brightness:1,gamma:1,sharpness:.16}};
function clamp(x){return Math.min(1,Math.max(0,x))}
function enhance(source,w,h,s){const src=source.data,out=new Uint8ClampedArray(src.length);const chan=(x,y,c)=>src[(Math.min(h-1,Math.max(0,y))*w+Math.min(w-1,Math.max(0,x)))*4+c]/255;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,r=src[i]/255,g=src[i+1]/255,b=src[i+2]/255,l=r*.2126+g*.7152+b*.0722;for(let c=0;c<3;c++){const input=[r,g,b][c];let v=l+(input-l)*s.saturation;v=(v-.5)*s.contrast+.5;v*=s.brightness;v=Math.pow(clamp(v),1/s.gamma);if(s.sharpness){const blur=(chan(x-1,y,c)+chan(x+1,y,c)+chan(x,y-1,c)+chan(x,y+1,c))/4;v+=s.sharpness*(v-blur)}out[i+c]=Math.round(clamp(v)*255)}out[i+3]=src[i+3]}return new ImageData(out,w,h)}
const cache=new Map();async function imageFor(row,mode){const key=row.stage+':'+mode;if(cache.has(key))return cache.get(key);const promise=new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{if(mode==='STRICT'){resolve(row.thumbnail);return}const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;const ctx=canvas.getContext('2d');if(!ctx){reject(Error('2D canvas unavailable'));return}ctx.drawImage(img,0,0);const data=ctx.getImageData(0,0,canvas.width,canvas.height);ctx.putImageData(enhance(data,canvas.width,canvas.height,settings[mode]),0,0);resolve(canvas.toDataURL('image/webp',.9))};img.onerror=()=>reject(Error('Could not decode saved Strict thumbnail'));img.src=row.thumbnail});cache.set(key,promise);return promise}
const grid=document.querySelector('#grid'),status=document.querySelector('#status');let mode='TRIPTYCH',generation=0;
async function show(next){mode=next;const token=++generation;document.querySelectorAll('[data-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode===mode)));grid.replaceChildren();status.textContent='Preparing 45 '+(mode==='TRIPTYCH'?'Strict / Vivid / Crisp comparisons':mode+' thumbnails')+'…';const modes=mode==='TRIPTYCH'?['STRICT','VIVID','CRISP']:[mode];const items=await Promise.all(rows.map(async row=>({row,sources:await Promise.all(modes.map(view=>imageFor(row,view)))})));if(token!==generation)return;for(const {row,sources} of items){const card=document.createElement('article');card.className='card';const title=document.createElement('h2');title.textContent=String(row.id).padStart(2,'0')+' · '+row.stage;card.append(title);if(mode==='TRIPTYCH'){const compare=document.createElement('div');compare.className='triptych';for(let index=0;index<modes.length;index++){const figure=document.createElement('figure'),image=document.createElement('img'),caption=document.createElement('figcaption');image.alt=row.stage+' '+modes[index]+' from same saved Strict camera capture';image.src=sources[index];caption.textContent=modes[index];figure.append(image,caption);compare.append(figure)}card.append(compare)}else{const image=document.createElement('img');image.alt=row.stage+' '+mode+' technical thumbnail';image.src=sources[0];card.append(image)}const note=document.createElement('p');note.innerHTML='Strict vote: '+row.strictReview+' · Enhanced vote: '+row.enhancedReview+(row.stage==='dun-6'?' · <span class="warning">texture PARTIAL</span>':'')+'<br>'+ (mode==='STRICT'?'saved runtime capture':mode==='TRIPTYCH'?'one Strict capture · Vivid/Crisp derived from the same pixels':'derived color preview');card.append(note);grid.append(card)}status.textContent='Displayed '+rows.length+' '+(mode==='TRIPTYCH'?'side-by-side stage comparisons (Strict / Vivid / Crisp)':mode+' thumbnails')+'. Status votes were not changed.'}
document.querySelectorAll('[data-mode]').forEach(button=>button.addEventListener('click',()=>void show(button.dataset.mode)));void show('TRIPTYCH');
</script></body></html>`;

await writeFile(outputPath, html, 'utf8');
console.log(JSON.stringify({outputPath, rows: rows.length, strictThumbnails: rows.length, vividThumbnails: rows.length, crispThumbnails: rows.length, rowsWithoutCapture: 0, strictReviews: [...new Set(rows.map(row => row.strictReview))], enhancedReviews: [...new Set(rows.map(row => row.enhancedReview))], dun6: rows.find(row => row.stage === 'dun-6')?.textureStatus}, null, 2));
