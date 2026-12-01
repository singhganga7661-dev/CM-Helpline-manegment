import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AuditLogEntry,
  DemoUserAccount,
  DepartmentCode,
  DuplicateReviewItem,
  GrievanceAnalysisResult,
  GrievanceRecord,
  InterventionRecord,
  InterventionStatus,
  OfficerFeedbackRecord,
  PageId,
  PreventiveRecommendation,
  RootCauseCluster,
  TrendAlert,
  UserRole,
} from './types/grievance';
import {
  buildMonthlyTrends,
  calculateDepartmentPerformance,
  calculateDistrictAnalytics,
  calculateExecutiveKpis,
} from './lib/analyticsEngine';
import { LayoutShell } from './components/LayoutShell';
import { ExecutiveDashboardView } from './components/ExecutiveDashboardView';
import { GrievanceAnalyticsView } from './components/GrievanceAnalyticsView';
import { RootCauseAnalysisView } from './components/RootCauseAnalysisView';
import { RepeatDetectionView } from './components/RepeatDetectionView';
import { DistrictMapView } from './components/DistrictMapView';
import { DepartmentPerformanceView } from './components/DepartmentPerformanceView';
import { PreventiveRecommendationsView } from './components/PreventiveRecommendationsView';
import { InterventionTrackingView } from './components/InterventionTrackingView';
import { ReportsExportView } from './components/ReportsExportView';
import { SettingsAccessView } from './components/SettingsAccessView';

export default function App() {
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // In-memory Bearer session token (never persisted in localStorage)
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<DemoUserAccount | null>(null);

  // Server-backed application state
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [grievances, setGrievances] = useState<GrievanceRecord[]>([]);
  const [rootCauses, setRootCauses] = useState<RootCauseCluster[]>([]);
  const [recommendations, setRecommendations] = useState<PreventiveRecommendation[]>([]);
  const [interventions, setInterventions] = useState<InterventionRecord[]>([]);
  const [duplicatePairs, setDuplicatePairs] = useState<DuplicateReviewItem[]>([]);
  const [trendAlerts, setTrendAlerts] = useState<TrendAlert[]>([]);
  const [users, setUsers] = useState<DemoUserAccount[]>([]);
  const [feedbackLog, setFeedbackLog] = useState<OfficerFeedbackRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  // Cross-view drilldown selections
  const [selectedClusterId, setSelectedClusterId] = useState<string | null>(null);
  const [selectedDistrictId, setSelectedDistrictId] = useState<string | null>('sagar');

  const apiFetch = useCallback(
    async <T,>(url: string, options: RequestInit = {}, tokenOverride?: string | null): Promise<T> => {
      const token = tokenOverride ?? sessionToken;
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...((options.headers as Record<string, string>) || {}),
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      const res = await fetch(url, { ...options, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Request failed with HTTP ${res.status}`);
      }
      return data as T;
    },
    [sessionToken],
  );

  // Initial load: bootstrap workspace data + establish initial Government Department Administrator demo session
  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [bootstrapData, sessionData] = await Promise.all([
          fetch('/api/bootstrap').then((r) => {
            if (!r.ok) throw new Error('Unable to load JanSoochna AI demonstration workspace.');
            return r.json();
          }),
          fetch('/api/auth/session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: 'USR-01' }),
          }).then((r) => {
            if (!r.ok) throw new Error('Unable to initialize demonstration officer session.');
            return r.json();
          }),
        ]);

        if (!active) return;

        setGeminiConfigured(Boolean(bootstrapData.geminiConfigured));
        setGrievances(bootstrapData.grievances ?? []);
        setRootCauses(bootstrapData.rootCauses ?? []);
        setRecommendations(bootstrapData.recommendations ?? []);
        setInterventions(bootstrapData.interventions ?? []);
        setDuplicatePairs(bootstrapData.duplicatePairs ?? []);
        setTrendAlerts(bootstrapData.trendAlerts ?? []);
        setUsers(bootstrapData.users ?? []);
        setFeedbackLog(bootstrapData.feedbackLog ?? []);
        setAuditLogs(
          sessionData.auditLog
            ? [sessionData.auditLog, ...(bootstrapData.auditLogs ?? [])]
            : bootstrapData.auditLogs ?? [],
        );
        setSessionToken(sessionData.token);
        setCurrentUser(sessionData.user);
      } catch (err) {
        if (active) {
          setLoadError(err instanceof Error ? err.message : 'Failed to initialize platform.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  // Derived analytics
  const kpis = useMemo(
    () => calculateExecutiveKpis(grievances, rootCauses, interventions),
    [grievances, rootCauses, interventions],
  );
  const monthlyTrends = useMemo(() => buildMonthlyTrends(grievances), [grievances]);
  const departmentMetrics = useMemo(
    () => calculateDepartmentPerformance(grievances, interventions),
    [grievances, interventions],
  );
  const districtMetrics = useMemo(
    () => calculateDistrictAnalytics(grievances, rootCauses),
    [grievances, rootCauses],
  );

  const unacknowledgedAlertsCount = useMemo(
    () => trendAlerts.filter((a) => !a.acknowledged).length,
    [trendAlerts],
  );
  const pendingRecommendationsCount = useMemo(
    () => recommendations.filter((r) => r.status === 'Pending Officer Review').length,
    [recommendations],
  );

  // Handlers
  const handleSwitchUser = async (userId: string) => {
    const res = await apiFetch<{ token: string; user: DemoUserAccount; auditLog: AuditLogEntry }>(
      '/api/auth/session',
      {
        method: 'POST',
        body: JSON.stringify({ userId }),
      },
    );
    setSessionToken(res.token);
    setCurrentUser(res.user);
    if (res.auditLog) setAuditLogs((prev) => [res.auditLog, ...prev]);
  };

  const handleAnalyzeGrievance = async (
    text: string,
    districtHint: string,
    mode: 'live-gemini' | 'local-nlp-demo',
  ): Promise<GrievanceAnalysisResult> => {
    const res = await apiFetch<{ result: GrievanceAnalysisResult; auditLog: AuditLogEntry }>(
      '/api/analyze-grievance',
      {
        method: 'POST',
        body: JSON.stringify({ text, districtHint, mode }),
      },
    );
    if (res.auditLog) setAuditLogs((prev) => [res.auditLog, ...prev]);
    return res.result;
  };

  const handleSubmitFeedback = async (payload: {
    targetType: 'grievance_analysis';
    targetId: string;
    action: string;
    correctedCategory?: string;
    correctedDepartment?: string;
    usefulnessRating?: number;
    comments: string;
  }) => {
    const res = await apiFetch<{ feedback: OfficerFeedbackRecord; auditLog: AuditLogEntry }>(
      '/api/feedback',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
    setFeedbackLog((prev) => [res.feedback, ...prev]);
    if (res.auditLog) setAuditLogs((prev) => [res.auditLog, ...prev]);
  };

  const handleVerifyCluster = async (
    clusterId: string,
    decision: 'verify' | 'reject',
    verifiedCauseNote: string,
    rating: number,
  ) => {
    const res = await apiFetch<{
      cluster: RootCauseCluster;
      feedback: OfficerFeedbackRecord;
      auditLog: AuditLogEntry;
    }>(`/api/root-causes/${clusterId}/verify`, {
      method: 'POST',
      body: JSON.stringify({ decision, verifiedCauseNote, rating }),
    });
    setRootCauses((prev) => prev.map((c) => (c.id === clusterId ? res.cluster : c)));
    setFeedbackLog((prev) => [res.feedback, ...prev]);
    if (res.auditLog) setAuditLogs((prev) => [res.auditLog, ...prev]);
  };

  const handleReviewDuplicatePair = async (
    pairId: string,
    decision: 'recurring' | 'distinct',
    note: string,
  ) => {
    const res = await apiFetch<{ pair: DuplicateReviewItem; auditLog: AuditLogEntry }>(
      `/api/duplicates/${pairId}/review`,
      {
        method: 'POST',
        body: JSON.stringify({ decision, note }),
      },
    );
    setDuplicatePairs((prev) => prev.map((p) => (p.pairId === pairId ? res.pair : p)));
    if (res.auditLog) setAuditLogs((prev) => [res.auditLog, ...prev]);
  };

  const handleDecideRecommendation = async (
    recId: string,
    payload: {
      decision: 'approve' | 'reject';
      reason: string;
      assignedOfficerRole?: string;
      deadline?: string;
      rating?: number;
    },
  ) => {
    const res = await apiFetch<{
      recommendation: PreventiveRecommendation;
      intervention?: InterventionRecord;
      feedback: OfficerFeedbackRecord;
      auditLog: AuditLogEntry;
    }>(`/api/recommendations/${recId}/decision`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setRecommendations((prev) => prev.map((r) => (r.id === recId ? res.recommendation : r)));
    if (res.intervention) {
      setInterventions((prev) => [res.intervention!, ...prev]);
    }
    setFeedbackLog((prev) => [res.feedback, ...prev]);
    if (res.auditLog) setAuditLogs((prev) => [res.auditLog, ...prev]);
  };

  const handleCreateIntervention = async (payload: {
    title: string;
    departmentCode: DepartmentCode;
    districtName: string;
    localityCluster: string;
    assignedOfficerRole: string;
    deadline: string;
    actionPlan: string;
  }) => {
    const res = await apiFetch<{ intervention: InterventionRecord; auditLog: AuditLogEntry }>(
      '/api/interventions',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
    setInterventions((prev) => [res.intervention, ...prev]);
    if (res.auditLog) setAuditLogs((prev) => [res.auditLog, ...prev]);
  };

  const handleUpdateIntervention = async (
    id: string,
    payload: {
      status?: InterventionStatus;
      assignedOfficerRole?: string;
      deadline?: string;
      evidenceNote?: string;
      evidenceRef?: string;
    },
  ) => {
    const res = await apiFetch<{ intervention: InterventionRecord; auditLog: AuditLogEntry }>(
      `/api/interventions/${id}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    );
    setInterventions((prev) => prev.map((i) => (i.id === id ? res.intervention : i)));
    if (res.auditLog) setAuditLogs((prev) => [res.auditLog, ...prev]);
  };

  const handleAcknowledgeAlert = async (alertId: string) => {
    const res = await apiFetch<{ alert: TrendAlert; auditLog: AuditLogEntry }>(
      `/api/alerts/${alertId}/acknowledge`,
      { method: 'PATCH' },
    );
    setTrendAlerts((prev) => prev.map((a) => (a.id === alertId ? res.alert : a)));
    if (res.auditLog) setAuditLogs((prev) => [res.auditLog, ...prev]);
  };

  const handleLogExport = async (reportName: string, rowCount: number) => {
    const res = await apiFetch<{ auditLog: AuditLogEntry }>('/api/audit/export', {
      method: 'POST',
      body: JSON.stringify({ reportName, rowCount }),
    });
    if (res.auditLog) setAuditLogs((prev) => [res.auditLog, ...prev]);
  };

  const handleUpdateUserRole = async (userId: string, role: UserRole) => {
    const res = await apiFetch<{ user: DemoUserAccount; auditLog: AuditLogEntry }>(
      `/api/users/${userId}/role`,
      {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      },
    );
    setUsers((prev) => prev.map((u) => (u.id === userId ? res.user : u)));
    if (currentUser?.id === userId) {
      setCurrentUser(res.user);
    }
    if (res.auditLog) setAuditLogs((prev) => [res.auditLog, ...prev]);
  };

  const handleSelectClusterAndNavigate = (clusterId: string) => {
    setSelectedClusterId(clusterId);
    setActivePage('root-causes');
  };

  const handleSelectDistrictAndNavigate = (districtId: string) => {
    setSelectedDistrictId(districtId);
    setActivePage('districts');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-lg p-6 max-w-md w-full space-y-3">
          <div className="text-sm font-display font-bold text-[#0B2545]">
            Loading JanSoochna AI Workspace
          </div>
          <p className="text-xs text-slate-600">
            Initializing Madhya Pradesh grievance analytics, root-cause clusters, and demonstration governance session...
          </p>
          <div className="h-1.5 w-full bg-slate-100 rounded overflow-hidden">
            <div className="h-full w-1/2 bg-[#0B2545] rounded animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (loadError || !currentUser) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center p-6">
        <div className="bg-white border border-red-200 rounded-lg p-6 max-w-md w-full space-y-3">
          <h1 className="text-base font-display font-bold text-red-800">Workspace Initialization Error</h1>
          <p className="text-xs text-slate-700">{loadError || 'Unable to establish demonstration session.'}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#0B2545] hover:bg-[#163A6B] rounded-md"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  return (
    <LayoutShell
      activePage={activePage}
      onNavigate={setActivePage}
      currentUser={currentUser}
      users={users}
      onSwitchUser={handleSwitchUser}
      geminiConfigured={geminiConfigured}
      unacknowledgedAlertsCount={unacknowledgedAlertsCount}
      pendingRecommendationsCount={pendingRecommendationsCount}
    >
      <div key={activePage} className="animate-view-enter">
          {activePage === 'dashboard' && (
            <ExecutiveDashboardView
              kpis={kpis}
              monthlyTrends={monthlyTrends}
              departmentMetrics={departmentMetrics}
              districtMetrics={districtMetrics}
              rootCauses={rootCauses}
              trendAlerts={trendAlerts}
              onNavigate={setActivePage}
              onSelectCluster={handleSelectClusterAndNavigate}
              onSelectDistrict={handleSelectDistrictAndNavigate}
            />
          )}

          {activePage === 'analytics' && (
            <GrievanceAnalyticsView
              grievances={grievances}
              geminiConfigured={geminiConfigured}
              onAnalyzeGrievance={handleAnalyzeGrievance}
              onSubmitFeedback={handleSubmitFeedback}
              onOpenCluster={handleSelectClusterAndNavigate}
            />
          )}

          {activePage === 'root-causes' && (
            <RootCauseAnalysisView
              rootCauses={rootCauses}
              grievances={grievances}
              selectedClusterId={selectedClusterId}
              onSelectCluster={setSelectedClusterId}
              currentUser={currentUser}
              onVerifyCluster={handleVerifyCluster}
              onNavigateRecommendations={() => setActivePage('recommendations')}
            />
          )}

          {activePage === 'repeats' && (
            <RepeatDetectionView
              duplicatePairs={duplicatePairs}
              grievances={grievances}
              onReviewPair={handleReviewDuplicatePair}
            />
          )}

          {activePage === 'districts' && (
            <DistrictMapView
              grievances={grievances}
              rootCauses={rootCauses}
              selectedDistrictId={selectedDistrictId}
              onSelectDistrict={setSelectedDistrictId}
              onInspectCluster={handleSelectClusterAndNavigate}
            />
          )}

          {activePage === 'departments' && (
            <DepartmentPerformanceView
              metrics={departmentMetrics}
              onNavigate={setActivePage}
            />
          )}

          {activePage === 'recommendations' && (
            <PreventiveRecommendationsView
              recommendations={recommendations}
              currentUser={currentUser}
              onDecideRecommendation={handleDecideRecommendation}
              onNavigateInterventions={() => setActivePage('interventions')}
            />
          )}

          {activePage === 'interventions' && (
            <InterventionTrackingView
              interventions={interventions}
              currentUser={currentUser}
              onCreateIntervention={handleCreateIntervention}
              onUpdateIntervention={handleUpdateIntervention}
            />
          )}

          {activePage === 'reports' && (
            <ReportsExportView
              monthlyTrends={monthlyTrends}
              departmentMetrics={departmentMetrics}
              districtMetrics={districtMetrics}
              grievances={grievances}
              rootCauses={rootCauses}
              interventions={interventions}
              trendAlerts={trendAlerts}
              onAcknowledgeAlert={handleAcknowledgeAlert}
              onLogExport={handleLogExport}
              onInspectCluster={handleSelectClusterAndNavigate}
            />
          )}

          {activePage === 'settings' && (
            <SettingsAccessView
              currentUser={currentUser}
              users={users}
              feedbackLog={feedbackLog}
              auditLogs={auditLogs}
              geminiConfigured={geminiConfigured}
              onSwitchUser={handleSwitchUser}
              onUpdateUserRole={handleUpdateUserRole}
            />
          )}
      </div>
    </LayoutShell>
  );
}
