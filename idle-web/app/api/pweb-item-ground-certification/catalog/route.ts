import catalog from '../../../../game-data/item-review-catalog.json';
export const dynamic='force-dynamic';
export async function GET(){return Response.json(catalog,{headers:{'cache-control':'no-store'}});}
