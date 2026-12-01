import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import {
  DepartmentPerformanceMetric,
  DistrictAnalyticsMetric,
  ExecutiveKpis,
  MonthlyTrendPoint,
} from '../lib/analyticsEngine';
import { PageId, RootCauseCluster, TrendAlert } from '../types/grievance';

interface ExecutiveDashboardViewProps {
  kpis: ExecutiveKpis;
  monthlyTrends: MonthlyTrendPoint[];
  departmentMetrics: DepartmentPerformanceMetric[];
  districtMetrics: DistrictAnalyticsMetric[];
  rootCauses: RootCauseCluster[];
  trendAlerts: TrendAlert[];
  onNavigate: (page: PageId) => void;
  onSelectCluster: (clusterId: string) => void;
  onSelectDistrict: (districtId: string) => void;
}

export function ExecutiveDashboardView({
  kpis,
  monthlyTrends,
  departmentMetrics,
  districtMetrics,
  rootCauses,
  trendAlerts,
  onNavigate,
  onSelectCluster,
  onSelectDistrict,
}: ExecutiveDashboardViewProps) {
  const topDistricts = districtMetrics.slice(0, 8);

  const primaryKpis: Array<{
    label: string;
    value: string;
    subtext: string;
    accentClass: string;
    targetPage: PageId;
    actionLabel: string;
  }> = [
    {
      label: 'Total Grievances Received',
      value: kpis.totalReceived.toString(),
      subtext: 'Synthetic MP corpus · Jun–Nov 2026',
      accentClass: 'text-[#0B2545]',
      targetPage: 'analytics',
      actionLabel: 'Open register',
    },
    {
      label: 'Resolved Grievances',
      value: kpis.resolvedCount.toString(),
      subtext: `${kpis.resolutionRate}% closure rate across 6 departments`,
      accentClass: 'text-[#15803D]',
      targetPage: 'departments',
      actionLabel: 'View scorecard',
    },
    {
      label: 'Pending / Active Grievances',
      value: kpis.pendingCount.toString(),
      subtext: `${kpis.reopenedCount} reopened after earlier closure`,
      accentClass: 'text-[#C25E00]',
      targetPage: 'repeats',
      actionLabel: 'Inspect reopened',
    },
    {
      label: 'Repeat Complaint Share',
      value: `${kpis.repeatPercentage}%`,
      subtext: `${kpis.repeatCount} recurring service complaints`,
      accentClass: 'text-red-700',
      targetPage: 'repeats',
      actionLabel: 'Review duplicates',
    },
  ];

  const preventionKpis: Array<{
    label: string;
    value: string;
    subtext: string;
    targetPage: PageId;
  }> = [
    {
      label: 'Departments with Recurring Issues',
      value: `${kpis.departmentsWithRecurringIssues} / 6`,
      subtext: 'Line departments monitored',
      targetPage: 'departments',
    },
    {
      label: 'Districts with Emerging Trends',
      value: `${kpis.districtsWithEmergingTrends} / 12`,
      subtext: 'Hotspot or watch districts on map',
      targetPage: 'districts',
    },
    {
      label: 'Root Causes Detected',
      value: kpis.rootCausesDetected.toString(),
      subtext: `${kpis.verifiedRootCauses} verified · ${kpis.rootCausesDetected - kpis.verifiedRootCauses} pending review`,
      targetPage: 'root-causes',
    },
    {
      label: 'Preventive Actions Implemented',
      value: kpis.preventiveActionsImplemented.toString(),
      subtext: 'In progress, completed, or under review',
      targetPage: 'interventions',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Authoritative Indian Civic Portal Executive Header */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span className="font-semibold text-[#0B2545]">Madhya Pradesh Civic Analytics Portal</span>
            <span aria-hidden="true">·</span>
            <span>Synthetic Demonstration Dataset</span>
            <span aria-hidden="true">·</span>
            <span>Not officially connected to CM Helpline 181</span>
          </div>
          <h2 className="text-2xl font-display font-bold text-[#0B2545] tracking-tight">
            State Grievance Intelligence &amp; Problem Prevention Overview
          </h2>
          <p className="text-xs text-slate-600 max-w-3xl">
            Shift departmental focus from individual complaint resolution to eliminating recurring service-delivery root causes across Madhya Pradesh districts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('districts')}
            className="px-3.5 py-2 text-xs font-semibold text-[#0B2545] bg-[#F8FAFC] border border-slate-300 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap"
          >
            Interactive MP Map
          </button>
          <button
            type="button"
            onClick={() => onNavigate('root-causes')}
            className="px-3.5 py-2 text-xs font-semibold text-[#0B2545] bg-[#F8FAFC] border border-slate-300 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap"
          >
            Root-Cause Hypotheses
          </button>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0B2545] hover:bg-[#163A6B] rounded-md transition-colors whitespace-nowrap"
          >
            Export Reports
          </button>
        </div>
      </div>

      {/* Interactive Primary KPI Cards (click to drill down) */}
      <section aria-label="Core Grievance Metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {primaryKpis.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => onNavigate(item.targetPage)}
            className="group text-left bg-white border border-slate-200 hover:border-[#0B2545]/50 rounded-lg p-5 transition-all hover:-translate-y-0.5 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B2545]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">{item.label}</span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0B2545]">
                <span className="hidden xl:inline opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                  {item.actionLabel}
                </span>
                <ArrowUpRight
                  className="w-4 h-4 text-slate-400 group-hover:text-[#0B2545] transition-colors shrink-0"
                  aria-hidden="true"
                />
              </span>
            </div>
            <div className={`mt-2.5 text-3xl font-bold font-mono-tabular ${item.accentClass}`}>
              {item.value}
            </div>
            <div className="mt-1.5 text-xs text-slate-600 leading-snug">
              {item.subtext}
            </div>
          </button>
        ))}
      </section>

      {/* Interactive Prevention & Pattern Metrics Strip */}
      <section
        aria-label="Prevention and Pattern Metrics"
        className="bg-white border border-slate-200 rounded-lg grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 overflow-hidden"
      >
        {preventionKpis.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => onNavigate(item.targetPage)}
            className="group text-left p-4 hover:bg-[#F8FAFC] transition-colors focus-visible:outline-none focus-visible:bg-slate-50"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500">{item.label}</span>
              <ArrowRight
                className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#0B2545] transition-colors shrink-0"
                aria-hidden="true"
              />
            </div>
            <div className="mt-1 text-xl font-bold font-mono-tabular text-[#0B2545]">{item.value}</div>
            <div className="mt-0.5 text-xs text-slate-500">{item.subtext}</div>
          </button>
        ))}
      </section>

      {/* Main Analytics Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h3 className="text-base font-display font-semibold text-slate-900">
                Monthly Grievance Trajectory
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Total received vs. resolved vs. recurring repeat complaints (Synthetic 6-month series)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs font-semibold text-[#0B2545] hover:underline whitespace-nowrap flex items-center gap-1"
            >
              <span>Inspect Register</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyTrends} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#CBD5E1',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area
                  type="monotone"
                  dataKey="received"
                  name="Total Received"
                  stroke="#0B2545"
                  fill="#0B2545"
                  fillOpacity={0.11}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="repeat"
                  name="Repeat Complaints"
                  stroke="#C25E00"
                  fill="#C25E00"
                  fillOpacity={0.14}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="resolved"
                  name="Resolved"
                  stroke="#15803D"
                  fill="#15803D"
                  fillOpacity={0.08}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h3 className="text-base font-display font-semibold text-slate-900">
                Department-Wise Recurring Load
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Total complaints compared against repeat complaints per department
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('departments')}
              className="text-xs font-semibold text-[#0B2545] hover:underline whitespace-nowrap flex items-center gap-1"
            >
              <span>Full Scorecard</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={departmentMetrics} margin={{ top: 8, right: 12, left: -16, bottom: 24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="shortName"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  interval={0}
                  angle={-18}
                  textAnchor="end"
                  height={56}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#CBD5E1',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Legend verticalAlign="top" align="right" height={28} wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="total" name="Total" fill="#0B2545" radius={[3, 3, 0, 0]} />
                <Bar dataKey="repeatCount" name="Repeat" fill="#C25E00" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Second Row: District Concentration + Recent AI Trend Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-6 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h3 className="text-base font-display font-semibold text-slate-900">
                District-Wise Grievance Concentration
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Top 8 Madhya Pradesh demonstration districts ranked by recurring complaints
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('districts')}
              className="text-xs font-semibold text-[#0B2545] hover:underline whitespace-nowrap flex items-center gap-1"
            >
              <span>Open MP Map</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topDistricts}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis type="category" dataKey="districtName" width={88} tick={{ fontSize: 12, fill: '#0F172A' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#CBD5E1',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="total" name="Total Complaints" fill="#1E4E79" radius={[0, 3, 3, 0]} />
                <Bar dataKey="repeatCount" name="Repeat" fill="#D97706" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="xl:col-span-6 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
          <div className="flex items-start justify-between gap-4 mb-3">
            <div>
              <h3 className="text-base font-display font-semibold text-slate-900">
                Recent AI Trend Alerts
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Automated flags where recurring complaints increased across consecutive cycles
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-semibold text-[#0B2545] hover:underline whitespace-nowrap"
            >
              View All Alerts
            </button>
          </div>

          <div className="divide-y divide-slate-200 flex-1">
            {trendAlerts.slice(0, 4).map((alert) => (
              <div key={alert.id} className="py-3 first:pt-1 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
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
                      {alert.severity} Priority
                    </span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="text-slate-600">{alert.districtName}</span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="font-mono-tabular text-slate-600">+{alert.percentChange}% cycle trend</span>
                  </div>
                  <div className="mt-1 text-sm font-semibold text-slate-900">{alert.title}</div>
                  <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">{alert.summary}</p>
                </div>
                {alert.linkedClusterId && (
                  <button
                    type="button"
                    onClick={() => onSelectCluster(alert.linkedClusterId!)}
                    className="text-xs font-semibold text-[#0B2545] hover:underline whitespace-nowrap shrink-0 self-start sm:mt-1"
                  >
                    Investigate
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Emerging Issue Summaries Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-display font-semibold text-slate-900">
              Emerging Systemic Issues &amp; Root-Cause Hypotheses
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              All AI-detected root causes are treated as explainable hypotheses until verified by departmental officers
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('root-causes')}
            className="text-xs font-semibold text-[#0B2545] hover:underline whitespace-nowrap"
          >
            Open Full Root-Cause Workspace
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4">Issue Cluster</th>
                <th className="py-2.5 px-4">District &amp; Locality</th>
                <th className="py-2.5 px-4">Department</th>
                <th className="py-2.5 px-4 text-right">Related</th>
                <th className="py-2.5 px-4 text-right">Confidence</th>
                <th className="py-2.5 px-4">Governance Status</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {rootCauses.map((cluster) => (
                <tr key={cluster.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900">{cluster.title}</div>
                    <div className="text-xs text-slate-500 font-mono-tabular mt-0.5">{cluster.id}</div>
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => onSelectDistrict(cluster.districtId)}
                      className="text-slate-900 font-medium hover:text-[#0B2545] hover:underline text-left"
                    >
                      {cluster.districtName}
                    </button>
                    <div className="text-xs text-slate-500">{cluster.localityCluster}</div>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-700">{cluster.departmentName}</td>
                  <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-slate-900">
                    {cluster.relatedComplaintCount}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-slate-700">
                    {cluster.confidenceScore}%
                  </td>
                  <td className="py-3 px-4 text-xs">
                    <span
                      className={
                        cluster.verificationStatus === 'Verified by Officer'
                          ? 'text-[#15803D] font-semibold'
                          : cluster.verificationStatus.startsWith('Rejected')
                          ? 'text-red-700 font-semibold'
                          : 'text-[#C25E00] font-semibold'
                      }
                    >
                      {cluster.verificationStatus}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => onSelectCluster(cluster.id)}
                      className="text-xs font-semibold text-[#0B2545] hover:underline whitespace-nowrap"
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
