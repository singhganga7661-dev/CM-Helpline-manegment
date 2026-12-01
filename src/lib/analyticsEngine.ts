import {
  DepartmentCode,
  GrievanceRecord,
  InterventionRecord,
  RootCauseCluster,
  TrendAlert,
} from '../types/grievance';
import { DEPARTMENTS, MP_DISTRICTS } from '../data/demoDataset';

export interface ExecutiveKpis {
  totalReceived: number;
  resolvedCount: number;
  pendingCount: number;
  inProgressCount: number;
  reopenedCount: number;
  repeatCount: number;
  repeatPercentage: number;
  resolutionRate: number;
  departmentsWithRecurringIssues: number;
  districtsWithEmergingTrends: number;
  rootCausesDetected: number;
  verifiedRootCauses: number;
  preventiveActionsImplemented: number;
}

export interface MonthlyTrendPoint {
  month: string;
  monthKey: string;
  received: number;
  resolved: number;
  repeat: number;
}

export interface DepartmentPerformanceMetric {
  departmentCode: DepartmentCode;
  departmentName: string;
  shortName: string;
  total: number;
  resolved: number;
  pendingOrOpen: number;
  repeatCount: number;
  reopenedCount: number;
  resolutionRate: number;
  repeatRate: number;
  avgResolutionDays: number;
  targetDays: number;
  activeInterventions: number;
  estimatedRepeatReductionPct: number;
}

export interface DistrictAnalyticsMetric {
  districtId: string;
  districtName: string;
  division: string;
  lat: number;
  lng: number;
  total: number;
  resolved: number;
  pendingOrOpen: number;
  repeatCount: number;
  repeatRate: number;
  reopenedCount: number;
  recent30DayCount: number;
  prior30DayCount: number;
  trendStatus: 'Emerging Hotspot' | 'Recurring Watch' | 'Stable';
  topDepartment: string;
  linkedClusters: number;
}

export function calculateExecutiveKpis(
  grievances: GrievanceRecord[],
  rootCauses: RootCauseCluster[],
  interventions: InterventionRecord[],
): ExecutiveKpis {
  const totalReceived = grievances.length;
  const resolvedCount = grievances.filter((g) => g.status === 'Resolved').length;
  const pendingCount = grievances.filter((g) => g.status === 'Pending' || g.status === 'In Progress' || g.status === 'Reopened').length;
  const inProgressCount = grievances.filter((g) => g.status === 'In Progress').length;
  const reopenedCount = grievances.filter((g) => g.status === 'Reopened' || g.reopenCount > 0).length;
  const repeatCount = grievances.filter((g) => g.isRepeat).length;

  const repeatPercentage = totalReceived > 0 ? Number(((repeatCount / totalReceived) * 100).toFixed(1)) : 0;
  const resolutionRate = totalReceived > 0 ? Number(((resolvedCount / totalReceived) * 100).toFixed(1)) : 0;

  const recurringDeptSet = new Set(grievances.filter((g) => g.isRepeat).map((g) => g.departmentCode));
  const districtMetrics = calculateDistrictAnalytics(grievances, rootCauses);
  const districtsWithEmergingTrends = districtMetrics.filter(
    (d) => d.trendStatus === 'Emerging Hotspot' || d.trendStatus === 'Recurring Watch',
  ).length;

  const preventiveActionsImplemented = interventions.filter(
    (i) => i.status === 'In Progress' || i.status === 'Completed' || i.status === 'Effectiveness Under Review',
  ).length;

  return {
    totalReceived,
    resolvedCount,
    pendingCount,
    inProgressCount,
    reopenedCount,
    repeatCount,
    repeatPercentage,
    resolutionRate,
    departmentsWithRecurringIssues: recurringDeptSet.size,
    districtsWithEmergingTrends,
    rootCausesDetected: rootCauses.length,
    verifiedRootCauses: rootCauses.filter((r) => r.verificationStatus === 'Verified by Officer').length,
    preventiveActionsImplemented,
  };
}

export function buildMonthlyTrends(grievances: GrievanceRecord[]): MonthlyTrendPoint[] {
  const months = [
    { key: '2026-06', label: 'Jun 2026' },
    { key: '2026-07', label: 'Jul 2026' },
    { key: '2026-08', label: 'Aug 2026' },
    { key: '2026-09', label: 'Sep 2026' },
    { key: '2026-10', label: 'Oct 2026' },
    { key: '2026-11', label: 'Nov 2026' },
  ];

  return months.map((m) => {
    const items = grievances.filter((g) => g.receivedDate.startsWith(m.key));
    return {
      month: m.label,
      monthKey: m.key,
      received: items.length,
      resolved: items.filter((g) => g.status === 'Resolved').length,
      repeat: items.filter((g) => g.isRepeat).length,
    };
  });
}

export function calculateDepartmentPerformance(
  grievances: GrievanceRecord[],
  interventions: InterventionRecord[],
): DepartmentPerformanceMetric[] {
  return DEPARTMENTS.map((dept) => {
    const items = grievances.filter((g) => g.departmentCode === dept.code);
    const total = items.length;
    const resolved = items.filter((g) => g.status === 'Resolved').length;
    const repeatCount = items.filter((g) => g.isRepeat).length;
    const reopenedCount = items.filter((g) => g.reopenCount > 0 || g.status === 'Reopened').length;

    const withDays = items.filter((g) => typeof g.resolutionDays === 'number');
    const avgResolutionDays =
      withDays.length > 0
        ? Number((withDays.reduce((acc, g) => acc + (g.resolutionDays ?? 0), 0) / withDays.length).toFixed(1))
        : 0;

    const deptInterventions = interventions.filter((i) => i.departmentCode === dept.code);
    const totalBaseline = deptInterventions.reduce((acc, i) => acc + i.baselineMonthlyComplaints, 0);
    const totalPost = deptInterventions.reduce((acc, i) => acc + i.postInterventionComplaints, 0);
    const estimatedRepeatReductionPct =
      totalBaseline > 0 ? Math.max(0, Math.round(((totalBaseline - totalPost) / totalBaseline) * 100)) : 0;

    return {
      departmentCode: dept.code,
      departmentName: dept.name,
      shortName: dept.shortName,
      total,
      resolved,
      pendingOrOpen: total - resolved,
      repeatCount,
      reopenedCount,
      resolutionRate: total > 0 ? Number(((resolved / total) * 100).toFixed(1)) : 0,
      repeatRate: total > 0 ? Number(((repeatCount / total) * 100).toFixed(1)) : 0,
      avgResolutionDays,
      targetDays: dept.avgResolutionTargetDays,
      activeInterventions: deptInterventions.length,
      estimatedRepeatReductionPct,
    };
  }).sort((a, b) => b.repeatRate - a.repeatRate);
}

export function calculateDistrictAnalytics(
  grievances: GrievanceRecord[],
  rootCauses: RootCauseCluster[],
  departmentFilter?: DepartmentCode | 'ALL',
  timeframeDays?: number,
): DistrictAnalyticsMetric[] {
  const referenceNow = new Date('2026-11-30T00:00:00Z').getTime();

  const filtered = grievances.filter((g) => {
    if (departmentFilter && departmentFilter !== 'ALL' && g.departmentCode !== departmentFilter) {
      return false;
    }
    if (timeframeDays && timeframeDays > 0) {
      const itemTime = new Date(`${g.receivedDate}T00:00:00Z`).getTime();
      const diffDays = (referenceNow - itemTime) / (1000 * 60 * 60 * 24);
      if (diffDays > timeframeDays) return false;
    }
    return true;
  });

  return MP_DISTRICTS.map((dist) => {
    const items = filtered.filter((g) => g.districtId === dist.id);
    const total = items.length;
    const resolved = items.filter((g) => g.status === 'Resolved').length;
    const repeatCount = items.filter((g) => g.isRepeat).length;
    const reopenedCount = items.filter((g) => g.reopenCount > 0 || g.status === 'Reopened').length;
    const repeatRate = total > 0 ? Number(((repeatCount / total) * 100).toFixed(1)) : 0;

    const recent30DayCount = items.filter((g) => g.receivedDate >= '2026-10-25').length;
    const prior30DayCount = items.filter((g) => g.receivedDate >= '2026-09-15' && g.receivedDate < '2026-10-25').length;

    const deptCounts = new Map<string, number>();
    for (const item of items) {
      deptCounts.set(item.departmentName, (deptCounts.get(item.departmentName) ?? 0) + 1);
    }
    let topDepartment = 'No complaints in window';
    let topMax = 0;
    for (const [name, count] of deptCounts.entries()) {
      if (count > topMax) {
        topMax = count;
        topDepartment = name;
      }
    }

    const linkedClusters = rootCauses.filter((c) => c.districtId === dist.id).length;

    let trendStatus: DistrictAnalyticsMetric['trendStatus'] = 'Stable';
    if (repeatCount >= 4 || (recent30DayCount >= 2 && repeatRate >= 65)) {
      trendStatus = 'Emerging Hotspot';
    } else if (repeatCount >= 2 || repeatRate >= 50) {
      trendStatus = 'Recurring Watch';
    }

    return {
      districtId: dist.id,
      districtName: dist.name,
      division: dist.division,
      lat: dist.lat,
      lng: dist.lng,
      total,
      resolved,
      pendingOrOpen: total - resolved,
      repeatCount,
      repeatRate,
      reopenedCount,
      recent30DayCount,
      prior30DayCount,
      trendStatus,
      topDepartment,
      linkedClusters,
    };
  }).sort((a, b) => b.repeatCount - a.repeatCount || b.total - a.total);
}

export function generateTrendAlerts(
  grievances: GrievanceRecord[],
  rootCauses: RootCauseCluster[],
): TrendAlert[] {
  const alerts: TrendAlert[] = [];

  for (const cluster of rootCauses) {
    const linked = grievances.filter((g) => g.rootCauseClusterId === cluster.id);
    const reopened = linked.filter((g) => g.reopenCount > 0 || g.status === 'Reopened').length;
    const latestTwo = cluster.timeline.slice(-2).reduce((s, p) => s + p.complaints, 0);
    const prevTwo = cluster.timeline.slice(-4, -2).reduce((s, p) => s + p.complaints, 0);
    const pctChange = prevTwo > 0 ? Math.round(((latestTwo - prevTwo) / prevTwo) * 100) : latestTwo * 50;

    if (linked.length >= 3) {
      alerts.push({
        id: `ALT-${cluster.id}`,
        severity: reopened >= 3 || linked.length >= 5 ? 'High' : reopened >= 2 ? 'Elevated' : 'Watch',
        title: `${cluster.districtName}: ${cluster.serviceCategory} Recurrence Spike`,
        districtName: cluster.districtName,
        departmentName: cluster.departmentName,
        percentChange: Math.max(25, pctChange),
        windowLabel: 'Oct–Nov 2026 vs prior cycle',
        summary: `${linked.length} recurring complaints (${reopened} reopened) clustered in ${cluster.localityCluster}. ${
          cluster.verificationStatus === 'Verified by Officer'
            ? 'Root cause verified by departmental officer.'
            : 'Suspected root cause awaits officer verification.'
        }`,
        linkedClusterId: cluster.id,
        acknowledged: false,
        detectedDate: '2026-11-26',
      });
    }
  }

  return alerts.sort((a, b) => {
    const rank = { High: 3, Elevated: 2, Watch: 1 };
    return rank[b.severity] - rank[a.severity];
  });
}

// Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR) before quoting
export function sanitizeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const trimmedLeading = raw.replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(trimmedLeading) ? `'${trimmedLeading}` : trimmedLeading;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function serializeToSafeCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const headerLine = headers.map(sanitizeCsvCell).join(',');
  const bodyLines = rows.map((row) => row.map(sanitizeCsvCell).join(','));
  return [headerLine, ...bodyLines].join('\r\n');
}
