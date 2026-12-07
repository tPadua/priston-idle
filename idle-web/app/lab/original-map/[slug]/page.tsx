import fs from 'node:fs/promises';
import path from 'node:path';
import {notFound} from 'next/navigation';
import OriginalStagePreview from '../../../../components/OriginalStagePreview';
import PlayerRuntimeQa from '../../../../components/PlayerRuntimeQa';

const supported = new Set(['slab', 'ancientw', 'seaa']);

export default async function Page({params,searchParams}:{params:Promise<{slug:string}>;searchParams:Promise<{play?:string}>}) {
  const [{slug},{play}] = await Promise.all([params,searchParams]);
  if (!supported.has(slug)) notFound();
  const root = process.cwd();
  const packageRoot = path.join(root, 'generated-assets/game/maps-by-slug', slug);
  let audit:any, metadata:any, snapshot:any;
  try {
    [audit, metadata, snapshot] = await Promise.all([
      fs.readFile(path.join(packageRoot, 'source-audit.json'), 'utf8').then(JSON.parse),
      fs.readFile(path.join(packageRoot, 'metadata.json'), 'utf8').then(JSON.parse),
      fs.readFile(path.join(root, `public/data/pweb/stages/${slug}.json`), 'utf8').then(JSON.parse)
    ]);
  } catch {
    notFound();
  }

  if (play === '1') return <main style={{maxWidth:1440,margin:'0 auto',padding:'20px 18px',color:'#edf0e9'}}>
    <a href={`/lab/original-map/${slug}`} style={{color:'#a9c98e'}}>← Voltar à inspeção do mapa</a>
    <p style={{color:'#bac2b7'}}>Teste local de movimento com colisão do terreno Original. Personagem inicial: Fighter. {slug==='ancientw'?'Seis modelos e animações originais de mobs aparecem como amostras visuais na zona de entrada; seleção é apenas para inspeção, sem combate, IA, drops, NPCs ou missões.':'População, NPCs, missões e transições ainda não estão conectados.'}</p>
    <PlayerRuntimeQa initialCharacterId="fighter" originalStage={{slug,name:snapshot.field.name,publicPwebId:audit.identity.publicPwebId,metadata}} />
  </main>;

  return <main style={{maxWidth:1440,margin:'0 auto',padding:'28px 22px',color:'#edf0e9'}}>
    <a href="/lab/map-runtime" style={{color:'#a9c98e'}}>← Catálogo de mapas</a>
    <p><a href={`/lab/original-map/${slug}?play=1`} style={{display:'inline-block',marginTop:12,padding:'10px 14px',borderRadius:8,background:'#769b55',color:'#10170e',fontWeight:700}}>Entrar no teste de movimento</a></p>
    <h1 style={{marginBottom:6}}>{snapshot.field.name}</h1>
    <p style={{color:'#bac2b7',marginTop:0}}>Inspeção do cenário Original por slug <code>{slug}</code>. O terreno também pode ser carregado no laboratório de movimento; monstros, NPCs, missões e transições ainda não estão conectados a este mapa.</p>
    <OriginalStagePreview slug={slug}/>
    <section style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(170px,1fr))',gap:10,margin:'18px 0'}}>
      {[
        ['ID público PWeb',audit.identity.publicPwebId],['Vértices',metadata.vertexCount],['Faces visuais',metadata.faceCount],
        ['Faces de colisão',audit.terrain.counts.faces],['Células de colisão',audit.terrain.counts.cells],
        ['Texturas',`${audit.texturesExported}/${audit.textureReferences}`],['Pacote',`${(audit.totalOutputBytes/1048576).toFixed(1)} MiB`],['Índice terreno',audit.cellIndexStatus]
      ].map(([label,value])=><div key={label} style={{background:'#1a211b',border:'1px solid #343c35',borderRadius:10,padding:12}}><small style={{color:'#aeb9aa'}}>{label}</small><div style={{fontWeight:650,marginTop:5}}>{value}</div></div>)}
    </section>
    <h2>População publicada pelo PWeb</h2>
    <p style={{color:'#bac2b7'}}>Dados de catálogo para orientar a integração posterior; ainda não estão conectados a spawns de runtime neste mapa.</p>
    <ul>{snapshot.population.monsters.map((monster:any)=><li key={monster.name}>{monster.name} — nível {monster.level}, {monster.pct}%</li>)}</ul>
    <p><a href={`/api/generated-original-map/${slug}/terrain.json`} target="_blank" rel="noreferrer">Abrir dados compactos de colisão</a></p>
    <details><summary>Detalhes da recuperação do índice</summary><pre style={{whiteSpace:'pre-wrap',color:'#bac2b7'}}>{audit.cellIndexError}</pre></details>
  </main>;
}
