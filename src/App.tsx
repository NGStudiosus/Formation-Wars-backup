import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Activity,
  Sliders,
  Wrench,
  Terminal,
  Shield,
  Layers,
  Sparkles,
} from 'lucide-react';
import { EngineConfig, SystemLogEntry, TelemetryData } from './types';
import { AnimationController } from './engine/animationController';
import { Header } from './components/Header';
import { Viewport } from './components/Viewport';
import { TelemetryPanel } from './components/TelemetryPanel';
import { ControlsPanel } from './components/ControlsPanel';
import { DiagnosticsPanel } from './components/DiagnosticsPanel';
import { LogFeed } from './components/LogFeed';

export default function App() {
  const [config, setConfig] = useState<EngineConfig>({
    sceneMode: 'omega_destroyer',
    targetMode: 'auto',
    particleCount: 2000,
    simulationSpeed: 1.0,
    isPaused: false,
    showDebugVectors: false,
    showHudGrid: true,
    showScanlines: false,
    showBoundingBoxes: false,
    bloomGlow: true,
    dprCap: 2,
    autoFallbackFpsThreshold: 25,
    autoFallbackEnabled: true,
    omegaViewMode: '3d',
    omegaAngularVelocity: 0.8,
    omegaRotationDirection: 1,
    omegaRotationAxis: 'longitudinal',
    omegaStripeContrast: 1.0,
    omegaShowWindowGrids: true,
    omegaShowWeaponMounts: true,
    omegaShowThrusters: true,
    omegaShowSectionBounds: false,
    omegaShowRotationVectors: false,
  });

  const [telemetry, setTelemetry] = useState<TelemetryData | null>(null);
  const [logs, setLogs] = useState<SystemLogEntry[]>([]);
  const [activeSideTab, setActiveSideTab] = useState<'telemetry' | 'controls' | 'diagnostics'>('telemetry');

  const controllerRef = useRef<AnimationController | null>(null);
  const canvasMountedRef = useRef(false);

  // Initialize Animation Subsystem on mount
  useEffect(() => {
    const canvas = document.getElementById('active-animation-canvas') as HTMLCanvasElement;
    if (!canvas || canvasMountedRef.current) return;
    canvasMountedRef.current = true;

    const ctrl = new AnimationController(
      canvas,
      config,
      (data) => {
        setTelemetry(data);
      },
      (logEntry) => {
        setLogs((prev) => [...prev.slice(-150), logEntry]);
      }
    );

    controllerRef.current = ctrl;
    ctrl.start();

    return () => {
      ctrl.dispose();
      controllerRef.current = null;
      canvasMountedRef.current = false;
    };
  }, []);

  // Update controller whenever config changes
  const handleUpdateConfig = useCallback((updated: Partial<EngineConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...updated };
      if (controllerRef.current) {
        controllerRef.current.updateConfig(next);
      }
      return next;
    });
  }, []);

  const handleTogglePause = useCallback(() => {
    handleUpdateConfig({ isPaused: !config.isPaused });
  }, [config.isPaused, handleUpdateConfig]);

  const handleStepFrame = useCallback(() => {
    if (controllerRef.current) {
      controllerRef.current.step();
    }
  }, []);

  const handleSimulateContextLoss = useCallback(() => {
    if (controllerRef.current) {
      controllerRef.current.simulateContextLoss();
    }
  }, []);

  const handleRestoreContext = useCallback(() => {
    if (controllerRef.current) {
      controllerRef.current.restoreContext();
    }
  }, []);

  const handleTriggerShaderFault = useCallback(() => {
    if (controllerRef.current) {
      controllerRef.current.triggerShaderFault();
    }
  }, []);

  const handleRunStressTest = useCallback(() => {
    if (controllerRef.current) {
      // Spike entity load to 25,000 to simulate low-end hardware strain
      handleUpdateConfig({ particleCount: 25000 });
      setTimeout(() => {
        // Reset to nominal after 5 seconds
        handleUpdateConfig({ particleCount: 3500 });
      }, 6000);
    }
  }, [handleUpdateConfig]);

  const handleResetMetrics = useCallback(() => {
    if (controllerRef.current) {
      controllerRef.current.resetTelemetry();
    }
  }, []);

  const handleSnapshot = useCallback(() => {
    const canvas = document.getElementById('active-animation-canvas') as HTMLCanvasElement;
    if (!canvas) return;
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `animation-testbed-snapshot-${Date.now()}.png`;
      link.href = dataUrl;
      link.click();
    } catch (e) {
      console.error('Snapshot capture error:', e);
    }
  }, []);

  const handleEmergencyStop = useCallback(() => {
    handleUpdateConfig({
      omegaAngularVelocity: 0,
      isPaused: true,
      emergencyStopActive: true,
    });
    const time = new Date().toISOString().substring(11, 19);
    setLogs((prev) => [
      ...prev.slice(-150),
      {
        id: Math.random().toString(36).substring(2, 9),
        timestamp: time,
        level: 'warn',
        source: 'ENGINE',
        message: 'EMERGENCY STOP ENGAGED: Rotation arrested to 0.0 rad/s. Drum locked.',
      },
    ]);
  }, [handleUpdateConfig]);

  const handleDisengageEmergencyStop = useCallback(() => {
    handleUpdateConfig({
      omegaAngularVelocity: 0.8,
      isPaused: false,
      emergencyStopActive: false,
    });
    const time = new Date().toISOString().substring(11, 19);
    setLogs((prev) => [
      ...prev.slice(-150),
      {
        id: Math.random().toString(36).substring(2, 9),
        timestamp: time,
        level: 'success',
        source: 'ENGINE',
        message: 'Emergency brake disengaged. Nominal rotation restored (0.80 rad/s).',
      },
    ]);
  }, [handleUpdateConfig]);

  const handleTriggerWebglError = useCallback(
    (reason: string = 'WebGL Context Lost / Hardware Flag Error') => {
      const time = new Date().toISOString().substring(11, 19);
      handleUpdateConfig({
        omegaViewMode: '2d',
        webglErrorNotification: {
          active: true,
          reason,
          timestamp: time,
        },
      });
      setLogs((prev) => [
        ...prev.slice(-150),
        {
          id: Math.random().toString(36).substring(2, 9),
          timestamp: time,
          level: 'error',
          source: 'FALLBACK_SYSTEM',
          message: `HARDWARE ERROR: ${reason}. Executed automatic seamless step-down to Canvas2D fallback renderer.`,
        },
      ]);
    },
    [handleUpdateConfig]
  );

  const handleDismissWebglNotification = useCallback(() => {
    handleUpdateConfig({
      webglErrorNotification: null,
    });
  }, [handleUpdateConfig]);

  const handleRecoverWebgl = useCallback(() => {
    handleUpdateConfig({
      omegaViewMode: '3d',
      webglErrorNotification: null,
    });
    const time = new Date().toISOString().substring(11, 19);
    setLogs((prev) => [
      ...prev.slice(-150),
      {
        id: Math.random().toString(36).substring(2, 9),
        timestamp: time,
        level: 'info',
        source: 'WEBGL',
        message: 'Attempting WebGL hardware context recovery and re-initialization...',
      },
    ]);
  }, [handleUpdateConfig]);

  const handleClearLogs = useCallback(() => {
    setLogs([]);
  }, []);

  return (
    <div className="flex flex-col min-h-screen bg-[#06090e] text-slate-200 selection:bg-[#00f0ff]/30 selection:text-white">
      {/* Top Header */}
      <Header
        activeRenderer={telemetry?.activeRenderer || 'webgl'}
        isFallbackActive={telemetry?.isFallbackActive || false}
        fallbackReason={telemetry?.fallbackReason || 'none'}
        contextState={telemetry?.contextState || 'nominal'}
        fps={telemetry?.fps || 60}
        onResetMetrics={handleResetMetrics}
      />

      {/* Main Workspace Layout */}
      <main className="flex-1 p-2 sm:p-3 max-w-[1700px] w-full mx-auto flex flex-col gap-3">
        {/* Top Grid: Viewport (Left/Center) + Telemetry & Controls Dock (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 flex-1 items-stretch">
          {/* Main Interactive Animation Viewport (7 Cols on LG, 8 on XL) */}
          <div className="lg:col-span-7 xl:col-span-8 flex flex-col min-h-[480px] lg:min-h-[640px]">
            <Viewport
              controller={controllerRef.current}
              config={config}
              telemetry={telemetry}
              onTogglePause={handleTogglePause}
              onStepFrame={handleStepFrame}
              onSnapshot={handleSnapshot}
              onUpdateConfig={handleUpdateConfig}
            />
          </div>

          {/* Right Control & Telemetry Deck (5 Cols on LG, 4 on XL) */}
          <div className="lg:col-span-5 xl:col-span-4 flex flex-col gap-3">
            {/* Dock Tab Selector */}
            <div className="flex items-center gap-1 bg-[#090d14] p-1 rounded-lg border border-[#162032] text-xs font-mono select-none">
              <button
                id="tab-telemetry"
                onClick={() => setActiveSideTab('telemetry')}
                className={`flex-1 py-1.5 px-2 rounded font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  activeSideTab === 'telemetry'
                    ? 'bg-[#0f1d2e] text-[#00f0ff] border border-[#00f0ff]/40 shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Activity className="w-3.5 h-3.5" />
                <span>TELEMETRY</span>
              </button>

              <button
                id="tab-controls"
                onClick={() => setActiveSideTab('controls')}
                className={`flex-1 py-1.5 px-2 rounded font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  activeSideTab === 'controls'
                    ? 'bg-[#0f1d2e] text-[#00f0ff] border border-[#00f0ff]/40 shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>CONFIG</span>
              </button>

              <button
                id="tab-diagnostics"
                onClick={() => setActiveSideTab('diagnostics')}
                className={`flex-1 py-1.5 px-2 rounded font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  activeSideTab === 'diagnostics'
                    ? 'bg-[#0f1d2e] text-[#00f0ff] border border-[#00f0ff]/40 shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>DIAGNOSTICS</span>
              </button>
            </div>

            {/* Active Side Tab View */}
            <div className="flex flex-col gap-3">
              {activeSideTab === 'telemetry' && <TelemetryPanel telemetry={telemetry} />}
              {activeSideTab === 'controls' && (
                <ControlsPanel config={config} onUpdateConfig={handleUpdateConfig} />
              )}
              {activeSideTab === 'diagnostics' && (
                <DiagnosticsPanel
                  config={config}
                  telemetry={telemetry}
                  onUpdateConfig={handleUpdateConfig}
                  onSimulateContextLoss={handleSimulateContextLoss}
                  onRestoreContext={handleRestoreContext}
                  onTriggerShaderFault={handleTriggerShaderFault}
                  onRunStressTest={handleRunStressTest}
                />
              )}
            </div>

            {/* If on telemetry tab, display quick config previews or diagnostics summary */}
            {activeSideTab === 'telemetry' && (
              <DiagnosticsPanel
                config={config}
                telemetry={telemetry}
                onUpdateConfig={handleUpdateConfig}
                onSimulateContextLoss={handleSimulateContextLoss}
                onRestoreContext={handleRestoreContext}
                onTriggerShaderFault={handleTriggerShaderFault}
                onRunStressTest={handleRunStressTest}
              />
            )}
            {activeSideTab === 'controls' && <TelemetryPanel telemetry={telemetry} />}
          </div>
        </div>

        {/* Bottom Bar: System Telemetry Log Feed Terminal */}
        <div className="w-full">
          <LogFeed logs={logs} onClearLogs={handleClearLogs} />
        </div>
      </main>
    </div>
  );
}
