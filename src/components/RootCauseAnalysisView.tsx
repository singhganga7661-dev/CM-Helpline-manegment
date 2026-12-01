import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DEPARTMENTS } from '../data/demoDataset';
import {
  DemoUserAccount,
  DepartmentCode,
  GrievanceRecord,
  RootCauseCluster,
} from '../types/grievance';

interface RootCauseAnalysisViewProps {
  rootCauses: RootCauseCluster[];
  grievances: GrievanceRecord[];
  selectedClusterId: string | null;
  onSelectCluster: (clusterId: string) => void;
  currentUser: DemoUserAccount;
  onVerifyCluster: (
    clusterId: string,
    decision: 'verify' | 'reject',
    verifiedCauseNote: string,
    rating: number,
  ) => Promise<void>;
  onNavigateRecommendations: () => void;
}

export function RootCauseAnalysisView({
  rootCauses,
  grievances,
  selectedClusterId,
  onSelectCluster,
  currentUser,
  onVerifyCluster,
  onNavigateRecommendations,
}: RootCauseAnalysisViewProps) {
  const [deptFilter, setDeptFilter] = useState<DepartmentCode | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'VERIFIED'>('ALL');
  const [note, setNote] = useState('');
  const [rating, setRating] = useState(4);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const filteredClusters = useMemo(() => {
    return rootCauses.filter((c) => {
      if (deptFilter !== 'ALL' && c.departmentCode !== deptFilter) return false;
      if (statusFilter === 'PENDING' && c.verificationStatus !== 'Hypothesis — Pending Officer Review') return false;
      if (statusFilter === 'VERIFIED' && c.verificationStatus !== 'Verified by Officer') return false;
      return true;
    });
  }, [rootCauses, deptFilter, statusFilter]);

  const activeCluster =
    filteredClusters.find((c) => c.id === selectedClusterId) ??
    filteredClusters[0] ??
    null;

  const linkedGrievances = useMemo(() => {
    if (!activeCluster) return [];
    return grievances.filter((g) => activeCluster.relatedGrievanceIds.includes(g.id));
  }, [activeCluster, grievances]);

  const handleDecision = async (decision: 'verify' | 'reject') => {
    if (!activeCluster) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (note.trim().length < 5) {
      setErrorMsg('Please enter a brief field verification note or alternate cause (at least 5 characters).');
      return;
    }

    setSubmitting(true);
    try {
      await onVerifyCluster(activeCluster.id, decision, note.trim(), rating);
      setNote('');
      setSuccessMsg(
        decision === 'verify'
          ? `Cluster ${activeCluster.id} verified by officer and recorded in audit log.`
          : `Hypothesis rejected and alternate cause logged for ${activeCluster.id}.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save verification.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Explainable Pattern Clustering · Hypotheses Require Field Verification
          </p>
          <h2 className="mt-1 text-2xl font-display font-bold text-[#0F294A] tracking-tight">
            AI Root-Cause Analysis Workspace
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter root causes by department"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value as DepartmentCode | 'ALL')}
            className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-800"
          >
            <option value="ALL">All Departments</option>
            {DEPARTMENTS.map((d) => (
              <option key={d.code} value={d.code}>
                {d.shortName}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md">
            {(
              [
                ['ALL', 'All Clusters'],
                ['PENDING', 'Pending Review'],
                ['VERIFIED', 'Officer Verified'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`px-2.5 py-1 text-xs rounded transition-colors whitespace-nowrap ${
                  statusFilter === val
                    ? 'bg-white text-[#0F294A] font-semibold shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Split Master-Detail Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Cluster List */}
        <section className="xl:col-span-4 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
            Detected Recurring Problem Clusters ({filteredClusters.length})
          </div>
          {filteredClusters.length === 0 ? (
            <div className="p-6 text-xs text-slate-500 text-center">
              No root-cause clusters match the active filter.
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {filteredClusters.map((cluster) => {
                const isSelected = activeCluster?.id === cluster.id;
                return (
                  <li key={cluster.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCluster(cluster.id);
                        setErrorMsg(null);
                        setSuccessMsg(null);
                      }}
                      className={`w-full text-left p-4 transition-colors ${
                        isSelected ? 'bg-[#0F294A]/5' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono-tabular font-semibold text-[#0F294A]">{cluster.id}</span>
                        <span className="font-mono-tabular text-slate-600">
                          {cluster.relatedComplaintCount} complaints · {cluster.confidenceScore}% conf.
                        </span>
                      </div>
                      <div className="mt-1 text-sm font-semibold text-slate-900">{cluster.title}</div>
                      <div className="mt-1 text-xs text-slate-600">
                        {cluster.districtName} · {cluster.localityCluster}
                      </div>
                      <div className="mt-1.5 text-xs font-medium">
                        <span
                          className={
                            cluster.verificationStatus === 'Verified by Officer'
                              ? 'text-[#15803D]'
                              : cluster.verificationStatus.startsWith('Rejected')
                              ? 'text-red-700'
                              : 'text-[#C25E00]'
                          }
                        >
                          {cluster.verificationStatus}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Right: Detailed 8-Point Root-Cause Investigation Panel */}
        <section className="xl:col-span-8 bg-white border border-slate-200 rounded-lg p-6 space-y-6">
          {!activeCluster ? (
            <div className="text-sm text-slate-500 py-8 text-center">
              Select a recurring complaint cluster from the list to inspect evidence and hypotheses.
            </div>
          ) : (
            <>
              {/* Header */}
              <div className="pb-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    <span className="font-mono-tabular font-semibold text-[#0F294A]">{activeCluster.id}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeCluster.departmentName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeCluster.serviceCategory}</span>
                  </div>
                  <h3 className="mt-1 text-xl font-display font-bold text-slate-900">
                    {activeCluster.title}
                  </h3>
                  <div className="mt-1 text-xs text-slate-600">
                    Affected Area: <span className="font-semibold text-slate-900">{activeCluster.districtName}</span> ({activeCluster.localityCluster}) · {activeCluster.repeatFrequencyLabel}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onNavigateRecommendations}
                  className="px-3.5 py-2 text-xs font-semibold text-[#0F294A] bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-md whitespace-nowrap shrink-0"
                >
                  View Preventive Plan
                </button>
              </div>

              {/* 4-Metric Cluster Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-4 border-b border-slate-200">
                <div>
                  <div className="text-xs text-slate-500">Related Complaints</div>
                  <div className="mt-1 text-2xl font-bold font-mono-tabular text-[#0F294A]">
                    {activeCluster.relatedComplaintCount}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Semantic Similarity</div>
                  <div className="mt-1 text-2xl font-bold font-mono-tabular text-slate-900">
                    {Math.round(activeCluster.similarityScore * 100)}%
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">AI Confidence</div>
                  <div className="mt-1 text-2xl font-bold font-mono-tabular text-[#C25E00]">
                    {activeCluster.confidenceScore}%
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Verification State</div>
                  <div
                    className={`mt-1 text-xs font-semibold leading-snug ${
                      activeCluster.verificationStatus === 'Verified by Officer'
                        ? 'text-[#15803D]'
                        : activeCluster.verificationStatus.startsWith('Rejected')
                        ? 'text-red-700'
                        : 'text-[#C25E00]'
                    }`}
                  >
                    {activeCluster.verificationStatus}
                  </div>
                </div>
              </div>

              {/* Potential Root Cause Hypothesis Box */}
              <div className="p-4 rounded-md bg-amber-50/70 border border-amber-200 space-y-2">
                <div className="text-xs font-semibold text-[#9A4A00]">
                  Potential Root Cause (Explainable Hypothesis — Not an Established Fact Until Verified)
                </div>
                <p className="text-sm text-slate-900 font-medium leading-relaxed">
                  {activeCluster.potentialRootCause}
                </p>
                {activeCluster.verifiedCauseNote && (
                  <div className="pt-2 border-t border-amber-200/80 text-xs text-slate-800">
                    <span className="font-semibold text-[#15803D]">Officer Verification Record ({activeCluster.verifiedAt}): </span>
                    {activeCluster.verifiedCauseNote} — <span className="text-slate-600">{activeCluster.verifiedByRole}</span>
                  </div>
                )}
              </div>

              {/* Timeline + Supporting Evidence */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5">
                  <h4 className="text-xs font-semibold text-slate-700 mb-2">
                    Timeline of Recurring Complaints (Jun–Nov 2026)
                  </h4>
                  <div className="h-44 border border-slate-200 rounded-md p-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={activeCluster.timeline} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#475569' }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                        <Tooltip contentStyle={{ fontSize: '12px' }} />
                        <Bar dataKey="complaints" name="Complaints" fill="#0F294A" radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-7 space-y-4">
                  <div>
                    <h4 className="text-xs font-semibold text-slate-700">Supporting Evidence</h4>
                    <ul className="mt-1.5 space-y-1.5 text-xs text-slate-700 list-disc list-inside leading-relaxed">
                      {activeCluster.supportingEvidence.map((ev, i) => (
                        <li key={i}>{ev}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold text-slate-700">Recommended Officer Investigation</h4>
                    <ol className="mt-1.5 space-y-1.5 text-xs text-slate-700 list-decimal list-inside leading-relaxed">
                      {activeCluster.recommendedInvestigation.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ol>
                  </div>
                </div>
              </div>

              {/* Confidence & Limitations */}
              <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-md p-3.5">
                <span className="font-semibold text-slate-800">Confidence &amp; Analytical Limitations: </span>
                {activeCluster.limitations}
              </div>

              {/* Linked Anonymized Grievances */}
              <div>
                <h4 className="text-xs font-semibold text-slate-700 mb-2">
                  Linked Anonymized Grievances in This Cluster ({linkedGrievances.length})
                </h4>
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-md max-h-48 overflow-y-auto">
                  {linkedGrievances.map((g) => (
                    <div key={g.id} className="p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tabular font-semibold text-[#0F294A]">{g.id}</span>
                        <span className="text-slate-500 font-mono-tabular">
                          {g.receivedDate} · {g.status} · Reopens: {g.reopenCount}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-700">{g.summaryText}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Officer Verification & Feedback Form (Human-in-the-loop) */}
              <div className="pt-4 border-t border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-display font-semibold text-slate-900">
                    Officer Root-Cause Verification &amp; Feedback Loop
                  </h4>
                  <span className="text-xs text-slate-500">
                    Active Role: <span className="font-semibold text-slate-800">{currentUser.role}</span>
                  </span>
                </div>

                {!currentUser.permissions.canVerifyRootCause ? (
                  <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-md p-3">
                    Your current role ({currentUser.role}) has read-only analytics access. Switch to a Departmental Grievance Officer, District-Level Officer, or Administrator role to verify or reject root-cause hypotheses.
                  </p>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                      <div className="sm:col-span-9">
                        <label htmlFor="verify-cause-note" className="block text-xs font-medium text-slate-700 mb-1">
                          Field Inspection Findings / Verified Cause or Rejection Reason
                        </label>
                        <input
                          id="verify-cause-note"
                          type="text"
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          placeholder="Record physical inspection finding, log check, or alternate verified cause..."
                          className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#0F294A] focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label htmlFor="verify-usefulness" className="block text-xs font-medium text-slate-700 mb-1">
                          AI Usefulness Rating
                        </label>
                        <select
                          id="verify-usefulness"
                          value={rating}
                          onChange={(e) => setRating(Number(e.target.value))}
                          className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
                        >
                          <option value={5}>5 — Accurate</option>
                          <option value={4}>4 — Helpful Lead</option>
                          <option value={3}>3 — Partial</option>
                          <option value={2}>2 — Weak Signal</option>
                          <option value={1}>1 — Not Applicable</option>
                        </select>
                      </div>
                    </div>

                    {errorMsg && <p className="text-xs text-red-700">{errorMsg}</p>}
                    {successMsg && <p className="text-xs font-medium text-[#15803D]">{successMsg}</p>}

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleDecision('verify')}
                        className="px-4 py-2 text-xs font-semibold text-white bg-[#15803D] hover:bg-green-800 disabled:opacity-60 rounded-md whitespace-nowrap"
                      >
                        Confirm Verified Root Cause
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleDecision('reject')}
                        className="px-4 py-2 text-xs font-semibold text-red-800 bg-white border border-red-300 hover:bg-red-50 disabled:opacity-60 rounded-md whitespace-nowrap"
                      >
                        Reject Hypothesis &amp; Log Alternate Cause
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
