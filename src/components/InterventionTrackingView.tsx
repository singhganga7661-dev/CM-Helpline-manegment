import React, { useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Plus } from 'lucide-react';
import { DEPARTMENTS, MP_DISTRICTS } from '../data/demoDataset';
import {
  DemoUserAccount,
  DepartmentCode,
  InterventionRecord,
  InterventionStatus,
} from '../types/grievance';

interface InterventionTrackingViewProps {
  interventions: InterventionRecord[];
  currentUser: DemoUserAccount;
  onCreateIntervention: (payload: {
    title: string;
    departmentCode: DepartmentCode;
    districtName: string;
    localityCluster: string;
    assignedOfficerRole: string;
    deadline: string;
    actionPlan: string;
  }) => Promise<void>;
  onUpdateIntervention: (
    id: string,
    payload: {
      status?: InterventionStatus;
      assignedOfficerRole?: string;
      deadline?: string;
      evidenceNote?: string;
      evidenceRef?: string;
    },
  ) => Promise<void>;
}

const ALL_STATUSES: InterventionStatus[] = [
  'Pending Review',
  'Approved',
  'In Progress',
  'Completed',
  'Effectiveness Under Review',
];

export function InterventionTrackingView({
  interventions,
  currentUser,
  onCreateIntervention,
  onUpdateIntervention,
}: InterventionTrackingViewProps) {
  const [selectedId, setSelectedId] = useState<string>(interventions[0]?.id ?? '');
  const [statusFilter, setStatusFilter] = useState<InterventionStatus | 'ALL'>('ALL');
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Create form fields
  const [newTitle, setNewTitle] = useState('');
  const [newDept, setNewDept] = useState<DepartmentCode>('PHE');
  const [newDistrict, setNewDistrict] = useState('Sagar');
  const [newLocality, setNewLocality] = useState('');
  const [newAssignee, setNewAssignee] = useState('');
  const [newDeadline, setNewDeadline] = useState('2026-12-30');
  const [newPlan, setNewPlan] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);

  // Update & evidence fields for selected intervention
  const [nextStatus, setNextStatus] = useState<InterventionStatus | ''>('');
  const [nextAssignee, setNextAssignee] = useState('');
  const [nextDeadline, setNextDeadline] = useState('');
  const [evidenceNote, setEvidenceNote] = useState('');
  const [evidenceRef, setEvidenceRef] = useState('');
  const [updateMsg, setUpdateMsg] = useState<string | null>(null);
  const [updateErr, setUpdateErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const filtered = interventions.filter((i) => (statusFilter === 'ALL' ? true : i.status === statusFilter));
  const active = filtered.find((i) => i.id === selectedId) ?? filtered[0] ?? null;

  const selectIntervention = (item: InterventionRecord) => {
    setSelectedId(item.id);
    setNextStatus(item.status);
    setNextAssignee(item.assignedOfficerRole);
    setNextDeadline(item.deadline);
    setEvidenceNote('');
    setEvidenceRef('');
    setUpdateMsg(null);
    setUpdateErr(null);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (!newTitle.trim() || !newAssignee.trim() || !newPlan.trim()) {
      setCreateError('Please fill title, assigned officer designation, and preventive action plan.');
      return;
    }
    setSaving(true);
    try {
      await onCreateIntervention({
        title: newTitle.trim(),
        departmentCode: newDept,
        districtName: newDistrict,
        localityCluster: newLocality.trim() || `${newDistrict} Priority Block`,
        assignedOfficerRole: newAssignee.trim(),
        deadline: newDeadline,
        actionPlan: newPlan.trim(),
      });
      setShowCreateForm(false);
      setNewTitle('');
      setNewLocality('');
      setNewAssignee('');
      setNewPlan('');
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Unable to create intervention.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active) return;
    setUpdateMsg(null);
    setUpdateErr(null);
    setSaving(true);

    try {
      await onUpdateIntervention(active.id, {
        status: (nextStatus || active.status) as InterventionStatus,
        assignedOfficerRole: nextAssignee.trim() || active.assignedOfficerRole,
        deadline: nextDeadline || active.deadline,
        evidenceNote: evidenceNote.trim() || undefined,
        evidenceRef: evidenceRef.trim() || undefined,
      });
      setEvidenceNote('');
      setEvidenceRef('');
      setUpdateMsg(`Intervention ${active.id} updated and logged in audit trail.`);
    } catch (err) {
      setUpdateErr(err instanceof Error ? err.message : 'Unable to save intervention update.');
    } finally {
      setSaving(false);
    }
  };

  // Status summary counts
  const statusCounts = ALL_STATUSES.map((st) => ({
    status: st,
    count: interventions.filter((i) => i.status === st).length,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Accountability &amp; 30-Day Post-Intervention Effectiveness Monitoring
          </p>
          <h2 className="mt-1 text-2xl font-display font-bold text-[#0F294A] tracking-tight">
            Preventive Intervention Tracking
          </h2>
        </div>

        {currentUser.permissions.canManageInterventions && (
          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F294A] hover:bg-[#1A3B66] rounded-md whitespace-nowrap self-start"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{showCreateForm ? 'Close Form' : 'Log New Intervention'}</span>
          </button>
        )}
      </div>

      {/* 5-Status Pipeline Strip */}
      <div className="bg-white border border-slate-200 rounded-lg grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        {statusCounts.map((item) => {
          const isActive = statusFilter === item.status;
          return (
            <button
              key={item.status}
              type="button"
              onClick={() => setStatusFilter(isActive ? 'ALL' : item.status)}
              className={`p-4 text-left transition-colors ${isActive ? 'bg-[#0F294A]/5' : 'hover:bg-slate-50'}`}
            >
              <div className="text-xs text-slate-500 truncate">{item.status}</div>
              <div className="mt-1 text-2xl font-bold font-mono-tabular text-[#0F294A]">{item.count}</div>
            </button>
          );
        })}
      </div>

      {/* Optional New Intervention Form */}
      {showCreateForm && (
        <form onSubmit={handleCreateSubmit} className="bg-white border border-slate-300 rounded-lg p-5 space-y-4">
          <h3 className="text-base font-display font-semibold text-slate-900">
            Create New Preventive Intervention
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2">
              <label htmlFor="new-int-title" className="block text-xs font-medium text-slate-700 mb-1">
                Intervention Title
              </label>
              <input
                id="new-int-title"
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g., Feeder Load Balancing for Joura Block North"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="new-int-dept" className="block text-xs font-medium text-slate-700 mb-1">
                Department
              </label>
              <select
                id="new-int-dept"
                value={newDept}
                onChange={(e) => setNewDept(e.target.value as DepartmentCode)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="new-int-dist" className="block text-xs font-medium text-slate-700 mb-1">
                District
              </label>
              <select
                id="new-int-dist"
                value={newDistrict}
                onChange={(e) => setNewDistrict(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              >
                {MP_DISTRICTS.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="new-int-loc" className="block text-xs font-medium text-slate-700 mb-1">
                Locality / Block Cluster
              </label>
              <input
                id="new-int-loc"
                type="text"
                value={newLocality}
                onChange={(e) => setNewLocality(e.target.value)}
                placeholder="e.g., Block Cluster A"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="new-int-deadline" className="block text-xs font-medium text-slate-700 mb-1">
                Target Deadline
              </label>
              <input
                id="new-int-deadline"
                type="date"
                value={newDeadline}
                onChange={(e) => setNewDeadline(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <div className="md:col-span-3">
              <label htmlFor="new-int-assignee" className="block text-xs font-medium text-slate-700 mb-1">
                Responsible Officer Designation (Role Only — No Personal PII)
              </label>
              <input
                id="new-int-assignee"
                type="text"
                value={newAssignee}
                onChange={(e) => setNewAssignee(e.target.value)}
                placeholder="e.g., Executive Engineer — DISCOM Morena Division"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <div className="md:col-span-3">
              <label htmlFor="new-int-plan" className="block text-xs font-medium text-slate-700 mb-1">
                Preventive Action Plan
              </label>
              <textarea
                id="new-int-plan"
                rows={2}
                value={newPlan}
                onChange={(e) => setNewPlan(e.target.value)}
                placeholder="Describe technical inspection, maintenance steps, and verification criteria..."
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
            </div>
          </div>
          {createError && <p className="text-xs text-red-700">{createError}</p>}
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F294A] hover:bg-[#1A3B66] rounded-md"
            >
              Create Intervention Record
            </button>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="px-3 py-2 text-xs text-slate-600 hover:text-slate-900"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Master-Detail Intervention Tracker */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-4 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between text-xs font-semibold text-slate-700">
            <span>Tracked Interventions ({filtered.length})</span>
            {statusFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setStatusFilter('ALL')}
                className="text-[#0F294A] hover:underline font-medium"
              >
                Show All
              </button>
            )}
          </div>
          {filtered.length === 0 ? (
            <div className="p-6 text-xs text-slate-500 text-center">No interventions with status "{statusFilter}".</div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {filtered.map((item) => {
                const isSelected = active?.id === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => selectIntervention(item)}
                      className={`w-full text-left p-4 transition-colors ${
                        isSelected ? 'bg-[#0F294A]/5' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono-tabular font-semibold text-[#0F294A]">{item.id}</span>
                        <span className="font-mono-tabular text-slate-500">Due {item.deadline}</span>
                      </div>
                      <div className="mt-1 text-sm font-semibold text-slate-900">{item.title}</div>
                      <div className="mt-1 text-xs text-slate-600">
                        {item.districtName} · {item.departmentName}
                      </div>
                      <div className="mt-1.5 text-xs font-semibold text-[#0F294A]">{item.status}</div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Intervention Detail, Effectiveness Chart & Status/Evidence Form */}
        <section className="xl:col-span-8 bg-white border border-slate-200 rounded-lg p-6 space-y-6">
          {!active ? (
            <div className="py-10 text-center text-xs text-slate-500">Select an intervention to inspect progress.</div>
          ) : (
            <>
              <div className="pb-4 border-b border-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-mono-tabular font-semibold text-[#0F294A]">
                    {active.id} {active.recommendationId ? `· From ${active.recommendationId}` : ''}
                  </span>
                  <span className="font-semibold text-[#15803D]">{active.status}</span>
                </div>
                <h3 className="mt-1 text-xl font-display font-bold text-slate-900">{active.title}</h3>
                <div className="mt-1 text-xs text-slate-600">
                  {active.districtName} ({active.localityCluster}) · Assigned to:{' '}
                  <span className="font-semibold text-slate-900">{active.assignedOfficerRole}</span> · Deadline:{' '}
                  <span className="font-mono-tabular font-semibold">{active.deadline}</span>
                </div>
              </div>

              {/* Effectiveness Chart & Action Summary */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-6 space-y-3 text-xs">
                  <div>
                    <div className="font-semibold text-slate-700">Action Plan</div>
                    <p className="mt-1 text-slate-700 leading-relaxed">{active.actionPlan}</p>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-700">Expected Outcome</div>
                    <p className="mt-1 text-slate-600">{active.expectedOutcome}</p>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-700">Verification Method</div>
                    <p className="mt-1 text-slate-600">{active.verificationMethod}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                    <div>
                      <div className="text-slate-500">Pre-Action Monthly</div>
                      <div className="font-mono-tabular text-lg font-bold text-slate-900">
                        {active.baselineMonthlyComplaints} complaints
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Post-Action ({active.monitoringWindowDays}d)</div>
                      <div className="font-mono-tabular text-lg font-bold text-[#15803D]">
                        {active.postInterventionComplaints} complaints
                      </div>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="text-xs font-semibold text-slate-700 mb-2">
                    Complaint Reduction Monitoring (Pre vs. Post Intervention)
                  </div>
                  <div className="h-48 border border-slate-200 rounded-md p-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={active.trendSeries} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="phase" tick={{ fontSize: 11, fill: '#475569' }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                        <Tooltip contentStyle={{ fontSize: '12px' }} />
                        <Line
                          type="monotone"
                          dataKey="complaints"
                          name="Recurring Complaints"
                          stroke="#15803D"
                          strokeWidth={2.5}
                          dot={{ r: 3.5, fill: '#0F294A' }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Action Evidence Log */}
              <div>
                <h4 className="text-xs font-semibold text-slate-700 mb-2">
                  Recorded Action Evidence ({active.evidenceLog.length})
                </h4>
                {active.evidenceLog.length === 0 ? (
                  <p className="text-xs text-slate-500">No field evidence logged yet for this intervention.</p>
                ) : (
                  <ul className="divide-y divide-slate-200 border border-slate-200 rounded-md">
                    {active.evidenceLog.map((ev) => (
                      <li key={ev.id} className="p-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono-tabular font-semibold text-[#0F294A]">{ev.referenceCode}</span>
                          <span className="font-mono-tabular text-slate-500">
                            {ev.recordedAt} · {ev.recordedBy}
                          </span>
                        </div>
                        <p className="mt-1 text-slate-700">{ev.note}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Update Status & Log Evidence Form */}
              <div className="pt-4 border-t border-slate-200">
                <h4 className="text-sm font-display font-semibold text-slate-900 mb-3">
                  Update Status, Assignment &amp; Record Action Evidence
                </h4>
                {!currentUser.permissions.canManageInterventions ? (
                  <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-md p-3">
                    Active role ({currentUser.role}) has view-only access to intervention tracking.
                  </p>
                ) : (
                  <form onSubmit={handleUpdateSubmit} className="space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <label htmlFor="upd-status" className="block text-[11px] font-medium text-slate-700 mb-1">
                          Workflow Status
                        </label>
                        <select
                          id="upd-status"
                          value={nextStatus || active.status}
                          onChange={(e) => setNextStatus(e.target.value as InterventionStatus)}
                          className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
                        >
                          {ALL_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="upd-assignee" className="block text-[11px] font-medium text-slate-700 mb-1">
                          Assigned Officer Role
                        </label>
                        <input
                          id="upd-assignee"
                          type="text"
                          value={nextAssignee || active.assignedOfficerRole}
                          onChange={(e) => setNextAssignee(e.target.value)}
                          className="w-full rounded border border-slate-300 px-2.5 py-2 text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label htmlFor="upd-deadline" className="block text-[11px] font-medium text-slate-700 mb-1">
                          Deadline
                        </label>
                        <input
                          id="upd-deadline"
                          type="date"
                          value={nextDeadline || active.deadline}
                          onChange={(e) => setNextDeadline(e.target.value)}
                          className="w-full rounded border border-slate-300 px-2.5 py-2 text-xs text-slate-900"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                      <div className="md:col-span-8">
                        <label htmlFor="upd-ev-note" className="block text-[11px] font-medium text-slate-700 mb-1">
                          New Field Evidence / Inspection Update (Optional)
                        </label>
                        <input
                          id="upd-ev-note"
                          type="text"
                          value={evidenceNote}
                          onChange={(e) => setEvidenceNote(e.target.value)}
                          placeholder="e.g., Pressure test confirmed 1.8 bar at tail-end tap after valve replacement."
                          className="w-full rounded border border-slate-300 px-2.5 py-2 text-xs text-slate-900"
                        />
                      </div>
                      <div className="md:col-span-4">
                        <label htmlFor="upd-ev-ref" className="block text-[11px] font-medium text-slate-700 mb-1">
                          Work Order / Log Reference
                        </label>
                        <input
                          id="upd-ev-ref"
                          type="text"
                          value={evidenceRef}
                          onChange={(e) => setEvidenceRef(e.target.value)}
                          placeholder="e.g., PHE-WO-2026-102"
                          className="w-full rounded border border-slate-300 px-2.5 py-2 text-xs text-slate-900"
                        />
                      </div>
                    </div>

                    {updateErr && <p className="text-xs text-red-700">{updateErr}</p>}
                    {updateMsg && <p className="text-xs font-medium text-[#15803D]">{updateMsg}</p>}

                    <button
                      type="submit"
                      disabled={saving}
                      className="px-4 py-2 text-xs font-semibold text-white bg-[#0F294A] hover:bg-[#1A3B66] rounded-md"
                    >
                      Save Intervention Update
                    </button>
                  </form>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
