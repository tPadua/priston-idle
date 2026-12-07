import {NextResponse} from 'next/server';
import {localPartyRequest} from '../../../lib/local-party';
export const dynamic='force-dynamic';
export async function POST(request:Request){
  try{const body=await request.json();if(!body||typeof body!=='object')return NextResponse.json({ok:false,error:'Requisição inválida.'},{status:400});return NextResponse.json(await localPartyRequest(body));}
  catch{return NextResponse.json({ok:false,error:'Não foi possível atualizar o grupo.'},{status:400});}
}
