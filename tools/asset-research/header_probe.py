"""Read-only SMD/SMB header probe. Never executes or rewrites the asset."""
from pathlib import Path
import json,struct,sys
p=Path(sys.argv[1])
with p.open('rb') as f: raw=f.read(48)
if len(raw)<44: raise SystemExit('file too short')
magic=raw[:24].split(b'\0',1)[0].decode('ascii','replace')
if magic!='SMD Model data Ver 0.62': raise SystemExit('unexpected magic')
obj,mat,mat_off,first_obj,frames=struct.unpack_from('<5i',raw,24)
if not 0<=obj<=100000 or not 0<=mat<=100000: raise SystemExit('implausible counts')
print(json.dumps({'asset':str(p),'size':p.stat().st_size,'magic':magic,'object_count':obj,'material_count':mat,'material_offset':mat_off,'first_object_info_offset':first_obj,'frame_group_count':frames},indent=2))
