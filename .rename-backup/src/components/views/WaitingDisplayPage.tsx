import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Maximize2,
  Minimize2,
  ShieldCheck,
  PhoneCall,
  MapPin,
  Tv,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AIMS_OFFICIAL_INFO } from '../../data/hospitalInfo';
import { ClinicalFooter } from '../common/ClinicalFooter';
import { EmptyState } from '../ui/EmptyState';

interface WaitingDisplayPageProps {
  onBackToCommandCentre?: () => void;
}

export const WaitingDisplayPage: React.FC<WaitingDisplayPageProps> = ({ onBackToCommandCentre }) => {
  const navigate = useNavigate();
  const _back = onBackToCommandCentre ?? (() => navigate('/staff'));
  const [currentTime, setCurrentTime] = useState(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
        setIsFullscreen(false);
      }
    }
  };

  // Group tokens by clinical station / department
  const stations = [
    {
      stationName: 'Emergency Triage & Resuscitation',
      location: 'Ground Floor • Zone A',
      nowServing: 'EMG-102',
      nextInLine: ['EMG-104', 'EMG-108'],
      avgWaitMins: 6,
    },
    {
      stationName: 'Outpatient Clinic — Room 3',
      location: 'Tower B • 1st Floor',
      nowServing: 'OPD-100',
      nextInLine: ['OPD-101', 'OPD-102', 'OPD-103'],
      avgWaitMins: 14,
    },
    {
      stationName: 'Outpatient Clinic — Room 4',
      location: 'Tower B • 1st Floor',
      nowServing: 'OPD-098',
      nextInLine: ['OPD-105', 'OPD-106'],
      avgWaitMins: 19,
    },
    {
      stationName: 'Diagnostic Phlebotomy & Lab Intake',
      location: 'Central Diagnostic Hall',
      nowServing: 'LAB-201',
      nextInLine: ['LAB-202', 'LAB-203'],
      avgWaitMins: 8,
    },
    {
      stationName: 'Radiology & Thoracic Imaging',
      location: 'Basement 1 • Suite 2',
      nowServing: 'RAD-044',
      nextInLine: ['RAD-045', 'RAD-046'],
      avgWaitMins: 12,
    },
    {
      stationName: 'Inpatient Bed Admission Desk',
      location: 'Main Lobby Registration',
      nowServing: 'ADM-011',
      nextInLine: ['ADM-012', 'ADM-013'],
      avgWaitMins: 10,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-[#08121f] text-white flex flex-col justify-between overflow-hidden select-none font-sans">
      {/* Top TV Header Bar */}
      <div className="px-6 py-4 border-b border-slate-800/80 bg-slate-950/80 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={_back}
            className="min-h-[44px] flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Command Centre</span>
          </button>

          <div className="flex items-center gap-3">
            <img
              src={AIMS_OFFICIAL_INFO.media.emblem}
              alt="Arundhathi Official Emblem"
              className="w-12 h-12 rounded-full object-cover border-2 border-teal-400/80 shadow-lg bg-white shrink-0"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg md:text-xl font-black text-white tracking-tight leading-none">
                  ARUNDHATHI INSTITUTE OF MEDICAL SCIENCES &amp; HOSPITAL
                </h1>
                <span className="px-2 py-0.5 rounded text-xs font-bold bg-teal-500/20 text-teal-300 border border-teal-500/30">
                  AIMS DUNDIGAL
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-slate-300">
                <span className="flex items-center gap-1 text-teal-300 font-medium">
                  <MapPin className="w-3.5 h-3.5 text-teal-400" />
                  <span>Beside MLRIT, Dundigal, Telangana 500043</span>
                </span>
                <span className="text-slate-600">•</span>
                <span className="text-amber-300 font-medium">
                  OPD: Mon - Sat: 9:00 AM - 4:00 PM
                </span>
                <span className="text-slate-600">•</span>
                <span className="text-rose-400 font-bold flex items-center gap-1">
                  <PhoneCall className="w-3 h-3 text-rose-500" />
                  <span>24/7 Emergency: {AIMS_OFFICIAL_INFO.contacts.reception}</span>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Clock & Fullscreen toggle */}
        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-2xl font-mono font-black text-white tracking-widest">
              {currentTime}
            </div>
            <div className="text-xs text-slate-400 uppercase tracking-widest">
              Live Queue Broadcast
            </div>
          </div>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
            title="Toggle Fullscreen Kiosk Mode"
            aria-label="Toggle Fullscreen Kiosk Mode"
          >
            {isFullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Main Grid: Station Now-Serving Displays */}
      <div className="flex-1 p-6 md:p-8 overflow-y-auto">
        {stations.length === 0 ? (
          <EmptyState
            icon={<Tv className="w-8 h-8" />}
            title="No waiting room displays active"
            description="Station queues will broadcast here automatically when clinics open."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {stations.map((st, idx) => (
              <div
                key={idx}
                className="bg-[#0e1d32] border border-slate-800 rounded-2xl p-6 flex flex-col justify-between shadow-2xl relative overflow-hidden"
              >
                {/* Header */}
                <div>
                  <div className="flex items-start justify-between mb-1">
                    <h2 className="font-bold text-lg text-slate-100 tracking-tight leading-snug">
                      {st.stationName}
                    </h2>
                  </div>
                  <p className="text-xs text-slate-400 font-medium mb-6">
                    {st.location}
                  </p>

                  {/* Now Serving Big Box */}
                  <div className="bg-[#091526] rounded-xl p-6 border-2 border-slate-700 text-center mb-6 shadow-inner">
                    <span className="text-xs uppercase font-extrabold tracking-widest text-teal-400 block mb-2">
                      NOW SERVING
                    </span>
                    <div className="text-5xl font-mono font-black text-white tracking-wider">
                      {st.nowServing}
                    </div>
                  </div>
                </div>

                {/* Next in Line & Wait Estimate */}
                <div className="pt-4 border-t border-slate-800 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-slate-400 font-semibold uppercase tracking-wider text-xs block mb-1">
                      Up Next:
                    </span>
                    <div className="flex items-center gap-2">
                      {st.nextInLine.map(tok => (
                        <span
                          key={tok}
                          className="px-2.5 py-1 rounded-md font-mono font-bold bg-slate-800 text-slate-200 border border-slate-700 text-xs"
                        >
                          {tok}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-slate-400 text-xs block">Est. Wait:</span>
                    <span className="font-bold text-teal-300 text-sm">~{st.avgWaitMins} mins</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Privacy & Clinical Disclaimer Footer */}
      <div>
        <div className="px-6 py-2.5 bg-slate-950 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <div className="flex items-center gap-2 text-slate-300">
            <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0" />
            <span className="font-medium">
              <strong>Privacy Preserving Route:</strong> Tokens are displayed strictly without patient names, age, or clinical records.
            </span>
          </div>
          <div className="text-slate-300 font-medium">
            Please proceed to your designated station when your token number is displayed.
          </div>
        </div>
        <ClinicalFooter tone="dark" />
      </div>
    </div>
  );
};

