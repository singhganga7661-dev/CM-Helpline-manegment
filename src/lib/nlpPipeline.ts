import {
  DepartmentCode,
  DuplicateReviewItem,
  GrievanceAnalysisResult,
  GrievanceRecord,
  RootCauseCluster,
} from '../types/grievance';
import { DEPARTMENTS } from '../data/demoDataset';

// Bilingual concept normalizer so Hindi and English complaints match semantically in similarity checks
const BILINGUAL_CONCEPT_MAP: Array<{ concept: string; patterns: RegExp[] }> = [
  {
    concept: 'water_supply',
    patterns: [
      /water/i,
      /pipeline/i,
      /pipe/i,
      /handpump/i,
      /borewell/i,
      /tank/i,
      /nal[\s-]?jal/i,
      /पानी/,
      /पेयजल/,
      /नल\s*जल/,
      /पाइपलाइन/,
      /पाइप/,
      /टंकी/,
      /हैंडपंप/,
    ],
  },
  {
    concept: 'irregular_schedule',
    patterns: [
      /irregular/i,
      /schedule/i,
      /timing/i,
      /pressure/i,
      /leakage/i,
      /pump/i,
      /नियमित\s*नहीं/,
      /अनियमित/,
      /दबाव/,
      /लीकेज/,
      /रिसाव/,
      /पंप/,
      /समय/,
      /सप्लाई/,
    ],
  },
  {
    concept: 'electricity_outage',
    patterns: [
      /electric/i,
      /power/i,
      /voltage/i,
      /transformer/i,
      /feeder/i,
      /outage/i,
      /trip/i,
      /meter/i,
      /बिजली/,
      /वोल्टेज/,
      /ट्रांसफार्मर/,
      /फीडर/,
      /कटौती/,
      /ट्रिप/,
      /फॉल्ट/,
    ],
  },
  {
    concept: 'pension_dbt',
    patterns: [
      /pension/i,
      /dbt/i,
      /kyc/i,
      /samagra/i,
      /aadhaar/i,
      /ifsc/i,
      /disbursement/i,
      /पेंशन/,
      /वृद्धावस्था/,
      /विधवा/,
      /समग्र/,
      /खाते/,
      /बैंक/,
    ],
  },
  {
    concept: 'land_records',
    patterns: [
      /land/i,
      /mutation/i,
      /namantaran/i,
      /khasra/i,
      /tehsil/i,
      /patwari/i,
      /demarcation/i,
      /नामांतरण/,
      /खसरा/,
      /तहसील/,
      /भूमि/,
      /पोर्टल/,
    ],
  },
  {
    concept: 'road_drainage',
    patterns: [
      /road/i,
      /pothole/i,
      /culvert/i,
      /drain/i,
      /waterlog/i,
      /patch/i,
      /pavement/i,
      /सड़क/,
      /गड्ढे/,
      /नाली/,
      /पुलिया/,
      /जलभराव/,
      /पैचवर्क/,
      /मार्ग/,
    ],
  },
  {
    concept: 'pds_ration',
    patterns: [
      /ration/i,
      /pds/i,
      /e-?pos/i,
      /fair\s*price/i,
      /biometric/i,
      /grain/i,
      /राशन/,
      /ई-पीओएस/,
      /खाद्यान्न/,
      /उचित\s*मूल्य/,
      /बायोमेट्रिक/,
    ],
  },
  {
    concept: 'recurring_failure',
    patterns: [
      /repeat/i,
      /recurr/i,
      /multiple/i,
      /months?/i,
      /cycles?/i,
      /again/i,
      /unresolved/i,
      /कई\s*बार/,
      /बार-बार/,
      /तीन\s*महीन/,
      /फिर\s*से/,
      /लगातार/,
      /लंबित/,
    ],
  },
];

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'has', 'been', 'are', 'was',
  'were', 'not', 'but', 'our', 'after', 'into', 'over', 'due', 'still', 'also', 'very',
  'में', 'की', 'के', 'को', 'से', 'है', 'हैं', 'और', 'नहीं', 'रही', 'रहा', 'पर', 'भी', 'बाद', 'गया',
]);

export function detectLanguage(text: string): 'Hindi' | 'English' | 'Mixed (Hindi & English)' {
  const devanagariMatches = text.match(/[\u0900-\u097F]/g) ?? [];
  const latinMatches = text.match(/[A-Za-z]/g) ?? [];
  if (devanagariMatches.length > 0 && latinMatches.length > 10) {
    return 'Mixed (Hindi & English)';
  }
  if (devanagariMatches.length > 0) {
    return 'Hindi';
  }
  return 'English';
}

export function extractSemanticTokens(text: string): string[] {
  const tokens = new Set<string>();

  // Extract bilingual concepts first
  for (const entry of BILINGUAL_CONCEPT_MAP) {
    if (entry.patterns.some((re) => re.test(text))) {
      tokens.add(`concept:${entry.concept}`);
    }
  }

  // Extract raw word tokens (Latin + Devanagari)
  const rawWords = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));

  for (const w of rawWords) {
    tokens.add(w);
  }

  return Array.from(tokens);
}

export function computeTextSimilarity(textA: string, textB: string): { score: number; sharedTokens: string[] } {
  const tokensA = new Set(extractSemanticTokens(textA));
  const tokensB = new Set(extractSemanticTokens(textB));

  if (tokensA.size === 0 || tokensB.size === 0) {
    return { score: 0, sharedTokens: [] };
  }

  const shared: string[] = [];
  let weightedIntersection = 0;
  let weightedUnion = 0;

  const allTokens = new Set([...tokensA, ...tokensB]);
  for (const token of allTokens) {
    const weight = token.startsWith('concept:') ? 2.5 : 1;
    const inA = tokensA.has(token);
    const inB = tokensB.has(token);
    weightedUnion += weight;
    if (inA && inB) {
      weightedIntersection += weight;
      shared.push(token.replace('concept:', '').replace(/_/g, ' '));
    }
  }

  const score = weightedUnion > 0 ? Math.min(0.98, Number((weightedIntersection / weightedUnion).toFixed(2))) : 0;
  return { score, sharedTokens: shared.slice(0, 6) };
}

export function findSimilarGrievances(
  queryText: string,
  corpus: GrievanceRecord[],
  topK = 4,
): GrievanceAnalysisResult['similarGrievances'] {
  const scored = corpus
    .map((item) => {
      const rawSim = computeTextSimilarity(queryText, item.summaryText).score;
      const combinedSim = item.englishTranslation
        ? computeTextSimilarity(queryText, `${item.summaryText} ${item.englishTranslation}`).score
        : rawSim;
      const bestScore = Math.max(rawSim, combinedSim);
      return {
        id: item.id,
        districtName: item.districtName,
        localityCluster: item.localityCluster,
        receivedDate: item.receivedDate,
        summaryText: item.summaryText,
        similarityScore: Math.round(bestScore * 100),
        status: item.status,
      };
    })
    .filter((item) => item.similarityScore >= 25)
    .sort((a, b) => b.similarityScore - a.similarityScore)
    .slice(0, topK);

  return scored;
}

export function detectDuplicateCandidates(corpus: GrievanceRecord[]): DuplicateReviewItem[] {
  const candidates: DuplicateReviewItem[] = [];
  const seenPairs = new Set<string>();

  for (let i = 0; i < corpus.length; i++) {
    for (let j = i + 1; j < corpus.length; j++) {
      const a = corpus[i];
      const b = corpus[j];

      // Only pair same department and same district for high-precision review
      if (a.departmentCode !== b.departmentCode || a.districtId !== b.districtId) {
        continue;
      }

      const textA = a.englishTranslation ? `${a.summaryText} ${a.englishTranslation}` : a.summaryText;
      const textB = b.englishTranslation ? `${b.summaryText} ${b.englishTranslation}` : b.summaryText;
      const { score, sharedTokens } = computeTextSimilarity(textA, textB);

      const sameLocalityBonus = a.localityCluster === b.localityCluster ? 0.14 : 0;
      const adjustedScore = Math.min(0.97, Number((score + sameLocalityBonus).toFixed(2)));

      if (adjustedScore >= 0.42) {
        const pairId = `DUP-${a.id.slice(-4)}-${b.id.slice(-4)}`;
        if (seenPairs.has(pairId)) continue;
        seenPairs.add(pairId);

        const dateA = new Date(a.receivedDate).getTime();
        const dateB = new Date(b.receivedDate).getTime();
        const daysApart = Math.abs(Math.round((dateB - dateA) / (1000 * 60 * 60 * 24)));

        candidates.push({
          pairId,
          grievanceAId: a.id,
          grievanceBId: b.id,
          similarityScore: Math.round(adjustedScore * 100),
          sharedTokens: sharedTokens.length > 0 ? sharedTokens : [a.serviceCategory],
          districtName: a.districtName,
          localityCluster: a.localityCluster === b.localityCluster ? a.localityCluster : `${a.localityCluster} / ${b.localityCluster}`,
          departmentName: a.departmentName,
          daysApart,
          reviewState: 'Needs Officer Review',
        });
      }
    }
  }

  return candidates.sort((a, b) => b.similarityScore - a.similarityScore).slice(0, 14);
}

interface RuleProfile {
  deptCode: DepartmentCode;
  category: string;
  taxonomy: string;
  patterns: RegExp[];
  issueSummary: string;
  patternAssessment: string;
  rootCauseHypothesis: string;
  recommendedInvestigation: string[];
}

const RULE_PROFILES: RuleProfile[] = [
  {
    deptCode: 'PHE',
    category: 'Water Supply',
    taxonomy: 'Public Health Engineering → Rural & Urban Piped Water → Supply Continuity & Pressure',
    patterns: [/water/i, /pipeline/i, /handpump/i, /borewell/i, /tank/i, /पानी/, /पेयजल/, /नल/, /पाइपलाइन/, /टंकी/],
    issueSummary: 'Irregular drinking water supply and recurring distribution interruption affecting households.',
    patternAssessment: 'Recurring service disruption pattern matching localized pipeline or pump-scheduling clusters.',
    rootCauseHypothesis: 'Possible pipeline leakage, valve pressure loss, or uncalibrated overhead-tank pump supply schedule.',
    recommendedInvestigation: [
      'Verify daily overhead-tank supply schedules and pump operator logs.',
      'Inspect distribution pipeline joints and gate valves for pressure loss or leakage.',
      'Review prior temporary maintenance records for the affected habitation cluster.',
      'Assign a PHE Sub-Engineer to verify tail-end household pressure over 14–30 days.',
    ],
  },
  {
    deptCode: 'ENERGY',
    category: 'Electricity Supply',
    taxonomy: 'Energy / DISCOM → Distribution Network → Feeder Reliability & Transformer Load',
    patterns: [/electric/i, /power/i, /voltage/i, /transformer/i, /feeder/i, /outage/i, /बिजली/, /वोल्टेज/, /ट्रांसफार्मर/, /फीडर/, /कटौती/],
    issueSummary: 'Recurring electricity interruptions, feeder tripping, or low-voltage fluctuations.',
    patternAssessment: 'Repeated load-correlated outage pattern suggesting temporary fuse repairs without load balancing.',
    rootCauseHypothesis: 'Possible distribution transformer overloading during peak hours or unbalanced phase distribution on local feeder.',
    recommendedInvestigation: [
      'Audit 30-day peak-hour amperage and trip logs at the serving feeder substation.',
      'Inspect distribution transformer capacity, earthing, and phase load balance.',
      'Review repeat fuse-replacement work orders for premature recurrence.',
    ],
  },
  {
    deptCode: 'SOCIAL_JUSTICE',
    category: 'Pension Distribution',
    taxonomy: 'Social Justice & Empowerment → Direct Benefit Transfer → Beneficiary Settlement & KYC Sync',
    patterns: [/pension/i, /dbt/i, /samagra/i, /aadhaar/i, /kyc/i, /ifsc/i, /पेंशन/, /वृद्धावस्था/, /विधवा/, /समग्र/, /खाते/],
    issueSummary: 'Multi-cycle delay in social security pension DBT credit despite beneficiary verification.',
    patternAssessment: 'Systemic payment-cycle bottleneck likely tied to batch verification or bank-mapper synchronization.',
    rootCauseHypothesis: 'Possible outdated bank IFSC/NPCI mapper entries or Samagra-PFMS portal synchronization mismatch.',
    recommendedInvestigation: [
      'Extract anonymized DBT rejection reason codes for the affected Janpad/block.',
      'Cross-verify bank IFSC changes with the Lead District Manager (LDM).',
      'Conduct targeted beneficiary bank-mapping reconciliation before the next disbursement cycle.',
    ],
  },
  {
    deptCode: 'REVENUE',
    category: 'Land Mutation (Namantaran)',
    taxonomy: 'Revenue & Land Records → Digital Land Services → Mutation & Khasra Synchronization',
    patterns: [/land/i, /mutation/i, /namantaran/i, /khasra/i, /tehsil/i, /patwari/i, /नामांतरण/, /खसरा/, /तहसील/, /भूमि/],
    issueSummary: 'Prolonged delay in land mutation (Namantaran) or digital Khasra record synchronization.',
    patternAssessment: 'Workflow stage backlog indicating recurring queue delays beyond standard service timelines.',
    rootCauseHypothesis: 'Possible Tehsil-level portal synchronization lag between deed registration and digital-signature verification queue.',
    recommendedInvestigation: [
      'Inspect aggregate Tehsil workflow ageing buckets (>21 days) for undisputed cases.',
      'Check Sub-Registrar to Revenue portal API sync error logs.',
      'Schedule structured weekly clearance review for delayed undisputed applications.',
    ],
  },
  {
    deptCode: 'PWD',
    category: 'Road Maintenance',
    taxonomy: 'Public Works Department → Road Infrastructure → Surface Durability & Roadside Drainage',
    patterns: [/road/i, /pothole/i, /culvert/i, /drain/i, /waterlog/i, /patch/i, /सड़क/, /गड्ढे/, /नाली/, /पुलिया/, /जलभराव/, /पैचवर्क/],
    issueSummary: 'Recurring road surface deterioration and repeated pothole formation after patchwork.',
    patternAssessment: 'Repeated maintenance failure suggesting untreated sub-base waterlogging or blocked drainage.',
    rootCauseHypothesis: 'Possible blocked roadside stormwater culvert causing standing water to erode bituminous patch repairs.',
    recommendedInvestigation: [
      'Conduct joint road surface and stormwater culvert inspection along the affected stretch.',
      'Clear silted drainage outlets and verify cross-slope runoff before resurfacing.',
      'Audit repeat patchwork records over the preceding 6 months.',
    ],
  },
  {
    deptCode: 'FOOD_CIVIL',
    category: 'PDS Ration Supply',
    taxonomy: 'Food & Civil Supplies → Public Distribution System → e-POS Authentication & Stock Delivery',
    patterns: [/ration/i, /pds/i, /e-?pos/i, /biometric/i, /fair\s*price/i, /राशन/, /ई-पीओएस/, /खाद्यान्न/, /उचित\s*मूल्य/, /बायोमेट्रिक/],
    issueSummary: 'Recurring disruption in Fair Price Shop ration distribution or e-POS biometric verification.',
    patternAssessment: 'Cyclical peak-week service disruption tied to monthly ration distribution windows.',
    rootCauseHypothesis: 'Possible weak telecom signal at Fair Price Shop location or outdated e-POS firmware causing peak-hour timeouts.',
    recommendedInvestigation: [
      'Verify cellular signal strength and e-POS device firmware status at affected FPS shops.',
      'Evaluate dual-SIM failover or antenna booster provisioning for low-connectivity blocks.',
      'Confirm documented fallback authentication protocols are operational.',
    ],
  },
];

const TEMPORAL_INDICATOR_RULES: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /तीन\s*महीन|three\s*months?|3\s*months?/i, label: 'Multi-month duration (3+ months)' },
  { pattern: /चार\s*(?:चक्र|माह|महीन)|four\s*(?:cycles?|months?)/i, label: 'Four consecutive service cycles' },
  { pattern: /छह\s*सप्ताह|six\s*weeks?/i, label: 'Prolonged 6-week pendency' },
  { pattern: /कई\s*बार|बार-बार|repeatedly|multiple\s*times|recurring/i, label: 'Repeated prior complaints reported' },
  { pattern: /हर\s*शाम|every\s*evening|peak\s*(?:hours?|week|load)/i, label: 'Cyclical peak-window recurrence' },
  { pattern: /मरम्मत\s*के\s*बाद\s*भी|after\s*(?:repair|patch|closure)|reopen/i, label: 'Recurrence after temporary repair' },
  { pattern: /लगातार|consecutive|unresolved|हल\s*नहीं\s*हुई/i, label: 'Unresolved persistent disruption' },
];

export function extractTemporalIndicators(text: string): string[] {
  const found: string[] = [];
  for (const rule of TEMPORAL_INDICATOR_RULES) {
    if (rule.pattern.test(text)) {
      found.push(rule.label);
    }
  }
  return found;
}

export function runLocalNlpAnalysis(
  text: string,
  corpus: GrievanceRecord[],
  clusters: RootCauseCluster[],
  districtHint?: string,
): GrievanceAnalysisResult {
  const startedAt = Date.now();
  const detectedLanguage = detectLanguage(text);

  let bestProfile = RULE_PROFILES[0];
  let bestHits = 0;
  const matchedKeywords: string[] = [];

  for (const profile of RULE_PROFILES) {
    let hits = 0;
    const profileMatches: string[] = [];
    for (const pattern of profile.patterns) {
      const m = text.match(pattern);
      if (m) {
        hits += 1;
        profileMatches.push(m[0]);
      }
    }
    if (hits > bestHits) {
      bestHits = hits;
      bestProfile = profile;
      matchedKeywords.length = 0;
      matchedKeywords.push(...profileMatches);
    }
  }

  const dept = DEPARTMENTS.find((d) => d.code === bestProfile.deptCode) ?? DEPARTMENTS[0];
  const temporalIndicators = extractTemporalIndicators(text);
  const similarGrievances = findSimilarGrievances(text, corpus, 4);
  const isRecurring = temporalIndicators.length > 0 || similarGrievances.filter((s) => s.similarityScore >= 40).length >= 2;

  const relatedCluster =
    clusters.find(
      (c) =>
        c.departmentCode === bestProfile.deptCode &&
        (!districtHint || c.districtName.toLowerCase() === districtHint.toLowerCase()),
    ) ?? clusters.find((c) => c.departmentCode === bestProfile.deptCode);

  // Calibrated confidence sub-scores (honest reflection of rule-based signal strength)
  const classificationConf = Math.min(91, bestHits >= 3 ? 86 : bestHits === 2 ? 78 : bestHits === 1 ? 66 : 45);
  const patternConf = Math.min(88, 52 + temporalIndicators.length * 11 + (similarGrievances.length >= 2 ? 12 : 0));
  const rootCauseConf = Math.min(82, Math.round((classificationConf * 0.55 + patternConf * 0.45) - 4));
  const confidenceScore = Math.round((classificationConf + patternConf + rootCauseConf) / 3);

  const patternType: GrievanceAnalysisResult['recurringPattern']['patternType'] =
    temporalIndicators.some((t) => /cyclical|peak|cycles?/i.test(t))
      ? 'Cyclical Bottleneck'
      : isRecurring
      ? 'Recurring Service Disruption'
      : similarGrievances.length > 0
      ? 'Emerging Cluster Signal'
      : 'Isolated Incident';

  const evidencePoints: string[] = [];
  if (matchedKeywords.length > 0) {
    evidencePoints.push(
      `Extracted bilingual domain terms: "${matchedKeywords.slice(0, 5).join('", "')}" mapped to ${dept.name}.`,
    );
  }
  if (temporalIndicators.length > 0) {
    evidencePoints.push(`Temporal/recurrence signals in text: ${temporalIndicators.join('; ')}.`);
  }
  if (similarGrievances.length > 0) {
    const topMatch = similarGrievances[0];
    evidencePoints.push(
      `Matched ${similarGrievances.length} related synthetic historical grievance(s) (closest: ${topMatch.id} in ${topMatch.districtName}, ${topMatch.similarityScore}% similarity).`,
    );
  } else {
    evidencePoints.push('No high-similarity prior grievance found in the synthetic demonstration corpus.');
  }

  const matchingExactCorpusRecord = corpus.find((c) => c.summaryText.trim() === text.trim());
  const englishTranslation =
    detectedLanguage !== 'English'
      ? matchingExactCorpusRecord?.englishTranslation ??
        `[Local NLP Summary Translation] ${bestProfile.issueSummary} (Switch to Live Gemini API for full neural translation of custom Hindi text.)`
      : undefined;

  return {
    engineMode: 'local-nlp-demo',
    sourceKind: 'SIMULATED_LOCAL_NLP',
    corpusSource: 'SYNTHETIC_DEMO_CORPUS',
    modelLabel: 'Simulated Rule-Based Bilingual NLP Demo Pipeline (No External LLM Call)',
    analyzedAt: new Date().toISOString(),
    latencyMs: Math.max(1, Date.now() - startedAt),
    submittedText: text,
    detectedLanguage,
    englishTranslation,
    category: bestProfile.category,
    possibleDepartmentCode: dept.code,
    possibleDepartment: dept.name,
    serviceTaxonomy: bestProfile.taxonomy,
    issueSummary: bestProfile.issueSummary,
    patternAssessment: isRecurring
      ? bestProfile.patternAssessment
      : 'Single incident description analyzed — compare with historical cluster before classifying as systemic.',
    recurringPattern: {
      isRecurring,
      patternType,
      temporalIndicators:
        temporalIndicators.length > 0 ? temporalIndicators : ['No explicit multi-month or repeat phrase detected'],
      recurrenceReasoning: isRecurring
        ? `Text contains ${temporalIndicators.length} recurrence cue(s) and aligns with ${similarGrievances.length} related demonstration records in ${dept.shortName}.`
        : 'Appears to describe a standalone complaint unless corroborated by additional localized reports.',
    },
    potentialRootCauseHypothesis: bestProfile.rootCauseHypothesis,
    hypothesisDisclaimer:
      'Hypothesis only: Generated by the simulated rule-based NLP pipeline. Requires field verification and maintenance-record review by an authorised departmental officer before concluding root cause.',
    evidencePoints,
    confidenceScore,
    confidenceBreakdown: {
      classification: classificationConf,
      patternDetection: patternConf,
      rootCauseHypothesis: rootCauseConf,
    },
    confidenceRationale:
      bestHits > 0
        ? `Rule-based matcher detected ${bestHits} domain signal(s) (${matchedKeywords.slice(0, 4).join(', ')}), ${temporalIndicators.length} recurrence cue(s), and ${similarGrievances.length} related synthetic records.`
        : 'Limited domain keyword overlap; manual officer categorization strongly advised.',
    limitations:
      'Simulated offline mode uses deterministic bilingual regex/concept matching rather than a live large language model. Field inspection and official departmental logs are required to verify any suspected root cause.',
    recommendedInvestigation: bestProfile.recommendedInvestigation,
    matchedKeywords: matchedKeywords.slice(0, 6),
    similarGrievances,
    relatedRootCauseClusterId: relatedCluster?.id,
  };
}
