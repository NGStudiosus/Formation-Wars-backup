export type RendererMode = 'auto' | 'webgl' | 'canvas2d';

export type ActiveRenderer = 'webgl' | 'canvas2d';

export type FallbackReason =
  | 'none'
  | 'manual_override'
  | 'webgl_not_supported'
  | 'context_lost'
  | 'shader_compile_failed'
  | 'performance_threshold_breached';

export type ContextState = 'nominal' | 'lost' | 'fallback_active' | 'restoring' | 'unsupported';

export type SceneMode =
  | 'omega_destroyer'
  | 'orbital_core'
  | 'warp_matrix'
  | 'quantum_swarm'
  | 'vector_grid';

export interface TelemetryData {
  fps: number;
  avgFps: number;
  minFps: number;
  maxFps: number;
  frameTimeMs: number;
  drawCalls: number;
  entityCount: number;
  activeRenderer: ActiveRenderer;
  isFallbackActive: boolean;
  fallbackReason: FallbackReason;
  contextState: ContextState;
  viewportWidth: number;
  viewportHeight: number;
  physicalWidth: number;
  physicalHeight: number;
  dpr: number;
  totalFramesRendered: number;
  droppedFramesCount: number;
  webglVersion: string;
  gpuVendor: string;
  gpuRenderer: string;
  fpsHistory: number[];
  frameTimeHistory: number[];
  omegaDrumAngleRad?: number;
  omegaDrumAngleDeg?: number;
}

export interface EngineConfig {
  sceneMode: SceneMode;
  targetMode: RendererMode;
  particleCount: number;
  simulationSpeed: number;
  isPaused: boolean;
  showDebugVectors: boolean;
  showHudGrid: boolean;
  showScanlines: boolean;
  showBoundingBoxes: boolean;
  bloomGlow: boolean;
  dprCap: number; // 1 or 2
  autoFallbackFpsThreshold: number; // e.g. 25 FPS threshold
  autoFallbackEnabled: boolean;
  // B5 Omega-Class Destroyer kinematics & visual options
  omegaViewMode?: '3d' | '2d';
  omegaAutoOrbit?: boolean;
  omegaCameraPreset?: 'iso' | 'profile' | 'top' | 'front' | 'aft' | 'drum_closeup';
  omegaAngularVelocity?: number;
  omegaRotationDirection?: 1 | -1;
  omegaRotationAxis?: 'longitudinal' | 'transverse';
  omegaStripeContrast?: number;
  omegaShowWindowGrids?: boolean;
  omegaShowWeaponMounts?: boolean;
  omegaShowThrusters?: boolean;
  omegaShowSectionBounds?: boolean;
  omegaShowRotationVectors?: boolean;
  emergencyStopActive?: boolean;
  webglErrorNotification?: {
    active: boolean;
    reason: string;
    timestamp: string;
  } | null;
}

export interface SystemLogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error' | 'success';
  message: string;
  source: 'ENGINE' | 'WEBGL' | 'CANVAS2D' | 'FALLBACK_SYSTEM' | 'TELEMETRY';
}
