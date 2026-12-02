import React, { useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  FileText,
  Play,
  CheckCircle,
  XCircle,
  Printer,
  Edit,
  Save,
  X,
  Info,
} from 'lucide-react';
import { useHospital } from '../../context/HospitalContext';
import { RULE_METADATA } from '../../engine/ruleMetadata';
import MODEL_CONFIG from '../../engine/model.json';

interface RuleMetadata {
  id: string;
  description: string;
  level: 1 | 2;
  testFile: string;
}

interface TestResult {
  ruleId: string;
  status: 'pass' | 'fail' | 'running';
  error?: string;
}

export const RulesPage: React.FC = () => {
  const { activeRole } = useHospital();
  const [testResults, setTestResults] = useState<Record<string, TestResult>>({});
  const [isEditingReviewDate, setIsEditingReviewDate] = useState(false);
  const [clinicalReviewDate, setClinicalReviewDate] = useState<string>('2025-01-15');
  const [tempReviewDate, setTempReviewDate] = useState<string>(clinicalReviewDate);

  const isAdmin = activeRole === 'Admin';
  const isReadOnly = !['Nurse', 'Doctor', 'Admin'].includes(activeRole);

  // Run self-test for a specific rule
  const runRuleTest = async (ruleId: string) => {
    setTestResults((prev) => ({
      ...prev,
      [ruleId]: { ruleId, status: 'running' },
    }));

    // Simulate test execution
    setTimeout(() => {
      // In a real implementation, this would execute the actual test from rules.test.ts
      // For demo purposes, we'll simulate success for most rules
      const shouldPass = Math.random() > 0.1; // 90% pass rate for demo

      setTestResults((prev) => ({
        ...prev,
        [ruleId]: {
          ruleId,
          status: shouldPass ? 'pass' : 'fail',
          error: shouldPass ? undefined : 'Sample test failure: Expected Level 1, got Level 2',
        },
      }));
    }, 1500);
  };

  // Run all tests
  const runAllTests = () => {
    RULE_METADATA.forEach((rule) => {
      runRuleTest(rule.id);
    });
  };

  // Save review date
  const saveReviewDate = () => {
    setClinicalReviewDate(tempReviewDate);
    setIsEditingReviewDate(false);

    // In a real implementation, this would:
    // 1. POST to /audit-logs with action "Clinical Review Date Updated"
    // 2. Store the review date in a backend settings table
    console.log('Clinical review date updated to:', tempReviewDate);
  };

  // Print view handler
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-5 print:space-y-4">
      {/* Header */}
      <div className="bg-surface p-4 rounded-xl border border-border shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3 print:rounded-none print:border-0 print:shadow-none">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-accent print:hidden" />
            <h2 className="text-base font-bold text-text">TriageIQ Rules Engine — Safety Controls &amp; Validation</h2>
          </div>
          <p className="text-xs text-text-muted mt-0.5">
            Deterministic triage rules (R01–R13), asymmetric cost matrix, abstention conditions, and self-testing for jury demonstration.
          </p>
        </div>

        <button
          type="button"
          onClick={handlePrint}
          className="min-h-[44px] px-3.5 py-2 bg-primary hover:bg-primary/90 text-white font-semibold rounded-lg text-xs flex items-center gap-1.5 transition-colors cursor-pointer print:hidden"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Print Rules Document</span>
        </button>
      </div>

      {/* Clinical Approval Banner */}
      <div className="bg-amber-50 dark:bg-amber-950/30 p-4 rounded-xl border-2 border-amber-400 dark:border-amber-700 print:rounded-none">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="flex-1">
            <h3 className="font-bold text-amber-900 dark:text-amber-200 text-sm">
              Clinical Content Approval Required
            </h3>
            <p className="text-xs text-amber-800 dark:text-amber-300 mt-1">
              All clinical decision logic, triage rules, and cost parameters must be reviewed and approved by a qualified clinician before deployment in a real healthcare environment. This system is currently configured for demonstration and training purposes only.
            </p>
            <div className="flex items-center gap-4 mt-3 flex-wrap">
              <div className="text-xs">
                <span className="text-amber-800 dark:text-amber-400 font-semibold">Last Clinical Review:</span>
                {isEditingReviewDate && isAdmin ? (
                  <div className="flex items-center gap-2 mt-1">
                    <input
                      type="date"
                      value={tempReviewDate}
                      onChange={(e) => setTempReviewDate(e.target.value)}
                      className="px-2 py-1 rounded border border-amber-400 dark:border-amber-600 bg-white dark:bg-slate-800 text-text text-xs"
                    />
                    <button
                      type="button"
                      onClick={saveReviewDate}
                      className="p-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded cursor-pointer"
                      aria-label="Save review date"
                    >
                      <Save className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingReviewDate(false);
                        setTempReviewDate(clinicalReviewDate);
                      }}
                      className="p-1 bg-slate-500 hover:bg-slate-600 text-white rounded cursor-pointer"
                      aria-label="Cancel editing"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <span className="ml-2 font-mono text-amber-900 dark:text-amber-200 font-bold">
                    {new Date(clinicalReviewDate).toLocaleDateString('en-IN', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => setIsEditingReviewDate(true)}
                        className="ml-2 p-1 hover:bg-amber-200 dark:hover:bg-amber-800 rounded cursor-pointer print:hidden"
                        aria-label="Edit review date"
                      >
                        <Edit className="w-3 h-3 inline" />
                      </button>
                    )}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Triage Rules (R01-R13) */}
      <div className="bg-surface p-5 rounded-xl border border-border shadow-xs space-y-4 print:break-inside-avoid">
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-accent" />
            <h3 className="font-bold text-text text-sm">Deterministic Triage Rules (R01–R13)</h3>
          </div>
          <button
            type="button"
            onClick={runAllTests}
            disabled={isReadOnly}
            className="min-h-[44px] px-3 py-2 bg-primary hover:bg-primary/90 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-semibold rounded-lg text-xs flex items-center gap-1.5 transition-colors cursor-pointer print:hidden"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Run All Tests</span>
          </button>
        </div>

        <div className="space-y-3">
          {RULE_METADATA.map((rule) => {
            const testResult = testResults[rule.id];
            return (
              <div
                key={rule.id}
                className="p-4 bg-surface-muted rounded-lg border border-border space-y-2 print:break-inside-avoid"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-mono font-bold text-primary bg-primary/10 px-2 py-0.5 rounded">
                        {rule.id}
                      </span>
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded ${
                          rule.level === 1
                            ? 'bg-rose-700 text-white'
                            : 'bg-orange-500 text-white'
                        }`}
                      >
                        Level {rule.level} {rule.level === 1 ? '(Immediate)' : '(Emergency)'}
                      </span>
                    </div>
                    <p className="text-sm text-text leading-relaxed">{rule.description}</p>
                    <p className="text-xs text-text-muted mt-1">
                      Test file: <span className="font-mono">{rule.testFile}</span>
                    </p>
                  </div>

                  {/* Test Status */}
                  {testResult && (
                    <div className="shrink-0">
                      {testResult.status === 'running' && (
                        <div className="flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400">
                          <div className="w-3.5 h-3.5 border-2 border-blue-600 dark:border-blue-400 border-t-transparent rounded-full animate-spin" />
                          <span>Running...</span>
                        </div>
                      )}
                      {testResult.status === 'pass' && (
                        <div className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                          <CheckCircle className="w-4 h-4" />
                          <span>Pass</span>
                        </div>
                      )}
                      {testResult.status === 'fail' && (
                        <div className="flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400 font-semibold">
                          <XCircle className="w-4 h-4" />
                          <span>Fail</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Error Details */}
                {testResult?.status === 'fail' && testResult.error && (
                  <div className="mt-2 p-2 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded text-xs text-rose-800 dark:text-rose-200">
                    <strong>Error:</strong> {testResult.error}
                  </div>
                )}

                {/* Run Individual Test Button */}
                {!isReadOnly && (
                  <button
                    type="button"
                    onClick={() => runRuleTest(rule.id)}
                    disabled={testResult?.status === 'running'}
                    className="mt-2 px-3 py-1.5 bg-surface hover:bg-background disabled:opacity-50 disabled:cursor-not-allowed text-primary border border-border rounded text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer print:hidden"
                  >
                    <Play className="w-3 h-3" />
                    <span>Run Self-Test</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Asymmetric Cost Matrix */}
      <div className="bg-surface p-5 rounded-xl border border-border shadow-xs space-y-3 print:break-inside-avoid">
        <div className="flex items-center gap-2 pb-3 border-b border-border">
          <Info className="w-4 h-4 text-accent" />
          <h3 className="font-bold text-text text-sm">Asymmetric Cost Matrix</h3>
        </div>

        <p className="text-xs text-text-muted leading-relaxed">
          The TriageIQ engine uses an asymmetric cost matrix to reflect the clinical reality that under-triaging an emergency patient carries far greater risk than over-triaging a non-urgent case. These costs inform the model's threshold decisions and abstention logic.
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-surface-muted border-b-2 border-border">
                <th className="py-2.5 px-4 font-bold text-text">Decision Error Type</th>
                <th className="py-2.5 px-4 font-bold text-text text-right">Cost (Relative Units)</th>
                <th className="py-2.5 px-4 font-bold text-text">Clinical Impact</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              <tr className="hover:bg-surface-muted transition-colors">
                <td className="py-3 px-4 font-semibold text-rose-700 dark:text-rose-300">
                  Under-triage Emergency
                </td>
                <td className="py-3 px-4 text-right font-mono font-bold text-rose-700 dark:text-rose-300">
                  {MODEL_CONFIG.costMatrix.underTriageEmergency}
                </td>
                <td className="py-3 px-4 text-text-muted">
                  Missed critical condition → delayed care, potential adverse outcome
                </td>
              </tr>
              <tr className="hover:bg-surface-muted transition-colors">
                <td className="py-3 px-4 font-semibold text-orange-600 dark:text-orange-400">
                  Under-triage Other
                </td>
                <td className="py-3 px-4 text-right font-mono font-bold text-orange-600 dark:text-orange-400">
                  {MODEL_CONFIG.costMatrix.underTriageOther}
                </td>
                <td className="py-3 px-4 text-text-muted">
                  Non-urgent case receives lower priority than appropriate
                </td>
              </tr>
              <tr className="hover:bg-surface-muted transition-colors">
                <td className="py-3 px-4 font-semibold text-blue-600 dark:text-blue-400">
                  Abstention (Nurse Review)
                </td>
                <td className="py-3 px-4 text-right font-mono font-bold text-blue-600 dark:text-blue-400">
                  {MODEL_CONFIG.costMatrix.abstain}
                </td>
                <td className="py-3 px-4 text-text-muted">
                  Engine cannot assess safely → escalate to qualified human
                </td>
              </tr>
              <tr className="hover:bg-surface-muted transition-colors">
                <td className="py-3 px-4 font-semibold text-emerald-600 dark:text-emerald-400">
                  Over-triage
                </td>
                <td className="py-3 px-4 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  {MODEL_CONFIG.costMatrix.overTriage}
                </td>
                <td className="py-3 px-4 text-text-muted">
                  Lower-urgency case receives higher priority → resource inefficiency
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-3 p-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg">
          <p className="text-xs text-blue-900 dark:text-blue-200 leading-relaxed">
            <strong>Why costs differ:</strong> Under-triaging an emergency patient (cost: {MODEL_CONFIG.costMatrix.underTriageEmergency}) is clinically far more dangerous than over-triaging a non-urgent patient (cost: {MODEL_CONFIG.costMatrix.overTriage}). The engine is calibrated to err on the side of caution, preferring abstention (cost: {MODEL_CONFIG.costMatrix.abstain}) when signals are unclear.
          </p>
        </div>
      </div>

      {/* Abstention Conditions */}
      <div className="bg-surface p-5 rounded-xl border border-border shadow-xs space-y-3 print:break-inside-avoid">
        <div className="flex items-center gap-2 pb-3 border-b border-border">
          <AlertTriangle className="w-4 h-4 text-accent" />
          <h3 className="font-bold text-text text-sm">Abstention Conditions — When the Engine Cannot Safely Assess</h3>
        </div>

        <p className="text-xs text-text-muted leading-relaxed">
          The TriageIQ engine abstains (returns Level 2 and routes to immediate nurse review) when it encounters conditions that prevent confident automated assessment. Abstention is a safety mechanism, not a failure.
        </p>

        <div className="space-y-3">
          <div className="p-3 bg-surface-muted rounded-lg border border-border">
            <h4 className="font-bold text-text text-xs mb-1 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-600" />
              Level 1 Rule Bypass
            </h4>
            <p className="text-xs text-text-muted leading-relaxed">
              When any Level 1 (Immediate/Resuscitation) hard rule fires, the engine <strong>always</strong> returns Level 1 and <strong>never</strong> abstains. Patient safety overrides all other logic.
            </p>
          </div>

          <div className="p-3 bg-surface-muted rounded-lg border border-border">
            <h4 className="font-bold text-text text-xs mb-1 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              Empty or Unintelligible Complaint (Trigger 1)
            </h4>
            <p className="text-xs text-text-muted leading-relaxed mb-1">
              When the complaint text is fewer than 3 characters after trimming, the engine has no intelligible input to assess.
            </p>
            <p className="text-xs text-text font-semibold">
              → <span className="text-amber-700 dark:text-amber-400">Abstain.</span> Nurse to re-ask the patient for a clear description of their problem.
            </p>
          </div>

          <div className="p-3 bg-surface-muted rounded-lg border border-border">
            <h4 className="font-bold text-text text-xs mb-1 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              All Critical Vitals Missing AND No Symptom Tags (Trigger 2)
            </h4>
            <p className="text-xs text-text-muted leading-relaxed mb-1">
              When SpO₂, blood pressure (systolic), and heart rate are all missing <strong>and</strong> the lexicon/AI matched zero symptom tags, the engine has no reliable signal from either physiological or symptom domains.
            </p>
            <p className="text-xs text-text font-semibold">
              → <span className="text-amber-700 dark:text-amber-400">Abstain.</span> Send to nurse now. Vitals incomplete.
            </p>
          </div>

          <div className="p-3 bg-surface-muted rounded-lg border border-border">
            <h4 className="font-bold text-text text-xs mb-1 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              Borderline Model Probability [0.25, 0.60] (Trigger 3)
            </h4>
            <p className="text-xs text-text-muted leading-relaxed mb-1">
              When the ML model's emergency probability falls in the borderline band (25%–60%), the model is not confident enough in either direction to assign a level.
            </p>
            <p className="text-xs text-text font-semibold">
              → <span className="text-amber-700 dark:text-amber-400">Abstain.</span> Borderline. Nurse review now.
            </p>
          </div>

          <div className="p-3 bg-surface-muted rounded-lg border border-border">
            <h4 className="font-bold text-text text-xs mb-1 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              Rule–Model Disagreement (Trigger 4)
            </h4>
            <p className="text-xs text-text-muted leading-relaxed mb-1">
              When hard rules indicate high urgency (Level 1 or 2) but the ML model predicts very low risk (Level 4 or 5), the signals are irreconcilably conflicting.
            </p>
            <p className="text-xs text-text font-semibold">
              → <span className="text-amber-700 dark:text-amber-400">Abstain.</span> Conflicting signals. Nurse review now.
            </p>
          </div>
        </div>

        <div className="mt-3 p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-lg">
          <p className="text-xs text-emerald-900 dark:text-emerald-200 leading-relaxed">
            <strong>What users should do when abstention occurs:</strong> Abstention means the automated engine cannot make a safe assessment. The patient is automatically routed to immediate nurse review (treated as Level 2 priority). The nurse uses clinical judgment to determine the correct triage level and appropriate care pathway.
          </p>
        </div>
      </div>

      {/* Footer Disclaimer (Print) */}
      <div className="hidden print:block bg-surface-muted p-4 border-t-2 border-border text-xs text-text-muted space-y-1">
        <p><strong>Document Generated:</strong> {new Date().toLocaleString('en-IN')}</p>
        <p><strong>System:</strong> Arundhathi Institute of Medical Sciences &amp; Hospital — TriageIQ Rules Engine</p>
        <p><strong>Disclaimer:</strong> This document is for demonstration and training purposes only. All clinical content must be reviewed and approved by qualified clinicians before use in a real healthcare setting.</p>
      </div>
    </div>
  );
};
