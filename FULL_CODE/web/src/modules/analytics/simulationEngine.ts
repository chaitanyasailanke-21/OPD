export type TriageLevel = 1 | 2 | 3 | 4 | 5;
export type ArrivalRate = 'low' | 'normal' | 'high';

export interface SimPatient {
  id: number;
  arrivalTime: number;
  triageLevel: TriageLevel;
  age: number;
  consultationTime: number;
}

export interface SimConfig {
  numDoctors: number;
  arrivalRate: ArrivalRate;
  durationMinutes: number;
}

export interface LevelWaitStats {
  L1: number;
  L2: number;
  L3: number;
  L4: number;
  L5: number;
}

export interface SimResult {
  policy: 'fcfs' | 'smart_triage';
  medianWaitMinutes: LevelWaitStats;
  p90WaitMinutes: LevelWaitStats;
  throughput: number;
  totalPatients: number;
}

function nr(mean: number, std: number): number {
  const u1 = Math.random();
  const u2 = Math.random();
  return Math.max(3, mean + Math.sqrt(-2 * Math.log(u1 + 1e-10)) * Math.cos(2 * Math.PI * u2) * std);
}

function sl(): TriageLevel {
  const r = Math.random();
  return r < 0.05 ? 1 : r < 0.20 ? 2 : r < 0.50 ? 3 : r < 0.85 ? 4 : 5;
}

const CP: { [k: number]: [number, number] } = {
  1: [20, 4],
  2: [15, 3],
  3: [12, 2],
  4: [10, 2],
  5: [8, 2],
};

export function generateArrivals(config: SimConfig): SimPatient[] {
  const total =
    config.arrivalRate === 'low' ? 400 : config.arrivalRate === 'high' ? 1200 : 800;
  const D = config.durationMinutes;
  const pts: SimPatient[] = [];

  for (let i = 0; i < total; i++) {
    let arr: number;
    if (Math.random() < 0.6) {
      const pk = Math.random() < 0.5 ? 180 : 420;
      arr = Math.max(0, Math.min(D, pk + nr(0, 60)));
    } else {
      arr = Math.random() * D;
    }
    const lv = sl();
    pts.push({
      id: i,
      arrivalTime: arr,
      triageLevel: lv,
      age: Math.floor(Math.random() * 84) + 1,
      consultationTime: nr(...CP[lv]),
    });
  }

  return pts.sort((a, b) => a.arrivalTime - b.arrivalTime);
}

function med(v: number[]): number {
  if (!v.length) return 0;
  const s = [...v].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function pct(v: number[], p: number): number {
  if (!v.length) return 0;
  const s = [...v].sort((a, b) => a - b);
  return s[Math.floor(s.length * p)] ?? s[s.length - 1];
}

function bStats(
  wm: Record<number, number[]>,
  policy: 'fcfs' | 'smart_triage',
  total: number,
  maxF: number,
): SimResult {
  return {
    policy,
    medianWaitMinutes: {
      L1: med(wm[1]),
      L2: med(wm[2]),
      L3: med(wm[3]),
      L4: med(wm[4]),
      L5: med(wm[5]),
    },
    p90WaitMinutes: {
      L1: pct(wm[1], 0.9),
      L2: pct(wm[2], 0.9),
      L3: pct(wm[3], 0.9),
      L4: pct(wm[4], 0.9),
      L5: pct(wm[5], 0.9),
    },
    throughput: total / (maxF / 60),
    totalPatients: total,
  };
}

export function simulateFCFS(patients: SimPatient[], numDoctors: number): SimResult {
  const freeAt = new Array<number>(numDoctors).fill(0);
  const wm: Record<number, number[]> = { 1: [], 2: [], 3: [], 4: [], 5: [] };

  for (const p of patients) {
    const e = Math.min(...freeAt);
    const idx = freeAt.indexOf(e);
    const s = Math.max(p.arrivalTime, e);
    wm[p.triageLevel].push(s - p.arrivalTime);
    freeAt[idx] = s + p.consultationTime;
  }

  return bStats(wm, 'fcfs', patients.length, Math.max(...freeAt));
}

export function simulateSmartTriage(patients: SimPatient[], numDoctors: number): SimResult {
  const freeAt = new Array<number>(numDoctors).fill(0);
  const wm: Record<number, number[]> = { 1: [], 2: [], 3: [], 4: [], 5: [] };

  type QP = SimPatient & { waitingSince: number };
  const q: QP[] = [];
  let pIdx = 0;
  let time = 0;

  while (pIdx < patients.length || q.length > 0) {
    while (pIdx < patients.length && patients[pIdx].arrivalTime <= time) {
      q.push({ ...patients[pIdx++], waitingSince: patients[pIdx - 1].arrivalTime });
    }

    const di = freeAt.findIndex(t => t <= time);
    if (di >= 0 && q.length > 0) {
      q.sort((a, b) => {
        const aw = time - a.waitingSince;
        const bw = time - b.waitingSince;
        const ae = a.triageLevel >= 4 && aw > 90 ? a.triageLevel - 2 : a.triageLevel;
        const be = b.triageLevel >= 4 && bw > 90 ? b.triageLevel - 2 : b.triageLevel;
        return ae - be;
      });
      const p = q.shift()!;
      wm[p.triageLevel].push(time - p.arrivalTime);
      freeAt[di] = time + p.consultationTime;
    }

    const na = pIdx < patients.length ? patients[pIdx].arrivalTime : Infinity;
    const nf = freeAt.filter(t => t > time).reduce((a, b) => Math.min(a, b), Infinity);
    const ne = Math.min(na, nf);
    if (!isFinite(ne)) break;
    time = ne;
  }

  return bStats(wm, 'smart_triage', patients.length, Math.max(...freeAt));
}

export function runSimulation(config: SimConfig): { fcfs: SimResult; smartTriage: SimResult } {
  const p = generateArrivals(config);
  return {
    fcfs: simulateFCFS(p, config.numDoctors),
    smartTriage: simulateSmartTriage(p, config.numDoctors),
  };
}

export const DEFAULT_SIM_RESULTS = runSimulation({
  numDoctors: 2,
  arrivalRate: 'normal',
  durationMinutes: 720,
});
