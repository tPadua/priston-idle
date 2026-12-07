import roster from '../../../game-data/slab-original-monster-roster.json';
import SlabOriginalMonsterLab from '../../../components/SlabOriginalMonsterLab';

export default function Page(){
  return <SlabOriginalMonsterLab roster={roster as any}/>;
}
