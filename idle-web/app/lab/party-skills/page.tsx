import {notFound} from 'next/navigation';
import PlayableV02Gate from '../../../components/PlayableV02Gate';
export const dynamic='force-dynamic';
export default function Page(){if(process.env.PRISTON_ENABLE_SKILL_QA!=='1')notFound();return <PlayableV02Gate skillQA/>;}
