import 'dotenv/config';
import crypto from 'node:crypto';
import express, { NextFunction, Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_FEEDBACK,
  INITIAL_GRIEVANCES,
  INITIAL_INTERVENTIONS,
  INITIAL_RECOMMENDATIONS,
  INITIAL_ROOT_CAUSES,
  INITIAL_USERS,
  DEPARTMENTS,
} from './src/data/demoDataset';
import {
  AuditLogEntry,
  DemoUserAccount,
  DepartmentCode,
  DuplicateReviewItem,
  GrievanceAnalysisResult,
  InterventionRecord,
  InterventionStatus,
  OfficerFeedbackRecord,
  PreventiveRecommendation,
  RootCauseCluster,
  TrendAlert,
  UserRole,
} from './src/types/grievance';
import {
  detectDuplicateCandidates,
  detectLanguage,
  findSimilarGrievances,
  runLocalNlpAnalysis,
} from './src/lib/nlpPipeline';
import { generateTrendAlerts } from './src/lib/analyticsEngine';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Server-side in-memory demonstration state store
const grievances = [...INITIAL_GRIEVANCES];
const rootCauses: RootCauseCluster[] = structuredClone(INITIAL_ROOT_CAUSES);
const recommendations: PreventiveRecommendation[] = structuredClone(INITIAL_RECOMMENDATIONS);
const interventions: InterventionRecord[] = structuredClone(INITIAL_INTERVENTIONS);
const users: DemoUserAccount[] = structuredClone(INITIAL_USERS);
const feedbackLog: OfficerFeedbackRecord[] = structuredClone(INITIAL_FEEDBACK);
const auditLogs: AuditLogEntry[] = structuredClone(INITIAL_AUDIT_LOGS);
const duplicatePairs: DuplicateReviewItem[] = detectDuplicateCandidates(grievances);
const trendAlerts: TrendAlert[] = generateTrendAlerts(grievances, rootCauses);

// Server-side session token store (tokens live in browser React memory only, sent via Authorization: Bearer)
interface ActiveSession {
  token: string;
  userId: string;
  createdAt: number;
}
const activeSessions = new Map<string, ActiveSession>();

function getPermissionsForRole(role: UserRole): DemoUserAccount['permissions'] {
  switch (role) {
    case 'System Administrator':
      return {
        canAnalyze: true,
        canVerifyRootCause: true,
        canApproveRecommendation: true,
        canManageInterventions: true,
        canManageUsers: true,
        canExportReports: true,
      };
    case 'Government Department Administrator':
      return {
        canAnalyze: true,
        canVerifyRootCause: true,
        canApproveRecommendation: true,
        canManageInterventions: true,
        canManageUsers: false,
        canExportReports: true,
      };
    case 'District-Level Officer':
      return {
        canAnalyze: true,
        canVerifyRootCause: true,
        canApproveRecommendation: true,
        canManageInterventions: true,
        canManageUsers: false,
        canExportReports: true,
      };
    case 'Departmental Grievance Officer':
      return {
        canAnalyze: true,
        canVerifyRootCause: true,
        canApproveRecommendation: false,
        canManageInterventions: true,
        canManageUsers: false,
        canExportReports: true,
      };
    case 'Data Analyst':
    default:
      return {
        canAnalyze: true,
        canVerifyRootCause: false,
        canApproveRecommendation: false,
        canManageInterventions: false,
        canManageUsers: false,
        canExportReports: true,
      };
  }
}

function nowTimestamp(): string {
  const d = new Date();
  return d.toISOString().replace('T', ' ').slice(0, 19);
}

function appendAudit(
  actor: DemoUserAccount,
  action: string,
  entityType: string,
  entityId: string,
  details: string,
): AuditLogEntry {
  const entry: AuditLogEntry = {
    id: `AUD-${1000 + auditLogs.length + 1}`,
    timestamp: nowTimestamp(),
    actorRole: actor.role,
    actorLabel: actor.designation,
    action,
    entityType,
    entityId,
    details,
  };
  auditLogs.unshift(entry);
  return entry;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface AuthenticatedRequest extends Request {
  currentUser?: DemoUserAccount;
}

function requireSession(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.header('authorization') ?? '';
  const match = authHeader.match(/^Bearer\s+([A-Za-z0-9._-]+)$/);
  if (!match) {
    res.status(401).json({ error: 'Active officer session required. Please select a demonstration role.' });
    return;
  }
  const session = activeSessions.get(match[1]);
  if (!session) {
    res.status(401).json({ error: 'Session expired or invalid. Please re-select a demonstration role.' });
    return;
  }
  const user = users.find((u) => u.id === session.userId && u.active);
  if (!user) {
    res.status(403).json({ error: 'Officer profile is inactive or unavailable.' });
    return;
  }
  req.currentUser = user;
  next();
}

const VALID_INTERVENTION_STATUSES: InterventionStatus[] = [
  'Pending Review',
  'Approved',
  'In Progress',
  'Completed',
  'Effectiveness Under Review',
];

const VALID_ROLES: UserRole[] = [
  'Government Department Administrator',
  'District-Level Officer',
  'Departmental Grievance Officer',
  'Data Analyst',
  'System Administrator',
];

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  // Create or switch demonstration RBAC session (returns opaque Bearer token held in memory)
  app.post('/api/auth/session', (req: Request, res: Response) => {
    const requestedUserId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : 'USR-01';
    const user = users.find((u) => u.id === requestedUserId && u.active);
    if (!user) {
      res.status(404).json({ error: 'Requested officer persona not found or inactive.' });
      return;
    }
    const token = crypto.randomBytes(24).toString('base64url');
    activeSessions.set(token, {
      token,
      userId: user.id,
      createdAt: Date.now(),
    });
    appendAudit(user, 'SESSION_STARTED', 'OfficerSession', user.id, `Active demonstration workspace role set to ${user.role}.`);
    res.json({
      token,
      user,
      auditLog: auditLogs[0],
    });
  });

  // Bootstrap full demonstration workspace state
  app.get('/api/bootstrap', (_req: Request, res: Response) => {
    const geminiConfigured = Boolean(getGeminiClient());
    res.json({
      geminiConfigured,
      grievances,
      rootCauses,
      recommendations,
      interventions,
      duplicatePairs,
      trendAlerts,
      users,
      feedbackLog,
      auditLogs,
    });
  });

  // FEATURE 2: Multilingual Hindi & English AI Grievance Analysis (Live Gemini API + optional explicit local NLP demo mode)
  app.post('/api/analyze-grievance', requireSession, async (req: AuthenticatedRequest, res: Response) => {
    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const districtHint = typeof req.body?.districtHint === 'string' ? req.body.districtHint.trim().slice(0, 60) : '';
    const requestedMode = req.body?.mode === 'local-nlp-demo' ? 'local-nlp-demo' : 'live-gemini';

    if (rawText.length < 10) {
      res.status(400).json({ error: 'Please enter a grievance description of at least 10 characters (Hindi or English).' });
      return;
    }
    if (rawText.length > 2000) {
      res.status(400).json({ error: 'Grievance description must be 2000 characters or fewer.' });
      return;
    }

    const actor = req.currentUser!;

    // Explicit offline rule-based NLP demonstration mode (never silently masquerades as live Gemini)
    if (requestedMode === 'local-nlp-demo') {
      const localResult = runLocalNlpAnalysis(rawText, grievances, rootCauses, districtHint || undefined);
      appendAudit(
        actor,
        'GRIEVANCE_ANALYZED_LOCAL_NLP',
        'GrievanceAnalysis',
        localResult.possibleDepartmentCode,
        `Ran offline modular NLP demonstration pipeline (${localResult.detectedLanguage}) → ${localResult.category} (${localResult.confidenceScore}% confidence).`,
      );
      res.json({ result: localResult, auditLog: auditLogs[0] });
      return;
    }

    // Live server-side Gemini API call
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'GEMINI_KEY_MISSING',
        error:
          'Live Gemini API key is not configured on this server. Configure GEMINI_API_KEY in Settings > Secrets, or explicitly select "Offline Local NLP Demo Pipeline" to test the rule-based fallback.',
      });
      return;
    }

    const similarGrievances = findSimilarGrievances(rawText, grievances, 4);
    const detectedLanguage = detectLanguage(rawText);
    const startedAt = Date.now();

    const departmentCatalog = DEPARTMENTS.map(
      (d) => `${d.code}: ${d.name} (Services: ${d.serviceCategories.join(', ')})`,
    ).join('\n');

    const similarContext =
      similarGrievances.length > 0
        ? similarGrievances
            .map(
              (s) =>
                `- ${s.id} (${s.districtName}, ${s.localityCluster}, ${s.receivedDate}, ${s.status}, ${s.similarityScore}% text similarity): ${s.summaryText}`,
            )
            .join('\n')
        : 'No closely matching historical records found in current synthetic corpus.';

    try {
      const requestParams = {
        model: 'gemini-4-hydrogen',
        contents: [
          `Analyze the following public grievance submitted for Madhya Pradesh (compared against a synthetic demonstration corpus).`,
          districtHint ? `District Context: ${districtHint}` : '',
          `Grievance Description:\n"""${rawText}"""`,
          `Standardized Department Taxonomy:\n${departmentCatalog}`,
          `Related Historical Demonstration Records (Synthetic Corpus):\n${similarContext}`,
        ]
          .filter(Boolean)
          .join('\n\n'),
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You are JanSoochna AI, an objective civic-tech grievance analytics engine for Madhya Pradesh public service delivery. Analyze Hindi, English, or Hinglish complaints accurately. Rules: (1) Always frame potential root causes strictly as explainable hypotheses requiring human officer verification, never as established facts. (2) Never blame or score individual citizens or government officers. (3) Provide honest, calibrated confidence scores between 45 and 92 across classification, pattern detection, and root-cause hypothesis. (4) Cite direct textual evidence from the submitted complaint and related demonstration records. (5) If input is Hindi or Hinglish, provide a clear English translation; if already English, return an empty string for englishTranslation.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              englishTranslation: {
                type: Type.STRING,
                description: 'Faithful English translation if the input is in Hindi or Hinglish; empty string if input is already English.',
              },
              category: {
                type: Type.STRING,
                description: 'Standardized grievance category e.g. Water Supply, Electricity Supply, Pension Distribution.',
              },
              possibleDepartmentCode: {
                type: Type.STRING,
                description: 'One of: PHE, ENERGY, SOCIAL_JUSTICE, REVENUE, PWD, FOOD_CIVIL',
              },
              serviceTaxonomy: {
                type: Type.STRING,
                description: 'Hierarchical department -> service -> sub-issue path.',
              },
              issueSummary: {
                type: Type.STRING,
                description: 'Clear 1-2 sentence explainable English summary of the service delivery issue.',
              },
              patternAssessment: {
                type: Type.STRING,
                description: 'Explainable assessment of whether this reflects an isolated issue or recurring systemic disruption.',
              },
              isRecurring: {
                type: Type.BOOLEAN,
                description: 'True if the complaint indicates repeated, prolonged, or cyclical failure.',
              },
              patternType: {
                type: Type.STRING,
                description: 'One of: Recurring Service Disruption, Cyclical Bottleneck, Emerging Cluster Signal, Isolated Incident',
              },
              temporalIndicators: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Specific time, frequency, or repeat cues extracted from the complaint text.',
              },
              recurrenceReasoning: {
                type: Type.STRING,
                description: 'Brief explanation linking complaint wording and similar historical records to the pattern type.',
              },
              potentialRootCauseHypothesis: {
                type: Type.STRING,
                description: 'Explainable hypothesis framed cautiously (e.g., "Possible pipeline leakage or uncalibrated supply schedule").',
              },
              evidencePoints: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3 to 4 concrete evidence statements quoting or citing indicators from the grievance and matched historical records.',
              },
              classificationConfidence: {
                type: Type.INTEGER,
                description: 'Calibrated integer 45-94 for department/category classification.',
              },
              patternConfidence: {
                type: Type.INTEGER,
                description: 'Calibrated integer 45-92 for recurring pattern assessment.',
              },
              rootCauseConfidence: {
                type: Type.INTEGER,
                description: 'Calibrated integer 40-88 for suspected root cause hypothesis (typically lower than classification since field check is needed).',
              },
              confidenceRationale: {
                type: Type.STRING,
                description: 'Why these confidence levels were assigned based on text clarity and historical match evidence.',
              },
              limitations: {
                type: Type.STRING,
                description: 'What cannot be confirmed from complaint text alone and requires field inspection or departmental logs.',
              },
              recommendedInvestigation: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3 to 4 practical verification steps for departmental officers.',
              },
              matchedKeywords: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Key Hindi/English indicators extracted from the complaint.',
              },
            },
            required: [
              'englishTranslation',
              'category',
              'possibleDepartmentCode',
              'serviceTaxonomy',
              'issueSummary',
              'patternAssessment',
              'isRecurring',
              'patternType',
              'temporalIndicators',
              'recurrenceReasoning',
              'potentialRootCauseHypothesis',
              'evidencePoints',
              'classificationConfidence',
              'patternConfidence',
              'rootCauseConfidence',
              'confidenceRationale',
              'limitations',
              'recommendedInvestigation',
              'matchedKeywords',
            ],
          },
        },
      };

      let response;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          response = await ai.models.generateContent(requestParams);
          break;
        } catch (attemptErr) {
          const msg = attemptErr instanceof Error ? attemptErr.message : '';
          const isTransient = msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('overloaded');
          if (!isTransient || attempt === 2) {
            throw attemptErr;
          }
          await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
        }
      }

      const rawJson = (response?.text ?? '').trim();
      const parsed = JSON.parse(rawJson);

      const validDeptCodes: DepartmentCode[] = ['PHE', 'ENERGY', 'SOCIAL_JUSTICE', 'REVENUE', 'PWD', 'FOOD_CIVIL'];
      const deptCode: DepartmentCode = validDeptCodes.includes(parsed.possibleDepartmentCode)
        ? parsed.possibleDepartmentCode
        : 'PHE';
      const deptInfo = DEPARTMENTS.find((d) => d.code === deptCode) ?? DEPARTMENTS[0];

      const validPatternTypes: Array<GrievanceAnalysisResult['recurringPattern']['patternType']> = [
        'Recurring Service Disruption',
        'Cyclical Bottleneck',
        'Emerging Cluster Signal',
        'Isolated Incident',
      ];
      const patternType = validPatternTypes.includes(parsed.patternType)
        ? parsed.patternType
        : parsed.isRecurring
        ? 'Recurring Service Disruption'
        : 'Isolated Incident';

      const classificationConf = Math.max(40, Math.min(94, Number(parsed.classificationConfidence) || 82));
      const patternConf = Math.max(40, Math.min(92, Number(parsed.patternConfidence) || 78));
      const rootCauseConf = Math.max(38, Math.min(88, Number(parsed.rootCauseConfidence) || 72));
      const overallConfidence = Math.round((classificationConf + patternConf + rootCauseConf) / 3);

      const relatedCluster =
        rootCauses.find(
          (c) =>
            c.departmentCode === deptCode &&
            (!districtHint || c.districtName.toLowerCase() === districtHint.toLowerCase()),
        ) ?? rootCauses.find((c) => c.departmentCode === deptCode);

      const cleanTranslation =
        typeof parsed.englishTranslation === 'string' && parsed.englishTranslation.trim().length > 0
          ? parsed.englishTranslation.trim()
          : undefined;

      const result: GrievanceAnalysisResult = {
        engineMode: 'live-gemini',
        sourceKind: 'LIVE_AI',
        corpusSource: 'SYNTHETIC_DEMO_CORPUS',
        modelLabel: 'Live Gemini API (gemini-4-hydrogen) via Secure Server Route',
        analyzedAt: new Date().toISOString(),
        latencyMs: Math.max(1, Date.now() - startedAt),
        submittedText: rawText,
        detectedLanguage,
        englishTranslation: detectedLanguage !== 'English' ? cleanTranslation : undefined,
        category: String(parsed.category || 'Public Service Issue'),
        possibleDepartmentCode: deptCode,
        possibleDepartment: deptInfo.name,
        serviceTaxonomy: String(parsed.serviceTaxonomy || `${deptInfo.name} → General Service`),
        issueSummary: String(parsed.issueSummary || ''),
        patternAssessment: String(parsed.patternAssessment || ''),
        recurringPattern: {
          isRecurring: Boolean(parsed.isRecurring),
          patternType,
          temporalIndicators: Array.isArray(parsed.temporalIndicators) && parsed.temporalIndicators.length > 0
            ? parsed.temporalIndicators.map(String).slice(0, 5)
            : ['Assessed from complaint context'],
          recurrenceReasoning: String(parsed.recurrenceReasoning || parsed.patternAssessment || ''),
        },
        potentialRootCauseHypothesis: String(parsed.potentialRootCauseHypothesis || ''),
        hypothesisDisclaimer:
          'Hypothesis only: Synthesized live by Gemini AI from submitted text and historical similarity. Must be verified against field inspection and maintenance records by an authorised officer.',
        evidencePoints: Array.isArray(parsed.evidencePoints) && parsed.evidencePoints.length > 0
          ? parsed.evidencePoints.map(String).slice(0, 5)
          : ['Extracted from submitted grievance description and synthetic historical similarity check.'],
        confidenceScore: overallConfidence,
        confidenceBreakdown: {
          classification: classificationConf,
          patternDetection: patternConf,
          rootCauseHypothesis: rootCauseConf,
        },
        confidenceRationale: String(parsed.confidenceRationale || ''),
        limitations: String(parsed.limitations || 'Requires physical and departmental record verification.'),
        recommendedInvestigation: Array.isArray(parsed.recommendedInvestigation)
          ? parsed.recommendedInvestigation.map(String).slice(0, 5)
          : [],
        matchedKeywords: Array.isArray(parsed.matchedKeywords) ? parsed.matchedKeywords.map(String).slice(0, 6) : [],
        similarGrievances,
        relatedRootCauseClusterId: relatedCluster?.id,
      };

      appendAudit(
        actor,
        'GRIEVANCE_ANALYZED_GEMINI',
        'GrievanceAnalysis',
        result.possibleDepartmentCode,
        `Live Gemini analysis (${result.detectedLanguage}, ${result.latencyMs}ms) → ${result.category} (${result.confidenceScore}% confidence).`,
      );

      res.json({ result, auditLog: auditLogs[0] });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unexpected Gemini API error.';
      res.status(502).json({
        code: 'GEMINI_UPSTREAM_ERROR',
        error: `Live Gemini API request failed: ${message}. You can retry or explicitly run the Offline Local NLP Demo Pipeline.`,
      });
    }
  });

  // FEATURE 3 & 9: Officer verifies or rejects a root-cause hypothesis
  app.post('/api/root-causes/:id/verify', requireSession, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.currentUser!;
    if (!actor.permissions.canVerifyRootCause) {
      res.status(403).json({ error: `Role "${actor.role}" has read-only analytics access and cannot verify root causes.` });
      return;
    }

    const cluster = rootCauses.find((c) => c.id === req.params.id);
    if (!cluster) {
      res.status(404).json({ error: 'Root-cause cluster not found.' });
      return;
    }

    const decision = req.body?.decision === 'reject' ? 'reject' : 'verify';
    const verifiedCauseNote = typeof req.body?.verifiedCauseNote === 'string' ? req.body.verifiedCauseNote.trim().slice(0, 500) : '';
    const rating = typeof req.body?.rating === 'number' ? Math.max(1, Math.min(5, Math.round(req.body.rating))) : undefined;

    if (!verifiedCauseNote || verifiedCauseNote.length < 5) {
      res.status(400).json({ error: 'Please record a brief officer verification note or alternate cause (min 5 characters).' });
      return;
    }

    cluster.verificationStatus =
      decision === 'verify' ? 'Verified by Officer' : 'Rejected — Alternate Cause Logged';
    cluster.verifiedCauseNote = verifiedCauseNote;
    cluster.verifiedByRole = actor.designation;
    cluster.verifiedAt = new Date().toISOString().slice(0, 10);
    if (rating) cluster.officerUsefulnessRating = rating;

    const fb: OfficerFeedbackRecord = {
      id: `FB-${String(feedbackLog.length + 1).padStart(3, '0')}`,
      createdAt: nowTimestamp().slice(0, 16),
      officerRole: actor.role,
      targetType: 'root_cause',
      targetId: cluster.id,
      action: decision === 'verify' ? 'Confirmed Root Cause Hypothesis' : 'Rejected Hypothesis & Logged Alternate Cause',
      verifiedCause: verifiedCauseNote,
      usefulnessRating: rating,
      comments: verifiedCauseNote,
    };
    feedbackLog.unshift(fb);

    const audit = appendAudit(
      actor,
      decision === 'verify' ? 'ROOT_CAUSE_VERIFIED' : 'ROOT_CAUSE_REJECTED',
      'RootCauseCluster',
      cluster.id,
      `${cluster.verificationStatus}: ${verifiedCauseNote}`,
    );

    res.json({ cluster, feedback: fb, auditLog: audit });
  });

  // FEATURE 6 & 7: Approve or Reject a Preventive Recommendation (creates Intervention on approval)
  app.post('/api/recommendations/:id/decision', requireSession, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.currentUser!;
    if (!actor.permissions.canApproveRecommendation) {
      res.status(403).json({
        error: `Role "${actor.role}" is not authorised to approve or reject preventive recommendations.`,
      });
      return;
    }

    const rec = recommendations.find((r) => r.id === req.params.id);
    if (!rec) {
      res.status(404).json({ error: 'Preventive recommendation not found.' });
      return;
    }

    const decision = req.body?.decision === 'reject' ? 'reject' : 'approve';
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 400) : '';
    const assignedOfficerRole =
      typeof req.body?.assignedOfficerRole === 'string' && req.body.assignedOfficerRole.trim().length > 2
        ? req.body.assignedOfficerRole.trim().slice(0, 120)
        : `Nodal Executive Officer — ${rec.responsibleDepartmentName} (${rec.districtName})`;
    const deadline =
      typeof req.body?.deadline === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.deadline)
        ? req.body.deadline
        : '2026-12-30';
    const rating = typeof req.body?.rating === 'number' ? Math.max(1, Math.min(5, Math.round(req.body.rating))) : undefined;

    if (decision === 'reject' && reason.length < 5) {
      res.status(400).json({ error: 'A clear reason is required when rejecting a recommendation (min 5 characters).' });
      return;
    }

    rec.status = decision === 'approve' ? 'Approved for Tracking' : 'Rejected with Reason';
    rec.decisionReason = reason || (decision === 'approve' ? 'Approved by authorised officer for 30-day preventive tracking.' : '');
    rec.decidedBy = actor.role;
    rec.decidedAt = new Date().toISOString().slice(0, 10);
    if (rating) rec.usefulnessRating = rating;

    let createdIntervention: InterventionRecord | undefined;
    if (decision === 'approve' && !rec.linkedInterventionId) {
      const cluster = rootCauses.find((c) => c.id === rec.rootCauseClusterId);
      const newId = `INT-${String(interventions.length + 1).padStart(3, '0')}`;
      createdIntervention = {
        id: newId,
        recommendationId: rec.id,
        rootCauseClusterId: rec.rootCauseClusterId,
        title: rec.title,
        departmentCode: rec.responsibleDepartmentCode,
        departmentName: rec.responsibleDepartmentName,
        districtName: rec.districtName,
        localityCluster: cluster?.localityCluster ?? `${rec.districtName} Priority Cluster`,
        assignedOfficerRole,
        deadline,
        status: 'Approved',
        actionPlan: rec.suggestedInterventions.join(' '),
        expectedOutcome: rec.expectedOutcome,
        verificationMethod: rec.verificationMethod,
        evidenceLog: [
          {
            id: `EV-${Date.now().toString().slice(-4)}`,
            recordedAt: new Date().toISOString().slice(0, 10),
            recordedBy: actor.designation,
            note: `Approved from ${rec.id}. ${rec.decisionReason}`,
            referenceCode: `APR-${newId}`,
          },
        ],
        baselineMonthlyComplaints: cluster?.relatedComplaintCount ?? 4,
        postInterventionComplaints: Math.max(1, Math.round((cluster?.relatedComplaintCount ?? 4) * 0.4)),
        monitoringWindowDays: 30,
        trendSeries: [
          { phase: 'Pre-60d', complaints: Math.max(2, (cluster?.relatedComplaintCount ?? 4) - 1) },
          { phase: 'Pre-30d', complaints: cluster?.relatedComplaintCount ?? 4 },
          { phase: 'Action Wk', complaints: Math.max(1, Math.round((cluster?.relatedComplaintCount ?? 4) * 0.6)) },
          { phase: 'Post-15d', complaints: Math.max(1, Math.round((cluster?.relatedComplaintCount ?? 4) * 0.4)) },
          { phase: 'Post-30d', complaints: Math.max(0, Math.round((cluster?.relatedComplaintCount ?? 4) * 0.25)) },
        ],
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      interventions.unshift(createdIntervention);
      rec.linkedInterventionId = newId;
    }

    const fb: OfficerFeedbackRecord = {
      id: `FB-${String(feedbackLog.length + 1).padStart(3, '0')}`,
      createdAt: nowTimestamp().slice(0, 16),
      officerRole: actor.role,
      targetType: 'recommendation',
      targetId: rec.id,
      action: decision === 'approve' ? 'Approved Preventive Recommendation' : 'Rejected Preventive Recommendation',
      usefulnessRating: rating,
      comments: rec.decisionReason || 'Decision recorded.',
    };
    feedbackLog.unshift(fb);

    const audit = appendAudit(
      actor,
      decision === 'approve' ? 'RECOMMENDATION_APPROVED' : 'RECOMMENDATION_REJECTED',
      'PreventiveRecommendation',
      rec.id,
      decision === 'approve'
        ? `Approved ${rec.id} and assigned to ${assignedOfficerRole} (Intervention ${rec.linkedInterventionId}).`
        : `Rejected ${rec.id}: ${reason}`,
    );

    res.json({ recommendation: rec, intervention: createdIntervention, feedback: fb, auditLog: audit });
  });

  // FEATURE 7: Create new intervention directly
  app.post('/api/interventions', requireSession, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.currentUser!;
    if (!actor.permissions.canManageInterventions) {
      res.status(403).json({ error: `Role "${actor.role}" cannot create or modify interventions.` });
      return;
    }

    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 180) : '';
    const deptCode = req.body?.departmentCode as DepartmentCode;
    const districtName = typeof req.body?.districtName === 'string' ? req.body.districtName.trim().slice(0, 60) : '';
    const localityCluster = typeof req.body?.localityCluster === 'string' ? req.body.localityCluster.trim().slice(0, 120) : '';
    const assignedOfficerRole = typeof req.body?.assignedOfficerRole === 'string' ? req.body.assignedOfficerRole.trim().slice(0, 120) : '';
    const deadline = typeof req.body?.deadline === 'string' ? req.body.deadline.trim() : '';
    const actionPlan = typeof req.body?.actionPlan === 'string' ? req.body.actionPlan.trim().slice(0, 600) : '';

    const dept = DEPARTMENTS.find((d) => d.code === deptCode);
    if (!title || !dept || !districtName || !assignedOfficerRole || !/^\d{4}-\d{2}-\d{2}$/.test(deadline) || !actionPlan) {
      res.status(400).json({ error: 'All required intervention fields (title, department, district, assigned officer role, valid deadline, action plan) must be filled.' });
      return;
    }

    const newIntervention: InterventionRecord = {
      id: `INT-${String(interventions.length + 1).padStart(3, '0')}`,
      title,
      departmentCode: dept.code,
      departmentName: dept.name,
      districtName,
      localityCluster: localityCluster || `${districtName} Target Block`,
      assignedOfficerRole,
      deadline,
      status: 'Pending Review',
      actionPlan,
      expectedOutcome: 'Measurable decline in repeat grievances over 30-day post-action monitoring period.',
      verificationMethod: 'Field evidence log + 30-day repeat complaint volume review.',
      evidenceLog: [],
      baselineMonthlyComplaints: 4,
      postInterventionComplaints: 4,
      monitoringWindowDays: 30,
      trendSeries: [
        { phase: 'Pre-60d', complaints: 3 },
        { phase: 'Pre-30d', complaints: 4 },
        { phase: 'Action Wk', complaints: 3 },
        { phase: 'Post-15d', complaints: 2 },
        { phase: 'Post-30d', complaints: 1 },
      ],
      updatedAt: new Date().toISOString().slice(0, 10),
    };

    interventions.unshift(newIntervention);
    const audit = appendAudit(
      actor,
      'INTERVENTION_CREATED',
      'Intervention',
      newIntervention.id,
      `Created preventive intervention "${title}" assigned to ${assignedOfficerRole} (Due ${deadline}).`,
    );

    res.status(201).json({ intervention: newIntervention, auditLog: audit });
  });

  // FEATURE 7: Update intervention status, assignee, deadline, or append action evidence
  app.patch('/api/interventions/:id', requireSession, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.currentUser!;
    if (!actor.permissions.canManageInterventions) {
      res.status(403).json({ error: `Role "${actor.role}" cannot update tracked interventions.` });
      return;
    }

    const item = interventions.find((i) => i.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Intervention record not found.' });
      return;
    }

    const changes: string[] = [];

    if (typeof req.body?.status === 'string') {
      if (!VALID_INTERVENTION_STATUSES.includes(req.body.status as InterventionStatus)) {
        res.status(400).json({ error: 'Invalid intervention status.' });
        return;
      }
      if (item.status !== req.body.status) {
        changes.push(`Status: ${item.status} → ${req.body.status}`);
        item.status = req.body.status as InterventionStatus;
      }
    }

    if (typeof req.body?.assignedOfficerRole === 'string' && req.body.assignedOfficerRole.trim().length > 2) {
      const nextRole = req.body.assignedOfficerRole.trim().slice(0, 120);
      if (nextRole !== item.assignedOfficerRole) {
        changes.push(`Assignee updated to ${nextRole}`);
        item.assignedOfficerRole = nextRole;
      }
    }

    if (typeof req.body?.deadline === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.deadline)) {
      if (req.body.deadline !== item.deadline) {
        changes.push(`Deadline updated to ${req.body.deadline}`);
        item.deadline = req.body.deadline;
      }
    }

    if (typeof req.body?.evidenceNote === 'string' && req.body.evidenceNote.trim().length >= 5) {
      const refCode =
        typeof req.body?.evidenceRef === 'string' && req.body.evidenceRef.trim().length > 0
          ? req.body.evidenceRef.trim().slice(0, 48)
          : `EVD-${item.id}-${item.evidenceLog.length + 1}`;
      item.evidenceLog.unshift({
        id: `EV-${Date.now().toString().slice(-5)}`,
        recordedAt: new Date().toISOString().slice(0, 10),
        recordedBy: actor.designation,
        note: req.body.evidenceNote.trim().slice(0, 500),
        referenceCode: refCode,
      });
      changes.push(`Evidence recorded (${refCode})`);
    }

    if (changes.length === 0) {
      res.status(400).json({ error: 'No valid update fields or evidence note supplied.' });
      return;
    }

    item.updatedAt = new Date().toISOString().slice(0, 10);
    const audit = appendAudit(
      actor,
      'INTERVENTION_UPDATED',
      'Intervention',
      item.id,
      changes.join('; '),
    );

    res.json({ intervention: item, auditLog: audit });
  });

  // FEATURE 4: Manual officer review of near-duplicate / repeat pair (never auto-merged)
  app.post('/api/duplicates/:pairId/review', requireSession, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.currentUser!;
    const pair = duplicatePairs.find((p) => p.pairId === req.params.pairId);
    if (!pair) {
      res.status(404).json({ error: 'Duplicate review pair not found.' });
      return;
    }

    const decision =
      req.body?.decision === 'distinct'
        ? 'Marked Distinct Incidents'
        : 'Confirmed Recurring Service Failure';
    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 300) : '';

    pair.reviewState = decision;
    pair.reviewedBy = actor.designation;
    pair.reviewNote = note || (decision === 'Marked Distinct Incidents' ? 'Verified as separate incidents — kept unmerged.' : 'Linked as recurring localized service failure (original tickets preserved).');

    const audit = appendAudit(
      actor,
      'DUPLICATE_PAIR_REVIEWED',
      'DuplicateReview',
      pair.pairId,
      `${decision} for ${pair.grievanceAId} & ${pair.grievanceBId}.`,
    );

    res.json({ pair, auditLog: audit });
  });

  // FEATURE 9: General Officer Feedback Loop (category corrections & AI ratings)
  app.post('/api/feedback', requireSession, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.currentUser!;
    const targetType = req.body?.targetType;
    if (!['grievance_analysis', 'root_cause', 'recommendation'].includes(targetType)) {
      res.status(400).json({ error: 'Invalid feedback target type.' });
      return;
    }

    const comments = typeof req.body?.comments === 'string' ? req.body.comments.trim().slice(0, 500) : '';
    if (comments.length < 4) {
      res.status(400).json({ error: 'Please include brief officer feedback comments (at least 4 characters).' });
      return;
    }

    const record: OfficerFeedbackRecord = {
      id: `FB-${String(feedbackLog.length + 1).padStart(3, '0')}`,
      createdAt: nowTimestamp().slice(0, 16),
      officerRole: actor.role,
      targetType,
      targetId: typeof req.body?.targetId === 'string' ? req.body.targetId.slice(0, 60) : 'GENERAL',
      action: typeof req.body?.action === 'string' ? req.body.action.slice(0, 100) : 'Officer Taxonomy & AI Feedback',
      correctedCategory: typeof req.body?.correctedCategory === 'string' ? req.body.correctedCategory.trim().slice(0, 80) : undefined,
      correctedDepartment: typeof req.body?.correctedDepartment === 'string' ? req.body.correctedDepartment.trim().slice(0, 100) : undefined,
      verifiedCause: typeof req.body?.verifiedCause === 'string' ? req.body.verifiedCause.trim().slice(0, 300) : undefined,
      usefulnessRating:
        typeof req.body?.usefulnessRating === 'number'
          ? Math.max(1, Math.min(5, Math.round(req.body.usefulnessRating)))
          : undefined,
      comments,
    };

    feedbackLog.unshift(record);
    const audit = appendAudit(
      actor,
      'OFFICER_FEEDBACK_RECORDED',
      'OfficerFeedback',
      record.id,
      `${record.action} on ${record.targetId}${record.correctedCategory ? ` (Category corrected to ${record.correctedCategory})` : ''}.`,
    );

    res.status(201).json({ feedback: record, auditLog: audit });
  });

  // FEATURE 8: Acknowledge Trend Alert
  app.patch('/api/alerts/:id/acknowledge', requireSession, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.currentUser!;
    const alert = trendAlerts.find((a) => a.id === req.params.id);
    if (!alert) {
      res.status(404).json({ error: 'Trend alert not found.' });
      return;
    }
    alert.acknowledged = true;
    const audit = appendAudit(
      actor,
      'TREND_ALERT_ACKNOWLEDGED',
      'TrendAlert',
      alert.id,
      `Acknowledged trend alert: ${alert.title}.`,
    );
    res.json({ alert, auditLog: audit });
  });

  // FEATURE 10: System Administrator role management
  app.patch('/api/users/:id/role', requireSession, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.currentUser!;
    if (!actor.permissions.canManageUsers) {
      res.status(403).json({ error: 'Only System Administrator role can update user role assignments.' });
      return;
    }

    const target = users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Officer profile not found.' });
      return;
    }

    const nextRole = req.body?.role as UserRole;
    if (!VALID_ROLES.includes(nextRole)) {
      res.status(400).json({ error: 'Invalid role selected.' });
      return;
    }

    const prevRole = target.role;
    target.role = nextRole;
    target.permissions = getPermissionsForRole(nextRole);

    const audit = appendAudit(
      actor,
      'USER_ROLE_UPDATED',
      'DemoUserAccount',
      target.id,
      `Changed role for ${target.designation} from ${prevRole} to ${nextRole}.`,
    );

    res.json({ user: target, auditLog: audit });
  });

  // FEATURE 8: Log CSV Report Export to Audit Trail
  app.post('/api/audit/export', requireSession, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.currentUser!;
    const reportName = typeof req.body?.reportName === 'string' ? req.body.reportName.trim().slice(0, 120) : 'CSV Export';
    const rowCount = typeof req.body?.rowCount === 'number' ? Math.max(0, Math.round(req.body.rowCount)) : 0;

    const audit = appendAudit(
      actor,
      'REPORT_CSV_EXPORTED',
      'GovernanceReport',
      reportName,
      `Exported "${reportName}" (${rowCount} synthetic demonstration rows) as CSV.`,
    );
    res.json({ auditLog: audit });
  });

  // Mount Vite dev middleware or production static assets
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JanSoochna AI server listening on http://0.0.0.0:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start JanSoochna AI server:', err);
  process.exit(1);
});
