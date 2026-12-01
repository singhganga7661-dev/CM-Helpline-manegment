# JanSoochna AI — Intelligent Grievance Analytics & Prevention System

> **"From Complaint Management to Problem Prevention."**

JanSoochna AI is a civic-tech analytics and preventive governance web application designed for **Madhya Pradesh, India**. Rather than stopping at complaint ticketing and forwarding, the system analyzes multilingual (Hindi & English) grievance patterns, flags recurring and reopened failures, surfaces explainable root-cause hypotheses, recommends preventive interventions, and tracks post-intervention complaint reduction with full officer accountability and audit trails.

---

## Key Capabilities (All 10 Modules)

1. **Executive Dashboard** — State-level KPIs, monthly grievance inflow vs. resolution vs. repeat trends, department comparisons, district hotspots, and recent AI trend alerts.
2. **Grievance Analytics & AI Analyzer** — Multilingual Hindi/English grievance analysis powered by server-side Gemini API (`gemini-4-hydrogen`) + modular local NLP similarity matching, alongside a searchable, sortable anonymized grievance register.
3. **AI Root-Cause Analysis** — Recurring service-failure clusters with timelines, supporting grievance evidence, confidence scores, limitations, and explicit officer verification workflows (all causes remain hypotheses until verified).
4. **Repeat Complaint Detection** — Near-duplicate similarity detection, side-by-side comparison across time, and reopened-complaint monitoring without auto-merging.
5. **District-Wise Analytics (Interactive MP Map)** — Leaflet + OpenStreetMap spatial visualization across 12 synthetic Madhya Pradesh districts with hotspot, distribution, emerging-trend, and density heatmap views plus department and timeframe filters.
6. **Department Performance** — Comparative systemic bottleneck metrics across 6 core departments (non-punitive, service-delivery focused).
7. **Preventive Recommendations** — Structured preventive interventions linked to evidence with human-in-the-loop officer approval, rejection with reason, and usefulness ratings.
8. **Intervention Tracking** — End-to-end lifecycle tracking (`Pending Review` → `Approved` → `In Progress` → `Completed` → `Effectiveness Under Review`) with officer assignment, deadlines, evidence logging, and pre/post 30-day complaint reduction charts.
9. **Reports and Export** — Interactive previews, trend alert management, and formula-safe CSV exports for all 6 governance reports.
10. **Settings, RBAC & Audit Trail** — Role-based access control across 5 government personas, server-enforced mutation permissions, and an immutable action audit log.

---

## Live vs. Demonstration Components

| Component | Status in Prototype | Notes |
| --- | --- | --- |
| **Multilingual AI Grievance Analysis** | **Live Server-Side Gemini API** (`POST /api/analyze-grievance`) | Calls `gemini-4-hydrogen` via `@google/genai` on the Express server when `GEMINI_API_KEY` is configured. Never exposes API keys to the browser. An explicit offline rule-based NLP demonstration mode is also available if run without an API key. |
| **Express REST API & RBAC Sessions** | **Live Server Runtime** (`server.ts`) | Server-verified role permissions (`Authorization: Bearer` in-memory tokens), input validation, and audit logging. |
| **Interactive MP Map & Charts** | **Live Interactive UI** | Leaflet + OpenStreetMap tiles and Recharts visualizations. |
| **Grievance Corpus & Spatial Coordinates** | **Synthetic Demonstration Data** | Clearly labelled synthetic Hindi/English grievances and aggregated block/ward clusters. Zero citizen PII. Not officially connected to CM Helpline 181. |
| **Database Layer** | **In-Memory Runtime Store + Production SQL Schema** | Runs out-of-the-box with zero external DB setup; complete Supabase/PostgreSQL schema with RLS is included in `database/schema.sql`. |

---

## Local Setup & Scripts

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
# Add GEMINI_API_KEY in .env (or via Secrets panel in AI Studio)

# 3. Start full-stack dev server on port 3000
npm run dev

# 4. Run unit tests (NLP pipeline, analytics math, CSV export safety)
npx tsx --test src/lib/analyticsEngine.test.ts

# 5. Typecheck and build for production
npm run lint
npm run build
```

---

## Governance & Privacy-by-Design Safeguards

- **Zero Citizen PII**: Only anonymized grievance IDs (`MP-DEMO-2026-XXXX`) and aggregated ward/block clusters appear in the platform.
- **Hypothesis-First AI**: Potential root causes are always labelled as explainable hypotheses requiring human verification.
- **No Auto-Merging or Automated Officer Scoring**: Near-duplicates require manual officer review, and departmental metrics identify systemic infrastructure/process bottlenecks rather than punishing individuals.
- **Immutable Audit Trail**: Every verification, approval, rejection, status update, feedback submission, and CSV export is logged with actor role and timestamp.
