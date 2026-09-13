import React, { useRef, useEffect, useState } from 'react';
import {
  RotateCw,
  Camera,
} from 'lucide-react';
import { EngineConfig } from '../types';
import { OmegaDestroyer3D, CameraPreset, Omega3DTelemetry } from '../engine/omegaDestroyer3D';

interface Omega3DViewportProps {
  config: EngineConfig;
  onUpdateConfig: (updated: Partial<EngineConfig>) => void;
  onOpenCodeModal: () => void;
  onFallbackTriggered?: (reason: string) => void;
  on3DTelemetry?: (telemetry: Omega3DTelemetry) => void;
}

export const Omega3DViewport: React.FC<Omega3DViewportProps> = ({
  config,
  onUpdateConfig,
  onOpenCodeModal,
  onFallbackTriggered,
  on3DTelemetry,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const renderer3DRef = useRef<OmegaDestroyer3D | null>(null);
  const [currentPreset, setCurrentPreset] = useState<CameraPreset>('iso');
  const [autoOrbit, setAutoOrbit] = useState<boolean>(false);

  // Initialize Three.js 3D Omega Destroyer Renderer with Error Handling
  useEffect(() => {
    if (!containerRef.current) return;

    let renderer3D: OmegaDestroyer3D | null = null;
    try {
      renderer3D = new OmegaDestroyer3D(containerRef.current, {
        angularVelocity: config.omegaAngularVelocity ?? 0.8,
        rotationDirection: config.omegaRotationDirection ?? 1,
        stripeContrast: config.omegaStripeContrast ?? 1.0,
        showThrusters: config.omegaShowThrusters ?? true,
        showWeaponMounts: config.omegaShowWeaponMounts ?? true,
        showWindowGrids: config.omegaShowWindowGrids ?? true,
        showSpineShaft: true,
        autoOrbit: autoOrbit,
        autoOrbitSpeed: 0.2,
        onError: (err) => {
          console.error('Omega3D WebGL Initialization Error:', err);
          if (onFallbackTriggered) {
            onFallbackTriggered(err.message || 'WebGL Context Creation Failure');
          }
        },
        onContextLost: () => {
          console.warn('Omega3D WebGL Context Lost.');
          if (onFallbackTriggered) {
            onFallbackTriggered('WebGL Context Lost / Hardware Flag Error');
          }
        },
        onTelemetry: (t) => {
          if (on3DTelemetry) {
            on3DTelemetry(t);
          }
        },
      });

      renderer3DRef.current = renderer3D;
      renderer3D.start();
    } catch (err: any) {
      console.error('Omega3D instantiation caught error:', err);
      if (onFallbackTriggered) {
        onFallbackTriggered(err.message || 'WebGL Context Creation Failure');
      }
      return;
    }

    // ResizeObserver for responsive canvas scaling
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0 && renderer3D) {
          renderer3D.resize(width, height);
        }
      }
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      if (renderer3D) {
        renderer3D.dispose();
      }
      renderer3DRef.current = null;
    };
  }, [config.webglErrorNotification?.active]); // Re-mount if recovery attempted

  // Update dynamic properties when config changes
  useEffect(() => {
    if (!renderer3DRef.current) return;
    const effectiveVel = (config.omegaAngularVelocity ?? 0.8) * config.simulationSpeed;
    renderer3DRef.current.setAngularVelocity(effectiveVel);
    renderer3DRef.current.setRotationDirection(config.omegaRotationDirection ?? 1);
    renderer3DRef.current.setStripeContrast(config.omegaStripeContrast ?? 1.0);
    renderer3DRef.current.setOptions({
      showThrusters: config.omegaShowThrusters ?? true,
      showWeaponMounts: config.omegaShowWeaponMounts ?? true,
      showWindowGrids: config.omegaShowWindowGrids ?? true,
      autoOrbit: autoOrbit,
    });
    renderer3DRef.current.setPaused(config.isPaused);
  }, [
    config.omegaAngularVelocity,
    config.simulationSpeed,
    config.omegaRotationDirection,
    config.omegaStripeContrast,
    config.omegaShowThrusters,
    config.omegaShowWeaponMounts,
    config.omegaShowWindowGrids,
    config.isPaused,
    autoOrbit,
  ]);

  const handleSelectPreset = (preset: CameraPreset) => {
    setCurrentPreset(preset);
    if (renderer3DRef.current) {
      renderer3DRef.current.setCameraPreset(preset);
    }
  };

  const handleToggleAutoOrbit = () => {
    const nextVal = !autoOrbit;
    setAutoOrbit(nextVal);
    if (renderer3DRef.current) {
      renderer3DRef.current.setOptions({ autoOrbit: nextVal });
    }
  };

  return (
    <div className="relative w-full h-full flex flex-col bg-[#04070d] select-none overflow-hidden">
      {/* 3D WebGL Canvas Mounting Container */}
      <div
        ref={containerRef}
        className="relative flex-1 w-full h-full cursor-grab active:cursor-grabbing overflow-hidden"
      />

      {/* Floating Tactical Camera Preset Bar */}
      <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-1.5 bg-[#080d16]/90 backdrop-blur-md px-2.5 py-1.5 rounded-lg border border-[#162032] shadow-xl text-[11px] font-mono">
        <div className="flex items-center gap-1.5 text-slate-400 mr-1">
          <Camera className="w-3.5 h-3.5 text-[#00f0ff]" />
          <span className="text-[10px] text-slate-400 font-bold hidden sm:inline">ORBIT VIEW:</span>
        </div>

        {[
          { id: 'iso' as CameraPreset, label: '3/4 Iso' },
          { id: 'profile' as CameraPreset, label: 'Broadside' },
          { id: 'top' as CameraPreset, label: 'Dorsal' },
          { id: 'front' as CameraPreset, label: 'Bow Prow' },
          { id: 'aft' as CameraPreset, label: 'Stern Engines' },
          { id: 'drum_closeup' as CameraPreset, label: 'Drum Focus' },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => handleSelectPreset(item.id)}
            className={`px-2 py-0.5 rounded text-[10px] transition-colors cursor-pointer ${
              currentPreset === item.id
                ? 'bg-[#00f0ff]/20 border border-[#00f0ff] text-[#00f0ff] font-bold shadow-[0_0_8px_rgba(0,240,255,0.3)]'
                : 'bg-slate-900/80 border border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            {item.label}
          </button>
        ))}

        <div className="h-3 w-[1px] bg-slate-700 mx-1 hidden sm:block" />

        <button
          onClick={handleToggleAutoOrbit}
          className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] transition-colors cursor-pointer ${
            autoOrbit
              ? 'bg-amber-500/20 border border-amber-500 text-amber-300 font-bold'
              : 'bg-slate-900/80 border border-slate-800 text-slate-400 hover:text-slate-200'
          }`}
        >
          <RotateCw className={`w-3 h-3 ${autoOrbit ? 'animate-spin' : ''}`} />
          <span>Auto-Orbit</span>
        </button>
      </div>

      {/* Bottom Orbit Navigation Controls Instruction Bar */}
      <div className="absolute bottom-3 left-3 z-20 bg-[#080d16]/85 backdrop-blur-md px-3 py-1.5 rounded-lg border border-[#162032] shadow-xl text-[10px] font-mono text-slate-400 flex items-center gap-3">
        <span className="flex items-center gap-1 text-slate-300">
          <span className="w-2 h-2 rounded-full bg-[#00f0ff]" />
          <strong className="text-slate-200">Left Drag:</strong> Orbit Camera
        </span>
        <span className="hidden sm:inline text-slate-600">|</span>
        <span className="hidden sm:flex items-center gap-1 text-slate-300">
          <strong className="text-slate-200">Right Drag:</strong> Pan Target
        </span>
        <span className="text-slate-600">|</span>
        <span className="flex items-center gap-1 text-slate-300">
          <strong className="text-slate-200">Wheel:</strong> Zoom
        </span>
      </div>
    </div>
  );
};
