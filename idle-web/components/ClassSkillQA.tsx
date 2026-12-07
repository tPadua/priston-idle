'use client';
import {useRef,useState} from 'react';
import PlayableV01 from './PlayableV01';
import {CLASS_SKILLS,classSkills} from '../lib/gameplay/class-skills.mjs';
import {getPWebClassProfile,PWEB_CLASS_IDS} from '../lib/playable-v01/pweb-class-profiles.mjs';
import type {LocalClassId} from '../lib/local-character-rules';
const weapons:Record<string,string>={fighter:'WA101',mechanician:'WH101',archer:'WS101',pikeman:'WP101',knight:'WS201',atalanta:'WT101',magician:'WM101',priestess:'WM101'};
type Result={classId:string;code:string;name:string;result:string;detail?:string;motion?:string;reason?:string;motionReason?:string};
const pause=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
export default function ClassSkillQA(){
  const [classId,setClassId]=useState<LocalClassId>('fighter'),[weapon,setWeapon]=useState('WA101'),[running,setRunning]=useState(false),[results,setResults]=useState<Result[]>([]),[status,setStatus]=useState('Laboratório isolado. Sem contas, EXP ou recompensas persistidas.');
  const cancelled=useRef(false);
  const wait=async(condition:()=>boolean,timeout=30000)=>{const start=Date.now();while(!condition()){if(cancelled.current)throw Error('Cancelado');if(Date.now()-start>timeout)throw Error('Tempo esgotado');await pause(100);}};
  const canvas=()=>document.querySelector<HTMLCanvasElement>('canvas[data-world-stage]');
  const run=async(ids:readonly string[]=PWEB_CLASS_IDS)=>{cancelled.current=false;setRunning(true);setResults([]);const rows:Result[]=[];
    try{for(const id of ids){setClassId(id as LocalClassId);setWeapon(weapons[id]);setStatus('Carregando '+id);await pause(300);
      await wait(()=>canvas()?.dataset.worldState==='READY'&&canvas()?.dataset.playerJob===String(getPWebClassProfile(id)?.jobCode));
      for(const skill of classSkills(id)){
        if(cancelled.current)throw Error('Cancelado');
        setStatus(`${id}: ${skill.name}`);
        if(skill.passive){rows.push({classId:id,code:skill.skillCode,name:skill.name,result:'PASSIVE'});setResults([...rows]);continue;}
        const prefix=skill.weapons.find((w:string)=>!w.startsWith('DS')),code=prefix?prefix+'01':weapons[id];setWeapon(code);
        await pause(1500);
        window.dispatchEvent(new CustomEvent('prisonidle:skill-qa-prepare',{detail:{code:skill.skillCode}}));await pause(300);
        window.dispatchEvent(new CustomEvent('prisonidle:cast-skill',{detail:{code:skill.skillCode}}));
        await pause(skill.skillCode==='SKILL_CHARGING_STRIKE'?1600:650);
        const data=canvas()?.dataset;rows.push({classId:id,code:skill.skillCode,name:skill.name,result:data?.lastSkillResult??'NO_RESULT',detail:data?.lastSkill,motion:data?.lastSkillMotion,reason:data?.lastSkillReason,motionReason:data?.lastSkillMotionReason});setResults([...rows]);
      }
    }setStatus('Concluído: '+rows.length+' habilidades.');}catch(e){setStatus(e instanceof Error?e.message:String(e));}finally{setRunning(false);}
  };
  const character={id:'qa-'+classId,name:'QA '+classId,classId,level:90,face:1,attributes:{str:200,spirit:300,talent:200,dex:200,health:300},equipment:{weapon:{min:50,max:70},armorDefence:200},skillLevels:Object.fromEntries(classSkills(classId).map((s:{skillCode:string})=>[s.skillCode,1]))};
  return <div className="pv-root" style={{height:'100vh'}}>
    <PlayableV01 key={classId} presentation="V02" character={character} skillQA bag={{gold:0,items:[{code:weapon,name:weapon,category:'WEAPON',qty:1,equipped:true},{code:'DS101',name:'Shield',category:'SHIELD',qty:1,equipped:true}],status:''}}/>
    <aside className="pv-panel" style={{position:'absolute',left:8,top:8,zIndex:100,padding:10,width:300,maxHeight:'85vh',overflow:'auto'}} aria-label="Validação de habilidades">
      <h2>Validação das oito classes</h2><p role="status">{status}</p>
      <button disabled={running} onClick={()=>void run()}>Testar 128 habilidades</button><button disabled={running} onClick={()=>void run([classId])}>Testar classe atual</button><button onClick={()=>{cancelled.current=true;}}>Parar testes</button>
      <label>Classe<select aria-label="Classe de teste" disabled={running} value={classId} onChange={e=>{setClassId(e.target.value as LocalClassId);setWeapon(weapons[e.target.value]);}}>{PWEB_CLASS_IDS.map((id:string)=><option key={id}>{id}</option>)}</select></label>
      <output aria-label="Resultado dos testes" data-complete={!running&&results.length===CLASS_SKILLS.length} data-count={results.length}>{JSON.stringify(results)}</output>
    </aside>
  </div>;
}
