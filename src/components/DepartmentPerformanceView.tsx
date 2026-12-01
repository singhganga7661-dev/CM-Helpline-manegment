import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpDown } from 'lucide-react';
import { DepartmentPerformanceMetric } from '../lib/analyticsEngine';
import { PageId } from '../types/grievance';

interface DepartmentPerformanceViewProps {
  metrics: DepartmentPerformanceMetric[];
  onNavigate: (page: PageId) => void;
}

export function DepartmentPerformanceView({ metrics, onNavigate }: DepartmentPerformanceViewProps) {
  const [sortBy, setSortBy] = useState<'repeatRate' | 'resolutionRate' | 'avgResolutionDays' | 'total'>('repeatRate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const sorted = [...metrics].sort((a, b) => {
    const diff = a[sortBy] - b[sortBy];
    return sortDir === 'asc' ? diff : -diff;
  });

  const handleSort = (col: typeof sortBy) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Systemic Service-Delivery Diagnostics · Non-Punitive Department-Level Metrics Only
          </p>
          <h2 className="mt-1 text-2xl font-display font-bold text-[#0F294A] tracking-tight">
            Department Performance &amp; Recurrence Scorecard
          </h2>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('interventions')}
          className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0F294A] hover:bg-[#1A3B66] rounded-md whitespace-nowrap self-start"
        >
          View Preventive Interventions
        </button>
      </div>

      {/* Governance Guardrail Notice */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 text-xs text-slate-700 leading-relaxed">
        <span className="font-semibold text-[#0F294A]">Governance Standard: </span>
        These indicators highlight systemic infrastructure, scheduling, and workflow bottlenecks across Madhya Pradesh demonstration departments. The platform never scores, ranks, or automates disciplinary actions against individual government officers.
      </div>

      {/* Comparative Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-base font-display font-semibold text-slate-900">
            Resolution Rate vs. Repeat Complaint Rate (%)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Comparing closure percentage against recurring service-failure percentage
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics} margin={{ top: 8, right: 12, left: -16, bottom: 24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="shortName"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  interval={0}
                  angle={-18}
                  textAnchor="end"
                  height={56}
                />
                <YAxis unit="%" domain={[0, 100]} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip contentStyle={{ fontSize: '12px' }} />
                <Legend verticalAlign="top" align="right" height={28} wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="resolutionRate" name="Resolution Rate %" fill="#15803D" radius={[3, 3, 0, 0]} />
                <Bar dataKey="repeatRate" name="Repeat Rate %" fill="#C25E00" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-base font-display font-semibold text-slate-900">
            Average Resolution Time vs. Service Target (Days)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Synthetic average days to close compared to prescribed departmental target
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics} margin={{ top: 8, right: 12, left: -16, bottom: 24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="shortName"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  interval={0}
                  angle={-18}
                  textAnchor="end"
                  height={56}
                />
                <YAxis unit="d" tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip contentStyle={{ fontSize: '12px' }} />
                <Legend verticalAlign="top" align="right" height={28} wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="avgResolutionDays" name="Avg Resolution Days" fill="#0B2545" radius={[3, 3, 0, 0]} />
                <Bar dataKey="targetDays" name="Service Target Days" fill="#94A3B8" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Sortable Department Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-base font-display font-semibold text-slate-900">
            Departmental Service-Delivery Breakdown
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-2.5 px-4">Department</th>
                <th className="py-2.5 px-4 text-right">
                  <button type="button" onClick={() => handleSort('total')} className="inline-flex items-center gap-1 hover:text-slate-900">
                    <span>Total</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-4 text-right">Resolved</th>
                <th className="py-2.5 px-4 text-right">
                  <button type="button" onClick={() => handleSort('resolutionRate')} className="inline-flex items-center gap-1 hover:text-slate-900">
                    <span>Resolution %</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-4 text-right">
                  <button type="button" onClick={() => handleSort('repeatRate')} className="inline-flex items-center gap-1 hover:text-slate-900">
                    <span>Repeat %</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-4 text-right">Reopened</th>
                <th className="py-2.5 px-4 text-right">
                  <button type="button" onClick={() => handleSort('avgResolutionDays')} className="inline-flex items-center gap-1 hover:text-slate-900">
                    <span>Avg Days / Target</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-4 text-right">Active Interventions</th>
                <th className="py-2.5 px-4 text-right">Observed Drop</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {sorted.map((dept) => (
                <tr key={dept.departmentCode} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900">{dept.departmentName}</div>
                    <div className="font-mono-tabular text-[11px] text-slate-500">{dept.departmentCode}</div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-slate-900">{dept.total}</td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-[#15803D]">{dept.resolved}</td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-slate-800">{dept.resolutionRate}%</td>
                  <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-[#C25E00]">{dept.repeatRate}%</td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-red-700">{dept.reopenedCount}</td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-slate-700">
                    {dept.avgResolutionDays}d / {dept.targetDays}d
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-[#0F294A]">
                    {dept.activeInterventions}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-[#15803D]">
                    {dept.estimatedRepeatReductionPct > 0 ? `-${dept.estimatedRepeatReductionPct}%` : 'Monitoring'}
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
