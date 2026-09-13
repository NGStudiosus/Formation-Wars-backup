import React, { useState } from 'react';
import {
  Sliders,
  Compass,
  Orbit,
  Zap,
  Grid,
  Radio,
  Eye,
  FastForward,
  Layers,
  Sparkles,
  Shield,
  RotateCw,
  Flame,
  Code2,
  Crosshair,
  Box,
} from 'lucide-react';
import { EngineConfig, SceneMode } from '../types';
import { OmegaModuleModal } from './OmegaModuleModal';

interface ControlsPanelProps {
  config: EngineConfig;
  onUpdateConfig: (updated: Partial<EngineConfig>) => void;
}

export const ControlsPanel: React.FC<ControlsPanelProps> = ({
  config,
  onUpdateConfig,
}) => {
  const [showCodeModal, setShowCodeModal] = useState(false);

  const sceneOptions: { mode: SceneMode; label: string; desc: string; icon: any }[] = [
    {
      mode: 'omega_destroyer',
      label: 'B5 Omega Destroyer',
      desc: 'Procedural warship profile with rotating midsection drum',
      icon: Shield,
    },
    {
      mode: 'orbital_core',
      label: 'Orbital Quantum Core',
      desc: 'Concentric rotating plasma containment rings',
      icon: Orbit,
    },
    {
      mode: 'warp_matrix',
      label: 'Hyperspace Warp Matrix',
      desc: 'Relativistic 3D depth streaks and starfield',
      icon: FastForward,
    },
    {
      mode: 'quantum_swarm',
      label: 'Cybernetic Swarm',
      desc: 'Flocking kinetic particles with cursor attractor',
      icon: Zap,
    },
    {
      mode: 'vector_grid',
      label: 'Tactical Vector Grid',
      desc: 'Topological wave terrain with radar sweep',
      icon: Grid,
    },
  ];

  const particlePresets = [500, 2000, 5000, 10000, 20000];
  const speedOptions = [0.25, 0.5, 1.0, 1.5, 2.0];

  return (
    <div
      id="controls-panel"
      className="bg-[#090d14] rounded-lg border border-[#162032] p-3.5 flex flex-col gap-3.5 text-xs font-mono select-none"
    >
      {/* Panel Header */}
      <div className="flex items-center justify-between border-b border-[#162032] pb-2">
        <div className="flex items-center gap-2 text-slate-200">
          <Sliders className="w-4 h-4 text-[#00f0ff]" />
          <span className="font-bold tracking-wider text-slate-100 uppercase">
            SIMULATION CONFIGURATION
          </span>
        </div>
      </div>

      {/* Scene Mode Selector */}
      <div className="flex flex-col gap-1.5">
        <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
          <Compass className="w-3 h-3 text-[#00f0ff]" /> ANIMATION SCENE
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {sceneOptions.map((opt) => {
            const Icon = opt.icon;
            const isSelected = config.sceneMode === opt.mode;
            return (
              <button
                key={opt.mode}
                id={`scene-select-${opt.mode}`}
                onClick={() => onUpdateConfig({ sceneMode: opt.mode })}
                className={`p-2 rounded border text-left flex items-start gap-2 transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#0f1d2e] border-[#00f0ff] text-white shadow-[0_0_12px_rgba(0,240,255,0.15)]'
                    : 'bg-[#060a10] border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                <Icon
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    isSelected ? 'text-[#00f0ff]' : 'text-slate-500'
                  }`}
                />
                <div className="flex flex-col">
                  <span className="font-semibold text-xs leading-tight">{opt.label}</span>
                  <span className="text-[10px] text-slate-500 leading-snug mt-0.5">
                    {opt.desc}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* B5 Omega-Class Destroyer Specific Kinematics & Controls */}
      {config.sceneMode === 'omega_destroyer' && (
        <div className="bg-[#0b1320] border border-[#00f0ff]/40 rounded-lg p-3 flex flex-col gap-3 shadow-[0_0_15px_rgba(0,240,255,0.08)]">
          <div className="flex items-center justify-between border-b border-[#162942] pb-1.5">
            <span className="text-[#00f0ff] font-bold tracking-wider flex items-center gap-1.5 text-[11px]">
              <RotateCw className="w-3.5 h-3.5 text-[#00f0ff] animate-spin" style={{ animationDuration: '6s' }} />
              MIDSECTION DRUM KINEMATICS
            </span>
            <button
              onClick={() => setShowCodeModal(true)}
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#00f0ff]/15 hover:bg-[#00f0ff]/25 border border-[#00f0ff]/50 text-[#00f0ff] text-[10px] cursor-pointer transition-colors"
            >
              <Code2 className="w-3 h-3" />
              <span>Inspect JS Module</span>
            </button>
          </div>

          {/* Verification Status Banner */}
          <div className="grid grid-cols-3 gap-1 text-[9px] text-center font-bold">
            <div className="bg-[#06101c] p-1.5 rounded border border-emerald-500/40 text-emerald-400">
              FORWARD HULL<br />
              <span className="text-[8px] text-emerald-300">STATIC (0 DRIFT)</span>
            </div>
            <div className="bg-[#06101c] p-1.5 rounded border border-[#00f0ff]/40 text-[#00f0ff]">
              MIDSECTION DRUM<br />
              <span className="text-[8px] text-cyan-300">ROTATING AXIS</span>
            </div>
            <div className="bg-[#06101c] p-1.5 rounded border border-emerald-500/40 text-emerald-400">
              AFT ENGINES<br />
              <span className="text-[8px] text-emerald-300">STATIC (0 DRIFT)</span>
            </div>
          </div>

          {/* 3D vs 2D Viewport Mode Switch */}
          <div className="flex items-center justify-between p-1.5 bg-[#06101c] rounded border border-slate-800 text-[11px]">
            <span className="text-slate-300 font-bold flex items-center gap-1.5">
              <Box className="w-3.5 h-3.5 text-[#00f0ff]" />
              RENDER MODE
            </span>
            <div className="flex items-center bg-slate-950 p-0.5 rounded border border-slate-800">
              <button
                onClick={() => onUpdateConfig({ omegaViewMode: '3d' })}
                className={`px-2.5 py-0.5 rounded text-[10px] font-bold cursor-pointer transition-colors ${
                  config.omegaViewMode !== '2d'
                    ? 'bg-[#00f0ff]/20 text-[#00f0ff] border border-[#00f0ff]/50'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                3D Three.js
              </button>
              <button
                onClick={() => onUpdateConfig({ omegaViewMode: '2d' })}
                className={`px-2.5 py-0.5 rounded text-[10px] font-bold cursor-pointer transition-colors ${
                  config.omegaViewMode === '2d'
                    ? 'bg-[#00f0ff]/20 text-[#00f0ff] border border-[#00f0ff]/50'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                2D Canvas
              </button>
            </div>
          </div>

          {/* Angular Velocity Slider & RPM Readout */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[10px]">
              <span className="text-slate-300 font-bold uppercase tracking-wider flex items-center gap-1">
                <RotateCw className="w-3 h-3 text-[#00f0ff]" /> ANGULAR VELOCITY (ω)
              </span>
              <span className="text-[#00f0ff] font-bold bg-slate-900 px-2 py-0.5 rounded border border-[#00f0ff]/30">
                {(config.omegaAngularVelocity ?? 0.8).toFixed(2)} rad/s ({(((config.omegaAngularVelocity ?? 0.8) / (Math.PI * 2)) * 60).toFixed(1)} RPM)
              </span>
            </div>

            <input
              id="omega-angular-velocity-slider"
              type="range"
              min="0.1"
              max="3.0"
              step="0.05"
              value={config.omegaAngularVelocity ?? 0.8}
              onChange={(e) => onUpdateConfig({ omegaAngularVelocity: parseFloat(e.target.value) })}
              className="w-full accent-[#00f0ff] bg-slate-800 h-1.5 rounded-lg appearance-none cursor-pointer"
            />

            <div className="flex items-center justify-between gap-1 mt-0.5">
              {[
                { label: 'Slow (0.3)', val: 0.3 },
                { label: 'Standard (0.8)', val: 0.8 },
                { label: 'Fast (1.5)', val: 1.5 },
                { label: 'High (2.5)', val: 2.5 },
              ].map((p) => (
                <button
                  key={p.val}
                  onClick={() => onUpdateConfig({ omegaAngularVelocity: p.val })}
                  className={`flex-1 py-1 text-[9px] rounded border text-center transition-colors cursor-pointer ${
                    Math.abs((config.omegaAngularVelocity ?? 0.8) - p.val) < 0.05
                      ? 'bg-[#00f0ff]/20 border-[#00f0ff] text-[#00f0ff] font-bold'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Direction & Rotation Axis */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() =>
                onUpdateConfig({
                  omegaRotationDirection: (config.omegaRotationDirection ?? 1) === 1 ? -1 : 1,
                })
              }
              className="p-1.5 bg-[#06101c] hover:bg-[#0a1728] border border-slate-700 text-slate-200 rounded flex items-center justify-between text-[10px] cursor-pointer"
            >
              <span>Direction</span>
              <span className="text-[#00f0ff] font-bold">
                {(config.omegaRotationDirection ?? 1) === 1 ? '+CW (Forward)' : '-CCW (Reverse)'}
              </span>
            </button>

            <button
              onClick={() =>
                onUpdateConfig({
                  omegaRotationAxis:
                    (config.omegaRotationAxis ?? 'longitudinal') === 'longitudinal'
                      ? 'transverse'
                      : 'longitudinal',
                })
              }
              className="p-1.5 bg-[#06101c] hover:bg-[#0a1728] border border-slate-700 text-slate-200 rounded flex items-center justify-between text-[10px] cursor-pointer"
            >
              <span>Axis Projection</span>
              <span className="text-[#00f0ff] font-bold uppercase">
                {config.omegaRotationAxis ?? 'longitudinal'}
              </span>
            </button>
          </div>

          {/* Drum Stripe Contrast */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[10px]">
              <span className="text-slate-400 font-bold uppercase tracking-wider">
                STRIPE CONTRAST & CHEVRONS
              </span>
              <span className="text-slate-200 font-bold">
                {(config.omegaStripeContrast ?? 1.0).toFixed(1)}x
              </span>
            </div>
            <input
              type="range"
              min="0.2"
              max="2.0"
              step="0.1"
              value={config.omegaStripeContrast ?? 1.0}
              onChange={(e) => onUpdateConfig({ omegaStripeContrast: parseFloat(e.target.value) })}
              className="w-full accent-[#00f0ff] bg-slate-800 h-1.5 rounded-lg appearance-none cursor-pointer"
            />
          </div>

          {/* Tactical Visual Toggles */}
          <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-[#162942]">
            <button
              onClick={() =>
                onUpdateConfig({ omegaShowWindowGrids: !(config.omegaShowWindowGrids ?? true) })
              }
              className={`p-1.5 rounded border text-[10px] flex items-center justify-between cursor-pointer ${
                (config.omegaShowWindowGrids ?? true)
                  ? 'bg-[#00f0ff]/10 border-[#00f0ff]/50 text-[#00f0ff]'
                  : 'bg-slate-900 border-slate-800 text-slate-400'
              }`}
            >
              <span>Window Grids</span>
              <span className={`w-2 h-2 rounded-full ${(config.omegaShowWindowGrids ?? true) ? 'bg-[#00f0ff]' : 'bg-slate-700'}`} />
            </button>

            <button
              onClick={() =>
                onUpdateConfig({ omegaShowWeaponMounts: !(config.omegaShowWeaponMounts ?? true) })
              }
              className={`p-1.5 rounded border text-[10px] flex items-center justify-between cursor-pointer ${
                (config.omegaShowWeaponMounts ?? true)
                  ? 'bg-[#00f0ff]/10 border-[#00f0ff]/50 text-[#00f0ff]'
                  : 'bg-slate-900 border-slate-800 text-slate-400'
              }`}
            >
              <span>Weapon Turrets</span>
              <span className={`w-2 h-2 rounded-full ${(config.omegaShowWeaponMounts ?? true) ? 'bg-[#00f0ff]' : 'bg-slate-700'}`} />
            </button>

            <button
              onClick={() =>
                onUpdateConfig({ omegaShowThrusters: !(config.omegaShowThrusters ?? true) })
              }
              className={`p-1.5 rounded border text-[10px] flex items-center justify-between cursor-pointer ${
                (config.omegaShowThrusters ?? true)
                  ? 'bg-amber-950/30 border-amber-500/50 text-amber-300'
                  : 'bg-slate-900 border-slate-800 text-slate-400'
              }`}
            >
              <span className="flex items-center gap-1">
                <Flame className="w-3 h-3 text-amber-400" /> Thruster Flares
              </span>
              <span className={`w-2 h-2 rounded-full ${(config.omegaShowThrusters ?? true) ? 'bg-amber-400' : 'bg-slate-700'}`} />
            </button>

            <button
              onClick={() =>
                onUpdateConfig({ omegaShowSectionBounds: !(config.omegaShowSectionBounds ?? false) })
              }
              className={`p-1.5 rounded border text-[10px] flex items-center justify-between cursor-pointer ${
                (config.omegaShowSectionBounds ?? false)
                  ? 'bg-emerald-950/40 border-emerald-500/60 text-emerald-300 font-semibold'
                  : 'bg-slate-900 border-slate-800 text-slate-400'
              }`}
            >
              <span className="flex items-center gap-1">
                <Crosshair className="w-3 h-3 text-emerald-400" /> Lock Verification
              </span>
              <span className={`w-2 h-2 rounded-full ${(config.omegaShowSectionBounds ?? false) ? 'bg-emerald-400' : 'bg-slate-700'}`} />
            </button>
          </div>
        </div>
      )}

      {/* Particle / Entity Density Slider & Presets */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-[10px]">
          <span className="text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
            <Radio className="w-3 h-3 text-[#00f0ff]" /> ENTITY DENSITY (PARTICLES)
          </span>
          <span className="text-white font-bold bg-slate-800 px-2 py-0.5 rounded border border-slate-700">
            {config.particleCount.toLocaleString()}
          </span>
        </div>

        <input
          id="particle-density-slider"
          type="range"
          min="100"
          max="25000"
          step="100"
          value={config.particleCount}
          onChange={(e) => onUpdateConfig({ particleCount: parseInt(e.target.value, 10) })}
          className="w-full accent-[#00f0ff] bg-slate-800 h-1.5 rounded-lg appearance-none cursor-pointer"
        />

        <div className="flex items-center justify-between gap-1 mt-1">
          {particlePresets.map((val) => (
            <button
              key={val}
              id={`preset-particle-${val}`}
              onClick={() => onUpdateConfig({ particleCount: val })}
              className={`flex-1 py-1 px-1 text-[10px] rounded border text-center transition-colors cursor-pointer ${
                config.particleCount === val
                  ? 'bg-[#00f0ff]/20 border-[#00f0ff] text-[#00f0ff] font-bold'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {val >= 1000 ? `${val / 1000}k` : val}
            </button>
          ))}
        </div>
      </div>

      {/* Simulation Speed */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-[10px]">
          <span className="text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
            <FastForward className="w-3 h-3 text-[#00f0ff]" /> SIMULATION VELOCITY
          </span>
          <span className="text-white font-bold">{config.simulationSpeed}x</span>
        </div>

        <div className="flex items-center gap-1.5">
          {speedOptions.map((s) => (
            <button
              key={s}
              id={`speed-btn-${s}`}
              onClick={() => onUpdateConfig({ simulationSpeed: s })}
              className={`flex-1 py-1 text-[10px] rounded border text-center transition-colors cursor-pointer ${
                config.simulationSpeed === s
                  ? 'bg-[#00f0ff]/20 border-[#00f0ff] text-[#00f0ff] font-bold'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {s}x
            </button>
          ))}
        </div>
      </div>

      {/* Debug & Visual Toggles */}
      <div className="flex flex-col gap-1.5 border-t border-[#162032] pt-2.5">
        <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
          <Eye className="w-3 h-3 text-[#00f0ff]" /> DEBUG OVERLAYS & VIEWPORT TOGGLES
        </label>

        <div className="grid grid-cols-2 gap-2">
          {/* Velocity Vectors */}
          <button
            id="toggle-debug-vectors"
            onClick={() => onUpdateConfig({ showDebugVectors: !config.showDebugVectors })}
            className={`p-2 rounded border flex items-center justify-between cursor-pointer transition-colors ${
              config.showDebugVectors
                ? 'bg-amber-950/40 border-amber-500/60 text-amber-300 font-semibold'
                : 'bg-[#060a10] border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <span>Velocity Vectors</span>
            <span
              className={`w-2 h-2 rounded-full ${
                config.showDebugVectors ? 'bg-amber-400' : 'bg-slate-700'
              }`}
            />
          </button>

          {/* Tactical HUD Grid */}
          <button
            id="toggle-hud-grid"
            onClick={() => onUpdateConfig({ showHudGrid: !config.showHudGrid })}
            className={`p-2 rounded border flex items-center justify-between cursor-pointer transition-colors ${
              config.showHudGrid
                ? 'bg-[#0e2133] border-[#00f0ff]/60 text-[#00f0ff] font-semibold'
                : 'bg-[#060a10] border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <span>Tactical Grid</span>
            <span
              className={`w-2 h-2 rounded-full ${
                config.showHudGrid ? 'bg-[#00f0ff]' : 'bg-slate-700'
              }`}
            />
          </button>

          {/* CRT Scanline Filter */}
          <button
            id="toggle-scanlines"
            onClick={() => onUpdateConfig({ showScanlines: !config.showScanlines })}
            className={`p-2 rounded border flex items-center justify-between cursor-pointer transition-colors ${
              config.showScanlines
                ? 'bg-[#0e2133] border-[#00f0ff]/60 text-[#00f0ff] font-semibold'
                : 'bg-[#060a10] border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <span>CRT Scanlines</span>
            <span
              className={`w-2 h-2 rounded-full ${
                config.showScanlines ? 'bg-[#00f0ff]' : 'bg-slate-700'
              }`}
            />
          </button>

          {/* DPR Cap Toggle */}
          <button
            id="toggle-dpr"
            onClick={() => onUpdateConfig({ dprCap: config.dprCap === 1 ? 2 : 1 })}
            className={`p-2 rounded border flex items-center justify-between cursor-pointer transition-colors ${
              config.dprCap === 2
                ? 'bg-emerald-950/40 border-emerald-500/60 text-emerald-300 font-semibold'
                : 'bg-[#060a10] border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <span>Hi-DPI Scale</span>
            <span className="text-[10px] font-bold">
              {config.dprCap === 2 ? '2.0x' : '1.0x'}
            </span>
          </button>
        </div>
      </div>

      {/* Standalone Module Code Inspection Modal */}
      <OmegaModuleModal isOpen={showCodeModal} onClose={() => setShowCodeModal(false)} />
    </div>
  );
};
