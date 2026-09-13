import React, { useEffect, useRef } from 'react';
import {
  Activity,
  Gauge,
  Cpu,
  Layers,
  AlertOctagon,
  CheckCircle2,
  TrendingDown,
  Monitor,
  Zap,
} from 'lucide-react';
import { TelemetryData } from '../types';

interface TelemetryPanelProps {
  telemetry: TelemetryData | null;
}

export const TelemetryPanel: React.FC<TelemetryPanelProps> = ({ telemetry }) => {
  const sparklineRef = useRef<HTMLCanvasElement>(null);

  // Render the real-time FPS sparkline graph on canvas
  useEffect(() => {
    if (!sparklineRef.current || !telemetry) return;
    const canvas = sparklineRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const history = telemetry.fpsHistory;

    ctx.clearRect(0, 0, width, height);

    // Grid lines for 30 FPS and 60 FPS
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1;

    // 60 FPS line (assuming max scale 120 FPS)
    const y60 = height - (60 / 120) * height;
    ctx.beginPath();
    ctx.setLineDash([3, 3]);
    ctx.moveTo(0, y60);
    ctx.lineTo(width, y60);
    ctx.stroke();

    // 30 FPS warning line
    const y30 = height - (30 / 120) * height;
    ctx.strokeStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.moveTo(0, y30);
    ctx.lineTo(width, y30);
    ctx.stroke();
    ctx.setLineDash([]);

    if (history.length < 2) return;

    const step = width / (Math.max(history.length - 1, 1));

    // Fill gradient
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    if (telemetry.isFallbackActive) {
      gradient.addColorStop(0, 'rgba(245, 158, 11, 0.35)');
      gradient.addColorStop(1, 'rgba(245, 158, 11, 0.0)');
      ctx.strokeStyle = '#f59e0b';
    } else {
      gradient.addColorStop(0, 'rgba(0, 240, 255, 0.35)');
      gradient.addColorStop(1, 'rgba(0, 240, 255, 0.0)');
      ctx.strokeStyle = '#00f0ff';
    }

    // Path
    ctx.beginPath();
    history.forEach((fpsVal, idx) => {
      const clamped = Math.min(120, Math.max(0, fpsVal));
      const x = idx * step;
      const y = height - (clamped / 120) * (height - 4);
      if (idx === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    });

    ctx.lineWidth = 2;
    ctx.stroke();

    // Close area for fill
    ctx.lineTo((history.length - 1) * step, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();

    // Latest point indicator dot
    const lastFps = history[history.length - 1];
    const lastX = (history.length - 1) * step;
    const lastY = height - (Math.min(120, Math.max(0, lastFps)) / 120) * (height - 4);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(lastX, lastY, 3, 0, Math.PI * 2);
    ctx.fill();
  }, [telemetry]);

  if (!telemetry) {
    return (
      <div className="bg-[#090d14] rounded-lg border border-[#162032] p-4 text-xs font-mono text-slate-500">
        INITIALIZING TELEMETRY STACK...
      </div>
    );
  }

  const fpsQualityClass =
    telemetry.fps >= 55
      ? 'text-emerald-400'
      : telemetry.fps >= 30
      ? 'text-amber-400'
      : 'text-rose-400';

  return (
    <div
      id="telemetry-panel"
      className="bg-[#090d14] rounded-lg border border-[#162032] p-3.5 flex flex-col gap-3 text-xs font-mono select-none"
    >
      {/* Panel Header */}
      <div className="flex items-center justify-between border-b border-[#162032] pb-2">
        <div className="flex items-center gap-2 text-slate-200">
          <Activity className="w-4 h-4 text-[#00f0ff]" />
          <span className="font-bold tracking-wider text-slate-100 uppercase">
            TELEMETRY & RENDER STATE
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[10px]">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          <span className="text-slate-400">STREAMING (10Hz)</span>
        </div>
      </div>

      {/* Primary Telemetry: Real-time FPS & Sparkline */}
      <div className="bg-[#05080e] rounded p-2.5 border border-[#131c2c] flex flex-col gap-2">
        <div className="flex items-baseline justify-between">
          <div className="flex items-baseline gap-2">
            <span className="text-[10px] text-slate-400 tracking-wider">FRAME RATE:</span>
            <span className={`text-2xl font-bold ${fpsQualityClass}`}>{telemetry.fps}</span>
            <span className="text-slate-500 text-xs font-medium">FPS</span>
          </div>

          <div className="flex items-center gap-3 text-[11px] text-slate-400">
            <span>
              MIN: <span className="text-slate-200 font-semibold">{telemetry.minFps}</span>
            </span>
            <span>
              AVG: <span className="text-slate-200 font-semibold">{telemetry.avgFps}</span>
            </span>
            <span>
              MAX: <span className="text-slate-200 font-semibold">{telemetry.maxFps}</span>
            </span>
          </div>
        </div>

        {/* Real-time Waveform Canvas */}
        <div className="relative w-full h-16 bg-[#03060a] rounded border border-slate-900 overflow-hidden">
          <canvas
            ref={sparklineRef}
            width={280}
            height={64}
            className="w-full h-full block"
          />
          <div className="absolute top-1 left-2 text-[9px] text-slate-500 pointer-events-none">
            60 FPS TARGET
          </div>
          <div className="absolute bottom-1 left-2 text-[9px] text-rose-900 pointer-events-none">
            30 FPS BUDGET
          </div>
        </div>
      </div>

      {/* Render State & Fallback Switch Status Card */}
      <div
        className={`rounded p-2.5 border flex flex-col gap-1.5 transition-colors ${
          telemetry.isFallbackActive
            ? 'bg-amber-950/30 border-amber-500/40 text-amber-200'
            : 'bg-[#05080e] border-[#131c2c] text-slate-300'
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[#00f0ff]" />
            <span className="text-[10px] text-slate-400 uppercase font-bold">
              ACTIVE RENDER PIPELINE
            </span>
          </div>
          {telemetry.isFallbackActive ? (
            <div className="flex items-center gap-1 text-[10px] font-bold text-amber-400">
              <AlertOctagon className="w-3 h-3 text-amber-400" />
              <span>FALLBACK ACTIVE</span>
            </div>
          ) : (
            <div className="flex items-center gap-1 text-[10px] font-bold text-emerald-400">
              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
              <span>PRIMARY NOMINAL</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between">
          <span className="text-sm font-bold text-white">
            {telemetry.activeRenderer === 'webgl'
              ? telemetry.webglVersion
              : 'HTML5 Canvas2D Fallback Engine'}
          </span>
          <span className="text-[10px] text-slate-400">
            DRAWS: <span className="text-slate-100 font-bold">{telemetry.drawCalls}</span>
          </span>
        </div>

        {telemetry.isFallbackActive && (
          <div className="text-[11px] bg-black/40 px-2 py-1 rounded border border-amber-500/30 text-amber-300 flex items-center justify-between">
            <span>Fallback Trigger:</span>
            <span className="font-bold uppercase">{telemetry.fallbackReason.replace(/_/g, ' ')}</span>
          </div>
        )}
      </div>

      {/* Frame Time Delta & Budget */}
      <div className="grid grid-cols-2 gap-2">
        <div className="bg-[#05080e] rounded p-2 border border-[#131c2c]">
          <div className="text-[9px] text-slate-400">DELTA TIMING</div>
          <div className="text-sm font-bold text-slate-200 flex items-baseline gap-1">
            <span>{telemetry.frameTimeMs}</span>
            <span className="text-[10px] text-slate-500 font-normal">ms/frame</span>
          </div>
          <div className="w-full bg-slate-800 h-1.5 rounded-full mt-1.5 overflow-hidden">
            <div
              className={`h-full transition-all ${
                telemetry.frameTimeMs <= 16.7
                  ? 'bg-emerald-400'
                  : telemetry.frameTimeMs <= 33.3
                  ? 'bg-amber-400'
                  : 'bg-rose-500'
              }`}
              style={{ width: `${Math.min(100, (telemetry.frameTimeMs / 33.3) * 100)}%` }}
            />
          </div>
        </div>

        <div className="bg-[#05080e] rounded p-2 border border-[#131c2c]">
          <div className="text-[9px] text-slate-400">DROPPED FRAMES</div>
          <div className="text-sm font-bold flex items-baseline gap-1">
            <span className={telemetry.droppedFramesCount > 0 ? 'text-amber-400' : 'text-emerald-400'}>
              {telemetry.droppedFramesCount}
            </span>
            <span className="text-[10px] text-slate-500 font-normal">
              / {telemetry.totalFramesRendered} tot
            </span>
          </div>
          <div className="text-[9px] text-slate-500 mt-1">
            {(
              (telemetry.droppedFramesCount / Math.max(1, telemetry.totalFramesRendered)) *
              100
            ).toFixed(1)}
            % drop rate
          </div>
        </div>
      </div>

      {/* Viewport & GPU Hardware Specs */}
      <div className="bg-[#05080e] rounded p-2.5 border border-[#131c2c] flex flex-col gap-1 text-[11px]">
        <div className="flex items-center justify-between text-slate-400 border-b border-slate-900 pb-1">
          <span className="flex items-center gap-1">
            <Monitor className="w-3 h-3 text-[#00f0ff]" /> VIEWPORT PIXELS
          </span>
          <span className="text-slate-200">
            {telemetry.viewportWidth}×{telemetry.viewportHeight} ({telemetry.physicalWidth}×{telemetry.physicalHeight} buf)
          </span>
        </div>

        <div className="flex items-center justify-between text-slate-400 border-b border-slate-900 py-1">
          <span className="flex items-center gap-1">
            <Cpu className="w-3 h-3 text-[#00f0ff]" /> GPU VENDOR
          </span>
          <span className="text-slate-200 truncate max-w-[140px]" title={telemetry.gpuVendor}>
            {telemetry.gpuVendor}
          </span>
        </div>

        <div className="flex items-center justify-between text-slate-400 pt-1">
          <span className="flex items-center gap-1">
            <Zap className="w-3 h-3 text-[#00f0ff]" /> HARDWARE CONTEXT
          </span>
          <span
            className={`font-semibold uppercase ${
              telemetry.contextState === 'nominal'
                ? 'text-emerald-400'
                : telemetry.contextState === 'lost'
                ? 'text-rose-400 animate-pulse'
                : 'text-amber-400'
            }`}
          >
            {telemetry.contextState}
          </span>
        </div>
      </div>
    </div>
  );
};
