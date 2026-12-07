'use client';
import {useEffect,useRef,useState} from 'react';
type Member={id:string;name:string;classId:string;face:number;level:number;stage:string;position:{x:number;y:number;z:number};vitals:{hp:number;maxHp:number;alive:boolean}};
export function LocalPartyPanel({username,password,characterId,onRevived}:{username:string;password:string;characterId:string;onRevived:()=>void}){
  const [open,setOpen]=useState(false),[target,setTarget]=useState(''),[message,setMessage]=useState(''),[members,setMembers]=useState<Member[]>([]),[invites,setInvites]=useState<{id:string;name:string}[]>([]);
  const revivedRef=useRef(onRevived);revivedRef.current=onRevived;
  const presence=useRef<unknown>(null),seen=useRef(new Set<string>()),busy=useRef(false);
  useEffect(()=>{let disposed=false;
    const request=async(action:string,extra:Record<string,unknown>={})=>{
      const response=await fetch('/api/local-party',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password,characterId,action,...extra})});
      const result=await response.json();if(disposed)return result;
      if(result.ok){setMembers(result.members);setInvites(result.invitations);const events=(result.events??[]).filter((e:{id:string})=>!seen.current.has(e.id));for(const e of events){seen.current.add(e.id);if(e.kind==='revive')revivedRef.current();}
        window.dispatchEvent(new CustomEvent('prisonidle:party-state',{detail:{members:result.members,events}}));
      }else setMessage(result.error);return result;
    };
    const update=(e:Event)=>{presence.current=(e as CustomEvent).detail;};
    const command=(e:Event)=>{const d=(e as CustomEvent).detail;void request(d.action,d.extra).catch(()=>setMessage('Grupo: sem resposta do servidor.'));};
    const cast=(e:Event)=>{const d=(e as CustomEvent).detail;void request('cast',{target:d.target,skillCode:d.code}).then(result=>{if(!disposed)window.dispatchEvent(new CustomEvent('prisonidle:party-cast-result',{detail:{token:d.token,...result}}));}).catch(()=>window.dispatchEvent(new CustomEvent('prisonidle:party-cast-result',{detail:{token:d.token,ok:false,error:'Sem resposta do servidor.'}})));};
    const timer=setInterval(()=>{if(!presence.current||busy.current)return;busy.current=true;void request('presence',{presence:presence.current,ack:[...seen.current]}).catch(()=>setMessage('Grupo: sem resposta do servidor.')).finally(()=>{busy.current=false;});},1000);
    window.addEventListener('prisonidle:party-presence',update);window.addEventListener('prisonidle:party-command',command);window.addEventListener('prisonidle:party-cast',cast);
    return()=>{disposed=true;clearInterval(timer);window.removeEventListener('prisonidle:party-presence',update);window.removeEventListener('prisonidle:party-command',command);window.removeEventListener('prisonidle:party-cast',cast);};
  },[username,password,characterId]);
  const command=(action:string,extra={})=>window.dispatchEvent(new CustomEvent('prisonidle:party-command',{detail:{action,extra}}));
  return <aside aria-label="Grupo" className="pv-panel" style={{position:'absolute',top:90,left:8,zIndex:30,width:228,padding:8,color:'#f2dbac'}}>
    <button onClick={()=>setOpen(!open)} aria-expanded={open}>Grupo {members.length>0?`(${members.length}/6)`:''}{invites.length?` · ${invites.length} convite(s)`:''}</button>
    {(open||invites.length>0)&&<div>
      {invites.map(i=><p key={i.id}>{i.name} convidou você. <button onClick={()=>command('accept',{target:i.id})}>Aceitar convite de {i.name}</button></p>)}
      {members.map(m=><button key={m.id} style={{display:'block',width:'100%',marginTop:4}} onClick={()=>window.dispatchEvent(new CustomEvent('prisonidle:party-select',{detail:{id:m.id}}))}>{m.name} · {m.vitals.alive?`${Math.ceil(m.vitals.hp)}/${m.vitals.maxHp} HP`:'Morto'}</button>)}
      <label>Convidar personagem<input aria-label="Nome do personagem para grupo" value={target} maxLength={24} onChange={e=>setTarget(e.target.value)}/></label>
      <button onClick={()=>command('invite',{target})}>Convidar</button>{members.length>0&&<button onClick={()=>command('leave')}>Sair do grupo</button>}
      {message&&<p role="status">{message}</p>}
    </div>}
  </aside>;
}
