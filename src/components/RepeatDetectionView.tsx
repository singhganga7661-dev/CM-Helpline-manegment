import React, { useMemo, useState } from 'react';
import { DuplicateReviewItem, GrievanceRecord } from '../types/grievance';

interface RepeatDetectionViewProps {
  duplicatePairs: DuplicateReviewItem[];
  grievances: GrievanceRecord[];
  onReviewPair: (pairId: string, decision: 'recurring' | 'distinct', note: string) => Promise<void>;
}

export function RepeatDetectionView({
  duplicatePairs,
  grievances,
  onReviewPair,
}: RepeatDetectionViewProps) {
  const [selectedPairId, setSelectedPairId] = useState<string>(duplicatePairs[0]?.pairId ?? '');
  const [reviewNote, setReviewNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [filterState, setFilterState] = useState<'ALL' | 'NEEDS_REVIEW' | 'REVIEWED'>('ALL');

  const grievanceMap = useMemo(() => {
    const map = new Map<string, GrievanceRecord>();
    for (const g of grievances) map.set(g.id, g);
    return map;
  }, [grievances]);

  const filteredPairs = useMemo(() => {
    return duplicatePairs.filter((p) => {
      if (filterState === 'NEEDS_REVIEW') return p.reviewState === 'Needs Officer Review';
      if (filterState === 'REVIEWED') return p.reviewState !== 'Needs Officer Review';
      return true;
    });
  }, [duplicatePairs, filterState]);

  const activePair =
    filteredPairs.find((p) => p.pairId === selectedPairId) ??
    filteredPairs[0] ??
    null;

  const grievanceA = activePair ? grievanceMap.get(activePair.grievanceAId) : undefined;
  const grievanceB = activePair ? grievanceMap.get(activePair.grievanceBId) : undefined;

  const reopenedComplaints = useMemo(
    () =>
      grievances
        .filter((g) => g.reopenCount > 0 || g.status === 'Reopened')
        .sort((a, b) => b.reopenCount - a.reopenCount),
    [grievances],
  );

  const handleReviewAction = async (decision: 'recurring' | 'distinct') => {
    if (!activePair) return;
    setSubmitting(true);
    setFeedbackMsg(null);
    try {
      await onReviewPair(activePair.pairId, decision, reviewNote.trim());
      setReviewNote('');
      setFeedbackMsg(
        decision === 'recurring'
          ? `Linked ${activePair.grievanceAId} & ${activePair.grievanceBId} as recurring service failure (original complaints preserved unmerged).`
          : `Marked ${activePair.grievanceAId} & ${activePair.grievanceBId} as distinct incidents.`,
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Governance Guardrail: Complaints Are Never Auto-Merged · Manual Officer Review Required
          </p>
          <h2 className="mt-1 text-2xl font-display font-bold text-[#0F294A] tracking-tight">
            Duplicate &amp; Repeat Complaint Detection
          </h2>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md self-start">
          {(
            [
              ['ALL', 'All Pairs'],
              ['NEEDS_REVIEW', 'Needs Review'],
              ['REVIEWED', 'Reviewed'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setFilterState(val)}
              className={`px-3 py-1 text-xs rounded transition-colors whitespace-nowrap ${
                filterState === val
                  ? 'bg-white text-[#0F294A] font-semibold shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Policy Clarification Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 text-xs text-slate-700 leading-relaxed">
        <span className="font-semibold text-[#0F294A]">Non-Destructive Repeat Analysis Policy: </span>
        Two complaints from the same block or village cluster are never assumed to be identical or automatically merged. Officers compare bilingual text similarity across time to distinguish repeated systemic failures from separate citizen incidents.
      </div>

      {/* Side-by-Side Comparison & Queue */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Candidate Pairs List */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
            Near-Duplicate &amp; Recurring Candidate Pairs ({filteredPairs.length})
          </div>
          {filteredPairs.length === 0 ? (
            <div className="p-6 text-xs text-slate-500 text-center">No pairs in this filter view.</div>
          ) : (
            <ul className="divide-y divide-slate-200 max-h-[520px] overflow-y-auto">
              {filteredPairs.map((pair) => {
                const isSelected = activePair?.pairId === pair.pairId;
                return (
                  <li key={pair.pairId}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPairId(pair.pairId);
                        setFeedbackMsg(null);
                      }}
                      className={`w-full text-left p-4 transition-colors ${
                        isSelected ? 'bg-[#0F294A]/5' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono-tabular font-semibold text-[#0F294A]">
                          {pair.grievanceAId} ↔ {pair.grievanceBId}
                        </span>
                        <span className="font-mono-tabular font-semibold text-[#C25E00]">
                          {pair.similarityScore}% match
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-slate-600">
                        {pair.districtName} · {pair.localityCluster} · {pair.daysApart} days apart
                      </div>
                      <div className="mt-1 text-xs font-medium">
                        <span
                          className={
                            pair.reviewState === 'Needs Officer Review'
                              ? 'text-[#C25E00]'
                              : pair.reviewState === 'Confirmed Recurring Service Failure'
                              ? 'text-[#0F294A]'
                              : 'text-[#15803D]'
                          }
                        >
                          {pair.reviewState}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Side-by-Side Comparison Panel */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-5">
          {!activePair || !grievanceA || !grievanceB ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Select a candidate pair to compare grievance timelines and shared service indicators.
            </div>
          ) : (
            <>
              <div className="pb-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs text-slate-500">
                    Side-by-Side Temporal Comparison · {activePair.daysApart} days apart
                  </div>
                  <h3 className="text-base font-display font-semibold text-slate-900 mt-0.5">
                    {activePair.departmentName} — {activePair.districtName}
                  </h3>
                </div>
                <div className="font-mono-tabular text-sm font-bold text-[#C25E00]">
                  {activePair.similarityScore}% Bilingual Similarity
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  { label: 'Earlier Complaint (A)', rec: grievanceA },
                  { label: 'Subsequent Complaint (B)', rec: grievanceB },
                ].map(({ label, rec }) => (
                  <div key={rec.id} className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-600">{label}</span>
                      <span className="font-mono-tabular text-slate-500">{rec.receivedDate}</span>
                    </div>
                    <div className="font-mono-tabular text-xs font-semibold text-[#0F294A]">{rec.id}</div>
                    <div className="text-xs text-slate-600">
                      {rec.localityCluster} · {rec.serviceCategory} · Status:{' '}
                      <span className="font-semibold text-slate-800">{rec.status}</span>
                    </div>
                    <p className="text-sm text-slate-900 leading-relaxed pt-1">{rec.summaryText}</p>
                    {rec.englishTranslation && (
                      <p className="text-xs text-slate-500">Translation: {rec.englishTranslation}</p>
                    )}
                  </div>
                ))}
              </div>

              <div className="text-xs text-slate-600">
                <span className="font-semibold text-slate-800">Shared Semantic Indicators: </span>
                {activePair.sharedTokens.join(' · ')}
              </div>

              {activePair.reviewNote && (
                <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-md p-3">
                  <span className="font-semibold text-slate-900">Recorded Officer Decision ({activePair.reviewState}): </span>
                  {activePair.reviewNote}
                </div>
              )}

              {/* Manual Officer Review Controls */}
              <div className="pt-3 border-t border-slate-200 space-y-3">
                <div>
                  <label htmlFor="dup-review-note" className="block text-xs font-medium text-slate-700 mb-1">
                    Officer Review Note (Optional)
                  </label>
                  <input
                    id="dup-review-note"
                    type="text"
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    placeholder="e.g., Same feeder tripping after temporary fuse replacement — link to recurring pattern."
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                {feedbackMsg && <p className="text-xs font-medium text-[#15803D]">{feedbackMsg}</p>}
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleReviewAction('recurring')}
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0F294A] hover:bg-[#1A3B66] rounded-md whitespace-nowrap"
                  >
                    Confirm Recurring Service Failure (Keep Unmerged)
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleReviewAction('distinct')}
                    className="px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
                  >
                    Mark as Distinct Incidents
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Reopened After Resolution Tracker */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-base font-display font-semibold text-slate-900">
            Complaints Reopened After Resolution ({reopenedComplaints.length})
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            High-signal indicator of temporary patch closures that did not address the underlying service-delivery cause
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-2.5 px-4">Grievance ID</th>
                <th className="py-2.5 px-4">District &amp; Cluster</th>
                <th className="py-2.5 px-4">Department</th>
                <th className="py-2.5 px-4">Summary</th>
                <th className="py-2.5 px-4 text-right">Reopen Count</th>
                <th className="py-2.5 px-4">Current Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {reopenedComplaints.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono-tabular font-semibold text-[#0F294A] whitespace-nowrap">
                    {item.id}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className="font-medium text-slate-900">{item.districtName}</span>
                    <span className="text-slate-400"> · </span>
                    <span className="text-slate-600">{item.localityCluster}</span>
                  </td>
                  <td className="py-3 px-4 text-slate-700">{item.departmentName}</td>
                  <td className="py-3 px-4 text-slate-700 max-w-md truncate">{item.summaryText}</td>
                  <td className="py-3 px-4 text-right font-mono-tabular font-bold text-red-700">
                    {item.reopenCount}
                  </td>
                  <td className="py-3 px-4 font-semibold text-slate-800 whitespace-nowrap">{item.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
