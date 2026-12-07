export type RuntimeV2LabMetrics = {
  status: 'loading' | 'ready' | 'error';
  error?: string;
  loadMs?: number;
  parseMs?: number;
  firstVisibleMs?: number;
  assetBytes?: number;
  transferBytes?: number;
  qaBytes?: number;
  residentApproxBytes?: number;
  jsHeapBytes?: number | null;
  geometryGpuBytes?: number;
  drawCalls?: number;
  cpuAnimationMsPerFrame?: number;
  gpuFrameMs?: number | null;
  boundsDiagonal?: number;
  groundY?: number;
};
