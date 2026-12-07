import * as THREE from 'three';

export type PWebStageMsaaRequest = 2 | 4;

export function choosePWebStageMsaaSamples(
  requested: PWebStageMsaaRequest,
  colorSamples: readonly number[],
  depthSamples: readonly number[],
): number {
  const supported = [2, 4].filter(samples => colorSamples.includes(samples) && depthSamples.includes(samples));
  // PWeb uses the first color-format sample entry as the selected max. It only
  // consults the color/depth intersection when explicitly requesting 2x; a
  // depth mismatch at the selected max is rejected later by framebuffer setup.
  const formatMax = Math.min(4, Math.max(0, colorSamples[0] ?? 0));
  if (formatMax < 2) return 0;
  if (requested === 2 && supported.includes(2) && formatMax >= 2) return 2;
  return formatMax;
}

type InternalWebGLRenderer = THREE.WebGLRenderer & {
  setRenderTargetFramebuffer: (target: THREE.WebGLRenderTarget, framebuffer: WebGLFramebuffer) => void;
  state: {bindFramebuffer: (target: number, framebuffer: WebGLFramebuffer | null) => void};
};

/**
 * Isolated port of PWeb's WebGL2 MSAA framebuffer helper.
 * It is opt-in because PWeb's runtime AA mode is selected from graphics settings,
 * whose Ricarten user value has not been captured.
 */
export class PWebStageMsaaTarget {
  private readonly renderer: InternalWebGLRenderer;
  private readonly gl: WebGL2RenderingContext;
  private readonly target = new THREE.WebGLRenderTarget(1, 1, {depthBuffer: true, stencilBuffer: false, generateMipmaps: false});
  private framebuffer: WebGLFramebuffer | null = null;
  private color: WebGLRenderbuffer | null = null;
  private depth: WebGLRenderbuffer | null = null;
  private width = 0;
  private height = 0;
  private samples = 0;
  private format = 0;
  private formatMax = 0;
  private failed = false;
  private disposed = false;
  readonly supportedSamples: readonly number[];

  constructor(renderer: THREE.WebGLRenderer) {
    this.renderer = renderer as InternalWebGLRenderer;
    const context = renderer.getContext();
    if (!(context instanceof WebGL2RenderingContext)) throw new Error('PWeb custom MSAA requires WebGL2');
    this.gl = context;
    const colorSamples = this.sampleList(context.RGBA8);
    const depthSamples = this.sampleList(context.DEPTH_COMPONENT24);
    this.supportedSamples = Object.freeze([2, 4].filter(sample => colorSamples.includes(sample) && depthSamples.includes(sample)));
    renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private readonly onContextRestored = () => {
    this.framebuffer = this.color = this.depth = null;
    this.width = this.height = this.samples = this.format = this.formatMax = 0;
    this.failed = false;
  };

  private sampleList(format: number): number[] {
    return Array.from(this.gl.getInternalformatParameter(this.gl.RENDERBUFFER, format, this.gl.SAMPLES) as Int32Array | number[] ?? []);
  }

  get available(): boolean {return !this.failed;}
  get activeSamples(): number {return this.samples;}

  begin(requested: PWebStageMsaaRequest): boolean {
    if (this.disposed || this.failed) return false;
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const width = Math.trunc(size.x), height = Math.trunc(size.y);
    if (width < 1 || height < 1) return false;
    if (!this.format && !this.pickFormat()) return this.fail();
    const colorSamples = this.sampleList(this.format);
    const depthSamples = this.sampleList(this.gl.DEPTH_COMPONENT24);
    const samples = choosePWebStageMsaaSamples(requested, colorSamples, depthSamples);
    if (samples < 2) return this.fail();
    if (!this.framebuffer || width !== this.width || height !== this.height || samples !== this.samples) {
      if (!this.allocate(width, height, samples)) return this.fail();
      this.target.width = width;
      this.target.height = height;
      this.target.viewport.set(0, 0, width, height);
      this.target.scissor.set(0, 0, width, height);
      this.renderer.setRenderTargetFramebuffer(this.target, this.framebuffer!);
    }
    this.renderer.setRenderTarget(this.target);
    return true;
  }

  /** Resolves into the drawing buffer, matching the public PWeb helper. */
  resolve(): void {
    if (!this.framebuffer || this.disposed) return;
    const gl = this.gl;
    this.renderer.setScissorTest(false);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.framebuffer);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    gl.blitFramebuffer(0, 0, this.width, this.height, 0, 0, this.width, this.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    this.renderer.setRenderTarget(null);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);
    if (!this.gl.isContextLost()) {
      if (this.framebuffer) this.gl.deleteFramebuffer(this.framebuffer);
      if (this.color) this.gl.deleteRenderbuffer(this.color);
      if (this.depth) this.gl.deleteRenderbuffer(this.depth);
    }
    this.target.dispose();
    this.framebuffer = null; this.color = null; this.depth = null;
  }

  private allocate(width: number, height: number, samples: number): boolean {
    const gl = this.gl;
    this.framebuffer ??= gl.createFramebuffer();
    this.color ??= gl.createRenderbuffer();
    this.depth ??= gl.createRenderbuffer();
    if (!this.framebuffer || !this.color || !this.depth) return false;
    this.samples = samples;
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.color);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, this.format, width, height);
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, width, height);
    gl.bindRenderbuffer(gl.RENDERBUFFER, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.color);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depth);
    const complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    this.width = width; this.height = height;
    return complete;
  }

  private pickFormat(): boolean {
    const gl = this.gl;
    const alpha = gl.getContextAttributes()?.alpha !== false;
    const candidates = alpha ? [gl.RGBA8] : [gl.RGB8, gl.RGBA8];
    for (const format of candidates) {
      const samples = this.sampleList(format);
      const max = Math.min(4, samples[0] ?? 0);
      if (max < 2) continue;
      const color = gl.createRenderbuffer(), framebuffer = gl.createFramebuffer();
      if (!color || !framebuffer) {
        if (color) gl.deleteRenderbuffer(color);
        if (framebuffer) gl.deleteFramebuffer(framebuffer);
        continue;
      }
      gl.bindRenderbuffer(gl.RENDERBUFFER, color);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, max, format, 1, 1);
      gl.bindRenderbuffer(gl.RENDERBUFFER, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
      for (let index = 0; index < 8 && gl.getError() !== gl.NO_ERROR; index++);
      const complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, framebuffer);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      gl.blitFramebuffer(0, 0, 1, 1, 0, 0, 1, 1, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      const canResolve = gl.getError() === gl.NO_ERROR;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
      gl.deleteFramebuffer(framebuffer); gl.deleteRenderbuffer(color);
      if (complete && canResolve) {
        this.format = format;
        this.formatMax = samples[0] ?? max;
        return true;
      }
    }
    return false;
  }

  private fail(): false {
    this.failed = true;
    return false;
  }
}
