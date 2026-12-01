import React, { useMemo, useState } from 'react';
import { Download, CheckCircle2 } from 'lucide-react';
import {
  DepartmentPerformanceMetric,
  DistrictAnalyticsMetric,
  MonthlyTrendPoint,
  serializeToSafeCsv,
} from '../lib/analyticsEngine';
import {
  GrievanceRecord,
  InterventionRecord,
  RootCauseCluster,
  TrendAlert,
} from '../types/grievance';

interface ReportsExportViewProps {
  monthlyTrends: MonthlyTrendPoint[];
  departmentMetrics: DepartmentPerformanceMetric[];
  districtMetrics: DistrictAnalyticsMetric[];
  grievances: GrievanceRecord[];
  rootCauses: RootCauseCluster[];
  interventions: InterventionRecord[];
  trendAlerts: TrendAlert[];
  onAcknowledgeAlert: (alertId: string) => Promise<void>;
  onLogExport: (reportName: string, rowCount: number) => Promise<void>;
  onInspectCluster: (clusterId: string) => void;
}

type ReportTypeId =
  | 'monthly'
  | 'department'
  | 'district'
  | 'repeat'
  | 'root-cause'
  | 'intervention';

interface BuiltReport {
  id: ReportTypeId;
  title: string;
  filename: string;
  description: string;
  headers: string[];
  rows: Array<Array<string | number>>;
}

export function ReportsExportView({
  monthlyTrends,
  departmentMetrics,
  districtMetrics,
  grievances,
  rootCauses,
  interventions,
  trendAlerts,
  onAcknowledgeAlert,
  onLogExport,
  onInspectCluster,
}: ReportsExportViewProps) {
  const [selectedReportId, setSelectedReportId] = useState<ReportTypeId>('monthly');
  const [exportConfirmation, setExportConfirmation] = useState<string | null>(null);

  const reports = useMemo<Record<ReportTypeId, BuiltReport>>(() => {
    const repeatRows = grievances
      .filter((g) => g.isRepeat || g.reopenCount > 0)
      .map((g) => [
        g.id,
        g.receivedDate,
        g.districtName,
        g.localityCluster,
        g.departmentName,
        g.serviceCategory,
        g.reopenCount,
        g.status,
      ]);

    return {
      monthly: {
        id: 'monthly',
        title: 'Monthly Grievance Report',
        filename: 'jansoochna-mp-monthly-grievance-report-demo.csv',
        description: 'Six-month state intake, resolution, and repeat grievance trajectory (synthetic demonstration data).',
        headers: ['Month', 'Total Received', 'Resolved', 'Repeat Complaints', 'Repeat Share (%)'],
        rows: monthlyTrends.map((m) => [
          m.month,
          m.received,
          m.resolved,
          m.repeat,
          m.received > 0 ? Number(((m.repeat / m.received) * 100).toFixed(1)) : 0,
        ]),
      },
      department: {
        id: 'department',
        title: 'Department-Wise Performance Report',
        filename: 'jansoochna-mp-department-performance-demo.csv',
        description: 'Systemic closure rates, repeat shares, average resolution days, and active preventive actions by department.',
        headers: [
          'Department Code',
          'Department Name',
          'Total',
          'Resolved',
          'Resolution Rate (%)',
          'Repeat Count',
          'Repeat Rate (%)',
          'Reopened',
          'Avg Resolution Days',
          'Target Days',
          'Active Interventions',
        ],
        rows: departmentMetrics.map((d) => [
          d.departmentCode,
          d.departmentName,
          d.total,
          d.resolved,
          d.resolutionRate,
          d.repeatCount,
          d.repeatRate,
          d.reopenedCount,
          d.avgResolutionDays,
          d.targetDays,
          d.activeInterventions,
        ]),
      },
      district: {
        id: 'district',
        title: 'District-Wise Analytics Report',
        filename: 'jansoochna-mp-district-analytics-demo.csv',
        description: 'Spatial distribution, repeat rates, primary bottleneck department, and trend status across 12 demonstration districts.',
        headers: [
          'District',
          'Division',
          'Total',
          'Resolved',
          'Pending/Active',
          'Repeat Count',
          'Repeat Rate (%)',
          'Reopened',
          'Primary Department',
          'Trend Status',
        ],
        rows: districtMetrics.map((d) => [
          d.districtName,
          d.division,
          d.total,
          d.resolved,
          d.pendingOrOpen,
          d.repeatCount,
          d.repeatRate,
          d.reopenedCount,
          d.topDepartment,
          d.trendStatus,
        ]),
      },
      repeat: {
        id: 'repeat',
        title: 'Repeat & Reopened Complaint Report',
        filename: 'jansoochna-mp-repeat-complaints-demo.csv',
        description: 'Anonymized repeat and reopened grievances aggregated by block/locality cluster (zero PII).',
        headers: [
          'Grievance ID',
          'Date',
          'District',
          'Locality Cluster',
          'Department',
          'Service Category',
          'Reopen Count',
          'Status',
        ],
        rows: repeatRows,
      },
      'root-cause': {
        id: 'root-cause',
        title: 'Root-Cause Analysis Report',
        filename: 'jansoochna-mp-root-cause-analysis-demo.csv',
        description: 'Explainable root-cause hypotheses, confidence scores, verification statuses, and officer notes.',
        headers: [
          'Cluster ID',
          'Identified Issue',
          'District',
          'Locality Cluster',
          'Department',
          'Related Complaints',
          'Confidence (%)',
          'Verification Status',
          'Potential Root Cause Hypothesis',
        ],
        rows: rootCauses.map((c) => [
          c.id,
          c.title,
          c.districtName,
          c.localityCluster,
          c.departmentName,
          c.relatedComplaintCount,
          c.confidenceScore,
          c.verificationStatus,
          c.potentialRootCause,
        ]),
      },
      intervention: {
        id: 'intervention',
        title: 'Intervention Effectiveness Report',
        filename: 'jansoochna-mp-intervention-effectiveness-demo.csv',
        description: 'Pre- vs. post-intervention monthly complaint counts, officer assignments, deadlines, and status.',
        headers: [
          'Intervention ID',
          'Title',
          'District',
          'Department',
          'Assigned Officer Role',
          'Deadline',
          'Status',
          'Pre-Action Monthly',
          'Post-Action Monthly',
          'Evidence Entries',
        ],
        rows: interventions.map((i) => [
          i.id,
          i.title,
          i.districtName,
          i.departmentName,
          i.assignedOfficerRole,
          i.deadline,
          i.status,
          i.baselineMonthlyComplaints,
          i.postInterventionComplaints,
          i.evidenceLog.length,
        ]),
      },
    };
  }, [monthlyTrends, departmentMetrics, districtMetrics, grievances, rootCauses, interventions]);

  const activeReport = reports[selectedReportId];

  const handleDownloadCsv = async () => {
    const csv = serializeToSafeCsv(activeReport.headers, activeReport.rows);
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = activeReport.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    await onLogExport(activeReport.title, activeReport.rows.length);
    setExportConfirmation(`Downloaded ${activeReport.filename} (${activeReport.rows.length} rows) and logged in Audit Trail.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Formula-Safe CSV Exports · Synthetic Demonstration Data · Audited Downloads
          </p>
          <h2 className="mt-1 text-2xl font-display font-bold text-[#0B2545] tracking-tight">
            Governance Reports, Trend Alerts &amp; CSV Export
          </h2>
        </div>

        <button
          type="button"
          onClick={handleDownloadCsv}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0B2545] hover:bg-[#163A6B] rounded-md transition-colors whitespace-nowrap self-start"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>Export Selected Report (CSV)</span>
        </button>
      </div>

      {exportConfirmation && (
        <div className="p-3.5 bg-green-50 border border-green-200 rounded-md text-xs text-green-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" aria-hidden="true" />
          <span>{exportConfirmation}</span>
        </div>
      )}

      {/* Report Selector Grid (6 Governance Reports) */}
      <section aria-label="Available Governance Reports" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {(Object.values(reports) as BuiltReport[]).map((rep) => {
          const isSelected = rep.id === selectedReportId;
          return (
            <button
              key={rep.id}
              type="button"
              onClick={() => {
                setSelectedReportId(rep.id);
                setExportConfirmation(null);
              }}
              className={`text-left p-4 rounded-lg border transition-all ${
                isSelected
                  ? 'bg-white border-[#0B2545] ring-1 ring-[#0B2545]'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-display font-semibold text-slate-900">{rep.title}</span>
                <span className="font-mono-tabular text-xs font-semibold text-[#0B2545]">
                  {rep.rows.length} rows
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">{rep.description}</p>
            </button>
          );
        })}
      </section>

      {/* Live Preview Table of Selected Report */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-display font-semibold text-slate-900">
              Preview: {activeReport.title}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              File: <span className="font-mono-tabular">{activeReport.filename}</span> · Demonstration Dataset
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0B2545] bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-md whitespace-nowrap self-start"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download CSV</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                {activeReport.headers.map((h) => (
                  <th key={h} className="py-2.5 px-4 whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {activeReport.rows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-slate-50/70">
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className={`py-2.5 px-4 ${
                        typeof cell === 'number' ? 'font-mono-tabular text-slate-900' : 'text-slate-700'
                      }`}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Automated Trend Alerts Management */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-base font-display font-semibold text-slate-900">
            Emerging Trend Alerts ({trendAlerts.length})
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Automatically surfaced when recurring complaints cross multi-cycle escalation thresholds
          </p>
        </div>

        <div className="divide-y divide-slate-200">
          {trendAlerts.map((alert) => (
            <div key={alert.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                  <span
                    className={`font-semibold ${
                      alert.severity === 'High'
                        ? 'text-red-700'
                        : alert.severity === 'Elevated'
                        ? 'text-[#C25E00]'
                        : 'text-slate-700'
                    }`}
                  >
                    {alert.severity} Alert
                  </span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="font-mono-tabular text-slate-600">{alert.detectedDate}</span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="text-slate-600">{alert.districtName}</span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="font-mono-tabular font-semibold text-[#C25E00]">+{alert.percentChange}%</span>
                </div>
                <div className="mt-1 text-sm font-semibold text-slate-900">{alert.title}</div>
                <p className="mt-0.5 text-xs text-slate-600">{alert.summary}</p>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                {alert.linkedClusterId && (
                  <button
                    type="button"
                    onClick={() => onInspectCluster(alert.linkedClusterId!)}
                    className="px-3 py-1.5 text-xs font-semibold text-[#0B2545] bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-md whitespace-nowrap"
                  >
                    Investigate Cluster
                  </button>
                )}
                {alert.acknowledged ? (
                  <span className="text-xs font-semibold text-[#15803D] whitespace-nowrap">Acknowledged</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onAcknowledgeAlert(alert.id)}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0B2545] hover:bg-[#163A6B] rounded-md whitespace-nowrap"
                  >
                    Acknowledge
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
