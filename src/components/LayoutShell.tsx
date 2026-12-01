import React, { useState } from 'react';
import {
  Activity,
  Building2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  CopyCheck,
  FileSpreadsheet,
  GitBranch,
  LayoutDashboard,
  Lightbulb,
  MapPin,
  Menu,
  Settings,
  X,
} from 'lucide-react';
import { DemoUserAccount, PageId } from '../types/grievance';

interface LayoutShellProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  currentUser: DemoUserAccount;
  users: DemoUserAccount[];
  onSwitchUser: (userId: string) => void;
  geminiConfigured: boolean;
  unacknowledgedAlertsCount: number;
  pendingRecommendationsCount: number;
  children: React.ReactNode;
}

interface NavItem {
  id: PageId;
  label: string;
  section: 'Intelligence' | 'Operations' | 'Governance';
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Executive Dashboard', section: 'Intelligence', icon: LayoutDashboard },
  { id: 'analytics', label: 'Grievance Analytics', section: 'Intelligence', icon: Activity },
  { id: 'root-causes', label: 'AI Root-Cause Analysis', section: 'Intelligence', icon: GitBranch },
  { id: 'repeats', label: 'Repeat Detection', section: 'Intelligence', icon: CopyCheck },
  { id: 'districts', label: 'District-Wise Map', section: 'Intelligence', icon: MapPin },
  { id: 'departments', label: 'Department Scorecard', section: 'Operations', icon: Building2 },
  { id: 'recommendations', label: 'Preventive Actions', section: 'Operations', icon: Lightbulb },
  { id: 'interventions', label: 'Intervention Tracking', section: 'Operations', icon: ClipboardCheck },
  { id: 'reports', label: 'Reports & Export', section: 'Governance', icon: FileSpreadsheet },
  { id: 'settings', label: 'Settings & Access', section: 'Governance', icon: Settings },
];

const PAGE_TITLES: Record<PageId, { section: string; title: string }> = {
  dashboard: { section: 'Madhya Pradesh', title: 'Executive Overview' },
  analytics: { section: 'Intelligence', title: 'Grievance Analytics & AI Analyzer' },
  'root-causes': { section: 'Intelligence', title: 'AI Root-Cause Analysis' },
  repeats: { section: 'Intelligence', title: 'Duplicate & Repeat Detection' },
  districts: { section: 'Spatial Intelligence', title: 'District-Wise Analytics Map' },
  departments: { section: 'Operations', title: 'Department Performance Scorecard' },
  recommendations: { section: 'Prevention', title: 'Preventive Recommendations' },
  interventions: { section: 'Prevention', title: 'Intervention Tracking' },
  reports: { section: 'Governance', title: 'Reports, Trend Alerts & CSV Export' },
  settings: { section: 'Governance', title: 'Settings, Role Access & Audit Trail' },
};

function CivicEmblem({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="8" fill="#13345E" stroke="#2D5282" strokeWidth="1" />
      {/* Stylized 12-spoke Civic Chakra Emblem */}
      <circle cx="18" cy="18" r="10" stroke="#F59E0B" strokeWidth="1.6" />
      <circle cx="18" cy="18" r="2.2" fill="#FFFFFF" />
      <path
        d="M18 8V14M18 22V28M8 18H14M22 18H28M10.9 10.9L15.1 15.1M20.9 20.9L25.1 25.1M25.1 10.9L20.9 15.1M15.1 20.9L10.9 25.1"
        stroke="#E2E8F0"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path d="M6 31.5H30" stroke="#15803D" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function LayoutShell({
  activePage,
  onNavigate,
  currentUser,
  users,
  onSwitchUser,
  geminiConfigured,
  unacknowledgedAlertsCount,
  pendingRecommendationsCount,
  children,
}: LayoutShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const pageMeta = PAGE_TITLES[activePage];
  const sections: Array<'Intelligence' | 'Operations' | 'Governance'> = ['Intelligence', 'Operations', 'Governance'];

  const handleSelectPage = (page: PageId) => {
    onNavigate(page);
    setMobileMenuOpen(false);
  };

  const getItemCounter = (id: PageId): number | null => {
    if (id === 'reports' && unacknowledgedAlertsCount > 0) return unacknowledgedAlertsCount;
    if (id === 'recommendations' && pendingRecommendationsCount > 0) return pendingRecommendationsCount;
    return null;
  };

  return (
    <div className="min-h-screen flex bg-[#F4F6F9] text-slate-900">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 bg-[#0B2545] text-slate-100 border-r border-[#173963] z-30 transition-[width] duration-200 ${
          sidebarCollapsed ? 'lg:w-[74px]' : 'lg:w-64'
        }`}
      >
        {/* Top Tricolour Civic Strip inside Sidebar */}
        <div className="h-[3px] w-full flex shrink-0" aria-hidden="true">
          <div className="w-1/3 bg-[#E67E22]" />
          <div className="w-1/3 bg-white/90" />
          <div className="w-1/3 bg-[#15803D]" />
        </div>

        {/* Brand Header */}
        <div className={`px-4 py-4 border-b border-white/10 flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between gap-2'}`}>
          <button
            type="button"
            onClick={() => handleSelectPage('dashboard')}
            className="flex items-center gap-3 text-left min-w-0 focus:outline-none"
            title="JanSoochna AI — Executive Overview"
          >
            <CivicEmblem className="w-9 h-9 shrink-0" />
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <div className="font-display text-[15px] font-bold tracking-tight text-white truncate">
                  JanSoochna AI
                </div>
                <div className="text-[11px] text-slate-300 truncate">
                  जनसूचना · Madhya Pradesh
                </div>
              </div>
            )}
          </button>

          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="p-1.5 rounded-md text-slate-300 hover:bg-white/10 hover:text-white transition-colors shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
        </div>

        {sidebarCollapsed && (
          <div className="py-2 flex justify-center border-b border-white/10">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="p-1.5 rounded-md text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5" aria-label="Primary Navigation">
          {sections.map((section) => (
            <div key={section}>
              {!sidebarCollapsed && (
                <div className="px-3 mb-1.5 text-[11px] font-semibold text-slate-400 tracking-wide">
                  {section}
                </div>
              )}
              <ul className="space-y-0.5">
                {NAV_ITEMS.filter((item) => item.section === section).map((item) => {
                  const Icon = item.icon;
                  const isActive = activePage === item.id;
                  const counter = getItemCounter(item.id);
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectPage(item.id)}
                        aria-current={isActive ? 'page' : undefined}
                        aria-label={item.label}
                        title={sidebarCollapsed ? item.label : undefined}
                        className={`w-full flex items-center ${
                          sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-3'
                        } py-2 text-[13px] rounded-md transition-colors whitespace-nowrap ${
                          isActive
                            ? 'bg-white text-[#0B2545] font-semibold shadow-sm'
                            : 'text-slate-200 hover:bg-white/10 hover:text-white font-normal'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#C25E00]' : 'text-slate-300'}`}
                            aria-hidden="true"
                          />
                          {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                        </span>
                        {!sidebarCollapsed && counter !== null && (
                          <span
                            className={`font-mono-tabular text-[11px] font-semibold ${
                              isActive ? 'text-[#C25E00]' : 'text-amber-300'
                            }`}
                          >
                            {counter}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Bottom Governance & Prototype Transparency Box */}
        {!sidebarCollapsed && (
          <div className="px-4 py-3.5 border-t border-white/10 bg-[#081C36] text-[11px] text-slate-300 space-y-1.5">
            <div className="font-semibold text-white">Prototype Governance Notice</div>
            <p className="leading-relaxed text-slate-300">
              Synthetic Madhya Pradesh corpus · Zero citizen PII · Not officially connected to CM Helpline 181.
            </p>
            <div className="pt-1 text-slate-300">
              AI Mode:{' '}
              <span className="text-white font-medium">
                {geminiConfigured ? 'Live Gemini API' : 'Offline NLP Demo'}
              </span>
            </div>
          </div>
        )}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#0B2545] text-slate-100 flex flex-col h-full z-10 shadow-xl">
            <div className="h-[3px] w-full flex shrink-0" aria-hidden="true">
              <div className="w-1/3 bg-[#E67E22]" />
              <div className="w-1/3 bg-white/90" />
              <div className="w-1/3 bg-[#15803D]" />
            </div>
            <div className="flex items-center justify-between px-4 py-4 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <CivicEmblem className="w-8 h-8 shrink-0" />
                <div>
                  <div className="font-display text-sm font-bold text-white">JanSoochna AI</div>
                  <div className="text-[11px] text-slate-300">जनसूचना · Madhya Pradesh</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 rounded-md text-slate-200 hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-4 py-3 border-b border-white/10">
              <label htmlFor="mobile-role-select" className="block text-[11px] text-slate-300 mb-1">
                Active Officer Role
              </label>
              <select
                id="mobile-role-select"
                value={currentUser.id}
                onChange={(e) => onSwitchUser(e.target.value)}
                className="w-full text-xs font-medium text-slate-900 bg-white rounded-md px-2.5 py-2"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.role}
                  </option>
                ))}
              </select>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-4" aria-label="Mobile Navigation">
              {sections.map((section) => (
                <div key={section}>
                  <div className="px-3 mb-1 text-[11px] font-semibold text-slate-400">{section}</div>
                  <ul className="space-y-1">
                    {NAV_ITEMS.filter((item) => item.section === section).map((item) => {
                      const Icon = item.icon;
                      const isActive = activePage === item.id;
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => handleSelectPage(item.id)}
                            className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm rounded-md text-left ${
                              isActive
                                ? 'bg-white text-[#0B2545] font-semibold'
                                : 'text-slate-200 hover:bg-white/10'
                            }`}
                          >
                            <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>{item.label}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-200 ${
          sidebarCollapsed ? 'lg:pl-[74px]' : 'lg:pl-64'
        }`}
      >
        {/* Top Utility Header */}
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-md text-slate-700 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="hidden sm:inline text-slate-500 whitespace-nowrap">{pageMeta.section}</span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">/</span>
              <h1 className="font-display font-semibold text-[#0B2545] truncate text-sm sm:text-base">
                {pageMeta.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden md:flex items-center gap-2">
              <label htmlFor="active-role-select" className="text-xs text-slate-500 whitespace-nowrap">
                Role
              </label>
              <select
                id="active-role-select"
                value={currentUser.id}
                onChange={(e) => onSwitchUser(e.target.value)}
                className="text-xs font-medium text-slate-800 bg-[#F8FAFC] border border-slate-200 rounded-md px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 max-w-[220px] truncate"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.role}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => handleSelectPage('analytics')}
              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0B2545] hover:bg-[#163A6B] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Analyze Grievance
            </button>
          </div>
        </header>

        {/* Subtle Indian Civic Tricolour Accent Hairline */}
        <div className="h-[2px] w-full flex shrink-0" aria-hidden="true">
          <div className="w-1/3 bg-[#D97706]" />
          <div className="w-1/3 bg-[#0B2545]" />
          <div className="w-1/3 bg-[#15803D]" />
        </div>

        {/* Viewport Container */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        <footer className="border-t border-slate-200 bg-white px-6 py-3 text-xs text-slate-500 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            JanSoochna AI (जनसूचना एआई) · Madhya Pradesh Grievance Analytics &amp; Prevention Prototype · Synthetic Demonstration Dataset
          </div>
          <div className="flex items-center gap-3 whitespace-nowrap">
            <span>Zero Citizen PII</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => handleSelectPage('settings')}
              className="text-[#0B2545] hover:underline font-medium"
            >
              RBAC &amp; Audit Trail
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
