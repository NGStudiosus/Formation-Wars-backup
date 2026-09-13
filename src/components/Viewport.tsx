import React, { useRef, useEffect, useState, useCallback } from 'react';
import {
  Play,
  Pause,
  SkipForward,
  Maximize2,
  Crosshair,
  Grid,
  Radio,
  Camera,
  Box,
  Sparkles,
} from 'lucide-react';
import { EngineConfig, SceneMode, TelemetryData } from '../types';
import { AnimationController } from '../engine/animationController';
import { Omega3DViewport } from './Omega3DViewport';

interface ViewportProps {
  controller: AnimationController | null;
  config: EngineConfig;
  telemetry: TelemetryData | null;
  onTogglePause: () => void;
  onStepFrame: () => void;
  onSnapshot: () => void;
  onUpdateConfig?: (updated: Partial<EngineConfig>) => void;
}

export const Viewport: React.FC<ViewportProps> = ({
  controller,
  config,
  telemetry,
  onTogglePause,
  onStepFrame,
  onSnapshot,
  onUpdateConfig,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);
  const [isMouseDown, setIsMouseDown] = useState(false);

  // ResizeObserver for exact container dimensions
  useEffect(() => {
    if (!containerRef.current || !controller) return;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          controller.resize(width, height);
        }
      }
    });

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [controller]);

  // Pointer / Mouse interaction for interactive attractor
  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!containerRef.current || !controller) return;
      const rect = containerRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      setCursorPos({ x: Math.round(x), y: Math.round(y) });

      if (isMouseDown || config.sceneMode === 'quantum_swarm') {
        controller.setAttractor(x, y, true);
      }
    },
    [controller, isMouseDown, config.sceneMode]
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      setIsMouseDown(true);
      if (!containerRef.current || !controller) return;
      const rect = containerRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      controller.setAttractor(x, y, true);
    },
    [controller]
  );

  const handlePointerUp = useCallback(() => {
    setIsMouseDown(false);
    if (controller && config.sceneMode !== 'quantum_swarm') {
      controller.setAttractor(0, 0, false);
    }
  }, [controller, config.sceneMode]);

  const handlePointerLeave = useCallback(() => {
    setIsMouseDown(false);
    setCursorPos(null);
    if (controller) {
      controller.setAttractor(0, 0, false);
    }
  }, [controller]);

  const handleFullscreen = () => {
    if (containerRef.current) {
      if (!document.fullscreenElement) {
        containerRef.current.requestFullscreen().catch(() => {});
      } else {
        document.exitFullscreen().catch(() => {});
      }
    }
  };

  const getSceneDisplayName = (mode: SceneMode) => {
    switch (mode) {
      case 'omega_destroyer':
        return config.omegaViewMode === '2d'
          ? 'B5 OMEGA-CLASS DESTROYER // 2D PROFILE KINEMATICS'
          : 'B5 OMEGA-CLASS DESTROYER // 3D HIERARCHICAL ORBIT';
      case 'orbital_core':
        return 'ORBITAL QUANTUM CORE';
      case 'warp_matrix':
        return 'HYPERSPACE WARP MATRIX';
      case 'quantum_swarm':
        return 'CYBERNETIC KINETIC SWARM';
      case 'vector_grid':
        return 'TACTICAL VECTOR GRID';
    }
  };

  const isOmega3D = config.sceneMode === 'omega_destroyer' && (config.omegaViewMode ?? '3d') === '3d';

  return (
    <div className="relative flex flex-col h-full bg-[#04070c] rounded-lg border border-[#162032] overflow-hidden shadow-2xl">
      {/* Top Viewport Telemetry Header Bar */}
      <div className="bg-[#080d16]/90 border-b border-[#162032] px-3 py-1.5 flex items-center justify-between text-[11px] font-mono select-none z-10">
        <div className="flex items-center gap-2 text-slate-300">
          <Crosshair className="w-3.5 h-3.5 text-[#00f0ff]" />
          <span className="font-bold text-[#00f0ff]">{getSceneDisplayName(config.sceneMode)}</span>

          {config.sceneMode === 'omega_destroyer' && onUpdateConfig && (
            <div className="flex items-center bg-[#05080e] p-0.5 rounded border border-slate-800 ml-2">
              <button
                onClick={() => onUpdateConfig({ omegaViewMode: '3d' })}
                className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] cursor-pointer transition-colors ${
                  config.omegaViewMode !== '2d'
                    ? 'bg-[#00f0ff]/20 text-[#00f0ff] border border-[#00f0ff]/40 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Box className="w-3 h-3" />
                <span>3D Orbit</span>
              </button>
              <button
                onClick={() => onUpdateConfig({ omegaViewMode: '2d' })}
                className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] cursor-pointer transition-colors ${
                  config.omegaViewMode === '2d'
                    ? 'bg-[#00f0ff]/20 text-[#00f0ff] border border-[#00f0ff]/40 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                <span>2D Profile</span>
              </button>
            </div>
          )}

          <span className="text-slate-400">|</span>
          <span className="text-slate-400">ENTITIES:</span>
          <span className="text-slate-100 font-semibold">{telemetry?.entityCount || config.particleCount}</span>
        </div>

        <div className="flex items-center gap-3 text-slate-400">
          {cursorPos && (
            <div className="hidden sm:flex items-center gap-1.5 text-slate-300">
              <span className="text-slate-400">COORD:</span>
              <span className="text-[#00f0ff]">
                X:{cursorPos.x} Y:{cursorPos.y}
              </span>
            </div>
          )}

          <div className="flex items-center gap-1">
            <span className="text-slate-400">RES:</span>
            <span className="text-slate-200">
              {telemetry?.viewportWidth || 0}×{telemetry?.viewportHeight || 0}
            </span>
            <span className="text-[#00f0ff] font-semibold text-[10px]">@{telemetry?.dpr || 1}x</span>
          </div>
        </div>
      </div>

      {/* Main Canvas Viewport Container */}
      <div
        id="animation-stage-container"
        ref={containerRef}
        onPointerMove={handlePointerMove}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        className="relative flex-1 w-full h-full min-h-[360px] cursor-crosshair overflow-hidden touch-none"
      >
        {/* The Native Animation Canvas (kept mounted for 2D & WebGL scenes) */}
        <canvas
          id="active-animation-canvas"
          ref={canvasRef}
          className={`absolute inset-0 w-full h-full block ${isOmega3D ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
        />

        {/* Dedicated 3D Interactive WebGL Viewport for Omega-Class Destroyer */}
        {isOmega3D && (
          <div className="absolute inset-0 z-10 w-full h-full">
            <Omega3DViewport
              config={config}
              onUpdateConfig={onUpdateConfig ?? (() => {})}
              onOpenCodeModal={() => {}}
            />
          </div>
        )}

        {/* Tactical HUD Reticle Overlay */}
        <div className="absolute inset-0 pointer-events-none z-10 flex flex-col justify-between p-3">
          {/* Corner Brackets */}
          <div className="flex justify-between items-start">
            <div className="w-6 h-6 hud-corner-tl" />
            <div className="w-6 h-6 hud-corner-tr" />
          </div>

          {/* Central Aim / Horizon Crosshair */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-20">
            <div className="w-16 h-16 border border-[#00f0ff] rounded-full flex items-center justify-center">
              <div className="w-2 h-2 bg-[#00f0ff] rounded-full" />
            </div>
            <div className="absolute w-24 h-[1px] bg-[#00f0ff]" />
            <div className="absolute h-24 w-[1px] bg-[#00f0ff]" />
          </div>

          {/* Bottom Corner Brackets & Watermark */}
          <div className="flex justify-between items-end">
            <div className="w-6 h-6 hud-corner-bl" />

            <div className="text-[10px] font-mono text-slate-400 bg-black/40 backdrop-blur-xs px-2 py-0.5 rounded border border-slate-800/80">
              TESTBED HUD // PIPELINE: {telemetry?.activeRenderer.toUpperCase() || 'INIT'}
            </div>

            <div className="w-6 h-6 hud-corner-br" />
          </div>
        </div>

        {/* Optional Tactical Grid Overlay */}
        {config.showHudGrid && (
          <div className="absolute inset-0 pointer-events-none scifi-grid-bg opacity-40 z-10" />
        )}

        {/* Optional Sci-Fi CRT Scanline Overlay */}
        {config.showScanlines && (
          <div className="absolute inset-0 pointer-events-none scifi-scanlines opacity-75 z-20" />
        )}
      </div>

      {/* Viewport Action Toolbar */}
      <div
        id="viewport-toolbar"
        className="bg-[#080d16] border-t border-[#162032] px-3 py-2 flex items-center justify-between gap-2 z-10 select-none text-xs font-mono"
      >
        <div className="flex items-center gap-1.5">
          <button
            id="btn-play-pause"
            onClick={onTogglePause}
            className={`px-3 py-1 rounded flex items-center gap-1.5 font-bold transition-all cursor-pointer ${
              config.isPaused
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
            }`}
          >
            {config.isPaused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
            <span>{config.isPaused ? 'RESUME' : 'PAUSE'}</span>
          </button>

          <button
            id="btn-step-frame"
            onClick={onStepFrame}
            disabled={!config.isPaused}
            title="Advance exactly one physics & render step"
            className={`px-2.5 py-1 rounded border flex items-center gap-1 transition-colors ${
              config.isPaused
                ? 'bg-slate-900 border-slate-700 hover:bg-slate-800 text-slate-200 cursor-pointer'
                : 'bg-slate-950 border-slate-800 text-slate-400 cursor-not-allowed'
            }`}
          >
            <SkipForward className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">STEP +1</span>
          </button>

          <div className="h-4 w-[1px] bg-slate-800 mx-1 hidden sm:block" />

          <button
            id="btn-capture-snapshot"
            onClick={onSnapshot}
            title="Capture Canvas Snapshot (PNG)"
            className="px-2.5 py-1 rounded bg-slate-900 border border-slate-700 hover:bg-slate-800 text-slate-300 hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5 text-slate-400" />
            <span className="hidden sm:inline">CAPTURE</span>
          </button>
        </div>

        {/* Viewport feedback instructions */}
        <div className="text-[11px] text-slate-400 hidden md:flex items-center gap-1">
          <Radio className="w-3 h-3 text-[#00f0ff] animate-pulse" />
          <span>Click & drag stage to manipulate interactive attractor field</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            id="btn-viewport-fullscreen"
            onClick={handleFullscreen}
            title="Toggle Viewport Fullscreen"
            className="p-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
