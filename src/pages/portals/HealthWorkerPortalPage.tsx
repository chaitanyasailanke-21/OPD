import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ClipboardList, Home, Lock, Plus, Stethoscope } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useC5Data } from '../../context/C5DataContext';
import { runTriagePipeline } from '../../services/triageEngine';
import { PriorityBadge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { PageErrorAlert } from '../../components/common/PageErrorAlert';

export const HealthWorkerPortalPage: React.FC = () => {
  const { user } = useAuth();
  const { c5Households, upsertHousehold } = useC5Data();

  const ownerId = user?.id || 'usr-demo-asha';
  const ownHouseholds = useMemo(
    () => c5Households.filter(h => h.ownerId === ownerId),
    [c5Households, ownerId],
  );

  // ASHA Companion advisory checker state
  const [fieldAge, setFieldAge] = useState('28');
  const [fieldComplaint, setFieldComplaint] = useState('');
  const [companionError, setCompanionError] = useState<string | null>(null);
  const [companionResult, setCompanionResult] = useState<ReturnType<typeof runTriagePipeline> | null>(null);

  // Household Register form state
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [headName, setHeadName] = useState('');
  const [villageOrWard, setVillageOrWard] = useState('');
  const [memberCount, setMemberCount] = useState('4');
  const [highRiskFlag, setHighRiskFlag] = useState(false);
  const [followUpDue, setFollowUpDue] = useState('2026-12-05');
  const [notes, setNotes] = useState('');
  const [formMsg, setFormMsg] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const handleRunCompanion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fieldComplaint.trim()) {
      setCompanionError('Enter observed symptoms or danger signs before checking referral guidance.');
      return;
    }
    setCompanionError(null);
    const res = runTriagePipeline({
      age: Number(fieldAge) || 30,
      vitals: {},
      complaintText: fieldComplaint,
    });
    setCompanionResult(res);
  };

  const handleSaveHousehold = (e: React.FormEvent) => {
    e.preventDefault();
    if (!headName.trim() || !villageOrWard.trim()) {
      setFormError('Head of household name and village/ward are required.');
      setFormMsg(null);
      return;
    }
    setFormError(null);
    upsertHousehold({
      householdId: editingId,
      headName,
      villageOrWard,
      memberCount: Number(memberCount) || 1,
      highRiskFlag,
      followUpDue,
      notes,
    });
    setFormMsg(editingId ? 'Household record updated.' : 'Household added to your register.');
    setEditingId(undefined);
    setHeadName('');
    setVillageOrWard('');
    setMemberCount('4');
    setHighRiskFlag(false);
    setNotes('');
  };

  return (
    <div className="space-y-6">
      <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Home className="w-5 h-5 text-primary" aria-hidden="true" />
            <h1 className="text-lg font-bold text-text">
              ASHA / ANM Health Worker Companion — {user?.name}
            </h1>
          </div>
          <p className="text-xs text-text-muted">
            Field referral companion and your scoped community household register.
          </p>
        </div>

        <div className="min-h-[44px] inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-surface-muted border border-border text-xs text-text-muted">
          <Lock className="w-4 h-4 text-amber-500 shrink-0" aria-hidden="true" />
          <span>Hospital clinical records are hidden from community worker accounts</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ASHA Companion */}
        <section className="bg-surface border border-border rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <Stethoscope className="w-4 h-4 text-primary" aria-hidden="true" />
              <h2 className="text-sm font-bold text-text">Field Referral Companion</h2>
            </div>
            <span className="text-xs font-semibold text-amber-800 dark:text-amber-300">
              Advisory referral check
            </span>
          </div>

          <form onSubmit={handleRunCompanion} className="space-y-3 text-xs">
            <div>
              <label htmlFor="asha-age" className="block font-semibold text-text mb-1">
                Person Age (years)
              </label>
              <input
                id="asha-age"
                type="number"
                min={0}
                max={120}
                value={fieldAge}
                onChange={e => setFieldAge(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-background border border-border text-text"
              />
            </div>

            <div>
              <label htmlFor="asha-complaint" className="block font-semibold text-text mb-1">
                Observed Symptoms / Red Flags
              </label>
              <textarea
                id="asha-complaint"
                rows={3}
                value={fieldComplaint}
                onChange={e => setFieldComplaint(e.target.value)}
                placeholder="e.g., Pregnant mother with severe headache and blurred vision, or high fever with chills..."
                className="w-full min-h-[88px] px-3 py-2 rounded-xl bg-background border border-border text-sm text-text"
              />
            </div>

            {companionError && (
              <PageErrorAlert
                message={companionError}
                onDismiss={() => setCompanionError(null)}
              />
            )}

            <button
              type="submit"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-primary text-primary-contrast font-semibold hover:bg-primary-hover transition-colors cursor-pointer"
            >
              Check Referral Guidance
            </button>
          </form>

          {companionResult && (
            <div className="p-3.5 rounded-xl bg-surface-muted border border-border text-xs space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-text">
                  Suggested Routing: {companionResult.suggestedDepartment}
                </span>
                <PriorityBadge priority={companionResult.recommendedPriority} />
              </div>
              {companionResult.redFlags.length > 0 && (
                <div className="flex items-start gap-2 p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-900 dark:text-red-200">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">Danger Signs Detected — Refer Immediately</div>
                    <div>{companionResult.redFlags.join(' · ')}</div>
                  </div>
                </div>
              )}
              <ul className="list-disc pl-4 space-y-1 text-text-muted">
                {companionResult.plainReasons.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Household Register */}
        <section className="bg-surface border border-border rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-primary" aria-hidden="true" />
              <h2 className="text-sm font-bold text-text">
                Your Household Register ({ownHouseholds.length})
              </h2>
            </div>
            <span className="text-xs text-text-muted">Scoped to your ID</span>
          </div>

          <form onSubmit={handleSaveHousehold} className="space-y-3 text-xs bg-surface-muted p-3.5 rounded-xl border border-border">
            {formError && (
              <PageErrorAlert
                message={formError}
                onDismiss={() => setFormError(null)}
              />
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="hh-head" className="block font-semibold text-text mb-1">
                  Head of Household
                </label>
                <input
                  id="hh-head"
                  type="text"
                  value={headName}
                  onChange={e => setHeadName(e.target.value)}
                  placeholder="e.g., Ramesh Kumar Household"
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-surface border border-border text-text"
                />
              </div>
              <div>
                <label htmlFor="hh-ward" className="block font-semibold text-text mb-1">
                  Village / Ward
                </label>
                <input
                  id="hh-ward"
                  type="text"
                  value={villageOrWard}
                  onChange={e => setVillageOrWard(e.target.value)}
                  placeholder="e.g., Dundigal Ward 6"
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-surface border border-border text-text"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
              <div>
                <label htmlFor="hh-members" className="block font-semibold text-text mb-1">
                  Members
                </label>
                <input
                  id="hh-members"
                  type="number"
                  min={1}
                  max={50}
                  value={memberCount}
                  onChange={e => setMemberCount(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-surface border border-border text-text"
                />
              </div>
              <div>
                <label htmlFor="hh-due" className="block font-semibold text-text mb-1">
                  Follow-up Due
                </label>
                <input
                  id="hh-due"
                  type="date"
                  value={followUpDue}
                  onChange={e => setFollowUpDue(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-surface border border-border text-text"
                />
              </div>
              <label className="flex items-center gap-2 min-h-[44px] px-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={highRiskFlag}
                  onChange={e => setHighRiskFlag(e.target.checked)}
                  className="w-4 h-4 accent-primary"
                />
                <span className="font-semibold text-text">High-Risk Flag</span>
              </label>
            </div>

            <div>
              <label htmlFor="hh-notes" className="block font-semibold text-text mb-1">
                Visit Notes
              </label>
              <input
                id="hh-notes"
                type="text"
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Antenatal check, immunization, BP check..."
                className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-surface border border-border text-text"
              />
            </div>

            {formMsg && (
              <p role="status" className="text-xs font-medium text-primary flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {formMsg}
              </p>
            )}

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-lg bg-primary text-primary-contrast font-semibold hover:bg-primary-hover transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{editingId ? 'Update Household' : 'Add Household'}</span>
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(undefined);
                    setHeadName('');
                    setVillageOrWard('');
                    setNotes('');
                  }}
                  className="min-h-[44px] px-3.5 py-2 rounded-lg border border-border text-text-muted hover:text-text cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </form>

          {ownHouseholds.length === 0 ? (
            <EmptyState
              icon={<Home className="w-7 h-7" />}
              title="No households in your register yet"
              description="Use the form above to record household visits and follow-up dates."
            />
          ) : (
            <div className="space-y-2">
              {ownHouseholds.map(hh => (
                <div
                  key={hh.householdId}
                  className="p-3 rounded-xl bg-surface-muted border border-border text-xs flex items-start justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-text">{hh.headName}</span>
                      {hh.highRiskFlag && (
                        <span className="px-2 py-0.5 rounded text-xs font-bold bg-rose-100 text-rose-900 dark:bg-rose-900/40 dark:text-rose-200">
                          High Risk
                        </span>
                      )}
                    </div>
                    <div className="text-text-muted">
                      {hh.villageOrWard} · {hh.memberCount} members · Due {hh.followUpDue}
                    </div>
                    {hh.notes && <div className="text-text-muted">{hh.notes}</div>}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(hh.householdId);
                      setHeadName(hh.headName);
                      setVillageOrWard(hh.villageOrWard);
                      setMemberCount(String(hh.memberCount));
                      setHighRiskFlag(hh.highRiskFlag);
                      setFollowUpDue(hh.followUpDue);
                      setNotes(hh.notes);
                    }}
                    className="min-h-[44px] px-3.5 py-2 rounded-lg border border-border bg-surface text-xs font-semibold text-primary shrink-0 hover:bg-background transition-colors cursor-pointer"
                  >
                    Edit
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

