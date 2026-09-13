import React, { useRef, useEffect } from 'react';
import { Terminal, Trash2, ArrowDown } from 'lucide-react';
import { SystemLogEntry } from '../types';

interface LogFeedProps {
  logs: SystemLogEntry[];
  onClearLogs: () => void;
}

export const LogFeed: React.FC<LogFeedProps> = ({ logs, onClearLogs }) => {
  const feedEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const getBadgeClass = (source: string, level: string) => {
    if (level === 'error') return 'bg-rose-950 text-rose-300 border-rose-800';
    if (level === 'warn') return 'bg-amber-950 text-amber-300 border-amber-800';
    if (level === 'success') return 'bg-emerald-950 text-emerald-300 border-emerald-800';
    return 'bg-slate-900 text-[#00f0ff] border-slate-800';
  };

  return (
    <div
      id="system-log-feed"
      className="bg-[#090d14] rounded-lg border border-[#162032] p-3 flex flex-col gap-2 text-xs font-mono select-none"
    >
      <div className="flex items-center justify-between border-b border-[#162032] pb-1.5">
        <div className="flex items-center gap-1.5 text-slate-300">
          <Terminal className="w-3.5 h-3.5 text-[#00f0ff]" />
          <span className="font-bold tracking-wider uppercase text-slate-200">
            SYSTEM TELEMETRY LOG FEED
          </span>
          <span className="text-slate-500 text-[10px]">({logs.length})</span>
        </div>

        <button
          id="btn-clear-logs"
          onClick={onClearLogs}
          title="Clear Terminal Logs"
          className="px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800 flex items-center gap-1 text-[10px] cursor-pointer"
        >
          <Trash2 className="w-3 h-3" />
          <span>CLEAR</span>
        </button>
      </div>

      <div className="h-32 overflow-y-auto pr-1 space-y-1 font-mono text-[11px] select-text">
        {logs.length === 0 ? (
          <div className="text-slate-600 italic py-2 text-center">
            No system log events recorded.
          </div>
        ) : (
          logs.map((log) => (
            <div
              key={log.id}
              className="flex items-start gap-2 py-0.5 border-b border-slate-900/60 leading-snug"
            >
              <span className="text-slate-500 text-[10px] shrink-0 font-light">
                {log.timestamp}
              </span>

              <span
                className={`px-1 rounded text-[9px] font-bold border shrink-0 ${getBadgeClass(
                  log.source,
                  log.level
                )}`}
              >
                [{log.source}]
              </span>

              <span
                className={`break-all ${
                  log.level === 'error'
                    ? 'text-rose-300 font-semibold'
                    : log.level === 'warn'
                    ? 'text-amber-300'
                    : log.level === 'success'
                    ? 'text-emerald-300'
                    : 'text-slate-300'
                }`}
              >
                {log.message}
              </span>
            </div>
          ))
        )}
        <div ref={feedEndRef} />
      </div>
    </div>
  );
};
