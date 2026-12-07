import RuntimeV2Comparison from '../../../components/RuntimeV2Comparison';

export default async function RuntimeV2Page({searchParams}: {searchParams: Promise<{capture?: string}>}) {
  const query = await searchParams;
  const capture = query.capture === 'v1' || query.capture === 'v2' ? query.capture : undefined;
  return <RuntimeV2Comparison capture={capture} />;
}
