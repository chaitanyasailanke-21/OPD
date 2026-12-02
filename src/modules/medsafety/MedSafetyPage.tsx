/**
 * MedSafetyPage.tsx — /app/medsafety
 * P16: Medicine safety check — drug resolution, interaction and renal alerts.
 * Who sees it: Nurse, Doctor
 *
 * IMPORTANT: Drug reference is DEMO DATA only.
 * Not for clinical use. A clinician decides.
 */
import React, { useState } from 'react';
import { ChevronDown, ChevronUp, AlertTriangle, AlertCircle, Info, Eye, EyeOff } from 'lucide-react';
import { resolveDrug, checkPatient, alertBurden, type ResolvedMedicine, type SafetyAlert } from './drugService';

export function MedSafetyPage() {
  React.useEffect(() => { document.title = 'Medicine Safety Check — Government Hospital'; }, []);

  // Patient info
  const [age, setAge] = useState('');
  const [weight, setWeight] = useState('');
  const [eGFR, setEGFR] = useState('');
  const [pregnant, setPregnant] = useState(false);

  // Medicines input
  const [medicineInput, setMedicineInput] = useState('');

  // Results
  const [resolvedMeds, setResolvedMeds] = useState<ResolvedMedicine[]>([]);
  const [alerts, setAlerts] = useState<SafetyAlert[]>([]);
  const [burden, setBurden] = useState(0);
  const [checked, setChecked] = useState(false);

  // UI state
  const [showMinor, setShowMinor] = useState(false);
  const [openAlerts, setOpenAlerts] = useState<Set<string>>(new Set());

  function toggleAlertExpand(id: string) {
    setOpenAlerts(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function handleCheck() {
    const lines = medicineInput.split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) return;

    const resolved = lines.map(l => resolveDrug(l));
    const result = checkPatient({
      age: parseInt(age) || 50,
      weight: weight ? parseFloat(weight) : undefined,
      eGFR: eGFR ? parseFloat(eGFR) : undefined,
      pregnant,
      resolvedMeds: resolved,
    });

    setResolvedMeds(resolved);
    setAlerts(result);
    setBurden(alertBurden(result));
    setChecked(true);
  }

  const displayedAlerts = showMinor ? alerts : alerts.filter(a => a.severity !== 'minor');
  const majorCount = alerts.filter(a => a.severity === 'major').length;
  const moderateCount = alerts.filter(a => a.severity === 'moderate').length;
  const minorCount = alerts.filter(a => a.severity === 'minor').length;

  const severityStyle = (s: 'major' | 'moderate' | 'minor') =>
    s === 'major'    ? 'bg-red-100 text-red-800 border-red-300'
  : s === 'moderate' ? 'bg-orange-100 text-orange-800 border-orange-300'
                     : 'bg-yellow-100 text-yellow-800 border-yellow-300';

  const severityIcon = (s: 'major' | 'moderate' | 'minor') =>
    s === 'major'    ? <AlertCircle className="w-5 h-5 text-red-700 flex-shrink-0" aria-hidden="true" />
  : s === 'moderate' ? <AlertTriangle className="w-5 h-5 text-orange-700 flex-shrink-0" aria-hidden="true" />
                     : <Info className="w-5 h-5 text-yellow-700 flex-shrink-0" aria-hidden="true" />;

  return (
    <main id="main-content" className="max-w-3xl mx-auto px-4 py-8 space-y-8">
      <div>
        <h1 className="text-[28px] font-semibold text-[#12263F]">Medicine Safety Check</h1>
        <p className="text-sm text-[#5B6B7F] mt-1">Enter patient details and medicines to check for interactions, duplicate therapy, and dosing concerns.</p>
      </div>

      {/* Patient info */}
      <div className="border border-[#CBD5E1] rounded-lg bg-white p-5 space-y-4">
        <h2 className="text-[18px] font-semibold text-[#12263F]">Patient information</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <label htmlFor="age-input" className="block text-sm font-medium text-[#12263F] mb-1">Age</label>
            <input id="age-input" type="number" min="0" max="120" value={age} onChange={e => setAge(e.target.value)} placeholder="years" className="w-full min-h-[44px] border border-[#CBD5E1] rounded-lg px-3 text-[#12263F] placeholder:text-[#5B6B7F] focus:outline-none focus:ring-2 focus:ring-[#0B5FA5]" />
          </div>
          <div>
            <label htmlFor="weight-input" className="block text-sm font-medium text-[#12263F] mb-1">Weight (kg)</label>
            <input id="weight-input" type="number" min="0" value={weight} onChange={e => setWeight(e.target.value)} placeholder="optional" className="w-full min-h-[44px] border border-[#CBD5E1] rounded-lg px-3 text-[#12263F] placeholder:text-[#5B6B7F] focus:outline-none focus:ring-2 focus:ring-[#0B5FA5]" />
          </div>
          <div>
            <label htmlFor="egfr-input" className="block text-sm font-medium text-[#12263F] mb-1">eGFR (mL/min/1.73m²)</label>
            <input id="egfr-input" type="number" min="0" value={eGFR} onChange={e => setEGFR(e.target.value)} placeholder="optional" className="w-full min-h-[44px] border border-[#CBD5E1] rounded-lg px-3 text-[#12263F] placeholder:text-[#5B6B7F] focus:outline-none focus:ring-2 focus:ring-[#0B5FA5]" />
          </div>
          <div className="flex flex-col justify-end pb-1">
            <label className="flex items-center gap-2 cursor-pointer min-h-[44px]">
              <input type="checkbox" checked={pregnant} onChange={e => setPregnant(e.target.checked)} className="w-4 h-4" />
              <span className="text-sm font-medium text-[#12263F]">Pregnant</span>
            </label>
          </div>
        </div>
      </div>

      {/* Medicines input */}
      <div className="border border-[#CBD5E1] rounded-lg bg-white p-5 space-y-3">
        <h2 className="text-[18px] font-semibold text-[#12263F]">Medicines</h2>
        <label htmlFor="med-input" className="block text-sm text-[#5B6B7F]">One medicine per line. Brand or generic names, misspellings allowed.</label>
        <textarea
          id="med-input"
          value={medicineInput}
          onChange={e => setMedicineInput(e.target.value)}
          rows={5}
          placeholder={"Dolo 650\nMetformn 500mg\nAspirin\nEnvas 5mg"}
          className="w-full border border-[#CBD5E1] rounded-lg px-4 py-3 text-[#12263F] placeholder:text-[#5B6B7F] focus:outline-none focus:ring-2 focus:ring-[#0B5FA5] resize-none font-mono text-sm"
        />
        <button
          onClick={handleCheck}
          disabled={!medicineInput.trim()}
          className="min-h-[44px] px-6 bg-[#0B5FA5] text-white rounded-lg hover:opacity-90 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] font-medium text-sm"
        >
          Check medicines
        </button>
      </div>

      {/* Results */}
      {checked && (
        <div className="space-y-6">
          {/* Resolved medicines table */}
          <div className="border border-[#CBD5E1] rounded-lg bg-white overflow-hidden">
            <h2 className="text-[16px] font-semibold text-[#12263F] px-5 py-3 border-b border-[#CBD5E1]">Resolved medicines</h2>
            <table className="w-full text-sm">
              <thead className="bg-[#F7F9FC]">
                <tr>
                  <th className="text-left px-4 py-2 font-medium text-[#5B6B7F]">Input</th>
                  <th className="text-left px-4 py-2 font-medium text-[#5B6B7F]">Matched generic</th>
                  <th className="text-left px-4 py-2 font-medium text-[#5B6B7F]">Confidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#CBD5E1]">
                {resolvedMeds.map((m, i) => (
                  <tr key={i} className={!m.matched ? 'bg-yellow-50' : ''}>
                    <td className="px-4 py-2 text-[#12263F] font-mono">{m.input}</td>
                    <td className="px-4 py-2 text-[#12263F]">{m.generic ?? <span className="text-[#5B6B7F] italic">Not recognised</span>}</td>
                    <td className="px-4 py-2 text-[#5B6B7F]">
                      {m.matched ? `${Math.round(m.confidence * 100)}%` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Permanent disclaimer banner */}
          <div className="border border-orange-300 bg-orange-50 rounded-lg p-4 flex items-start gap-3" role="alert">
            <AlertTriangle className="w-5 h-5 text-orange-700 flex-shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-sm text-orange-900 font-medium">
              No issue found in the medicines I checked does not mean the list is safe. This tool uses a small demo reference only.{' '}
              <strong>A clinician decides.</strong>
            </p>
          </div>

          {/* Alert summary */}
          {alerts.length > 0 && (
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex gap-2 text-sm flex-wrap">
                {majorCount > 0 && <span className="px-2 py-1 rounded-full bg-red-100 text-red-800 font-medium">{majorCount} major</span>}
                {moderateCount > 0 && <span className="px-2 py-1 rounded-full bg-orange-100 text-orange-800 font-medium">{moderateCount} moderate</span>}
                {minorCount > 0 && <span className="px-2 py-1 rounded-full bg-yellow-100 text-yellow-800 font-medium">{minorCount} low</span>}
                <span className="text-[#5B6B7F]">· Alert burden: {burden}/100 ({burden >= 20 ? 'High' : burden >= 10 ? 'Moderate' : 'Low'})</span>
              </div>
              <button
                onClick={() => setShowMinor(!showMinor)}
                className="inline-flex items-center gap-1.5 text-sm text-[#5B6B7F] hover:text-[#12263F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] rounded"
              >
                {showMinor ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                {showMinor ? 'Hide low-severity alerts' : 'Show low-severity alerts'}
              </button>
            </div>
          )}

          {/* Alert list */}
          {displayedAlerts.length === 0 && alerts.length === 0 ? (
            <p className="text-[#5B6B7F] text-sm">No alerts detected with the demo reference data.</p>
          ) : displayedAlerts.length === 0 ? (
            <p className="text-[#5B6B7F] text-sm">No major or moderate alerts. Enable "Show low-severity alerts" to see minor issues.</p>
          ) : (
            <div className="space-y-3">
              <h2 className="text-[18px] font-semibold text-[#12263F]">Alerts</h2>
              {displayedAlerts.map(alert => (
                <div key={alert.id} className={`border rounded-lg overflow-hidden ${severityStyle(alert.severity)}`}>
                  <div className="p-4 space-y-2">
                    <div className="flex items-start gap-3">
                      {severityIcon(alert.severity)}
                      <div className="flex-1">
                        <div className="flex flex-wrap gap-2 items-center mb-1">
                          <span className={`text-xs font-bold uppercase tracking-wide px-2 py-0.5 rounded border ${severityStyle(alert.severity)}`}>{alert.severity}</span>
                          <span className="text-xs text-[#5B6B7F] uppercase tracking-wide">{alert.type}</span>
                          <span className="text-xs text-[#5B6B7F]">{alert.drugsInvolved.join(' + ')}</span>
                        </div>
                        <p className="text-sm font-semibold text-[#12263F]">{alert.issue}</p>
                        <p className="text-sm text-[#0B5FA5] mt-1 font-medium">Action: {alert.action}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => toggleAlertExpand(alert.id)}
                      className="text-xs text-[#5B6B7F] hover:text-[#12263F] flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] rounded"
                      aria-expanded={openAlerts.has(alert.id)}
                    >
                      {openAlerts.has(alert.id) ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      Confidence and limitations
                    </button>
                    {openAlerts.has(alert.id) && (
                      <div className="text-xs text-[#5B6B7F] space-y-1 pl-4">
                        <p><strong>Confidence:</strong> {alert.confidence}</p>
                        <p><strong>Limitations:</strong> {alert.limitations}</p>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Footer disclaimer */}
          <p className="text-sm text-[#5B6B7F] border-t border-[#CBD5E1] pt-4">
            Decision support only. A clinician decides. The demo drug reference contains 40 medicines and is NOT comprehensive. Production deployment requires authoritative drug databases.
          </p>
        </div>
      )}
    </main>
  );
}
