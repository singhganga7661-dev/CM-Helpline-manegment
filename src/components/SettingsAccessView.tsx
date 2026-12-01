import React, { useState } from 'react';
import {
  AuditLogEntry,
  DemoUserAccount,
  OfficerFeedbackRecord,
  UserRole,
} from '../types/grievance';

interface SettingsAccessViewProps {
  currentUser: DemoUserAccount;
  users: DemoUserAccount[];
  feedbackLog: OfficerFeedbackRecord[];
  auditLogs: AuditLogEntry[];
  geminiConfigured: boolean;
  onSwitchUser: (userId: string) => Promise<void>;
  onUpdateUserRole: (userId: string, role: UserRole) => Promise<void>;
}

const ALL_ROLES: UserRole[] = [
  'Government Department Administrator',
  'District-Level Officer',
  'Departmental Grievance Officer',
  'Data Analyst',
  'System Administrator',
];

export function SettingsAccessView({
  currentUser,
  users,
  feedbackLog,
  auditLogs,
  geminiConfigured,
  onSwitchUser,
  onUpdateUserRole,
}: SettingsAccessViewProps) {
  const [roleUpdateMsg, setRoleUpdateMsg] = useState<string | null>(null);
  const [roleUpdateErr, setRoleUpdateErr] = useState<string | null>(null);

  const handleRoleChange = async (userId: string, role: UserRole) => {
    setRoleUpdateMsg(null);
    setRoleUpdateErr(null);
    try {
      await onUpdateUserRole(userId, role);
      setRoleUpdateMsg(`Updated role assignment for ${userId} to ${role}.`);
    } catch (err) {
      setRoleUpdateErr(err instanceof Error ? err.message : 'Unable to update role.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-slate-200">
        <p className="text-xs font-medium text-slate-500">
          Role-Based Access Control · Human-in-the-Loop Governance · Immutable Action Audit Log
        </p>
        <h2 className="mt-1 text-2xl font-display font-bold text-[#0B2545] tracking-tight">
          Settings, User Role Management &amp; Audit Trail
        </h2>
      </div>

      {/* Active Session & Role-Based Permissions */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <div>
            <h3 className="text-base font-display font-semibold text-slate-900">
              Demonstration RBAC Officer Accounts ({users.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Switch roles to test server-enforced access control (e.g., Data Analyst has read-only approval permissions; System Administrator can edit roles).
            </p>
          </div>
          <div className="text-xs text-slate-600">
            Active Session: <span className="font-semibold text-[#0B2545]">{currentUser.role}</span>
          </div>
        </div>

        {roleUpdateErr && <p className="text-xs text-red-700">{roleUpdateErr}</p>}
        {roleUpdateMsg && <p className="text-xs font-medium text-[#15803D]">{roleUpdateMsg}</p>}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-2.5 px-4">Profile ID</th>
                <th className="py-2.5 px-4">Officer Designation (Anonymized)</th>
                <th className="py-2.5 px-4">Role Assignment</th>
                <th className="py-2.5 px-4">Jurisdiction Scope</th>
                <th className="py-2.5 px-4">Permissions</th>
                <th className="py-2.5 px-4 text-right">Session Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {users.map((u) => {
                const isCurrent = u.id === currentUser.id;
                const permSummary = [
                  u.permissions.canVerifyRootCause ? 'Verify Root Causes' : null,
                  u.permissions.canApproveRecommendation ? 'Approve Interventions' : null,
                  u.permissions.canManageUsers ? 'Manage RBAC' : null,
                  'Analyze & Export',
                ]
                  .filter(Boolean)
                  .join(' · ');

                return (
                  <tr key={u.id} className={isCurrent ? 'bg-[#0B2545]/5' : 'hover:bg-slate-50/70'}>
                    <td className="py-3 px-4 font-mono-tabular font-semibold text-[#0B2545] whitespace-nowrap">
                      {u.id}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">{u.designation}</td>
                    <td className="py-3 px-4">
                      {currentUser.permissions.canManageUsers ? (
                        <select
                          aria-label={`Change role for ${u.designation}`}
                          value={u.role}
                          onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                          className="rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                        >
                          {ALL_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="font-semibold text-slate-800">{u.role}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{u.districtScope}</td>
                    <td className="py-3 px-4 text-slate-600">{permSummary}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {isCurrent ? (
                        <span className="font-semibold text-[#15803D]">Active Role</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSwitchUser(u.id)}
                          className="px-3 py-1 text-xs font-semibold text-[#0B2545] bg-white border border-slate-300 hover:bg-slate-100 rounded"
                        >
                          Switch To Role
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Transparent Live vs. Demonstration Architecture Boundary */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
        <h3 className="text-base font-display font-semibold text-slate-900">
          Live Integration vs. Demonstration Boundary
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-2 px-4">Subsystem</th>
                <th className="py-2 px-4">Current Runtime Status</th>
                <th className="py-2 px-4">Production Integration Path</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="py-2.5 px-4 font-semibold text-slate-900">Multilingual AI Analysis</td>
                <td className="py-2.5 px-4 font-semibold text-[#0B2545]">
                  {geminiConfigured
                    ? 'Live Server-Side Gemini API (gemini-4-hydrogen)'
                    : 'Offline Local NLP Demo Pipeline (No GEMINI_API_KEY detected)'}
                </td>
                <td className="py-2.5 px-4 text-slate-600">
                  Server-only route `/api/analyze-grievance` keeps API keys strictly off the browser.
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-semibold text-slate-900">Grievance Corpus &amp; District Map</td>
                <td className="py-2.5 px-4 font-semibold text-[#C25E00]">Synthetic Demonstration Dataset</td>
                <td className="py-2.5 px-4 text-slate-600">
                  Zero citizen PII; not officially linked to CM Helpline 181. Replace via PostgreSQL ingestion ETL.
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-semibold text-slate-900">Database &amp; Authentication</td>
                <td className="py-2.5 px-4 font-semibold text-slate-700">Express In-Memory Store + Server RBAC Tokens</td>
                <td className="py-2.5 px-4 text-slate-600">
                  Production PostgreSQL / Supabase schema with Row-Level Security provided in `database/schema.sql`.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Officer Feedback Loop History */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="text-base font-display font-semibold text-slate-900">
            Officer Feedback &amp; Model Calibration Log ({feedbackLog.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-2.5 px-4">Timestamp</th>
                <th className="py-2.5 px-4">Officer Role</th>
                <th className="py-2.5 px-4">Target</th>
                <th className="py-2.5 px-4">Action</th>
                <th className="py-2.5 px-4 text-right">Rating</th>
                <th className="py-2.5 px-4">Recorded Notes / Verified Cause</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {feedbackLog.map((fb) => (
                <tr key={fb.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 font-mono-tabular text-slate-600 whitespace-nowrap">{fb.createdAt}</td>
                  <td className="py-2.5 px-4 font-medium text-slate-900 whitespace-nowrap">{fb.officerRole}</td>
                  <td className="py-2.5 px-4 font-mono-tabular text-[#0B2545] whitespace-nowrap">{fb.targetId}</td>
                  <td className="py-2.5 px-4 text-slate-800">{fb.action}</td>
                  <td className="py-2.5 px-4 text-right font-mono-tabular font-semibold text-slate-900">
                    {fb.usefulnessRating ? `${fb.usefulnessRating} / 5` : '—'}
                  </td>
                  <td className="py-2.5 px-4 text-slate-700">{fb.comments}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Immutable Audit Trail */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="text-base font-display font-semibold text-slate-900">
            Immutable Governance Audit Trail ({auditLogs.length})
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Every root-cause verification, recommendation decision, intervention update, role change, and CSV export is logged.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-2.5 px-4 whitespace-nowrap">Log ID</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Timestamp</th>
                <th className="py-2.5 px-4">Actor Role</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Action Code</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Entity</th>
                <th className="py-2.5 px-4">Recorded Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 font-mono-tabular text-slate-500 whitespace-nowrap">{log.id}</td>
                  <td className="py-2.5 px-4 font-mono-tabular text-slate-600 whitespace-nowrap">{log.timestamp}</td>
                  <td className="py-2.5 px-4 font-medium text-slate-900 whitespace-nowrap">{log.actorRole}</td>
                  <td className="py-2.5 px-4 font-mono-tabular font-semibold text-[#0B2545] whitespace-nowrap">
                    {log.action}
                  </td>
                  <td className="py-2.5 px-4 font-mono-tabular text-slate-600 whitespace-nowrap">
                    {log.entityType}:{log.entityId}
                  </td>
                  <td className="py-2.5 px-4 text-slate-700">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
