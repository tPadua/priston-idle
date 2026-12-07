const SOUND_URLS=Object.freeze({
  PLAYER_ATTACK:'/api/game-audio/player-attack',
  MONSTER_HIT:'/api/game-audio/monster-hit',
  PLAYER_DAMAGED:'/api/game-audio/player-damaged',
  MONSTER_DEATH:'/api/game-audio/monster-death',
  LEVEL_UP:'/api/game-audio/level-up',
  UI_CLICK:'/api/game-audio/ui-click',
  POTION_USE:'/api/game-audio/potion-use',
  COIN_PICKUP:'/api/game-audio/coin-pickup'
});
const POOL_SIZE=3;
const pools=new Map();
let volume=.45;
let muted=false;

function ensurePool(event){
  const url=SOUND_URLS[event];
  if(!url||typeof window==='undefined')return null;
  let pool=pools.get(event);
  if(pool)return pool;
  const players=Array.from({length:POOL_SIZE},()=>{
    const audio=new Audio(url);audio.preload='auto';audio.volume=volume;return audio;
  });
  pool={players,next:0};pools.set(event,pool);return pool;
}

export function configureGameAudio({volume:nextVolume,muted:nextMuted}={}){
  if(Number.isFinite(nextVolume))volume=Math.max(0,Math.min(1,nextVolume));
  if(typeof nextMuted==='boolean')muted=nextMuted;
  for(const pool of pools.values())for(const audio of pool.players)audio.volume=volume;
}

export function playGameAudio(event){
  if(muted||volume<=0)return false;
  const pool=ensurePool(event);if(!pool)return false;
  const audio=pool.players[pool.next];pool.next=(pool.next+1)%pool.players.length;
  audio.volume=volume;
  try{audio.currentTime=0;void audio.play().catch(()=>{});return true;}catch{return false;}
}

export function gameAudioEvents(){return Object.keys(SOUND_URLS);}
