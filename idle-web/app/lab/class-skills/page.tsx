import {notFound} from 'next/navigation';
import ClassSkillQA from '../../../components/ClassSkillQA';
export const dynamic='force-dynamic';
export default function Page(){if(process.env.PRISTON_ENABLE_SKILL_QA!=='1')notFound();return <ClassSkillQA/>;}
