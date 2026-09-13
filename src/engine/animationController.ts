import {
  ActiveRenderer,
  ContextState,
  EngineConfig,
  FallbackReason,
  SystemLogEntry,
  TelemetryData,
} from '../types';
import { Canvas2DRenderer } from './canvas2dRenderer';
import { ParticleSystem } from './particleSystem';
import { WebGLRenderer } from './webglRenderer';

export class AnimationController {
  private canvas: HTMLCanvasElement;
  private particleSystem: ParticleSystem;
  private webglRenderer: WebGLRenderer | null = null;
  private canvas2dRenderer: Canvas2DRenderer | null = null;

  private activeRendererType: ActiveRenderer = 'webgl';
  private fallbackReason: FallbackReason = 'none';
  private contextState: ContextState = 'nominal';

  private config: EngineConfig;
  private animFrameId: number | null = null;

  // Time & Telemetry measurement
  private lastTimestamp: number = 0;
  private frameCount: number = 0;
  private totalFrames: number = 0;
  private droppedFrames: number = 0;
  private fpsBuffer: number[] = [];
  private frameTimeBuffer: number[] = [];
  private maxBufferSize: number = 100;

  private currentFps: number = 60;
  private avgFps: number = 60;
  private minFps: number = 60;
  private maxFps: number = 60;
  private lastFrameTimeMs: number = 16.6;

  private lowFpsConsecutiveFrames: number = 0;

  // Viewport
  private width: number = 800;
  private height: number = 600;
  private dpr: number = 1;

  // UI callbacks
  private onTelemetryUpdate?: (data: TelemetryData) => void;
  private onLog?: (entry: SystemLogEntry) => void;
  private lastTelemetryEmitTime: number = 0;

  constructor(
    canvas: HTMLCanvasElement,
    initialConfig: EngineConfig,
    onTelemetryUpdate?: (data: TelemetryData) => void,
    onLog?: (entry: SystemLogEntry) => void
  ) {
    this.canvas = canvas;
    this.config = { ...initialConfig };
    this.onTelemetryUpdate = onTelemetryUpdate;
    this.onLog = onLog;

    this.particleSystem = new ParticleSystem(30000);
    this.particleSystem.setParticleCount(
      this.config.particleCount,
      this.width,
      this.height,
      this.config.sceneMode
    );

    this.initRenderers();
  }

  private log(
    level: 'info' | 'warn' | 'error' | 'success',
    source: 'ENGINE' | 'WEBGL' | 'CANVAS2D' | 'FALLBACK_SYSTEM' | 'TELEMETRY',
    message: string
  ) {
    const time = new Date().toISOString().substring(11, 19);
    const entry: SystemLogEntry = {
      id: Math.random().toString(36).substring(2, 9),
      timestamp: time,
      level,
      source,
      message,
    };
    if (this.onLog) {
      this.onLog(entry);
    }
  }

  private initRenderers() {
    this.log('info', 'ENGINE', 'Initializing Animation Subsystem...');

    if (this.config.targetMode === 'canvas2d') {
      this.activateCanvas2D('manual_override');
      return;
    }

    // Try WebGL
    this.webglRenderer = new WebGLRenderer(this.canvas);
    this.webglRenderer.onContextLost = () => {
      this.log('error', 'WEBGL', 'WebGL context lost event received from GPU hardware!');
      this.contextState = 'lost';
      // Automatically fallback to Canvas2D immediately!
      this.activateCanvas2D('context_lost');
    };

    this.webglRenderer.onContextRestored = () => {
      this.log('success', 'WEBGL', 'WebGL context restored. Ready for recovery.');
      this.contextState = 'nominal';
      if (this.config.targetMode !== 'canvas2d') {
        this.activeRendererType = 'webgl';
        this.fallbackReason = 'none';
        this.log('info', 'FALLBACK_SYSTEM', 'Recovered primary WebGL 2.0 pipeline.');
      }
    };

    const success = this.webglRenderer.init();
    if (success) {
      this.activeRendererType = 'webgl';
      this.contextState = 'nominal';
      this.fallbackReason = 'none';
      this.log('success', 'WEBGL', `WebGL pipeline nominal (${this.webglRenderer.versionString})`);
    } else {
      this.log('warn', 'FALLBACK_SYSTEM', 'WebGL initialization failed. Engaging automated Canvas2D fallback switch.');
      this.activateCanvas2D('webgl_not_supported');
    }
  }

  public activateCanvas2D(reason: FallbackReason) {
    if (!this.canvas2dRenderer) {
      this.canvas2dRenderer = new Canvas2DRenderer(this.canvas);
    }
    const success = this.canvas2dRenderer.init();
    if (success) {
      this.activeRendererType = 'canvas2d';
      this.fallbackReason = reason;
      this.contextState = reason === 'context_lost' ? 'fallback_active' : 'nominal';
      this.log('warn', 'FALLBACK_SYSTEM', `Active renderer switched -> Canvas2D [Reason: ${reason}]`);
    } else {
      this.log('error', 'CANVAS2D', 'Fatal: Canvas2D initialization failed.');
    }
  }

  public activateWebGL(): boolean {
    if (this.activeRendererType === 'webgl' && this.webglRenderer && !this.webglRenderer.isContextLost) {
      return true;
    }

    if (!this.webglRenderer) {
      this.webglRenderer = new WebGLRenderer(this.canvas);
    }

    const success = this.webglRenderer.init();
    if (success) {
      this.activeRendererType = 'webgl';
      this.fallbackReason = 'none';
      this.contextState = 'nominal';
      this.log('success', 'WEBGL', 'Switched to primary WebGL pipeline.');
      return true;
    } else {
      this.log('error', 'WEBGL', 'Failed to initialize WebGL pipeline. Retaining fallback.');
      this.activateCanvas2D('webgl_not_supported');
      return false;
    }
  }

  public updateConfig(newConfig: Partial<EngineConfig>) {
    const prevMode = this.config.targetMode;
    const prevScene = this.config.sceneMode;
    const prevCount = this.config.particleCount;

    this.config = { ...this.config, ...newConfig };

    if (newConfig.sceneMode && newConfig.sceneMode !== prevScene) {
      this.particleSystem.initScene(newConfig.sceneMode, this.width, this.height);
      this.log('info', 'ENGINE', `Switched animation scene: ${newConfig.sceneMode}`);
    }

    if (newConfig.particleCount && newConfig.particleCount !== prevCount) {
      this.particleSystem.setParticleCount(newConfig.particleCount, this.width, this.height, this.config.sceneMode);
    }

    if (newConfig.targetMode && newConfig.targetMode !== prevMode) {
      if (newConfig.targetMode === 'canvas2d') {
        this.activateCanvas2D('manual_override');
      } else if (newConfig.targetMode === 'webgl') {
        this.activateWebGL();
      } else if (newConfig.targetMode === 'auto') {
        if (!this.webglRenderer || this.webglRenderer.isContextLost) {
          this.activateWebGL();
        }
      }
    }
  }

  public setAttractor(x: number, y: number, active: boolean) {
    this.particleSystem.attractor.x = x;
    this.particleSystem.attractor.y = y;
    this.particleSystem.attractor.active = active;
  }

  public resize(width: number, height: number) {
    this.width = Math.max(10, width);
    this.height = Math.max(10, height);
    this.dpr = Math.min(window.devicePixelRatio || 1, this.config.dprCap);
  }

  public simulateContextLoss(): boolean {
    if (this.webglRenderer) {
      this.log('warn', 'FALLBACK_SYSTEM', 'Simulating WebGL Context Loss event...');
      const lost = this.webglRenderer.simulateContextLoss();
      if (lost) {
        this.contextState = 'lost';
        this.activateCanvas2D('context_lost');
        return true;
      }
    }
    return false;
  }

  public restoreContext(): boolean {
    if (this.webglRenderer) {
      this.log('info', 'WEBGL', 'Attempting to restore WebGL Context...');
      const restored = this.webglRenderer.restoreContext();
      if (restored) {
        this.contextState = 'nominal';
        this.activateWebGL();
        return true;
      }
    }
    return false;
  }

  public triggerShaderFault(): void {
    try {
      this.log('warn', 'WEBGL', 'Triggering deliberate shader compilation fault...');
      if (this.webglRenderer) {
        this.webglRenderer.triggerShaderFault();
      }
    } catch (err: any) {
      this.log('error', 'WEBGL', `Shader exception caught: ${err.message}`);
      this.activateCanvas2D('shader_compile_failed');
    }
  }

  public resetTelemetry() {
    this.fpsBuffer = [];
    this.frameTimeBuffer = [];
    this.totalFrames = 0;
    this.droppedFrames = 0;
    this.minFps = 60;
    this.maxFps = 60;
    this.log('info', 'TELEMETRY', 'Telemetry ring buffers reset.');
  }

  public start() {
    if (this.animFrameId !== null) return;
    this.lastTimestamp = performance.now();
    this.log('info', 'ENGINE', 'Animation render loop started.');
    this.loop(this.lastTimestamp);
  }

  public stop() {
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
      this.log('info', 'ENGINE', 'Animation render loop halted.');
    }
  }

  public step() {
    // Single-step physics and render
    const dt = 1 / 60;
    this.particleSystem.update(
      dt,
      this.width,
      this.height,
      this.config.sceneMode,
      this.config.simulationSpeed,
      performance.now() * 0.001
    );
    this.renderFrame();
  }

  private loop = (timestamp: number) => {
    this.animFrameId = requestAnimationFrame(this.loop);

    if (this.lastTimestamp === 0) {
      this.lastTimestamp = timestamp;
      return;
    }

    const deltaMs = timestamp - this.lastTimestamp;
    this.lastTimestamp = timestamp;
    this.lastFrameTimeMs = deltaMs;

    // Calculate instantaneous FPS
    const instantFps = deltaMs > 0 ? 1000 / deltaMs : 60;
    this.currentFps = Math.min(144, Math.max(1, instantFps));

    // Update rolling history buffer
    this.fpsBuffer.push(this.currentFps);
    if (this.fpsBuffer.length > this.maxBufferSize) {
      this.fpsBuffer.shift();
    }

    this.frameTimeBuffer.push(deltaMs);
    if (this.frameTimeBuffer.length > this.maxBufferSize) {
      this.frameTimeBuffer.shift();
    }

    // Min / Max / Average
    let sum = 0;
    let min = 999;
    let max = 0;
    for (const f of this.fpsBuffer) {
      sum += f;
      if (f < min) min = f;
      if (f > max) max = f;
    }
    this.avgFps = Math.round(sum / this.fpsBuffer.length);
    this.minFps = Math.round(min);
    this.maxFps = Math.round(max);

    // Dropped frame detection (frame delta > 33.3ms for a 30fps baseline budget)
    this.totalFrames++;
    if (deltaMs > 33.3) {
      this.droppedFrames++;
    }

    // Automated Fallback Trigger on Low Performance (if configured)
    if (
      this.config.autoFallbackEnabled &&
      this.activeRendererType === 'webgl' &&
      this.config.targetMode === 'auto'
    ) {
      if (this.currentFps < this.config.autoFallbackFpsThreshold) {
        this.lowFpsConsecutiveFrames++;
        if (this.lowFpsConsecutiveFrames > 45) {
          // Sustained low FPS detected: switch to Canvas2D to preserve responsiveness!
          this.log(
            'warn',
            'FALLBACK_SYSTEM',
            `Automated fallback engaged: Average FPS fell below ${this.config.autoFallbackFpsThreshold} for 45 frames.`
          );
          this.activateCanvas2D('performance_threshold_breached');
          this.lowFpsConsecutiveFrames = 0;
        }
      } else {
        this.lowFpsConsecutiveFrames = Math.max(0, this.lowFpsConsecutiveFrames - 1);
      }
    }

    // Update physics simulation if not paused
    if (!this.config.isPaused) {
      const dt = deltaMs / 1000;
      this.particleSystem.update(
        dt,
        this.width,
        this.height,
        this.config.sceneMode,
        this.config.simulationSpeed,
        timestamp * 0.001
      );
    }

    // Execute render pass
    const drawCalls = this.renderFrame();

    // Throttle React UI telemetry notification to ~10 Hz (every 100ms)
    if (timestamp - this.lastTelemetryEmitTime > 100) {
      this.lastTelemetryEmitTime = timestamp;
      if (this.onTelemetryUpdate) {
        const gpuVendor = this.webglRenderer?.gpuVendor || 'N/A (Canvas2D fallback)';
        const gpuRenderer = this.webglRenderer?.gpuRenderer || '2D Canvas Core';
        const webglVer = this.webglRenderer?.versionString || 'N/A';

        const drumAngle = this.canvas2dRenderer?.getOmegaDrumAngle() ?? 0;
        const deg = ((drumAngle % (Math.PI * 2)) * 180) / Math.PI;
        const normalizedDeg = deg < 0 ? deg + 360 : deg;

        this.onTelemetryUpdate({
          fps: Math.round(this.currentFps),
          avgFps: this.avgFps,
          minFps: this.minFps,
          maxFps: this.maxFps,
          frameTimeMs: parseFloat(deltaMs.toFixed(2)),
          drawCalls,
          entityCount: this.particleSystem.activeCount,
          activeRenderer: this.activeRendererType,
          isFallbackActive: this.activeRendererType === 'canvas2d' && this.fallbackReason !== 'none',
          fallbackReason: this.fallbackReason,
          contextState: this.contextState,
          viewportWidth: Math.round(this.width),
          viewportHeight: Math.round(this.height),
          physicalWidth: Math.round(this.width * this.dpr),
          physicalHeight: Math.round(this.height * this.dpr),
          dpr: this.dpr,
          totalFramesRendered: this.totalFrames,
          droppedFramesCount: this.droppedFrames,
          webglVersion: webglVer,
          gpuVendor,
          gpuRenderer,
          fpsHistory: [...this.fpsBuffer],
          frameTimeHistory: [...this.frameTimeBuffer],
          omegaDrumAngleRad: parseFloat(drumAngle.toFixed(3)),
          omegaDrumAngleDeg: parseFloat(normalizedDeg.toFixed(1)),
        });
      }
    }
  };

  private renderFrame(): number {
    // Dedicated 2D Canvas procedural pipeline for Babylon 5 Omega-class destroyer
    if (this.config.sceneMode === 'omega_destroyer') {
      if (!this.canvas2dRenderer) {
        this.canvas2dRenderer = new Canvas2DRenderer(this.canvas);
        this.canvas2dRenderer.init();
      }
      return this.canvas2dRenderer.render(
        this.particleSystem,
        this.config,
        this.width,
        this.height,
        this.dpr
      );
    }

    if (this.activeRendererType === 'webgl' && this.webglRenderer && !this.webglRenderer.isContextLost) {
      try {
        return this.webglRenderer.render(
          this.particleSystem,
          this.config,
          this.width,
          this.height,
          this.dpr
        );
      } catch (err: any) {
        this.log('error', 'WEBGL', `WebGL render failure: ${err.message}. Triggering fallback switch.`);
        this.activateCanvas2D('shader_compile_failed');
      }
    }

    // Fallback or explicit Canvas2D render pass
    if (!this.canvas2dRenderer) {
      this.canvas2dRenderer = new Canvas2DRenderer(this.canvas);
      this.canvas2dRenderer.init();
    }
    return this.canvas2dRenderer.render(
      this.particleSystem,
      this.config,
      this.width,
      this.height,
      this.dpr
    );
  }

  public dispose() {
    this.stop();
    if (this.webglRenderer) {
      this.webglRenderer.dispose();
      this.webglRenderer = null;
    }
    if (this.canvas2dRenderer) {
      this.canvas2dRenderer.dispose();
      this.canvas2dRenderer = null;
    }
  }

  public getOmegaDrumAngle(): number {
    return this.canvas2dRenderer?.getOmegaDrumAngle() ?? 0;
  }
}
