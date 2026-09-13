import { ParticleSystem } from './particleSystem';
import { EngineConfig, SceneMode } from '../types';
import {
  PARTICLE_VERTEX_SHADER,
  PARTICLE_FRAGMENT_SHADER,
  LINE_VERTEX_SHADER,
  LINE_FRAGMENT_SHADER,
  PARTICLE_VERTEX_SHADER_V1,
  PARTICLE_FRAGMENT_SHADER_V1,
} from './shaders';

export class WebGLRenderer {
  private canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
  private isWebGL2: boolean = false;

  private particleProgram: WebGLProgram | null = null;
  private lineProgram: WebGLProgram | null = null;

  // Buffers
  private posBuffer: WebGLBuffer | null = null;
  private colorBuffer: WebGLBuffer | null = null;
  private sizeBuffer: WebGLBuffer | null = null;
  private lineBuffer: WebGLBuffer | null = null;

  // Locations
  private particleAttribs = {
    position: -1,
    color: -1,
    size: -1,
  };
  private particleUniforms = {
    resolution: null as WebGLUniformLocation | null,
    dpr: null as WebGLUniformLocation | null,
    scene: null as WebGLUniformLocation | null,
  };

  private lineAttribs = {
    position: -1,
    color: -1,
  };
  private lineUniforms = {
    resolution: null as WebGLUniformLocation | null,
  };

  // Reusable Float32Array for line geometry
  private lineData = new Float32Array(4096 * 6); // x, y, r, g, b, a

  // Extensions
  private loseContextExt: any = null;

  // Metadata
  public gpuVendor: string = 'Unknown';
  public gpuRenderer: string = 'WebGL';
  public versionString: string = 'WebGL';
  public drawCalls: number = 0;
  public isContextLost: boolean = false;

  // Event callbacks
  public onContextLost?: () => void;
  public onContextRestored?: () => void;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
  }

  public init(): boolean {
    try {
      // Attempt WebGL 2 first
      this.gl = this.canvas.getContext('webgl2', {
        alpha: true,
        antialias: true,
        depth: false,
        stencil: false,
        premultipliedAlpha: false,
        preserveDrawingBuffer: false,
        powerPreference: 'high-performance',
      }) as WebGL2RenderingContext | null;

      if (this.gl) {
        this.isWebGL2 = true;
        this.versionString = 'WebGL 2.0 (ES 3.0)';
      } else {
        // Fallback to WebGL 1
        this.gl = this.canvas.getContext('webgl', {
          alpha: true,
          antialias: true,
          depth: false,
          powerPreference: 'high-performance',
        }) as WebGLRenderingContext | null;

        if (this.gl) {
          this.isWebGL2 = false;
          this.versionString = 'WebGL 1.0';
        }
      }

      if (!this.gl) {
        return false;
      }

      const gl = this.gl;

      // Extract GPU Hardware details if available
      const dbgExt = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbgExt) {
        this.gpuVendor = gl.getParameter(dbgExt.UNMASKED_VENDOR_WEBGL) || 'Generic GPU';
        this.gpuRenderer = gl.getParameter(dbgExt.UNMASKED_RENDERER_WEBGL) || 'Hardware Rasterizer';
      }

      // Lose context extension for fallback stress testing
      this.loseContextExt = gl.getExtension('WEBGL_lose_context');

      // Bind context loss events
      this.canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
      this.canvas.addEventListener('webglcontextrestored', this.handleContextRestored, false);

      this.setupShaders();
      this.setupBuffers();

      return true;
    } catch (err) {
      console.error('WebGL initialization error:', err);
      return false;
    }
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.isContextLost = true;
    console.warn('[WebGLRenderer] Context lost event captured.');
    if (this.onContextLost) {
      this.onContextLost();
    }
  };

  private handleContextRestored = () => {
    console.info('[WebGLRenderer] Context restored event captured. Rebuilding pipeline...');
    this.isContextLost = false;
    this.setupShaders();
    this.setupBuffers();
    if (this.onContextRestored) {
      this.onContextRestored();
    }
  };

  public simulateContextLoss(): boolean {
    if (this.loseContextExt) {
      this.loseContextExt.loseContext();
      return true;
    }
    return false;
  }

  public restoreContext(): boolean {
    if (this.loseContextExt && this.isContextLost) {
      this.loseContextExt.restoreContext();
      return true;
    }
    return false;
  }

  public triggerShaderFault(): void {
    // Deliberately compile broken shader to test graceful error handling
    if (!this.gl) return;
    const gl = this.gl;
    const faultyShader = gl.createShader(gl.FRAGMENT_SHADER);
    if (faultyShader) {
      gl.shaderSource(faultyShader, 'BROKEN SYNTAX INVALID GLSL;');
      gl.compileShader(faultyShader);
      if (!gl.getShaderParameter(faultyShader, gl.COMPILE_STATUS)) {
        gl.deleteShader(faultyShader);
        throw new Error('Simulated GLSL Shader Compilation Fault');
      }
    }
  }

  private createShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader {
    const shader = gl.createShader(type);
    if (!shader) throw new Error('Unable to create shader object');
    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const info = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(`Shader compile error: ${info}`);
    }
    return shader;
  }

  private createProgram(gl: WebGLRenderingContext, vsSource: string, fsSource: string): WebGLProgram {
    const vs = this.createShader(gl, gl.VERTEX_SHADER, vsSource);
    const fs = this.createShader(gl, gl.FRAGMENT_SHADER, fsSource);
    const program = gl.createProgram();
    if (!program) throw new Error('Unable to create program');

    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const info = gl.getProgramInfoLog(program);
      gl.deleteProgram(program);
      throw new Error(`Program link error: ${info}`);
    }
    return program;
  }

  private setupShaders() {
    if (!this.gl) return;
    const gl = this.gl;

    const vsSource = this.isWebGL2 ? PARTICLE_VERTEX_SHADER : PARTICLE_VERTEX_SHADER_V1;
    const fsSource = this.isWebGL2 ? PARTICLE_FRAGMENT_SHADER : PARTICLE_FRAGMENT_SHADER_V1;

    this.particleProgram = this.createProgram(gl, vsSource, fsSource);
    this.particleAttribs.position = gl.getAttribLocation(this.particleProgram, 'a_position');
    this.particleAttribs.color = gl.getAttribLocation(this.particleProgram, 'a_color');
    this.particleAttribs.size = gl.getAttribLocation(this.particleProgram, 'a_size');

    this.particleUniforms.resolution = gl.getUniformLocation(this.particleProgram, 'u_resolution');
    this.particleUniforms.dpr = gl.getUniformLocation(this.particleProgram, 'u_dpr');
    this.particleUniforms.scene = gl.getUniformLocation(this.particleProgram, 'u_scene');

    if (this.isWebGL2) {
      this.lineProgram = this.createProgram(gl, LINE_VERTEX_SHADER, LINE_FRAGMENT_SHADER);
      this.lineAttribs.position = gl.getAttribLocation(this.lineProgram, 'a_position');
      this.lineAttribs.color = gl.getAttribLocation(this.lineProgram, 'a_color');
      this.lineUniforms.resolution = gl.getUniformLocation(this.lineProgram, 'u_resolution');
    }
  }

  private setupBuffers() {
    if (!this.gl) return;
    const gl = this.gl;

    this.posBuffer = gl.createBuffer();
    this.colorBuffer = gl.createBuffer();
    this.sizeBuffer = gl.createBuffer();
    this.lineBuffer = gl.createBuffer();
  }

  public render(
    particles: ParticleSystem,
    config: EngineConfig,
    width: number,
    height: number,
    dpr: number
  ): number {
    if (!this.gl || this.isContextLost) return 0;
    const gl = this.gl;
    this.drawCalls = 0;

    // Set viewport
    const physWidth = Math.floor(width * dpr);
    const physHeight = Math.floor(height * dpr);

    if (this.canvas.width !== physWidth || this.canvas.height !== physHeight) {
      this.canvas.width = physWidth;
      this.canvas.height = physHeight;
    }

    gl.viewport(0, 0, physWidth, physHeight);

    // Dark sci-fi space clear
    gl.clearColor(0.027, 0.04, 0.06, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    // Blending: additive for sci-fi plasma luminescence
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE); // Additive luminous blending

    if (!this.particleProgram) return 0;

    gl.useProgram(this.particleProgram);

    // Update uniforms
    if (this.particleUniforms.resolution) {
      gl.uniform2f(this.particleUniforms.resolution, width, height);
    }
    if (this.particleUniforms.dpr) {
      gl.uniform1f(this.particleUniforms.dpr, dpr);
    }
    if (this.particleUniforms.scene) {
      const sceneId =
        config.sceneMode === 'orbital_core'
          ? 0
          : config.sceneMode === 'warp_matrix'
          ? 1
          : config.sceneMode === 'quantum_swarm'
          ? 2
          : 3;
      gl.uniform1i(this.particleUniforms.scene, sceneId);
    }

    const count = particles.activeCount;

    // Pack 3D positions for the active particles
    const packedPos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      packedPos[i * 3 + 0] = particles.posX[i];
      packedPos[i * 3 + 1] = particles.posY[i];
      packedPos[i * 3 + 2] = particles.posZ[i];
    }

    // Upload Positions
    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, packedPos, gl.DYNAMIC_DRAW);
    if (this.particleAttribs.position >= 0) {
      gl.enableVertexAttribArray(this.particleAttribs.position);
      gl.vertexAttribPointer(this.particleAttribs.position, 3, gl.FLOAT, false, 0, 0);
    }

    // Pack colors (r, g, b, a)
    const packedCol = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      packedCol[i * 4 + 0] = particles.colorR[i];
      packedCol[i * 4 + 1] = particles.colorG[i];
      packedCol[i * 4 + 2] = particles.colorB[i];
      packedCol[i * 4 + 3] = particles.colorA[i];
    }

    // Upload Colors
    gl.bindBuffer(gl.ARRAY_BUFFER, this.colorBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, packedCol, gl.DYNAMIC_DRAW);
    if (this.particleAttribs.color >= 0) {
      gl.enableVertexAttribArray(this.particleAttribs.color);
      gl.vertexAttribPointer(this.particleAttribs.color, 4, gl.FLOAT, false, 0, 0);
    }

    // Pack sizes
    const packedSize = particles.size.subarray(0, count);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sizeBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, packedSize, gl.DYNAMIC_DRAW);
    if (this.particleAttribs.size >= 0) {
      gl.enableVertexAttribArray(this.particleAttribs.size);
      gl.vertexAttribPointer(this.particleAttribs.size, 1, gl.FLOAT, false, 0, 0);
    }

    // Render Particle Points
    gl.drawArrays(gl.POINTS, 0, count);
    this.drawCalls++;

    // Optional Sci-Fi Overlay lines (Orbital Rings / Tactical Radar)
    if (this.lineProgram && (config.sceneMode === 'orbital_core' || config.sceneMode === 'vector_grid' || config.showDebugVectors)) {
      this.renderOverlays(particles, config, width, height);
    }

    return this.drawCalls;
  }

  private renderOverlays(
    particles: ParticleSystem,
    config: EngineConfig,
    width: number,
    height: number
  ) {
    if (!this.gl || !this.lineProgram) return;
    const gl = this.gl;

    gl.useProgram(this.lineProgram);
    if (this.lineUniforms.resolution) {
      gl.uniform2f(this.lineUniforms.resolution, width, height);
    }

    let offset = 0;
    const cx = width / 2;
    const cy = height / 2;

    const pushVertex = (x: number, y: number, r: number, g: number, b: number, a: number) => {
      if (offset + 6 >= this.lineData.length) return;
      this.lineData[offset++] = x;
      this.lineData[offset++] = y;
      this.lineData[offset++] = r;
      this.lineData[offset++] = g;
      this.lineData[offset++] = b;
      this.lineData[offset++] = a;
    };

    if (config.sceneMode === 'orbital_core') {
      // Concentric telemetry containment rings
      const radii = [70, 140, 220];
      const segments = 48;
      for (const r of radii) {
        for (let j = 0; j < segments; j++) {
          const a1 = (j / segments) * Math.PI * 2 + particles.coreAngle * (r === 140 ? -0.5 : 0.7);
          const a2 = ((j + 1) / segments) * Math.PI * 2 + particles.coreAngle * (r === 140 ? -0.5 : 0.7);
          // Ring segment
          pushVertex(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r * 0.7, 0.0, 0.8, 1.0, 0.25);
          pushVertex(cx + Math.cos(a2) * r, cy + Math.sin(a2) * r * 0.7, 0.0, 0.8, 1.0, 0.25);
        }
      }
    } else if (config.sceneMode === 'vector_grid') {
      // Radar line sweep
      const r = Math.min(width, height) * 0.45;
      const ex = cx + Math.cos(particles.radarAngle) * r;
      const ey = cy + Math.sin(particles.radarAngle) * r;
      pushVertex(cx, cy, 0.0, 1.0, 0.5, 0.7);
      pushVertex(ex, ey, 0.0, 1.0, 0.5, 0.1);
    }

    if (config.showDebugVectors) {
      // Render sample velocity vectors for first 120 particles
      const sampleCount = Math.min(120, particles.activeCount);
      for (let i = 0; i < sampleCount; i += 2) {
        const px = particles.posX[i];
        const py = particles.posY[i];
        const vx = particles.velX[i] * 8;
        const vy = particles.velY[i] * 8;
        pushVertex(px, py, 1.0, 0.8, 0.0, 0.6);
        pushVertex(px + vx, py + vy, 1.0, 0.2, 0.0, 0.0);
      }
    }

    const vertexCount = offset / 6;
    if (vertexCount > 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, this.lineData.subarray(0, offset), gl.DYNAMIC_DRAW);

      const stride = 6 * Float32Array.BYTES_PER_ELEMENT;
      if (this.lineAttribs.position >= 0) {
        gl.enableVertexAttribArray(this.lineAttribs.position);
        gl.vertexAttribPointer(this.lineAttribs.position, 2, gl.FLOAT, false, stride, 0);
      }
      if (this.lineAttribs.color >= 0) {
        gl.enableVertexAttribArray(this.lineAttribs.color);
        gl.vertexAttribPointer(this.lineAttribs.color, 4, gl.FLOAT, false, stride, 2 * Float32Array.BYTES_PER_ELEMENT);
      }

      gl.drawArrays(gl.LINES, 0, vertexCount);
      this.drawCalls++;
    }
  }

  public dispose() {
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);

    if (this.gl) {
      const gl = this.gl;
      if (this.posBuffer) gl.deleteBuffer(this.posBuffer);
      if (this.colorBuffer) gl.deleteBuffer(this.colorBuffer);
      if (this.sizeBuffer) gl.deleteBuffer(this.sizeBuffer);
      if (this.lineBuffer) gl.deleteBuffer(this.lineBuffer);
      if (this.particleProgram) gl.deleteProgram(this.particleProgram);
      if (this.lineProgram) gl.deleteProgram(this.lineProgram);
    }
    this.gl = null;
  }
}
