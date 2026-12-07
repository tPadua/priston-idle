import {computePlayerStats as baseStats} from './player-stats-source.mjs';
import {applyClassPassives} from './class-skills.mjs';
export function computePlayerStats(input){return applyClassPassives(baseStats(input),input);}
