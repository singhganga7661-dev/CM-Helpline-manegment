import React, { useMemo, useRef, useState } from 'react';
import { ArrowUpDown, Search, Sparkles } from 'lucide-react';
import { DEPARTMENTS, MP_DISTRICTS, SAMPLE_ANALYSIS_PROMPTS } from '../data/demoDataset';
import {
  DepartmentCode,
  GrievanceAnalysisResult,
  GrievanceRecord,
  GrievanceStatus,
} from '../types/grievance';

interface GrievanceAnalyticsViewProps {
  grievances: GrievanceRecord[];
  geminiConfigured: boolean;
  onAnalyzeGrievance: (
    text: string,
    districtHint: string,
    mode: 'live-gemini' | 'local-nlp-demo',
  ) => Promise<GrievanceAnalysisResult>;
  onSubmitFeedback: (payload: {
    targetType: 'grievance_analysis';
    targetId: string;
    action: string;
    correctedCategory?: string;
    correctedDepartment?: string;
    usefulnessRating?: number;
    comments: string;
  }) => Promise<void>;
  onOpenCluster: (clusterId: string) => void;
}

export function GrievanceAnalyticsView({
  grievances,
  geminiConfigured,
  onAnalyzeGrievance,
  onSubmitFeedback,
  onOpenCluster,
}: GrievanceAnalyticsViewProps) {
  const analyzerTopRef = useRef<HTMLDivElement | null>(null);

  const [inputText, setInputText] = useState(SAMPLE_ANALYSIS_PROMPTS[0].text);
  const [districtHint, setDistrictHint] = useState(SAMPLE_ANALYSIS_PROMPTS[0].districtHint);
  const [engineMode, setEngineMode] = useState<'live-gemini' | 'local-nlp-demo'>(
    geminiConfigured ? 'live-gemini' : 'local-nlp-demo',
  );
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<GrievanceAnalysisResult | null>(null);
  const [sessionHistory, setSessionHistory] = useState<GrievanceAnalysisResult[]>([]);

  // Officer feedback state on analysis result
  const [correctedCategory, setCorrectedCategory] = useState('');
  const [correctedDepartment, setCorrectedDepartment] = useState('');
  const [feedbackRating, setFeedbackRating] = useState<number>(4);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  // Register filtering & sorting state
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState<DepartmentCode | 'ALL'>('ALL');
  const [districtFilter, setDistrictFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<GrievanceStatus | 'ALL'>('ALL');
  const [repeatOnly, setRepeatOnly] = useState(false);
  const [sortField, setSortField] = useState<'receivedDate' | 'reopenCount' | 'districtName'>('receivedDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const handleRunAnalysis = async (
    modeOverride?: 'live-gemini' | 'local-nlp-demo',
    textOverride?: string,
    districtOverride?: string,
  ) => {
    const modeToUse = modeOverride ?? engineMode;
    const textToAnalyze = (textOverride ?? inputText).trim();
    const districtToUse = districtOverride ?? districtHint;

    setAnalysisError(null);
    setFeedbackSubmitted(false);
    setFeedbackError(null);

    if (textToAnalyze.length < 10) {
      setAnalysisError('Please enter a Hindi or English grievance description (at least 10 characters).');
      return;
    }

    setAnalyzing(true);
    try {
      const result = await onAnalyzeGrievance(textToAnalyze, districtToUse, modeToUse);
      setAnalysisResult(result);
      setSessionHistory((prev) => [result, ...prev].slice(0, 6));
      setCorrectedCategory(result.category);
      setCorrectedDepartment(result.possibleDepartment);
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Unable to complete grievance analysis.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAnalyzeRegisterRow = (record: GrievanceRecord) => {
    setInputText(record.summaryText);
    setDistrictHint(record.districtName);
    analyzerTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    handleRunAnalysis(engineMode, record.summaryText, record.districtName);
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!analysisResult) return;
    setFeedbackError(null);
    if (feedbackComment.trim().length < 4) {
      setFeedbackError('Please enter brief officer notes (at least 4 characters).');
      return;
    }
    try {
      await onSubmitFeedback({
        targetType: 'grievance_analysis',
        targetId: `${analysisResult.possibleDepartmentCode}-${analysisResult.category}`,
        action:
          correctedCategory !== analysisResult.category || correctedDepartment !== analysisResult.possibleDepartment
            ? 'Corrected AI Taxonomy & Rated Analysis'
            : 'Confirmed AI Classification & Rated Analysis',
        correctedCategory: correctedCategory !== analysisResult.category ? correctedCategory : undefined,
        correctedDepartment: correctedDepartment !== analysisResult.possibleDepartment ? correctedDepartment : undefined,
        usefulnessRating: feedbackRating,
        comments: feedbackComment.trim(),
      });
      setFeedbackSubmitted(true);
      setFeedbackComment('');
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'Could not save officer feedback.');
    }
  };

  const filteredGrievances = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return grievances
      .filter((g) => {
        if (deptFilter !== 'ALL' && g.departmentCode !== deptFilter) return false;
        if (districtFilter !== 'ALL' && g.districtId !== districtFilter) return false;
        if (statusFilter !== 'ALL' && g.status !== statusFilter) return false;
        if (repeatOnly && !g.isRepeat) return false;
        if (q) {
          const hay = `${g.id} ${g.summaryText} ${g.englishTranslation ?? ''} ${g.localityCluster} ${g.districtName} ${g.serviceCategory} ${g.departmentName}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortField === 'receivedDate') {
          cmp = a.receivedDate.localeCompare(b.receivedDate);
        } else if (sortField === 'reopenCount') {
          cmp = a.reopenCount - b.reopenCount;
        } else {
          cmp = a.districtName.localeCompare(b.districtName);
        }
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [grievances, searchQuery, deptFilter, districtFilter, statusFilter, repeatOnly, sortField, sortDir]);

  const toggleSort = (field: 'receivedDate' | 'reopenCount' | 'districtName') => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  return (
    <div className="space-y-6" ref={analyzerTopRef}>
      {/* Page Title */}
      <div className="pb-4 border-b border-slate-200">
        <p className="text-xs font-medium text-slate-500">
          Multilingual Hindi &amp; English Analysis · Live AI vs. Simulated Demo Transparency · Zero Citizen PII
        </p>
        <h2 className="mt-1 text-2xl font-display font-bold text-[#0B2545] tracking-tight">
          AI Grievance Analysis Module &amp; Anonymized Register
        </h2>
      </div>

      {/* Live AI vs. Synthetic Demonstration Boundary Disclosure */}
      <section
        aria-label="AI Execution Transparency"
        className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs"
      >
        <div className="space-y-1">
          <div className="font-semibold text-[#15803D]">
            Actual Live AI Analysis ({geminiConfigured ? 'Configured on Server' : 'Requires Server Key'})
          </div>
          <p className="text-slate-600 leading-relaxed">
            When <span className="font-semibold text-slate-800">Live Gemini AI</span> is selected, your Hindi or English complaint text is analyzed in real time by{' '}
            <span className="font-mono-tabular text-slate-800">gemini-4-hydrogen</span> through the secure backend route{' '}
            <span className="font-mono-tabular text-slate-800">/api/analyze-grievance</span>.
          </p>
        </div>
        <div className="space-y-1 md:border-l md:border-slate-200 md:pl-4">
          <div className="font-semibold text-[#C25E00]">
            Simulated Demo Mode &amp; Synthetic Corpus Boundary
          </div>
          <p className="text-slate-600 leading-relaxed">
            Selecting <span className="font-semibold text-slate-800">Simulated Local NLP Demo</span> runs deterministic rule-based matching without an LLM call. In both modes, historical similar complaints are matched against the{' '}
            <span className="font-semibold text-slate-800">Synthetic MP Demonstration Dataset ({grievances.length} anonymized records)</span>.
          </p>
        </div>
      </section>

      {/* FEATURE 2: Multilingual AI Grievance Analyzer */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <h3 className="text-base font-display font-semibold text-slate-900">
              Multilingual Grievance Intelligence (Hindi / English)
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Detects department &amp; service category, recurring failure patterns, similar historical grievances, supporting evidence, calibrated confidence, and explainable root-cause hypotheses.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md self-start" role="group" aria-label="Select Analysis Engine">
            <button
              type="button"
              onClick={() => setEngineMode('live-gemini')}
              aria-pressed={engineMode === 'live-gemini'}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                engineMode === 'live-gemini'
                  ? 'bg-white text-[#15803D] shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Live Gemini AI
            </button>
            <button
              type="button"
              onClick={() => setEngineMode('local-nlp-demo')}
              aria-pressed={engineMode === 'local-nlp-demo'}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                engineMode === 'local-nlp-demo'
                  ? 'bg-white text-[#C25E00] shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Simulated Local NLP Demo
            </button>
          </div>
        </div>

        {/* Sample Synthetic Presets */}
        <div>
          <div className="text-xs font-medium text-slate-600 mb-2">
            Synthetic Hindi &amp; English Sample Inputs (Click to Load):
          </div>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_ANALYSIS_PROMPTS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setInputText(preset.text);
                  setDistrictHint(preset.districtHint);
                  setAnalysisError(null);
                }}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Input Form */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-9">
            <label htmlFor="grievance-input-textarea" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Grievance Description (Hindi, English, or Mixed — Do not enter citizen names, phone numbers, or addresses)
            </label>
            <textarea
              id="grievance-input-textarea"
              rows={3}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Enter Hindi (हिन्दी) or English grievance text..."
              className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0B2545] focus:outline-none focus:ring-2 focus:ring-[#0B2545]/15"
            />
          </div>
          <div className="lg:col-span-3 flex flex-col justify-between gap-3">
            <div>
              <label htmlFor="analysis-district-hint" className="block text-xs font-semibold text-slate-700 mb-1.5">
                District Context (Optional)
              </label>
              <select
                id="analysis-district-hint"
                value={districtHint}
                onChange={(e) => setDistrictHint(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0B2545] focus:outline-none"
              >
                <option value="">All MP Districts</option>
                {MP_DISTRICTS.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              disabled={analyzing}
              onClick={() => handleRunAnalysis()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0B2545] hover:bg-[#163A6B] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>
                {analyzing
                  ? engineMode === 'live-gemini'
                    ? 'Calling Live Gemini AI...'
                    : 'Running Local NLP Demo...'
                  : engineMode === 'live-gemini'
                  ? 'Run Live AI Analysis'
                  : 'Run Simulated NLP Demo'}
              </span>
            </button>
          </div>
        </div>

        {/* Loading Skeleton */}
        {analyzing && (
          <div className="p-4 rounded-md bg-slate-50 border border-slate-200 space-y-2.5" aria-live="polite">
            <div className="text-xs font-semibold text-[#0B2545]">
              {engineMode === 'live-gemini'
                ? 'Analyzing multilingual grievance with live Gemini API (gemini-4-hydrogen) and matching synthetic historical records...'
                : 'Running deterministic local bilingual NLP rules and similarity check...'}
            </div>
            <div className="h-2 w-2/3 bg-slate-200 rounded animate-pulse" />
            <div className="h-2 w-1/2 bg-slate-200 rounded animate-pulse" />
          </div>
        )}

        {/* Error Display (never silently fakes live Gemini output) */}
        {analysisError && (
          <div
            role="alert"
            className="p-4 rounded-md bg-red-50 border border-red-200 text-xs text-red-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div>
              <span className="font-semibold">Live AI Notice: </span>
              {analysisError}
            </div>
            {engineMode === 'live-gemini' && (
              <button
                type="button"
                onClick={() => {
                  setEngineMode('local-nlp-demo');
                  handleRunAnalysis('local-nlp-demo');
                }}
                className="px-3 py-1.5 text-xs font-semibold text-[#0B2545] bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap shrink-0"
              >
                Run Simulated Local NLP Demo Instead
              </button>
            )}
          </div>
        )}

        {/* Explainable Analysis Output Panel */}
        {analysisResult && !analyzing && (
          <div className="pt-5 border-t border-slate-200 space-y-5" data-testid="ai-analysis-result">
            {/* Explicit Provenance Strip: Live AI vs Simulated Demo */}
            <div
              className={`p-3.5 rounded-md border flex flex-col md:flex-row md:items-center justify-between gap-2 text-xs ${
                analysisResult.sourceKind === 'LIVE_AI'
                  ? 'bg-green-50/70 border-green-200'
                  : 'bg-amber-50/70 border-amber-200'
              }`}
            >
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span
                    className={`font-bold ${
                      analysisResult.sourceKind === 'LIVE_AI' ? 'text-[#15803D]' : 'text-[#9A4A00]'
                    }`}
                  >
                    {analysisResult.sourceKind === 'LIVE_AI'
                      ? 'ACTUAL LIVE AI ANALYSIS (Gemini API)'
                      : 'SIMULATED DEMO OUTPUT (Local Rule-Based NLP — Not Live LLM)'}
                  </span>
                  <span className="text-slate-400" aria-hidden="true">·</span>
                  <span className="text-slate-700">{analysisResult.modelLabel}</span>
                </div>
                <div className="text-[11px] text-slate-600">
                  Input Language: <span className="font-semibold text-slate-800">{analysisResult.detectedLanguage}</span>
                  <span aria-hidden="true"> · </span>
                  Historical Matches: <span className="font-semibold text-slate-800">Synthetic MP Demo Corpus</span>
                  <span aria-hidden="true"> · </span>
                  Execution: <span className="font-mono-tabular font-semibold text-slate-800">{analysisResult.latencyMs} ms</span>
                </div>
              </div>
              <div className="font-mono-tabular text-sm font-bold text-[#0B2545] whitespace-nowrap">
                Overall Confidence: {analysisResult.confidenceScore}%
              </div>
            </div>

            {/* Bilingual Translation Card (for Hindi / Hinglish inputs) */}
            {analysisResult.englishTranslation && (
              <div className="p-3.5 rounded-md bg-slate-50 border border-slate-200 text-xs space-y-1">
                <div className="font-semibold text-slate-600">
                  English Translation ({analysisResult.detectedLanguage} Input)
                </div>
                <p className="text-sm text-slate-900 leading-relaxed">{analysisResult.englishTranslation}</p>
              </div>
            )}

            {/* Structured Classification Summary */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 py-4 border-y border-slate-200">
              <div className="md:col-span-3">
                <div className="text-xs text-slate-500">Detected Category</div>
                <div className="mt-1 text-sm font-semibold text-slate-900">{analysisResult.category}</div>
              </div>
              <div className="md:col-span-4">
                <div className="text-xs text-slate-500">Possible Department</div>
                <div className="mt-1 text-sm font-semibold text-[#0B2545]">{analysisResult.possibleDepartment}</div>
              </div>
              <div className="md:col-span-5">
                <div className="text-xs text-slate-500">Standardized Service Taxonomy</div>
                <div className="mt-1 text-sm text-slate-800">{analysisResult.serviceTaxonomy}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Explainable Summary, Recurring Pattern, Root-Cause Hypothesis, Evidence */}
              <div className="lg:col-span-7 space-y-5">
                <div>
                  <h4 className="text-xs font-semibold text-slate-500">Explainable Issue Summary</h4>
                  <p className="mt-1 text-sm text-slate-900 leading-relaxed">{analysisResult.issueSummary}</p>
                </div>

                {/* Recurring Pattern Detection Card */}
                <div className="p-4 rounded-md bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-700">Recurring Pattern Assessment</span>
                    <span
                      className={`font-semibold ${
                        analysisResult.recurringPattern.isRecurring ? 'text-red-700' : 'text-[#15803D]'
                      }`}
                    >
                      {analysisResult.recurringPattern.patternType}
                    </span>
                  </div>
                  <p className="text-xs text-slate-800 leading-relaxed">
                    {analysisResult.recurringPattern.recurrenceReasoning}
                  </p>
                  <div className="text-[11px] text-slate-600 pt-1">
                    <span className="font-semibold text-slate-700">Detected Temporal / Repeat Signals: </span>
                    {analysisResult.recurringPattern.temporalIndicators.join(' · ')}
                  </div>
                </div>

                {/* Potential Root Cause Hypothesis Box */}
                <div className="p-4 rounded-md bg-amber-50/70 border border-amber-200 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#9A4A00]">
                      Potential Root Cause (Hypothesis — Requires Officer Verification)
                    </span>
                    {analysisResult.relatedRootCauseClusterId && (
                      <button
                        type="button"
                        onClick={() => onOpenCluster(analysisResult.relatedRootCauseClusterId!)}
                        className="text-xs font-semibold text-[#0B2545] hover:underline whitespace-nowrap"
                      >
                        Inspect Cluster {analysisResult.relatedRootCauseClusterId}
                      </button>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-slate-900 leading-relaxed">
                    {analysisResult.potentialRootCauseHypothesis}
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {analysisResult.hypothesisDisclaimer}
                  </p>
                </div>

                {/* Supporting Textual & Corpus Evidence */}
                <div>
                  <h4 className="text-xs font-semibold text-slate-500">Supporting Evidence Cited by Analysis</h4>
                  <ul className="mt-1.5 space-y-1.5 text-xs text-slate-800 list-disc list-inside leading-relaxed">
                    {analysisResult.evidencePoints.map((ev, idx) => (
                      <li key={idx}>{ev}</li>
                    ))}
                  </ul>
                  {analysisResult.matchedKeywords.length > 0 && (
                    <div className="mt-2 text-[11px] text-slate-500">
                      <span className="font-semibold text-slate-700">Extracted Indicators: </span>
                      {analysisResult.matchedKeywords.join(' · ')}
                    </div>
                  )}
                </div>

                {/* Recommended Officer Verification Steps */}
                <div>
                  <h4 className="text-xs font-semibold text-slate-500">Recommended Officer Verification Steps</h4>
                  <ol className="mt-1.5 space-y-1.5 text-xs text-slate-800 list-decimal list-inside leading-relaxed">
                    {analysisResult.recommendedInvestigation.map((step, idx) => (
                      <li key={idx}>{step}</li>
                    ))}
                  </ol>
                </div>
              </div>

              {/* Right Column: Calibrated Confidence Breakdown, Similar Complaints, Officer Feedback */}
              <div className="lg:col-span-5 space-y-5">
                {/* Calibrated Confidence Breakdown */}
                <div className="p-4 border border-slate-200 rounded-md space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold text-slate-800">Calibrated Confidence Breakdown</h4>
                    <span className="font-mono-tabular text-xs font-bold text-[#0B2545]">
                      {analysisResult.confidenceScore}% avg
                    </span>
                  </div>
                  <div className="space-y-2.5 text-xs">
                    {[
                      { label: 'Category & Department Routing', val: analysisResult.confidenceBreakdown.classification },
                      { label: 'Recurring Pattern Detection', val: analysisResult.confidenceBreakdown.patternDetection },
                      { label: 'Root-Cause Hypothesis (Unverified)', val: analysisResult.confidenceBreakdown.rootCauseHypothesis },
                    ].map((row) => (
                      <div key={row.label} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-600">{row.label}</span>
                          <span className="font-mono-tabular font-semibold text-slate-900">{row.val}%</span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 rounded overflow-hidden">
                          <div
                            className="h-full bg-[#0B2545] rounded"
                            style={{ width: `${row.val}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-600 space-y-1 leading-relaxed">
                    <div>
                      <span className="font-semibold text-slate-800">Rationale:</span> {analysisResult.confidenceRationale}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-800">Limitations:</span> {analysisResult.limitations}
                    </div>
                  </div>
                </div>

                {/* Similar Historical Grievances (Synthetic Corpus) */}
                <div>
                  <h4 className="text-xs font-semibold text-slate-600 mb-2">
                    Similar Historical Complaints — Synthetic Corpus (Never Auto-Merged)
                  </h4>
                  {analysisResult.similarGrievances.length === 0 ? (
                    <p className="text-xs text-slate-500 p-3 border border-slate-200 rounded-md">
                      No closely matching historical grievances found in the current synthetic corpus.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-200 border border-slate-200 rounded-md">
                      {analysisResult.similarGrievances.map((sim) => (
                        <li key={sim.id} className="p-3 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-tabular font-semibold text-[#0B2545]">{sim.id}</span>
                            <span className="font-mono-tabular font-semibold text-[#C25E00]">
                              {sim.similarityScore}% similarity
                            </span>
                          </div>
                          <div className="mt-0.5 text-slate-500">
                            {sim.districtName} · {sim.localityCluster} · {sim.receivedDate} · {sim.status}
                          </div>
                          <p className="mt-1 text-slate-700 line-clamp-2">{sim.summaryText}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Inline Officer Feedback & Category Correction */}
                <form onSubmit={handleFeedbackSubmit} className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-3">
                  <div className="text-xs font-semibold text-slate-900">
                    Officer Feedback &amp; Taxonomy Correction Loop
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="fb-category" className="block text-[11px] text-slate-600 mb-1">
                        Confirm or Correct Category
                      </label>
                      <input
                        id="fb-category"
                        type="text"
                        value={correctedCategory}
                        onChange={(e) => setCorrectedCategory(e.target.value)}
                        className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label htmlFor="fb-rating" className="block text-[11px] text-slate-600 mb-1">
                        Usefulness Rating (1–5)
                      </label>
                      <select
                        id="fb-rating"
                        value={feedbackRating}
                        onChange={(e) => setFeedbackRating(Number(e.target.value))}
                        className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      >
                        <option value={5}>5 — Highly Actionable</option>
                        <option value={4}>4 — Useful Hypothesis</option>
                        <option value={3}>3 — Partially Relevant</option>
                        <option value={2}>2 — Needs Refinement</option>
                        <option value={1}>1 — Incorrect Classification</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="fb-notes" className="block text-[11px] text-slate-600 mb-1">
                      Verification Note or Taxonomy Feedback
                    </label>
                    <input
                      id="fb-notes"
                      type="text"
                      value={feedbackComment}
                      onChange={(e) => setFeedbackComment(e.target.value)}
                      placeholder="e.g., Confirmed PHE pipeline cluster; recommend valve pressure log check."
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                    />
                  </div>
                  {feedbackError && <p className="text-xs text-red-700">{feedbackError}</p>}
                  {feedbackSubmitted && (
                    <p className="text-xs font-medium text-[#15803D]">
                      Officer feedback recorded and added to the audit trail.
                    </p>
                  )}
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0B2545] hover:bg-[#163A6B] rounded-md"
                  >
                    Record Officer Feedback
                  </button>
                </form>
              </div>
            </div>

            {/* Session Analysis History Switcher (compare Live AI vs Simulated Demo or Hindi vs English) */}
            {sessionHistory.length > 1 && (
              <div className="pt-4 border-t border-slate-200 space-y-2">
                <div className="text-xs font-semibold text-slate-700">
                  Recent Analyses in This Session ({sessionHistory.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {sessionHistory.map((hist, idx) => {
                    const isCurrent = hist.analyzedAt === analysisResult.analyzedAt;
                    return (
                      <button
                        key={`${hist.analyzedAt}-${idx}`}
                        type="button"
                        onClick={() => {
                          setAnalysisResult(hist);
                          setInputText(hist.submittedText);
                        }}
                        className={`px-3 py-1.5 text-xs rounded-md border text-left transition-colors ${
                          isCurrent
                            ? 'bg-[#0B2545] text-white border-[#0B2545] font-semibold'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {hist.sourceKind === 'LIVE_AI' ? 'Live Gemini' : 'Simulated Demo'} · {hist.detectedLanguage} · {hist.category} ({hist.confidenceScore}%)
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Anonymized Grievance Register Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-5 border-b border-slate-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-display font-semibold text-slate-900">
                Anonymized Grievance Register (Synthetic Demonstration Corpus)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Showing <span className="font-mono-tabular font-semibold text-slate-800">{filteredGrievances.length}</span> of{' '}
                <span className="font-mono-tabular">{grievances.length}</span> synthetic grievances · Click "Analyze" on any row to inspect with the AI module
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={repeatOnly}
                onChange={(e) => setRepeatOnly(e.target.checked)}
                className="rounded border-slate-300 text-[#0B2545] focus:ring-[#0B2545]"
              />
              <span>Show Repeat Complaints Only</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search grievances in Hindi or English"
                placeholder="Search ID, Hindi/English text, locality..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-[#0B2545]"
              />
            </div>

            <select
              aria-label="Filter by Department"
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value as DepartmentCode | 'ALL')}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white text-slate-800"
            >
              <option value="ALL">All Departments</option>
              {DEPARTMENTS.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by District"
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white text-slate-800"
            >
              <option value="ALL">All 12 Districts</option>
              {MP_DISTRICTS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by Status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as GrievanceStatus | 'ALL')}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white text-slate-800"
            >
              <option value="ALL">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Reopened">Reopened</option>
              <option value="Resolved">Resolved</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-2.5 px-4 whitespace-nowrap">Grievance ID</th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('receivedDate')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    <span>Date</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('districtName')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    <span>District / Cluster</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-4">Department &amp; Category</th>
                <th className="py-2.5 px-4 min-w-[260px]">Synthetic Grievance Description</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('reopenCount')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    <span>Reopens</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">Status</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">AI Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredGrievances.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    No demonstration grievances match the current filters. Try clearing your search or status filter.
                  </td>
                </tr>
              ) : (
                filteredGrievances.map((g) => (
                  <tr key={g.id} className="hover:bg-slate-50/70 align-top">
                    <td className="py-3 px-4 font-mono-tabular font-semibold text-[#0B2545] whitespace-nowrap">
                      {g.id}
                      <div className="font-sans font-normal text-[11px] text-slate-500 mt-0.5">
                        {g.language === 'hi' ? 'Hindi' : 'English'} · {g.isRepeat ? 'Repeat' : 'First report'}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-slate-700 whitespace-nowrap">
                      {g.receivedDate}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{g.districtName}</div>
                      <div className="text-slate-500">{g.localityCluster}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-800">{g.serviceCategory}</div>
                      <div className="text-slate-500">{g.departmentName}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-800 leading-relaxed">
                      <div>{g.summaryText}</div>
                      {g.englishTranslation && (
                        <div className="mt-1 text-[11px] text-slate-500">
                          Translation: {g.englishTranslation}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-slate-800">
                      {g.reopenCount}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-semibold">
                      <span
                        className={
                          g.status === 'Resolved'
                            ? 'text-[#15803D]'
                            : g.status === 'Reopened'
                            ? 'text-red-700'
                            : g.status === 'In Progress'
                            ? 'text-[#0B2545]'
                            : 'text-[#C25E00]'
                        }
                      >
                        {g.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleAnalyzeRegisterRow(g)}
                        aria-label={`Analyze grievance ${g.id}`}
                        className="text-xs font-semibold text-[#0B2545] hover:underline"
                      >
                        Analyze
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
