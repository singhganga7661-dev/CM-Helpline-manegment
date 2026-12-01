export type PageId =
  | 'dashboard'
  | 'analytics'
  | 'root-causes'
  | 'repeats'
  | 'districts'
  | 'departments'
  | 'recommendations'
  | 'interventions'
  | 'reports'
  | 'settings';

export type UserRole =
  | 'Government Department Administrator'
  | 'District-Level Officer'
  | 'Departmental Grievance Officer'
  | 'Data Analyst'
  | 'System Administrator';

export type GrievanceStatus = 'Pending' | 'In Progress' | 'Resolved' | 'Reopened';

export type LanguageCode = 'hi' | 'en' | 'hi-en';

export type DepartmentCode =
  | 'PHE'
  | 'ENERGY'
  | 'SOCIAL_JUSTICE'
  | 'REVENUE'
  | 'PWD'
  | 'FOOD_CIVIL';

export interface DepartmentInfo {
  code: DepartmentCode;
  name: string;
  shortName: string;
  serviceCategories: string[];
  avgResolutionTargetDays: number;
}

export interface DistrictInfo {
  id: string;
  name: string;
  division: string;
  lat: number;
  lng: number;
  populationBand: string;
  syntheticNote: string;
}

export interface GrievanceRecord {
  id: string; // Anonymized synthetic ID e.g., MP-DEMO-2026-0101
  receivedDate: string; // ISO YYYY-MM-DD
  resolvedDate?: string;
  districtId: string;
  districtName: string;
  localityCluster: string; // Aggregated block/ward cluster only — zero PII
  departmentCode: DepartmentCode;
  departmentName: string;
  serviceCategory: string;
  language: LanguageCode;
  summaryText: string; // Synthetic complaint text (Hindi or English)
  englishTranslation?: string;
  status: GrievanceStatus;
  isRepeat: boolean;
  reopenCount: number;
  repeatGroupId?: string;
  rootCauseClusterId?: string;
  resolutionDays?: number;
  channel: 'Synthetic Portal Sample' | 'Synthetic Helpline Sample' | 'Synthetic Field Desk Sample';
}

export type RootCauseVerificationStatus =
  | 'Hypothesis — Pending Officer Review'
  | 'Verified by Officer'
  | 'Rejected — Alternate Cause Logged';

export interface TimelinePoint {
  period: string;
  complaints: number;
}

export interface RootCauseCluster {
  id: string;
  title: string;
  departmentCode: DepartmentCode;
  departmentName: string;
  serviceCategory: string;
  districtId: string;
  districtName: string;
  localityCluster: string;
  relatedComplaintCount: number;
  relatedGrievanceIds: string[];
  repeatFrequencyLabel: string;
  similarityScore: number; // 0 to 1
  timeline: TimelinePoint[];
  potentialRootCause: string; // Always framed as hypothesis until verified
  supportingEvidence: string[];
  recommendedInvestigation: string[];
  confidenceScore: number; // 0 to 100
  limitations: string;
  verificationStatus: RootCauseVerificationStatus;
  verifiedCauseNote?: string;
  verifiedByRole?: string;
  verifiedAt?: string;
  officerUsefulnessRating?: number; // 1-5
}

export type RecommendationPriority = 'High' | 'Medium' | 'Standard';

export type RecommendationDecisionStatus =
  | 'Pending Officer Review'
  | 'Approved for Tracking'
  | 'Rejected with Reason';

export interface PreventiveRecommendation {
  id: string;
  rootCauseClusterId: string;
  title: string;
  problemDescription: string;
  supportingEvidence: string[];
  suggestedInterventions: string[];
  responsibleDepartmentCode: DepartmentCode;
  responsibleDepartmentName: string;
  districtName: string;
  priority: RecommendationPriority;
  expectedOutcome: string;
  verificationMethod: string;
  status: RecommendationDecisionStatus;
  decisionReason?: string;
  decidedBy?: string;
  decidedAt?: string;
  linkedInterventionId?: string;
  usefulnessRating?: number;
}

export type InterventionStatus =
  | 'Pending Review'
  | 'Approved'
  | 'In Progress'
  | 'Completed'
  | 'Effectiveness Under Review';

export interface InterventionEvidenceEntry {
  id: string;
  recordedAt: string;
  recordedBy: string;
  note: string;
  referenceCode: string;
}

export interface InterventionRecord {
  id: string;
  recommendationId?: string;
  rootCauseClusterId?: string;
  title: string;
  departmentCode: DepartmentCode;
  departmentName: string;
  districtName: string;
  localityCluster: string;
  assignedOfficerRole: string; // Role/designation only, no real personal PII
  deadline: string; // YYYY-MM-DD
  status: InterventionStatus;
  actionPlan: string;
  expectedOutcome: string;
  verificationMethod: string;
  rejectionReason?: string;
  evidenceLog: InterventionEvidenceEntry[];
  baselineMonthlyComplaints: number;
  postInterventionComplaints: number;
  monitoringWindowDays: number;
  trendSeries: Array<{
    phase: string;
    complaints: number;
  }>;
  updatedAt: string;
}

export interface DuplicateReviewItem {
  pairId: string;
  grievanceAId: string;
  grievanceBId: string;
  similarityScore: number;
  sharedTokens: string[];
  districtName: string;
  localityCluster: string;
  departmentName: string;
  daysApart: number;
  reviewState: 'Needs Officer Review' | 'Confirmed Recurring Service Failure' | 'Marked Distinct Incidents';
  reviewedBy?: string;
  reviewNote?: string;
}

export interface TrendAlert {
  id: string;
  severity: 'High' | 'Elevated' | 'Watch';
  title: string;
  districtName: string;
  departmentName: string;
  percentChange: number;
  windowLabel: string;
  summary: string;
  linkedClusterId?: string;
  acknowledged: boolean;
  detectedDate: string;
}

export interface OfficerFeedbackRecord {
  id: string;
  createdAt: string;
  officerRole: UserRole;
  targetType: 'grievance_analysis' | 'root_cause' | 'recommendation';
  targetId: string;
  action: string;
  correctedCategory?: string;
  correctedDepartment?: string;
  verifiedCause?: string;
  usefulnessRating?: number;
  comments: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorRole: UserRole;
  actorLabel: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
}

export interface DemoUserAccount {
  id: string;
  designation: string;
  departmentScope: string;
  districtScope: string;
  role: UserRole;
  permissions: {
    canAnalyze: boolean;
    canVerifyRootCause: boolean;
    canApproveRecommendation: boolean;
    canManageInterventions: boolean;
    canManageUsers: boolean;
    canExportReports: boolean;
  };
  active: boolean;
}

export interface RecurringPatternSignal {
  isRecurring: boolean;
  patternType:
    | 'Recurring Service Disruption'
    | 'Emerging Cluster Signal'
    | 'Cyclical Bottleneck'
    | 'Isolated Incident';
  temporalIndicators: string[];
  recurrenceReasoning: string;
}

export interface ConfidenceBreakdown {
  classification: number;
  patternDetection: number;
  rootCauseHypothesis: number;
}

export interface GrievanceAnalysisResult {
  engineMode: 'live-gemini' | 'local-nlp-demo';
  sourceKind: 'LIVE_AI' | 'SIMULATED_LOCAL_NLP';
  corpusSource: 'SYNTHETIC_DEMO_CORPUS';
  modelLabel: string;
  analyzedAt: string;
  latencyMs: number;
  submittedText: string;
  detectedLanguage: 'Hindi' | 'English' | 'Mixed (Hindi & English)';
  englishTranslation?: string;
  category: string;
  possibleDepartmentCode: DepartmentCode;
  possibleDepartment: string;
  serviceTaxonomy: string;
  issueSummary: string;
  patternAssessment: string;
  recurringPattern: RecurringPatternSignal;
  potentialRootCauseHypothesis: string;
  hypothesisDisclaimer: string;
  evidencePoints: string[];
  confidenceScore: number;
  confidenceBreakdown: ConfidenceBreakdown;
  confidenceRationale: string;
  limitations: string;
  recommendedInvestigation: string[];
  matchedKeywords: string[];
  similarGrievances: Array<{
    id: string;
    districtName: string;
    localityCluster: string;
    receivedDate: string;
    summaryText: string;
    similarityScore: number;
    status: GrievanceStatus;
  }>;
  relatedRootCauseClusterId?: string;
}
