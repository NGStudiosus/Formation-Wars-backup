import React, { useEffect, useState } from 'react';
import {
  Activity,
  Cpu,
  Layers,
  Maximize2,
  ShieldCheck,
  Zap,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';
import { ActiveRenderer, ContextState, FallbackReason } from '../types';

interface HeaderProps {
  activeRenderer: ActiveRenderer;
  isFallbackActive: boolean;
  fallbackReason: FallbackReason;
  contextState: ContextState;
  fps: number;
  onResetMetrics: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeRenderer,
  isFallbackActive,
  fallbackReason,
  contextState,
  fps,
  onResetMetrics,
}) => {
  const [timecode, setTimecode] = useState('');

  useEffect(() => {
    const update = () => {
      const now = new Date();
      const h = String(now.getUTCHours()).padStart(2, '0');
      const m = String(now.getUTCMinutes()).padStart(2, '0');
      const s = String(now.getUTCSeconds()).padStart(2, '0');
      const ms = String(Math.floor(now.getUTCMilliseconds() / 10)).padStart(2, '0');
      setTimecode(`${h}:${m}:${s}.${ms} UTC`);
    };
    update();
    const timer = setInterval(update, 50);
    return () => clearInterval(timer);
  }, []);

  const getReasonLabel = (reason: FallbackReason) => {
    switch (reason) {
      case 'context_lost':
        return 'CONTEXT LOST (AUTO)';
      case 'shader_compile_failed':
        return 'SHADER FAULT (AUTO)';
      case 'performance_threshold_breached':
        return 'FPS DROP (AUTO)';
      case 'webgl_not_supported':
        return 'WEBGL UNSUPPORTED';
      case 'manual_override':
        return 'MANUAL OVERRIDE';
      default:
        return 'ACTIVE';
    }
  };

  return (
    <header
      id="control-room-header"
      className="bg-[#090d14] border-b border-[#1a2333] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs tracking-wider font-mono select-none"
    >
      {/* Brand & Subsystem ID */}
      <div className="flex items-center gap-3">
        <div className="w-7 h-7 rounded border border-[#00f0ff]/40 bg-[#00f0ff]/10 flex items-center justify-center text-[#00f0ff]">
          <Activity className="w-4 h-4 animate-pulse" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-bold text-sm text-slate-100 uppercase tracking-widest">
              AEROSPACE // ANIMATION ENGINE
            </span>
            <span className="px-1.5 py-0.5 rounded bg-emerald-950/80 border border-emerald-500/40 text-emerald-400 text-[10px] font-medium flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" /> OFFLINE-READY
            </span>
          </div>
          <div className="text-[10px] text-slate-400">
            TESTBED ARCHITECTURE • ZERO-DEP SHADER & CANVAS2D PIPELINE
          </div>
        </div>
      </div>

      {/* Center Status Indicators */}
      <div className="flex items-center gap-2 sm:gap-4 flex-wrap">
        {/* Active Pipeline Pill */}
        <div
          id="renderer-status-badge"
          className={`px-3 py-1.5 rounded border flex items-center gap-2 transition-all ${
            isFallbackActive
              ? 'bg-amber-950/50 border-amber-500/50 text-amber-300'
              : 'bg-[#0f172a] border-[#00f0ff]/30 text-[#00f0ff]'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <div className="flex flex-col">
            <span className="text-[9px] text-slate-400 leading-none">ACTIVE RENDERER</span>
            <span className="font-semibold text-xs leading-tight">
              {activeRenderer === 'webgl' ? 'WebGL 2.0 Pipeline' : 'Canvas2D Fallback'}
            </span>
          </div>
          {isFallbackActive && (
            <span className="ml-1 px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 text-[9px] border border-amber-500/40 font-bold">
              {getReasonLabel(fallbackReason)}
            </span>
          )}
        </div>

        {/* Context Health */}
        <div className="hidden md:flex items-center gap-2 px-2.5 py-1.5 rounded bg-[#0b1118] border border-slate-800">
          <Cpu className="w-3.5 h-3.5 text-slate-400" />
          <div>
            <div className="text-[9px] text-slate-400 leading-none">HARDWARE STATE</div>
            <div
              className={`text-xs font-semibold leading-tight ${
                contextState === 'nominal'
                  ? 'text-emerald-400'
                  : contextState === 'lost'
                  ? 'text-rose-400 animate-pulse flex items-center gap-1'
                  : 'text-amber-400'
              }`}
            >
              {contextState === 'lost' && <AlertTriangle className="w-3 h-3 inline" />}
              {contextState.toUpperCase()}
            </div>
          </div>
        </div>

        {/* Real-time FPS readout pill */}
        <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#0b1118] border border-slate-800">
          <Zap className="w-3.5 h-3.5 text-[#00f0ff]" />
          <div>
            <div className="text-[9px] text-slate-400 leading-none">FRAME CADENCE</div>
            <div className="text-xs font-semibold text-slate-200 leading-tight">
              <span className={fps >= 55 ? 'text-emerald-400' : fps >= 30 ? 'text-amber-400' : 'text-rose-400'}>
                {fps}
              </span>{' '}
              <span className="text-[10px] text-slate-400">FPS</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right Telemetry Clock & Quick Actions */}
      <div className="flex items-center gap-2">
        <div className="hidden lg:block text-right pr-2">
          <div className="text-[9px] text-slate-400">TELEMETRY TIMECODE</div>
          <div className="text-xs font-mono text-[#00f0ff]">{timecode}</div>
        </div>

        <button
          id="btn-reset-metrics"
          onClick={onResetMetrics}
          title="Reset Telemetry Ring Buffers"
          className="px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">RESET</span>
        </button>
      </div>
    </header>
  );
};
