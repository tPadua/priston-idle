/** URL-safe encoding of a source path ID without changing the ID stored in game data. */
export function encodeId(id:string):string{const bytes=new TextEncoder().encode(id);let raw='';for(const byte of bytes)raw+=String.fromCharCode(byte);return btoa(raw).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')}
export function decodeId(token:string):string|null{try{const raw=atob(token.replaceAll('-','+').replaceAll('_','/')+'='.repeat((4-token.length%4)%4));return new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(raw,c=>c.charCodeAt(0)))}catch{return null}}
