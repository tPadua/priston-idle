import fs from 'node:fs';
import path from 'node:path';
export function resolveSourceTexture(projectRoot,sourceDir,reference){const normalized=reference.replaceAll('\\','/');const clientPath=path.join(projectRoot,'bin','Client',...normalized.split('/'));if(fs.existsSync(clientPath))return {path:clientPath,classification:'FOUND_REFERENCED_PATH'};const local=path.join(projectRoot,sourceDir,path.basename(normalized));return fs.existsSync(local)?{path:local,classification:'FOUND_EXACT'}:null}
