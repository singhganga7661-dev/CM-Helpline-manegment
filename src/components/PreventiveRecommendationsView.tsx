import React, { useState } from 'react';
import { DemoUserAccount, PreventiveRecommendation } from '../types/grievance';

interface PreventiveRecommendationsViewProps {
  recommendations: PreventiveRecommendation[];
  currentUser: DemoUserAccount;
  onDecideRecommendation: (
    recId: string,
    payload: {
      decision: 'approve' | 'reject';
      reason: string;
      assignedOfficerRole?: string;
      deadline?: string;
      rating?: number;
    },
  ) => Promise<void>;
  onNavigateInterventions: () => void;
}

export function PreventiveRecommendationsView({
  recommendations,
  currentUser,
  onDecideRecommendation,
  onNavigateInterventions,
}: PreventiveRecommendationsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [activeRecId, setActiveRecId] = useState<string | null>(null);
  const [decisionReason, setDecisionReason] = useState('');
  const [assignedRole, setAssignedRole] = useState('');
  const [deadline, setDeadline] = useState('2026-12-28');
  const [rating, setRating] = useState(5);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const filtered = recommendations.filter((r) => {
    if (statusFilter === 'PENDING') return r.status === 'Pending Officer Review';
    if (statusFilter === 'APPROVED') return r.status === 'Approved for Tracking';
    if (statusFilter === 'REJECTED') return r.status === 'Rejected with Reason';
    return true;
  });

  const handleOpenDecision = (rec: PreventiveRecommendation) => {
    setActiveRecId(rec.id);
    setDecisionReason('');
    setAssignedRole(`Executive Officer — ${rec.responsibleDepartmentName} (${rec.districtName})`);
    setDeadline('2026-12-28');
    setRating(5);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleSubmitDecision = async (recId: string, decision: 'approve' | 'reject') => {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (decision === 'reject' && decisionReason.trim().length < 5) {
      setErrorMsg('Please state a clear operational reason when rejecting a recommendation (at least 5 characters).');
      return;
    }

    setSubmitting(true);
    try {
      await onDecideRecommendation(recId, {
        decision,
        reason: decisionReason.trim(),
        assignedOfficerRole: assignedRole.trim(),
        deadline,
        rating,
      });
      setActiveRecId(null);
      setSuccessMsg(
        decision === 'approve'
          ? `Recommendation ${recId} approved and promoted to Intervention Tracking.`
          : `Recommendation ${recId} rejected with recorded officer rationale.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save officer decision.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Human-in-the-Loop Preventive Governance · Authorised Officer Approval Required
          </p>
          <h2 className="mt-1 text-2xl font-display font-bold text-[#0F294A] tracking-tight">
            AI Preventive Recommendations
          </h2>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md self-start">
          {(
            [
              ['ALL', 'All Plans'],
              ['PENDING', 'Pending Review'],
              ['APPROVED', 'Approved'],
              ['REJECTED', 'Rejected'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setStatusFilter(val)}
              className={`px-3 py-1 text-xs rounded transition-colors whitespace-nowrap ${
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

      {successMsg && (
        <div className="p-3.5 bg-green-50 border border-green-200 rounded-md text-xs text-green-900 flex items-center justify-between gap-3">
          <span>{successMsg}</span>
          <button
            type="button"
            onClick={onNavigateInterventions}
            className="font-semibold text-[#0F294A] hover:underline whitespace-nowrap"
          >
            Open Intervention Tracking
          </button>
        </div>
      )}

      {!currentUser.permissions.canApproveRecommendation && (
        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-700">
          Your active role (<span className="font-semibold">{currentUser.role}</span>) can review evidence and recommendations, while final approval requires a Government Department Administrator, District-Level Officer, or System Administrator role.
        </div>
      )}

      {/* Recommendation Cards */}
      <div className="space-y-4">
        {filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-xs text-slate-500">
            No preventive recommendations match the selected status filter.
          </div>
        ) : (
          filtered.map((rec) => {
            const isDeciding = activeRecId === rec.id;
            return (
              <article key={rec.id} className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3 pb-3 border-b border-slate-200">
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span className="font-mono-tabular font-semibold text-[#0F294A]">{rec.id}</span>
                      <span aria-hidden="true">·</span>
                      <span>Cluster {rec.rootCauseClusterId}</span>
                      <span aria-hidden="true">·</span>
                      <span>{rec.districtName} District</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-semibold ${
                          rec.priority === 'High'
                            ? 'text-red-700'
                            : rec.priority === 'Medium'
                            ? 'text-[#C25E00]'
                            : 'text-slate-700'
                        }`}
                      >
                        {rec.priority} Priority
                      </span>
                    </div>
                    <h3 className="mt-1 text-lg font-display font-bold text-slate-900">{rec.title}</h3>
                    <div className="mt-0.5 text-xs text-slate-600">
                      Responsible Department: <span className="font-semibold text-slate-800">{rec.responsibleDepartmentName}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`text-xs font-semibold ${
                        rec.status === 'Approved for Tracking'
                          ? 'text-[#15803D]'
                          : rec.status === 'Rejected with Reason'
                          ? 'text-red-700'
                          : 'text-[#C25E00]'
                      }`}
                    >
                      {rec.status}
                    </span>
                    {rec.linkedInterventionId && (
                      <button
                        type="button"
                        onClick={onNavigateInterventions}
                        className="text-xs font-semibold text-[#0F294A] hover:underline whitespace-nowrap"
                      >
                        Track {rec.linkedInterventionId}
                      </button>
                    )}
                    {rec.status === 'Pending Officer Review' && currentUser.permissions.canApproveRecommendation && !isDeciding && (
                      <button
                        type="button"
                        onClick={() => handleOpenDecision(rec)}
                        className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0F294A] hover:bg-[#1A3B66] rounded-md whitespace-nowrap"
                      >
                        Review &amp; Decide
                      </button>
                    )}
                  </div>
                </div>

                {/* Problem & Evidence */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
                  <div className="lg:col-span-5 space-y-3">
                    <div>
                      <div className="font-semibold text-slate-700">Problem Description</div>
                      <p className="mt-1 text-slate-700 leading-relaxed">{rec.problemDescription}</p>
                    </div>
                    <div>
                      <div className="font-semibold text-slate-700">Supporting Grievance Evidence</div>
                      <ul className="mt-1 space-y-1 text-slate-600 list-disc list-inside">
                        {rec.supportingEvidence.map((ev, idx) => (
                          <li key={idx}>{ev}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="lg:col-span-7 space-y-3">
                    <div>
                      <div className="font-semibold text-slate-700">Suggested Preventive Intervention Steps</div>
                      <ol className="mt-1 space-y-1 text-slate-800 list-decimal list-inside leading-relaxed">
                        {rec.suggestedInterventions.map((step, idx) => (
                          <li key={idx}>{step}</li>
                        ))}
                      </ol>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                      <div>
                        <div className="font-semibold text-slate-700">Expected Outcome</div>
                        <p className="mt-0.5 text-slate-600">{rec.expectedOutcome}</p>
                      </div>
                      <div>
                        <div className="font-semibold text-slate-700">Verification Method</div>
                        <p className="mt-0.5 text-slate-600">{rec.verificationMethod}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {rec.decisionReason && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-700">
                    <span className="font-semibold text-slate-900">Officer Decision Record ({rec.decidedAt} · {rec.decidedBy}): </span>
                    {rec.decisionReason}
                  </div>
                )}

                {/* Inline Officer Approval / Rejection Drawer */}
                {isDeciding && (
                  <div className="p-4 bg-slate-50 border border-slate-300 rounded-md space-y-3">
                    <div className="text-xs font-semibold text-[#0F294A]">
                      Authorised Officer Decision for {rec.id}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <label htmlFor={`assign-${rec.id}`} className="block text-[11px] font-medium text-slate-700 mb-1">
                          Assign Responsible Officer Designation
                        </label>
                        <input
                          id={`assign-${rec.id}`}
                          type="text"
                          value={assignedRole}
                          onChange={(e) => setAssignedRole(e.target.value)}
                          className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label htmlFor={`deadline-${rec.id}`} className="block text-[11px] font-medium text-slate-700 mb-1">
                          Target Completion Deadline
                        </label>
                        <input
                          id={`deadline-${rec.id}`}
                          type="date"
                          value={deadline}
                          onChange={(e) => setDeadline(e.target.value)}
                          className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label htmlFor={`rate-${rec.id}`} className="block text-[11px] font-medium text-slate-700 mb-1">
                          Recommendation Usefulness (1–5)
                        </label>
                        <select
                          id={`rate-${rec.id}`}
                          value={rating}
                          onChange={(e) => setRating(Number(e.target.value))}
                          className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                        >
                          <option value={5}>5 — Directly Actionable</option>
                          <option value={4}>4 — Practical Plan</option>
                          <option value={3}>3 — Needs Adaptation</option>
                          <option value={2}>2 — Low Feasibility</option>
                          <option value={1}>1 — Not Relevant</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label htmlFor={`reason-${rec.id}`} className="block text-[11px] font-medium text-slate-700 mb-1">
                        Approval Note or Rejection Reason (Required for Rejection)
                      </label>
                      <input
                        id={`reason-${rec.id}`}
                        type="text"
                        value={decisionReason}
                        onChange={(e) => setDecisionReason(e.target.value)}
                        placeholder="Record operational rationale or budget/field notes..."
                        className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </div>

                    {errorMsg && <p className="text-xs text-red-700">{errorMsg}</p>}

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleSubmitDecision(rec.id, 'approve')}
                        className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#15803D] hover:bg-green-800 rounded-md whitespace-nowrap"
                      >
                        Approve &amp; Create Intervention
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleSubmitDecision(rec.id, 'reject')}
                        className="px-3.5 py-1.5 text-xs font-semibold text-red-800 bg-white border border-red-300 hover:bg-red-50 rounded-md whitespace-nowrap"
                      >
                        Reject with Reason
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveRecId(null)}
                        className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
