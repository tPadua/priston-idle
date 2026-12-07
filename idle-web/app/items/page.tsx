import data from '../../game-data/items.json';import ItemTable from '../../components/ItemTable';import type {Item} from '../../types/game';
export default function Page(){return <><h1>Items ({data.length} configurations)</h1><ItemTable items={data as Item[]}/></>}
