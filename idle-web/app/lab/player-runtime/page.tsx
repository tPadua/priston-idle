import PlayerRuntimeQa from '../../../components/PlayerRuntimeQa';

export default async function Page({searchParams}:{searchParams:Promise<{class?:string;combatQA?:string;hoverqa?:string;menu?:string;runtimeQA?:string;debugRuntime?:string}>}) {
  const query=await searchParams;
  return <>
    <PlayerRuntimeQa initialCharacterId={query.class??'fighter'} combatQaRequested={query.combatQA==='1'} hoverQaRequested={query.hoverqa==='1'} menuHandoffExpected={query.menu==='1'} runtimeQaRequested={query.runtimeQA==='1'} debugRuntimeRequested={query.debugRuntime==='1'} />
  </>;
}
