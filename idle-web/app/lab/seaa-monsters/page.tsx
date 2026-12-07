import {notFound} from 'next/navigation';
import SeaAMonsterVisualLab from '../../../components/SeaAMonsterVisualLab';

export default function SeaAMonsterVisualLabPage() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return <SeaAMonsterVisualLab/>;
}
