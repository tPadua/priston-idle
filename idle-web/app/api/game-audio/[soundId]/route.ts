import {readFile} from 'node:fs/promises';
import path from 'node:path';

export const runtime='nodejs';
const sounds:Record<string,string>=Object.freeze({
  'player-attack':'wav/Effects/weapon/punch hit 1.wav',
  'monster-hit':'wav/Effects/monster/Sen/damage 1.wav',
  'player-damaged':'wav/Effects/Player/Fighter/damage 1.wav',
  'monster-death':'wav/Effects/monster/Sen/dead 1.wav',
  'level-up':'wav/Effects/event/level UP.wav',
  'ui-click':'wav/Button.wav',
  'potion-use':'image/Sinimage/Sound/Potion.wav',
  'coin-pickup':'image/Sinimage/Sound/Coin.wav'
});

export async function GET(_:Request,context:{params:Promise<{soundId:string}>}){
  const {soundId}=await context.params;const relative=sounds[soundId];
  if(!relative)return new Response('Not found',{status:404});
  try{
    const root=path.resolve(process.cwd(),'..','bin','Client');
    const file=path.resolve(/*turbopackIgnore: true*/ root,relative);
    if(!file.startsWith(`${root}${path.sep}`))return new Response('Not found',{status:404});
    const bytes=await readFile(/*turbopackIgnore: true*/ file);
    return new Response(bytes,{headers:{'Content-Type':'audio/wav','Cache-Control':'public, max-age=86400'}});
  }catch{return new Response('Source audio unavailable',{status:404});}
}
