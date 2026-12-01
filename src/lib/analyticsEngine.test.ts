import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_GRIEVANCES,
  INITIAL_INTERVENTIONS,
  INITIAL_ROOT_CAUSES,
} from '../data/demoDataset';
import {
  computeTextSimilarity,
  detectDuplicateCandidates,
  detectLanguage,
  runLocalNlpAnalysis,
} from './nlpPipeline';
import {
  buildMonthlyTrends,
  calculateDepartmentPerformance,
  calculateDistrictAnalytics,
  calculateExecutiveKpis,
  generateTrendAlerts,
  sanitizeCsvCell,
  serializeToSafeCsv,
} from './analyticsEngine';

test('NLP pipeline correctly detects Hindi water supply grievance, recurring signals, evidence, and provenance', () => {
  const hindiInput =
    'हमारे गांव में पिछले तीन महीनों से पानी की सप्लाई नियमित नहीं हो रही है। कई बार शिकायत करने के बाद भी समस्या हल नहीं हुई।';

  assert.equal(detectLanguage(hindiInput), 'Hindi');

  const result = runLocalNlpAnalysis(hindiInput, INITIAL_GRIEVANCES, INITIAL_ROOT_CAUSES, 'Sagar');
  assert.equal(result.sourceKind, 'SIMULATED_LOCAL_NLP');
  assert.equal(result.corpusSource, 'SYNTHETIC_DEMO_CORPUS');
  assert.equal(result.category, 'Water Supply');
  assert.equal(result.possibleDepartmentCode, 'PHE');
  assert.equal(result.possibleDepartment, 'Public Health Engineering Department');
  assert.equal(result.recurringPattern.isRecurring, true);
  assert.ok(result.recurringPattern.temporalIndicators.length >= 2, 'Should extract Hindi temporal & repeat cues');
  assert.ok(result.evidencePoints.length >= 2, 'Should cite concrete extracted evidence');
  assert.ok(result.confidenceScore >= 60 && result.confidenceScore <= 95);
  assert.ok(result.confidenceBreakdown.classification >= 60);
  assert.ok(result.similarGrievances.length > 0, 'Should match related water supply grievances');
  assert.ok(result.similarGrievances[0].similarityScore >= 85, 'Exact Hindi match should score high similarity');
  assert.match(result.hypothesisDisclaimer, /hypothesis/i);
});

test('NLP pipeline computes bilingual similarity across Hindi and English complaints', () => {
  const hindiWater = 'गांव में पानी की सप्लाई नियमित नहीं हो रही और पाइपलाइन में लीकेज है।';
  const englishWater = 'Irregular piped water supply and main pipeline leakage reported in village block.';
  const englishPension = 'Old-age pension DBT payment delayed for three months due to IFSC error.';

  const sameTopic = computeTextSimilarity(hindiWater, englishWater);
  const diffTopic = computeTextSimilarity(hindiWater, englishPension);

  assert.ok(
    sameTopic.score > diffTopic.score,
    `Expected water-to-water score (${sameTopic.score}) > water-to-pension (${diffTopic.score})`,
  );
});

test('Duplicate detector flags near-duplicates without auto-merging', () => {
  const pairs = detectDuplicateCandidates(INITIAL_GRIEVANCES);
  assert.ok(pairs.length >= 5, 'Should surface at least 5 candidate pairs for officer review');
  for (const pair of pairs) {
    assert.equal(pair.reviewState, 'Needs Officer Review');
    assert.notEqual(pair.grievanceAId, pair.grievanceBId);
  }
});

test('Executive KPIs and monthly trends reconcile accurately with demonstration dataset', () => {
  const kpis = calculateExecutiveKpis(INITIAL_GRIEVANCES, INITIAL_ROOT_CAUSES, INITIAL_INTERVENTIONS);
  assert.equal(kpis.totalReceived, INITIAL_GRIEVANCES.length);
  assert.equal(kpis.resolvedCount + kpis.pendingCount, kpis.totalReceived);
  assert.ok(kpis.repeatPercentage > 0 && kpis.repeatPercentage < 100);
  assert.equal(kpis.rootCausesDetected, INITIAL_ROOT_CAUSES.length);

  const trends = buildMonthlyTrends(INITIAL_GRIEVANCES);
  assert.equal(trends.length, 6);
  const sumMonthly = trends.reduce((acc, m) => acc + m.received, 0);
  assert.equal(sumMonthly, INITIAL_GRIEVANCES.length);
});

test('Department and district aggregations respect filters and surface hotspots', () => {
  const depts = calculateDepartmentPerformance(INITIAL_GRIEVANCES, INITIAL_INTERVENTIONS);
  assert.equal(depts.length, 6);

  const allDistricts = calculateDistrictAnalytics(INITIAL_GRIEVANCES, INITIAL_ROOT_CAUSES);
  assert.equal(allDistricts.length, 12);

  const pheOnly = calculateDistrictAnalytics(INITIAL_GRIEVANCES, INITIAL_ROOT_CAUSES, 'PHE');
  const sagarPhe = pheOnly.find((d) => d.districtId === 'sagar');
  assert.ok(sagarPhe && sagarPhe.total >= 6, 'Sagar should contain PHE demonstration cluster');

  const alerts = generateTrendAlerts(INITIAL_GRIEVANCES, INITIAL_ROOT_CAUSES);
  assert.ok(alerts.length >= 4);
});

test('CSV serializer neutralizes formula injection characters and preserves valid RFC4180 quoting', () => {
  assert.equal(sanitizeCsvCell('=SUM(A1:A10)'), `"'=SUM(A1:A10)"`);
  assert.equal(sanitizeCsvCell('+cmd|calc'), `"'+cmd|calc"`);
  assert.equal(sanitizeCsvCell('Normal "quoted" text'), `"Normal ""quoted"" text"`);

  const csv = serializeToSafeCsv(['ID', 'Summary'], [['MP-DEMO-1', '=HYPERLINK("bad")']]);
  assert.equal(csv, `"ID","Summary"\r\n"MP-DEMO-1","'=HYPERLINK(""bad"")"`);
});
