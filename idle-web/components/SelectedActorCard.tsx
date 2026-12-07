import type {RefObject} from 'react';
import type {ActorSelection} from '../lib/playable-v01/actor-presentation';
import styles from './SelectedActorCard.module.css';
export function SelectedActorCard({actor,frameRef,onClose}:{actor:ActorSelection|null;frameRef:RefObject<HTMLDivElement|null>;onClose:()=>void}){
  if(!actor)return null;
  const hasHp=Number.isFinite(actor.hp)&&Number.isFinite(actor.maxHp)&&(actor.maxHp??0)>0;
  return <section className={styles.card} aria-label={`Informações de ${actor.name}`} data-actor-kind={actor.kind}>
    <div className={styles.frame} ref={frameRef} role="img" aria-label={`Retrato 3D de ${actor.name}`} />
    <button type="button" className={`pv-close ${styles.close}`} onClick={onClose} aria-label="Fechar informações do alvo">×</button>
    <strong>{actor.name}</strong>
    <small>{actor.kind==='npc'?'NPC':actor.kind==='player'?'Personagem':'Monstro'}{actor.level!==undefined?` · Nível ${actor.level}`:''}</small>
    {hasHp&&<><progress aria-label={`Vida de ${actor.name}`} max={actor.maxHp} value={Math.max(0,actor.hp??0)} /><small>{Math.max(0,Math.round(actor.hp??0))} / {actor.maxHp} HP</small></>}
  </section>;
}
