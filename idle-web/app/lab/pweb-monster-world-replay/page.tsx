import {notFound} from 'next/navigation';
import PWebMonsterWorldReplayLab from '../../../components/PWebMonsterWorldReplayLab';

export default function PWebMonsterWorldReplayLabPage() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return <PWebMonsterWorldReplayLab/>;
}
