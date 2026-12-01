-- JanSoochna AI — PostgreSQL / Supabase Production Schema
-- Privacy-by-design: No raw citizen PII (names, phone numbers, street addresses) stored in analytics tables.
-- All grievance analytics operate on anonymized grievance IDs and aggregated block/ward locality clusters.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Reference Tables
CREATE TABLE IF NOT EXISTS departments (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  avg_resolution_target_days INTEGER NOT NULL DEFAULT 14,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS districts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  division TEXT NOT NULL,
  latitude NUMERIC(9, 6) NOT NULL,
  longitude NUMERIC(9, 6) NOT NULL
);

-- 2. Officer Profiles & Role-Based Access Control (links to Supabase auth.users)
CREATE TYPE officer_role AS ENUM (
  'Government Department Administrator',
  'District-Level Officer',
  'Departmental Grievance Officer',
  'Data Analyst',
  'System Administrator'
);

CREATE TABLE IF NOT EXISTS officer_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE,
  designation TEXT NOT NULL,
  role officer_role NOT NULL DEFAULT 'Data Analyst',
  department_scope TEXT NOT NULL,
  district_scope TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Anonymized Grievances Table
CREATE TABLE IF NOT EXISTS grievances (
  id TEXT PRIMARY KEY,
  received_date DATE NOT NULL,
  resolved_date DATE,
  district_id TEXT NOT NULL REFERENCES districts(id),
  locality_cluster TEXT NOT NULL,
  department_code TEXT NOT NULL REFERENCES departments(code),
  service_category TEXT NOT NULL,
  language_code TEXT NOT NULL CHECK (language_code IN ('hi', 'en', 'hi-en')),
  summary_text TEXT NOT NULL,
  english_translation TEXT,
  status TEXT NOT NULL CHECK (status IN ('Pending', 'In Progress', 'Resolved', 'Reopened')),
  is_repeat BOOLEAN NOT NULL DEFAULT FALSE,
  reopen_count INTEGER NOT NULL DEFAULT 0,
  repeat_group_id TEXT,
  root_cause_cluster_id TEXT,
  resolution_days INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_grievances_dept_district ON grievances(department_code, district_id);
CREATE INDEX IF NOT EXISTS idx_grievances_received_date ON grievances(received_date DESC);
CREATE INDEX IF NOT EXISTS idx_grievances_repeat ON grievances(is_repeat, reopen_count);

-- 4. Root-Cause Clusters (Always stored as explainable hypotheses until officer verification)
CREATE TABLE IF NOT EXISTS root_cause_clusters (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  department_code TEXT NOT NULL REFERENCES departments(code),
  service_category TEXT NOT NULL,
  district_id TEXT NOT NULL REFERENCES districts(id),
  locality_cluster TEXT NOT NULL,
  potential_root_cause TEXT NOT NULL,
  supporting_evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
  recommended_investigation JSONB NOT NULL DEFAULT '[]'::jsonb,
  confidence_score INTEGER NOT NULL CHECK (confidence_score BETWEEN 0 AND 100),
  limitations TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'Hypothesis — Pending Officer Review'
    CHECK (verification_status IN (
      'Hypothesis — Pending Officer Review',
      'Verified by Officer',
      'Rejected — Alternate Cause Logged'
    )),
  verified_cause_note TEXT,
  verified_by_officer_id UUID REFERENCES officer_profiles(id),
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Preventive Recommendations (Human-in-the-loop approval required)
CREATE TABLE IF NOT EXISTS preventive_recommendations (
  id TEXT PRIMARY KEY,
  root_cause_cluster_id TEXT NOT NULL REFERENCES root_cause_clusters(id),
  title TEXT NOT NULL,
  problem_description TEXT NOT NULL,
  supporting_evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
  suggested_interventions JSONB NOT NULL DEFAULT '[]'::jsonb,
  responsible_department_code TEXT NOT NULL REFERENCES departments(code),
  district_id TEXT NOT NULL REFERENCES districts(id),
  priority TEXT NOT NULL CHECK (priority IN ('High', 'Medium', 'Standard')),
  expected_outcome TEXT NOT NULL,
  verification_method TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending Officer Review'
    CHECK (status IN ('Pending Officer Review', 'Approved for Tracking', 'Rejected with Reason')),
  decision_reason TEXT,
  decided_by_officer_id UUID REFERENCES officer_profiles(id),
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Intervention Tracking
CREATE TABLE IF NOT EXISTS interventions (
  id TEXT PRIMARY KEY,
  recommendation_id TEXT REFERENCES preventive_recommendations(id),
  root_cause_cluster_id TEXT REFERENCES root_cause_clusters(id),
  title TEXT NOT NULL,
  department_code TEXT NOT NULL REFERENCES departments(code),
  district_id TEXT NOT NULL REFERENCES districts(id),
  locality_cluster TEXT NOT NULL,
  assigned_officer_role TEXT NOT NULL,
  deadline DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending Review'
    CHECK (status IN ('Pending Review', 'Approved', 'In Progress', 'Completed', 'Effectiveness Under Review')),
  action_plan TEXT NOT NULL,
  expected_outcome TEXT NOT NULL,
  verification_method TEXT NOT NULL,
  rejection_reason TEXT,
  baseline_monthly_complaints INTEGER NOT NULL DEFAULT 0,
  post_intervention_complaints INTEGER NOT NULL DEFAULT 0,
  monitoring_window_days INTEGER NOT NULL DEFAULT 30,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS intervention_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  intervention_id TEXT NOT NULL REFERENCES interventions(id) ON DELETE CASCADE,
  recorded_by TEXT NOT NULL,
  note TEXT NOT NULL,
  reference_code TEXT NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Officer Feedback Loop (Improves taxonomy mapping & hypothesis calibration)
CREATE TABLE IF NOT EXISTS officer_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  officer_profile_id UUID REFERENCES officer_profiles(id),
  officer_role officer_role NOT NULL,
  target_type TEXT NOT NULL CHECK (target_type IN ('grievance_analysis', 'root_cause', 'recommendation')),
  target_id TEXT NOT NULL,
  action TEXT NOT NULL,
  corrected_category TEXT,
  corrected_department TEXT,
  verified_cause TEXT,
  usefulness_rating INTEGER CHECK (usefulness_rating BETWEEN 1 AND 5),
  comments TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Immutable Audit Trail
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_profile_id UUID REFERENCES officer_profiles(id),
  actor_role officer_role NOT NULL,
  actor_label TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  details TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);

-- Enable Row-Level Security (RLS) for Supabase deployments
ALTER TABLE grievances ENABLE ROW LEVEL SECURITY;
ALTER TABLE root_cause_clusters ENABLE ROW LEVEL SECURITY;
ALTER TABLE preventive_recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE interventions ENABLE ROW LEVEL SECURITY;
ALTER TABLE officer_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
