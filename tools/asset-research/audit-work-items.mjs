export function countAuditStatuses(results) {
  return results.reduce((totals, result) => {
    if (result.status === 'PASS') totals.pass++;
    if (result.status === 'SOURCE_ASSET_TEXTURE_ISSUE') totals.sourceAssetTextureIssue++;
    if (result.status === 'PIPELINE_FAIL' || result.status === 'FAIL') totals.pipelineFail++;
    if (result.status === 'SKIP') totals.skip++;
    return totals;
  }, {pass: 0, sourceAssetTextureIssue: 0, pipelineFail: 0, skip: 0});
}

export function selectAuditWorkItems({inventoryItems, previousResults = [], mode = 'resume'}) {
  const previousById = new Map(previousResults.map(result => [result.id, result]));
  if (mode === 'force') return inventoryItems;
  if (mode === 'retry-failed') return inventoryItems.filter(item => ['PIPELINE_FAIL','FAIL'].includes(previousById.get(item.candidateId)?.status));
  return inventoryItems.filter(item => !previousById.has(item.candidateId));
}
