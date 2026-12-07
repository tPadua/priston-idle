export const FORMULA_NOTICE='NOT ORIGINAL GAME FORMULA';
export function timeToKill(hp:number,dps:number){return hp>=0&&dps>0?hp/dps:null}
export function offlineFarm(hp:number,exp:number,dps:number,seconds:number){const ttk=timeToKill(hp,dps);if(ttk===null||ttk<=0||exp<0||seconds<0)return null;const kills=Math.floor(seconds/ttk);return {kills,totalExp:kills*exp,timeToKill:ttk}}
