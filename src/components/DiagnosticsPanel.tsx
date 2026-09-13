import React from 'react';
import {
  Wrench,
  AlertTriangle,
  RotateCcw,
  ZapOff,
  Flame,
  CheckCircle2,
  ShieldAlert,
  ArrowRightLeft,
} from 'lucide-react';
import { EngineConfig, RendererMode, TelemetryData } from '../types';

interface DiagnosticsPanelProps {
  config: EngineConfig;
  telemetry: TelemetryData | null;
  onUpdateConfig: (updated: Partial<EngineConfig>) => void;
  onSimulateContextLoss: () => void;
  onRestoreContext: () => void;
  onTriggerShaderFault: () => void;
  onRunStressTest: () => void;
}

export const DiagnosticsPanel: React.FC<DiagnosticsPanelProps> = ({
  config,
  telemetry,
  onUpdateConfig,
  onSimulateContextLoss,
  onRestoreContext,
  onTriggerShaderFault,
  onRunStressTest,
}) => {
  const modes: { mode: RendererMode; label: string; desc: string }[] = [
    {
      mode: 'auto',
      label: 'AUTO-FALLBACK',
      desc: 'WebGL primary with automated Canvas2D failover',
    },
    {
      mode: 'webgl',
      label: 'FORCE WEBGL',
      desc: 'Lock to WebGL 2.0 / 1.0 pipeline',
    },
    {
      mode: 'canvas2d',
      label: 'FORCE CANVAS2D',
      desc: 'Manual failover to vanilla 2D renderer',
    },
  ];

  return (
    <div
      id="diagnostics-panel"
      className="bg-[#090d14] rounded-lg border border-[#162032] p-3.5 flex flex-col gap-3 text-xs font-mono select-none"
    >
      {/* Panel Header */}
      <div className="flex items-center justify-between border-b border-[#162032] pb-2">
        <div className="flex items-center gap-2 text-slate-200">
          <Wrench className="w-4 h-4 text-amber-400" />
          <span className="font-bold tracking-wider text-slate-100 uppercase">
            FALLBACK SYSTEM & FAULT INJECTION
          </span>
        </div>
        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] text-slate-400">
          DIAGNOSTIC SUITE
        </span>
      </div>

      {/* Renderer Target Mode Switcher */}
      <div className="flex flex-col gap-1.5">
        <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
          <ArrowRightLeft className="w-3 h-3 text-[#00f0ff]" /> PIPELINE ORCHESTRATION MODE
        </label>

        <div className="grid grid-cols-3 gap-1.5">
          {modes.map((m) => {
            const isSelected = config.targetMode === m.mode;
            return (
              <button
                key={m.mode}
                id={`renderer-mode-${m.mode}`}
                onClick={() => onUpdateConfig({ targetMode: m.mode })}
                className={`py-1.5 px-2 rounded border text-center transition-all cursor-pointer flex flex-col items-center justify-center ${
                  isSelected
                    ? 'bg-[#0f2134] border-[#00f0ff] text-[#00f0ff] font-bold shadow-[0_0_10px_rgba(0,240,255,0.2)]'
                    : 'bg-[#060a10] border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <span className="text-[10px]">{m.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Fault Injection / Fallback Testing Trigger Buttons */}
      <div className="flex flex-col gap-1.5 border-t border-[#162032] pt-2">
        <div className="flex items-center justify-between text-[10px]">
          <span className="text-amber-400 font-bold uppercase tracking-wider flex items-center gap-1">
            <ShieldAlert className="w-3 h-3 text-amber-400" /> SIMULATED FAULT INJECTION
          </span>
          <span className="text-slate-500">TEST AUTOMATED SWITCH</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {/* Simulate Context Loss */}
          <button
            id="btn-simulate-context-loss"
            onClick={onSimulateContextLoss}
            className="p-2 rounded border bg-rose-950/30 hover:bg-rose-950/60 border-rose-500/50 text-rose-300 flex items-center gap-2 transition-colors cursor-pointer text-left"
          >
            <ZapOff className="w-4 h-4 text-rose-400 shrink-0" />
            <div>
              <div className="font-bold text-[11px] leading-tight">Simulate Context Loss</div>
              <div className="text-[9px] text-rose-400/80 leading-tight mt-0.5">
                Drop WebGL GPU context & trigger auto-fallback
              </div>
            </div>
          </button>

          {/* Restore Context */}
          <button
            id="btn-restore-context"
            onClick={onRestoreContext}
            className="p-2 rounded border bg-emerald-950/30 hover:bg-emerald-950/60 border-emerald-500/50 text-emerald-300 flex items-center gap-2 transition-colors cursor-pointer text-left"
          >
            <RotateCcw className="w-4 h-4 text-emerald-400 shrink-0" />
            <div>
              <div className="font-bold text-[11px] leading-tight">Restore Context</div>
              <div className="text-[9px] text-emerald-400/80 leading-tight mt-0.5">
                Recover WebGL pipeline after simulated loss
              </div>
            </div>
          </button>

          {/* Trigger Shader Compilation Fault */}
          <button
            id="btn-trigger-shader-fault"
            onClick={onTriggerShaderFault}
            className="p-2 rounded border bg-amber-950/30 hover:bg-amber-950/60 border-amber-500/50 text-amber-300 flex items-center gap-2 transition-colors cursor-pointer text-left"
          >
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <div>
              <div className="font-bold text-[11px] leading-tight">Shader Fault Inject</div>
              <div className="text-[9px] text-amber-400/80 leading-tight mt-0.5">
                Test compile failure & graceful fallback switch
              </div>
            </div>
          </button>

          {/* Stress Test Load Spike */}
          <button
            id="btn-stress-test"
            onClick={onRunStressTest}
            className="p-2 rounded border bg-purple-950/30 hover:bg-purple-950/60 border-purple-500/50 text-purple-300 flex items-center gap-2 transition-colors cursor-pointer text-left"
          >
            <Flame className="w-4 h-4 text-purple-400 shrink-0" />
            <div>
              <div className="font-bold text-[11px] leading-tight">Burst Stress Load</div>
              <div className="text-[9px] text-purple-400/80 leading-tight mt-0.5">
                Spike entity count to test performance fallback
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Automated Fallback Threshold Configuration */}
      <div className="bg-[#05080e] rounded p-2.5 border border-[#131c2c] flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-slate-400 font-bold uppercase">
            AUTOMATED PERFORMANCE FALLBACK
          </span>
          <button
            id="btn-toggle-auto-fallback-fps"
            onClick={() => onUpdateConfig({ autoFallbackEnabled: !config.autoFallbackEnabled })}
            className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors cursor-pointer ${
              config.autoFallbackEnabled
                ? 'bg-emerald-900/60 border-emerald-500 text-emerald-300'
                : 'bg-slate-900 border-slate-800 text-slate-500'
            }`}
          >
            {config.autoFallbackEnabled ? 'ENABLED' : 'DISABLED'}
          </button>
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span>Fallback Trigger Tripwire:</span>
          <span className="text-white font-bold">
            &lt; {config.autoFallbackFpsThreshold} FPS sustained (45 frames)
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {[15, 20, 25, 30].map((th) => (
            <button
              key={th}
              onClick={() => onUpdateConfig({ autoFallbackFpsThreshold: th })}
              className={`flex-1 py-1 text-[10px] rounded border text-center transition-colors cursor-pointer ${
                config.autoFallbackFpsThreshold === th
                  ? 'bg-amber-500/20 border-amber-400 text-amber-300 font-bold'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {th} FPS
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
