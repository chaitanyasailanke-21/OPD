/**
 * SeatMapBedBoard — V6 visual bed board.
 * Grid of bed cells color-coded: free (#2E7D32), occupied (#C62828), held (#8A94A0).
 * Each cell has a text label (never colour-only) per WCAG 1.4.1.
 * No patient names displayed in the grid — only bed ID and status label.
 */
import React, { useState } from 'react';
import { BedDouble } from 'lucide-react';

type BedStatus = 'free' | 'occupied' | 'held';

interface Bed {
  id: string;
  ward: string;
  number: number;
  status: BedStatus;
}

const STATUS_STYLES: Record<BedStatus, { bg: string; text: string; label: string }> = {
  free:     { bg: '#2E7D32', text: '#fff', label: 'Free'     },
  occupied: { bg: '#C62828', text: '#fff', label: 'Occupied' },
  held:     { bg: '#8A94A0', text: '#fff', label: 'Held'     },
};

// DEMO beds — replace with Firestore subscription in production
function generateDemoBeds(): Bed[] {
  const beds: Bed[] = [];
  const wards = ['Gen A', 'Gen B', 'ICU', 'HDU'];
  const counts = [12, 12, 6, 8];
  const statuses: BedStatus[] = ['free', 'occupied', 'occupied', 'free', 'held', 'occupied', 'free', 'free', 'occupied', 'free', 'held', 'occupied'];
  wards.forEach((ward, wi) => {
    for (let n = 1; n <= counts[wi]; n++) {
      beds.push({ id: `${ward}-${n}`, ward, number: n, status: statuses[(wi * counts[wi] + n) % statuses.length] });
    }
  });
  return beds;
}

const DEMO_BEDS = generateDemoBeds();

export const SeatMapBedBoard: React.FC = () => {
  const [filter, setFilter] = useState<BedStatus | 'all'>('all');
  const wards = [...new Set(DEMO_BEDS.map(b => b.ward))];

  const counts = { free: DEMO_BEDS.filter(b => b.status === 'free').length, occupied: DEMO_BEDS.filter(b => b.status === 'occupied').length, held: DEMO_BEDS.filter(b => b.status === 'held').length };

  return (
    <section aria-label="Bed board">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2">
          <BedDouble className="w-4 h-4" aria-hidden="true" />
          Bed Board
          <span className="text-xs font-normal text-slate-400">DEMO data</span>
        </h2>
        {/* Legend */}
        <div className="flex items-center gap-3 text-xs">
          {(['free','occupied','held'] as BedStatus[]).map(s => (
            <button
              key={s}
              onClick={() => setFilter(f => f === s ? 'all' : s)}
              aria-pressed={filter === s}
              className="flex items-center gap-1.5 px-2 py-1 rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5]"
              style={{ borderColor: filter === s ? STATUS_STYLES[s].bg : '#E2E8F0', background: filter === s ? STATUS_STYLES[s].bg + '22' : 'transparent' }}
            >
              <span className="w-3 h-3 rounded-sm" style={{ background: STATUS_STYLES[s].bg }} aria-hidden="true" />
              <span className="capitalize text-slate-700 dark:text-slate-300">{STATUS_STYLES[s].label} ({counts[s]})</span>
            </button>
          ))}
        </div>
      </div>

      {wards.map(ward => {
        const wardBeds = DEMO_BEDS.filter(b => b.ward === ward && (filter === 'all' || b.status === filter));
        if (!wardBeds.length) return null;
        return (
          <div key={ward} className="mb-5">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">{ward}</h3>
            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2" role="list" aria-label={`${ward} beds`}>
              {wardBeds.map(bed => {
                const s = STATUS_STYLES[bed.status];
                return (
                  <div
                    key={bed.id}
                    role="listitem"
                    className="rounded-lg flex flex-col items-center justify-center p-2 min-h-[56px] text-center border"
                    style={{ background: s.bg + '18', borderColor: s.bg }}
                    aria-label={`Bed ${bed.id}: ${s.label}`}
                  >
                    <BedDouble className="w-4 h-4 mb-0.5" style={{ color: s.bg }} aria-hidden="true" />
                    <span className="text-xs font-semibold leading-none" style={{ color: s.bg }}>{bed.number}</span>
                    <span className="text-[10px] font-medium mt-0.5" style={{ color: s.bg }}>{s.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </section>
  );
};