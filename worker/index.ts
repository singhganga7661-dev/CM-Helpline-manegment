
import { Hono } from 'hono';
import { GoogleGenAI } from '@google/genai';

import {
  INITIAL_USERS,
  INITIAL_AUDIT_LOGS,
  INITIAL_GRIEVANCES,
  INITIAL_ROOT_CAUSES,
  INITIAL_RECOMMENDATIONS,
  INITIAL_INTERVENTIONS,
  INITIAL_FEEDBACK,
} from '../src/data/demoDataset';

import { generateTrendAlerts } from '../src/lib/analyticsEngine';

import {
  detectDuplicateCandidates,
  detectLanguage,
  findSimilarGrievances,
  runLocalNlpAnalysis,
} from '../src/lib/nlpPipeline';

type Bindings = {
  GEMINI_API_KEY?: string;
};

const app = new Hono<{ Bindings: Bindings }>();

// Demo data
const users = structuredClone(INITIAL_USERS);
const auditLogs = structuredClone(INITIAL_AUDIT_LOGS);
const grievances = structuredClone(INITIAL_GRIEVANCES);
const rootCauses = structuredClone(INITIAL_ROOT_CAUSES);
const recommendations = structuredClone(INITIAL_RECOMMENDATIONS);
const interventions = structuredClone(INITIAL_INTERVENTIONS);
const feedbackLog = structuredClone(INITIAL_FEEDBACK);

const duplicatePairs = detectDuplicateCandidates(grievances);
const trendAlerts = generateTrendAlerts(grievances, rootCauses);

// In-memory sessions (demo only)
interface ActiveSession {
  token: string;
  userId: string;
  createdAt: number;
}

const activeSessions = new Map<string, ActiveSession>();

function nowTimestamp(): string {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function addAudit(
  actorRole: string,
  actorLabel: string,
  action: string,
  entityType: string,
  entityId: string,
  details: string,
) {
  const auditLog = {
    id: `AUD-${1000 + auditLogs.length + 1}`,
    timestamp: nowTimestamp(),
    actorRole,
    actorLabel,
    action,
    entityType,
    entityId,
    details,
  };

  auditLogs.unshift(auditLog);
  return auditLog;
}

// Health check
app.get('/api/health', (c) => {
  return c.json({
    success: true,
    message: 'JanSoochna AI Backend is running!',
  });
});

// Create officer session
app.post('/api/auth/session', async (c) => {
  const body = await c.req.json().catch(() => ({}));

  const requestedUserId =
    typeof body.userId === 'string' ? body.userId.trim() : 'USR-01';

  const user = users.find(
    (u) => u.id === requestedUserId && u.active,
  );

  if (!user) {
    return c.json(
      { error: 'Requested officer persona not found or inactive.' },
      404,
    );
  }

  const token = crypto.randomUUID() + crypto.randomUUID();

  activeSessions.set(token, {
    token,
    userId: user.id,
    createdAt: Date.now(),
  });

  const auditLog = addAudit(
    user.role,
    user.designation,
    'SESSION_STARTED',
    'OfficerSession',
    user.id,
    `Active demonstration workspace role set to ${user.role}.`,
  );

  return c.json({ token, user, auditLog });
});

// Dashboard bootstrap
app.get('/api/bootstrap', (c) => {
  return c.json({
    geminiConfigured: Boolean(c.env.GEMINI_API_KEY),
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

// Local NLP and Live Gemini grievance analysis

app.post('/api/analyze-grievance', async (c) => {
  const body = await c.req.json().catch(() => ({}));

  const rawText =
    typeof body.text === 'string' ? body.text.trim() : '';

  const districtHint =
    typeof body.districtHint === 'string'
      ? body.districtHint.trim().slice(0, 60)
      : '';

  const requestedMode =
    body.mode === 'local-nlp-demo'
      ? 'local-nlp-demo'
      : 'live-gemini';

  if (rawText.length < 10) {
    return c.json(
      { error: 'Grievance description must be at least 10 characters.' },
      400
    );
  }

  if (rawText.length > 2000) {
    return c.json(
      { error: 'Grievance description must be 2000 characters or fewer.' },
      400
    );
  }

  // Base analysis: used for local demo and as a fallback structure
  const baseResult = runLocalNlpAnalysis(
    rawText,
    grievances,
    rootCauses,
    districtHint || undefined
  );

  // LOCAL DEMO MODE
  if (requestedMode === 'local-nlp-demo') {
    const auditLog = {
      id: `AUD-${1000 + auditLogs.length + 1}`,
      timestamp: nowTimestamp(),
      actorRole: users[0].role,
      actorLabel: 'Local NLP Demo',
      action: 'GRIEVANCE_ANALYZED_LOCAL_NLP',
      entityType: 'GrievanceAnalysis',
      entityId: baseResult.possibleDepartmentCode,
      details: `Local NLP analysis completed: ${baseResult.category}.`,
    };

    auditLogs.unshift(auditLog);

    return c.json({
      result: {
        ...baseResult,
        engineMode: 'local-nlp-demo',
        sourceKind: 'SIMULATED_LOCAL_NLP',
        modelLabel: 'Local NLP Demo Pipeline',
      },
      auditLog,
    });
  }

  // LIVE GEMINI MODE
  const apiKey = c.env.GEMINI_API_KEY;

  if (!apiKey) {
    return c.json({
      code: 'GEMINI_KEY_MISSING',
      error: 'GEMINI_API_KEY is not configured in Cloudflare Worker secrets.',
    }, 503);
  }

  const startedAt = Date.now();

  try {
    const ai = new GoogleGenAI({ apiKey });

    const prompt = `
You are JanSoochna AI, a public grievance analysis assistant
for Madhya Pradesh, India.

Analyze this grievance in Hindi, English, or Hinglish.

District: ${districtHint || 'Not specified'}

Grievance:
${rawText}

Return ONLY valid JSON with these fields:
{
  "englishTranslation": "English translation if complaint is Hindi or Hinglish",
  "category": "Grievance category",
  "possibleDepartmentCode": "PHE, ENERGY, SOCIAL_JUSTICE, REVENUE, PWD, or FOOD_CIVIL",
  "issueSummary": "Short English summary",
  "isRecurring": true,
  "patternType": "Recurring Service Disruption, Cyclical Bottleneck, Emerging Cluster Signal, or Isolated Incident",
  "temporalIndicators": ["time or frequency indicators"],
  "potentialRootCauseHypothesis": "Possible cause, not a confirmed fact",
  "evidencePoints": ["evidence from complaint"],
  "recommendedInvestigation": ["practical verification steps"],
  "matchedKeywords": ["important keywords"],
  "classificationConfidence": 80
}

Never present a possible root cause as a confirmed fact.
`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const parsed = JSON.parse(response.text || '{}');

    const validDepartments = [
      'PHE',
      'ENERGY',
      'SOCIAL_JUSTICE',
      'REVENUE',
      'PWD',
      'FOOD_CIVIL',
    ];

    const departmentCode = validDepartments.includes(
      parsed.possibleDepartmentCode
    )
      ? parsed.possibleDepartmentCode
      : baseResult.possibleDepartmentCode;

    const result = {
      ...baseResult,
      engineMode: 'live-gemini',
      sourceKind: 'LIVE_AI',
      corpusSource: 'SYNTHETIC_DEMO_CORPUS',
      modelLabel: 'Google Gemini 2.5 Flash',
      analyzedAt: new Date().toISOString(),
      latencyMs: Date.now() - startedAt,

      category: parsed.category || baseResult.category,
      possibleDepartmentCode: departmentCode,

      englishTranslation: parsed.englishTranslation || undefined,
      issueSummary: parsed.issueSummary || baseResult.issueSummary,

      recurringPattern: {
        ...baseResult.recurringPattern,
        isRecurring:
          typeof parsed.isRecurring === 'boolean'
            ? parsed.isRecurring
            : baseResult.recurringPattern.isRecurring,
        patternType:
          parsed.patternType ||
          baseResult.recurringPattern.patternType,
        temporalIndicators: Array.isArray(parsed.temporalIndicators)
          ? parsed.temporalIndicators
          : baseResult.recurringPattern.temporalIndicators,
      },

      potentialRootCauseHypothesis:
        parsed.potentialRootCauseHypothesis ||
        baseResult.potentialRootCauseHypothesis,

      evidencePoints: Array.isArray(parsed.evidencePoints)
        ? parsed.evidencePoints
        : baseResult.evidencePoints,

      recommendedInvestigation:
        Array.isArray(parsed.recommendedInvestigation)
          ? parsed.recommendedInvestigation
          : baseResult.recommendedInvestigation,

      matchedKeywords: Array.isArray(parsed.matchedKeywords)
        ? parsed.matchedKeywords
        : baseResult.matchedKeywords,

      confidenceScore: Math.max(
        40,
        Math.min(94, Number(parsed.classificationConfidence) || baseResult.confidenceScore)
      ),
    };

    const auditLog = {
      id: `AUD-${1000 + auditLogs.length + 1}`,
      timestamp: nowTimestamp(),
      actorRole: users[0].role,
      actorLabel: 'Gemini AI',
      action: 'GRIEVANCE_ANALYZED_GEMINI',
      entityType: 'GrievanceAnalysis',
      entityId: result.possibleDepartmentCode,
      details: `Live Gemini analysis completed: ${result.category}.`,
    };

    auditLogs.unshift(auditLog);

    return c.json({ result, auditLog });

  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unknown Gemini error';

    return c.json({
      code: 'GEMINI_UPSTREAM_ERROR',
      error: `Gemini API request failed: ${message}`,
    }, 502);
  }
});

export default app;