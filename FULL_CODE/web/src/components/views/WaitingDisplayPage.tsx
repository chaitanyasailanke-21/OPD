/**
 * WaitingDisplayPage — W3 rewrite.
 * - Shows real queue tokens from HospitalContext.
 * - No hardcoded tokens, times, floor/zone/campus/lobby text.
 * - Empty state when queue is empty.
 * - Privacy: tokens only, no names.
 */
import React, { useState, useEffect, useMemo } from 'react';
import { ArrowLeft, Maximize2, Minimize2, Tv, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useHospital } from '../../context/HospitalContext';

interface WaitingDisplayPageProps {
  onBackToCommandCentre?: () => void;
}

/** Group queue items by department/station */
function groupByStation(queues: ReturnType<typeof useHospital>['queues']) {
  const map = new Map<string, typeof queues>();
  for (const q of queues) {
    if (q.stage === 'Completed' || q.stage === 'Cancelled') continue;
    const key = q.assignedDoctorOrStation ?? q.queueType ?? 'General';
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(q);
  }
  return map;
}

export const WaitingDisplayPage: React.FC<WaitingDisplayPageProps> = ({ onBackToCommandCentre }) => {
  const navigate = useNavigate();
  const { queues } = useHospital();
  const _back = onBackToCommandCentre ?? (() => navigate('/staff'));

  const [currentTime, setCurrentTime] = useState(
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const id = setInterval(() =>
      setCurrentTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }))
    , 1000);
    return () => clearInterval(id);
  }, []);

  const stationMap = useMemo(() => groupByStation(queues), [queues]);
  const hasQueues = stationMap.size > 0;

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#08121f] text-white flex flex-col overflow-hidden select-none font-sans">

      {/* Header */}
      <div className="px-6 py-4 border-b border-neutral-700 bg-neutral-900 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={_back}
            className="min-h-[44px] flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Return to Command Centre
          </button>
          <div>
            <h1 className="text-lg font-black text-white tracking-tight">GOVERNMENT HOSPITAL</h1>
            <p className="text-xs text-slate-400">Queue Display · Tokens shown · No patient names</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-2xl font-mono font-black text-white tracking-widest">{currentTime}</div>
            <div className="text-xs text-slate-400 uppercase tracking-widest">Live Queue</div>
          </div>
          <button
            onClick={toggleFullscreen}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
            aria-label="Toggle fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 p-6 overflow-y-auto">
        {!hasQueues ? (
          <div className="h-full flex flex-col items-center justify-center gap-4 text-center">
            <Tv className="w-16 h-16 text-slate-700" aria-hidden="true" />
            <p className="text-2xl font-bold text-slate-400">No patients waiting</p>
            <p className="text-slate-600 text-sm">Tokens will appear here as patients are registered.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from(stationMap.entries()).map(([station, items]) => {
              // Sort by priority then arrival
              const sorted = [...items].sort((a, b) => (a.priority ?? 5) - (b.priority ?? 5));
              const now = sorted[0];
              const next = sorted.slice(1, 4);
              const avgWait = now?.estimatedWaitMins ?? null;

              return (
                <div
                  key={station}
                  className="bg-[#0e1d32] border border-slate-800 rounded-2xl p-6 flex flex-col justify-between shadow-2xl"
                >
                  <div>
                    <h2 className="font-bold text-lg text-slate-100 leading-snug mb-6">{station}</h2>

                    {/* Now serving */}
                    <div className="bg-[#091526] rounded-xl p-6 border-2 border-slate-700 text-center mb-6">
                      <span className="text-xs uppercase font-extrabold tracking-widest text-green-400 block mb-2">NOW SERVING</span>
                      <div className="text-5xl font-mono font-black text-white tracking-wider">{now.token}</div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-800 flex items-center justify-between text-xs">
                    <div>
                      <span className="text-slate-400 font-semibold uppercase tracking-wider block mb-1">Up Next:</span>
                      <div className="flex items-center gap-2 flex-wrap">
                        {next.length > 0
                          ? next.map(q => (
                              <span key={q.id} className="px-2.5 py-1 rounded-md font-mono font-bold bg-slate-800 text-slate-200 border border-slate-700">
                                {q.token}
                              </span>
                            ))
                          : <span className="text-slate-600">—</span>
                        }
                      </div>
                    </div>
                    {avgWait !== null && (
                      <div className="text-right">
                        <span className="text-slate-400 block">Estimated wait:</span>
                        <span className="font-bold text-green-300 text-sm">~{avgWait} min</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="px-6 py-3 bg-neutral-900 border-t border-neutral-700 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-300">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-3.5 h-3.5 text-green-500" aria-hidden="true" />
          <span>Queue tokens only — no patient names are displayed in this area</span>
        </div>
        <span>Emergency: <strong className="text-white">108</strong> or <strong className="text-white">112</strong></span>
      </div>
    </div>
  );
};
