import { useState } from 'react';
import {
  ArrowRight,
  CalendarCheck,
  Check,
  Copy,
  Download,
  FileText,
  FolderOpen,
  Layers,
  Link2,
  Lock,
  LogOut,
  Package,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  CustomerOrderSummary,
  CustomerUser,
  QuotationRecord,
  ReservationRecord,
  SavedProject,
} from '../lib/apiClient';
import {
  computeHouseMetrics,
  ConfigState,
  createInitialConfig,
  HOUSE_PRESETS,
  HouseMetrics,
  PresetId,
} from '../lib/cassetteMath';
import { formatMoney, SiteSettings } from '../lib/siteSettings';

interface CustomerDashboardWorkspaceProps {
  customerUser: CustomerUser | null;
  customerAuthLoading: boolean;
  projects: SavedProject[];
  orders: CustomerOrderSummary[];
  quotations?: QuotationRecord[];
  reservations?: ReservationRecord[];
  projectsLoading: boolean;
  activeProjectId: string | null;
  currentConfig: ConfigState;
  currentMetrics: HouseMetrics;
  siteSettings: SiteSettings;
  onLogin: (payload: { email: string; password: string }) => Promise<void>;
  onRegister: (payload: { fullName: string; email: string; password: string }) => Promise<void>;
  onLogout: () => Promise<void>;
  onRefresh: () => Promise<void>;
  onSaveCurrentAsProject: (name: string, notes: string) => Promise<void>;
  onOpenProjectInStudio: (project: SavedProject) => void;
  onDuplicateProject: (projectId: string) => Promise<void>;
  onDeleteProject: (projectId: string) => Promise<void>;
  onRequestQuoteForProject: (project: SavedProject) => void;
  onOpenPresetInStudio: (presetId: PresetId) => void;
  onOpenQuotationInStudio?: (quotation: QuotationRecord) => void;
  onTrackOrder: (orderId: string, email: string) => void;
  onOpenCatalogue: () => void;
  onOpenStaffPortal: () => void;
}

const INPUT_CLASS =
  'w-full px-4 py-2.5 rounded-2xl bg-[#F7F8F7] border border-[#E3E5E2] text-sm text-[#131314] focus:outline-none focus:bg-white focus:border-[#131314] transition-colors';

export function CustomerDashboardWorkspace({
  customerUser,
  customerAuthLoading,
  projects,
  orders,
  quotations = [],
  reservations = [],
  projectsLoading,
  activeProjectId,
  currentConfig,
  currentMetrics,
  siteSettings,
  onLogin,
  onRegister,
  onLogout,
  onRefresh,
  onSaveCurrentAsProject,
  onOpenProjectInStudio,
  onDuplicateProject,
  onDeleteProject,
  onRequestQuoteForProject,
  onOpenPresetInStudio,
  onOpenQuotationInStudio,
  onTrackOrder,
  onOpenCatalogue,
  onOpenStaffPortal,
}: CustomerDashboardWorkspaceProps) {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectNotes, setNewProjectNotes] = useState('');
  const [projectBusy, setProjectBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError(null);
    try {
      if (authMode === 'register') {
        await onRegister({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
        });
        setFullName('');
        setPassword('');
      } else {
        await onLogin({
          email: email.trim(),
          password,
        });
        setPassword('');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newProjectName.trim();
    if (trimmed.length < 2) {
      setActionError('Enter a project name (at least 2 characters).');
      return;
    }
    setProjectBusy(true);
    setActionError(null);
    try {
      await onSaveCurrentAsProject(trimmed, newProjectNotes.trim());
      setNewProjectName('');
      setNewProjectNotes('');
      setNotice(`Saved "${trimmed}" to your SQL project library.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to save project.');
    } finally {
      setProjectBusy(false);
    }
  };

  const handleCopyShare = async (project: SavedProject) => {
    const url = `${window.location.origin}/studio?shared=${project.shareToken}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(project.id);
      window.setTimeout(() => setCopiedId(null), 2200);
    } catch {
      setNotice(`Shareable Studio URL: ${url}`);
    }
  };

  const handleDownloadQuotationPdf = async (q: QuotationRecord) => {
    try {
      const cfg =
        q.config ??
        createInitialConfig((q.presetId in HOUSE_PRESETS ? q.presetId : 'base') as PresetId);
      const qMetrics = computeHouseMetrics(cfg, siteSettings);
      const { downloadArchitecturalPdfProposal } = await import('../lib/pdfProposal');
      await downloadArchitecturalPdfProposal({
        config: cfg,
        metrics: qMetrics,
        siteSettings,
        hillsidePitchDeg: 14,
        proposalRef: q.id,
        validUntil: q.validUntil,
        customerName: q.clientName,
        customerEmail: q.email,
      });
      setNotice(`Downloaded 3-page Architectural Proposal PDF for ${q.id}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to generate PDF proposal.');
    }
  };

  const activePreset = HOUSE_PRESETS[currentConfig.presetId];

  return (
    <section
      className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8"
      data-testid="customer-dashboard-workspace"
    >
      {/* Top Executive Header */}
      <div className="bg-white border border-[#E3E5E2] rounded-[28px] p-6 sm:p-8 shadow-[0_12px_36px_-24px_rgba(19,19,20,0.08)] flex flex-wrap items-start justify-between gap-6">
        <div className="space-y-1.5 max-w-2xl">
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#131314] tracking-tight">
            {customerUser ? `Welcome, ${customerUser.fullName}` : 'My Projects'}
          </h1>
          <p className="text-sm text-[#5E6063] leading-relaxed">
            Save modular timber house configurations, compare bay layouts, and track yard quotes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onOpenPresetInStudio(currentConfig.presetId)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] transition-colors cursor-pointer"
          >
            Open Reality Studio
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onOpenCatalogue}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-medium bg-[#EFF1EE] text-[#131314] hover:bg-[#E3E5E2] transition-colors cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            Cassette Library
          </button>
          {customerUser && (
            <button
              type="button"
              onClick={() => void onLogout()}
              data-testid="customer-logout-btn"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-medium border border-[#E3E5E2] text-[#5E6063] hover:text-[#131314] hover:border-[#131314] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Sign Out
            </button>
          )}
        </div>
      </div>

      {/* Notices */}
      {(notice || actionError) && (
        <div
          role={actionError ? 'alert' : 'status'}
          className={`rounded-2xl px-5 py-3.5 text-xs flex items-center justify-between gap-3 border ${
            actionError
              ? 'bg-[#FCECEC] border-[#F3C8C5] text-[#B3261E]'
              : 'bg-[#E7F4EC] border-[#C3E2CF] text-[#1F6E43]'
          }`}
        >
          <span>{actionError || notice}</span>
          <button
            type="button"
            onClick={() => {
              setNotice(null);
              setActionError(null);
            }}
            className="underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Authentication Gate when signed out */}
      {customerAuthLoading ? (
        <div className="bg-white border border-[#E3E5E2] rounded-[28px] p-12 text-center font-mono text-xs text-[#5E6063]">
          Verifying client session...
        </div>
      ) : !customerUser ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 bg-white border border-[#E3E5E2] rounded-[28px] p-6 sm:p-8 shadow-[0_12px_36px_-24px_rgba(19,19,20,0.08)] space-y-5">
            <div className="flex items-center justify-between gap-3 border-b border-[#E3E5E2] pb-4">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#131314]">
                  {authMode === 'register' ? 'Create Account' : 'Sign In'}
                </h2>
              </div>
              <div className="inline-flex p-1 rounded-full bg-[#EFF1EE] border border-[#E3E5E2]">
                <button
                  type="button"
                  data-testid="customer-tab-register"
                  onClick={() => {
                    setAuthMode('register');
                    setAuthError(null);
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                    authMode === 'register'
                      ? 'bg-[#131314] text-[#F2F3F1] font-semibold'
                      : 'text-[#5E6063] hover:text-[#131314]'
                  }`}
                >
                  Sign Up
                </button>
                <button
                  type="button"
                  data-testid="customer-tab-login"
                  onClick={() => {
                    setAuthMode('login');
                    setAuthError(null);
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                    authMode === 'login'
                      ? 'bg-[#131314] text-[#F2F3F1] font-semibold'
                      : 'text-[#5E6063] hover:text-[#131314]'
                  }`}
                >
                  Sign In
                </button>
              </div>
            </div>

            {authError && (
              <div
                role="alert"
                className="rounded-2xl bg-[#FCECEC] border border-[#F3C8C5] px-4 py-3 text-xs text-[#B3261E]"
              >
                {authError}
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {authMode === 'register' && (
                <div>
                  <label
                    htmlFor="customer-full-name"
                    className="block font-mono text-[11px] text-[#5E6063] mb-1.5"
                  >
                    Full Name
                  </label>
                  <input
                    id="customer-full-name"
                    data-testid="customer-fullname-input"
                    type="text"
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Carla Thompson"
                    className={INPUT_CLASS}
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="customer-email"
                  className="block font-mono text-[11px] text-[#5E6063] mb-1.5"
                >
                  Email Address
                </label>
                <input
                  id="customer-email"
                  data-testid="customer-email-input"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label
                  htmlFor="customer-password"
                  className="block font-mono text-[11px] text-[#5E6063] mb-1.5"
                >
                  Password {authMode === 'register' ? '(min 8 characters)' : ''}
                </label>
                <input
                  id="customer-password"
                  data-testid="customer-password-input"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className={INPUT_CLASS}
                />
              </div>

              <button
                type="submit"
                disabled={authBusy}
                data-testid="customer-auth-submit"
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-full bg-[#131314] text-[#F2F3F1] text-sm font-semibold hover:bg-[#282A2C] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                {authBusy
                  ? 'Authenticating...'
                  : authMode === 'register'
                    ? 'Create Client Account & Open Dashboard'
                    : 'Sign In to My Projects'}
              </button>
            </form>
          </div>

          <aside className="lg:col-span-6 space-y-5">
            <div className="bg-[#131314] text-[#F2F3F1] rounded-[28px] p-6 sm:p-8 space-y-4">
              <div className="flex items-center gap-2 text-[#D9A77A] font-mono text-[11px] uppercase tracking-[0.14em]">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                Why Create a Client Account?
              </div>
              <ul className="space-y-3 text-sm text-[#C4C7C5]">
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#D9A77A] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong className="text-white">Saved House Builds:</strong> Keep unlimited
                    configured layouts, bay swaps, and bill-of-materials revisions in one place.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#D9A77A] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong className="text-white">Private Project Library:</strong> Every saved
                    build stays private to your account across visits.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#D9A77A] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong className="text-white">Yard Requisitions:</strong> Follow every quote
                    request and mill schedule update directly.
                  </span>
                </li>
              </ul>

              <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                <span className="font-mono text-[11px] text-[#8E918F]">
                  Looking for Kingston Mill administration?
                </span>
                <button
                  type="button"
                  onClick={onOpenStaffPortal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium bg-[#282A2C] text-[#F2F3F1] hover:bg-[#383A3D] cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5 text-[#D9A77A]" aria-hidden="true" />
                  Staff Portal
                </button>
              </div>
            </div>

            <div className="bg-white border border-[#E3E5E2] rounded-[28px] p-6 space-y-3">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#5E6063]">
                Active Studio Configuration Ready to Save
              </p>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-display text-lg font-semibold text-[#131314]">
                    {activePreset.name} ·{' '}
                    {currentConfig.presetId === 'one-piece'
                      ? '1 Standalone Cassette'
                      : `${currentMetrics.baysX}×${currentMetrics.baysZ} Bays`}
                  </p>
                  <p className="font-mono text-xs text-[#5E6063] tabular-nums">
                    {currentMetrics.totalCassettes} total cassettes ·{' '}
                    {formatMoney(currentMetrics.grandTotalJmd, siteSettings)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenPresetInStudio(currentConfig.presetId)}
                  className="px-4 py-2 rounded-full text-xs font-medium bg-[#EFF1EE] text-[#131314] hover:bg-[#E3E5E2] cursor-pointer"
                >
                  Inspect in Studio
                </button>
              </div>
            </div>
          </aside>
        </div>
      ) : (
        /* Authenticated Customer Dashboard */
        <div className="space-y-8">
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E3E5E2] rounded-[24px] p-5 space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#5E6063]">
                Client Account
              </p>
              <p className="text-sm font-semibold text-[#131314] truncate" data-testid="customer-profile-email">
                {customerUser.email}
              </p>
              <p className="font-mono text-[11px] text-[#1F6E43]">
                Signed In
              </p>
            </div>
            <div className="bg-white border border-[#E3E5E2] rounded-[24px] p-5 space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#5E6063]">
                Saved Projects
              </p>
              <p className="font-mono text-2xl font-semibold text-[#131314] tabular-nums" data-testid="saved-projects-count">
                {projects.length}
              </p>
              <p className="font-mono text-[11px] text-[#5E6063]">Saved configurations</p>
            </div>
            <div className="bg-white border border-[#E3E5E2] rounded-[24px] p-5 space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#5E6063]">
                Commercial Activity
              </p>
              <p className="font-mono text-2xl font-semibold text-[#131314] tabular-nums">
                {orders.length + quotations.length + reservations.length}
              </p>
              <p className="font-mono text-[11px] text-[#5E6063]">
                {quotations.length} quotes · {reservations.length} slots · {orders.length} orders
              </p>
            </div>
            <div className="bg-[#131314] text-[#F2F3F1] rounded-[24px] p-5 space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#D9A77A]">
                Active Studio Draft
              </p>
              <p className="font-display text-lg font-semibold text-white">
                {activePreset.name} ({currentMetrics.totalCassettes} pcs)
              </p>
              <p className="font-mono text-[11px] text-[#C4C7C5] tabular-nums">
                {formatMoney(currentMetrics.grandTotalJmd, siteSettings)}
              </p>
            </div>
          </div>

          {/* Save Current Studio Configuration Form */}
          <form
            onSubmit={handleCreateProject}
            className="bg-white border border-[#E3E5E2] rounded-[28px] p-6 space-y-4 shadow-[0_12px_36px_-24px_rgba(19,19,20,0.08)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8F5B30]">
                  Save Active Reality Studio Configuration
                </p>
                <h2 className="font-display text-xl font-semibold text-[#131314]">
                  Snapshot Current {activePreset.name} Build ({currentMetrics.baysX}×{currentMetrics.baysZ} · {currentMetrics.totalCassettes} Cassettes)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => void onRefresh()}
                disabled={projectsLoading}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium bg-[#EFF1EE] text-[#131314] hover:bg-[#E3E5E2] cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${projectsLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                Refresh
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-5">
                <label htmlFor="new-project-name" className="sr-only">
                  Project Name
                </label>
                <input
                  id="new-project-name"
                  data-testid="dashboard-project-name-input"
                  type="text"
                  required
                  minLength={2}
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  placeholder="Project name (e.g. Irish Town Ridge Cabin v1)"
                  className={INPUT_CLASS}
                />
              </div>
              <div className="md:col-span-5">
                <label htmlFor="new-project-notes" className="sr-only">
                  Site Notes
                </label>
                <input
                  id="new-project-notes"
                  type="text"
                  value={newProjectNotes}
                  onChange={(e) => setNewProjectNotes(e.target.value)}
                  placeholder="Optional parcel / orientation notes"
                  className={INPUT_CLASS}
                />
              </div>
              <div className="md:col-span-2">
                <button
                  type="submit"
                  disabled={projectBusy}
                  data-testid="dashboard-save-project-btn"
                  className="w-full h-full min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#131314] text-[#F2F3F1] text-xs font-semibold hover:bg-[#282A2C] disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  {projectBusy ? 'Saving...' : 'Save Project'}
                </button>
              </div>
            </div>
          </form>

          {/* Saved Projects List */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-semibold text-[#131314]">
                My Saved Projects ({projects.length})
              </h2>
            </div>

            {projects.length === 0 ? (
              <div className="bg-white border border-dashed border-[#D6D9D5] rounded-[28px] p-10 text-center space-y-3">
                <FolderOpen className="w-8 h-8 text-[#8E918F] mx-auto" aria-hidden="true" />
                <p className="font-display text-lg font-semibold text-[#131314]">
                  No saved projects yet
                </p>
                <p className="text-xs text-[#5E6063] max-w-md mx-auto">
                  Save the active Studio configuration above, or launch any canonical model below and
                  save directly from Reality Studio.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" data-testid="saved-projects-grid">
                {projects.map((project) => {
                  const isActive = activeProjectId === project.id;
                  const preset = HOUSE_PRESETS[project.presetId] ?? HOUSE_PRESETS.base;
                  const totalJmd = Number(project.metrics.grandTotalJmd ?? 0);
                  const totalCassettes = Number(project.metrics.totalCassettes ?? 0);
                  const baysX = Number(project.metrics.baysX ?? preset.baysX);
                  const baysZ = Number(project.metrics.baysZ ?? preset.baysZ);

                  return (
                    <article
                      key={project.id}
                      data-testid={`saved-project-card-${project.id}`}
                      className={`bg-white rounded-[24px] p-5 border flex flex-col justify-between gap-4 transition-all ${
                        isActive
                          ? 'border-[#131314] shadow-[0_14px_36px_-22px_rgba(19,19,20,0.28)]'
                          : 'border-[#E3E5E2] hover:border-[#131314]/40'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-[#8F5B30]">
                              <span>{project.id}</span>
                              <span>· v{project.version}</span>
                              <span>· {project.status}</span>
                            </div>
                            <h3 className="font-display text-lg font-semibold text-[#131314] mt-0.5 truncate">
                              {project.name}
                            </h3>
                          </div>
                          {isActive && (
                            <span className="px-2.5 py-1 rounded-full bg-[#E7F4EC] text-[#1F6E43] font-mono text-[10px] font-semibold shrink-0">
                              Active
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-2.5 rounded-2xl bg-[#F7F8F7] border border-[#E3E5E2] p-3 font-mono text-xs tabular-nums">
                          <div>
                            <span className="block text-[10px] text-[#5E6063]">Model &amp; Grid</span>
                            <span className="font-semibold text-[#131314]">
                              {preset.name} ({project.presetId === 'one-piece' ? '1 pc' : `${baysX}×${baysZ}`})
                            </span>
                          </div>
                          <div>
                            <span className="block text-[10px] text-[#5E6063]">Total Cassettes</span>
                            <span className="font-semibold text-[#131314]">{totalCassettes} pcs</span>
                          </div>
                          <div>
                            <span className="block text-[10px] text-[#5E6063]">Yard Estimate</span>
                            <span className="font-semibold text-[#131314]">
                              {formatMoney(totalJmd, siteSettings)}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[10px] text-[#5E6063]">View Mode</span>
                            <span className="font-semibold text-[#131314]">
                              360° Street View
                            </span>
                          </div>
                        </div>

                        {project.notes && (
                          <p className="text-xs text-[#5E6063] line-clamp-2">{project.notes}</p>
                        )}
                        <p className="font-mono text-[10px] text-[#8E918F]">
                          Updated {new Date(project.updatedAt).toLocaleString()}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-[#E3E5E2]">
                        <button
                          type="button"
                          onClick={() => onOpenProjectInStudio(project)}
                          data-testid={`open-project-${project.id}`}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full bg-[#131314] text-[#F2F3F1] text-xs font-semibold hover:bg-[#282A2C] cursor-pointer"
                        >
                          Open in Studio
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestQuoteForProject(project)}
                          className="px-3 py-2 rounded-full bg-[#EFF1EE] text-[#131314] text-xs font-medium hover:bg-[#E3E5E2] cursor-pointer"
                        >
                          Quote
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDuplicateProject(project.id)}
                          title="Duplicate project"
                          aria-label={`Duplicate ${project.name}`}
                          className="p-2 rounded-full bg-[#F7F8F7] border border-[#E3E5E2] text-[#5E6063] hover:text-[#131314] cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCopyShare(project)}
                          title="Copy share link"
                          aria-label={`Copy share link for ${project.name}`}
                          className="p-2 rounded-full bg-[#F7F8F7] border border-[#E3E5E2] text-[#5E6063] hover:text-[#131314] cursor-pointer"
                        >
                          {copiedId === project.id ? (
                            <Check className="w-3.5 h-3.5 text-[#1F6E43]" aria-hidden="true" />
                          ) : (
                            <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteProject(project.id)}
                          title="Delete project"
                          aria-label={`Delete ${project.name}`}
                          data-testid={`delete-project-${project.id}`}
                          className="p-2 rounded-full bg-[#F7F8F7] border border-[#E3E5E2] text-[#5E6063] hover:text-[#B3261E] hover:border-[#F3C8C5] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Linked Orders & Requisition History */}
          <div className="bg-white border border-[#E3E5E2] rounded-[28px] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-[#8F5B30]" aria-hidden="true" />
                <h2 className="font-display text-xl font-semibold text-[#131314]">
                  My Yard Requisitions ({orders.length})
                </h2>
              </div>
              <span className="font-mono text-[11px] text-[#5E6063]">
                Matched to {customerUser.email}
              </span>
            </div>

            {orders.length === 0 ? (
              <p className="text-xs text-[#5E6063]">
                No requisitions submitted under this account yet. Request a build quote from any saved
                project or from Reality Studio to track mill progress here.
              </p>
            ) : (
              <div className="divide-y divide-[#E3E5E2]">
                {orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="py-3.5 flex flex-wrap items-center justify-between gap-4 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 font-mono text-[11px]">
                        <span className="font-semibold text-[#131314]">{ord.id}</span>
                        <span className="text-[#8F5B30]">{ord.status}</span>
                        <span className="text-[#5E6063]">· {ord.stage} ({ord.assemblyPct}%)</span>
                      </div>
                      <p className="font-semibold text-[#131314]">{ord.summaryTitle}</p>
                      <p className="text-[11px] text-[#5E6063]">
                        {ord.siteAddress} · {ord.cassetteCount} cassettes ·{' '}
                        {formatMoney(ord.totalJmd, siteSettings)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onTrackOrder(ord.id, ord.email)}
                      className="px-4 py-2 rounded-full bg-[#EFF1EE] text-[#131314] font-semibold hover:bg-[#131314] hover:text-[#F2F3F1] transition-colors cursor-pointer"
                    >
                      Track &amp; Message ({ord.messageCount})
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Formal Quotations & Production Slot Reservations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div
              className="bg-white border border-[#E3E5E2] rounded-[28px] p-6 space-y-4"
              data-testid="customer-quotations-panel"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#8F5B30]" aria-hidden="true" />
                  <h2 className="font-display text-xl font-semibold text-[#131314]">
                    Formal Quotations ({quotations.length})
                  </h2>
                </div>
                <span className="font-mono text-[10px] text-[#5E6063]">30-day validity</span>
              </div>

              {quotations.length === 0 ? (
                <p className="text-xs text-[#5E6063]">
                  No formal quotations generated yet. Open Reality Studio or the Model Comparator to
                  request an itemized QT reference with 30-day price lock.
                </p>
              ) : (
                <div className="divide-y divide-[#E3E5E2]">
                  {quotations.map((q) => (
                    <div key={q.id} className="py-3 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                        <span className="font-semibold text-[#131314]">{q.id}</span>
                        <span className="text-[#1F6E43] font-semibold">{q.status}</span>
                      </div>
                      <p className="font-semibold text-[#131314]">{q.modelName}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#5E6063] tabular-nums">
                        <span>
                          {q.cassetteCount} cassettes · Valid until {q.validUntil.slice(0, 10)}
                        </span>
                        <span className="font-semibold text-[#131314]">
                          {formatMoney(q.grandTotalJmd, siteSettings)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          data-testid={`dashboard-quote-pdf-${q.id}`}
                          onClick={() => void handleDownloadQuotationPdf(q)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] text-[11px] font-medium cursor-pointer transition-colors"
                        >
                          <Download className="w-3 h-3" aria-hidden="true" />
                          Download PDF
                        </button>
                        {onOpenQuotationInStudio && (
                          <button
                            type="button"
                            onClick={() => onOpenQuotationInStudio(q)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#EFF1EE] text-[#131314] hover:bg-[#E3E5E2] text-[11px] font-medium cursor-pointer transition-colors"
                          >
                            Open in Studio
                            <ArrowRight className="w-3 h-3" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div
              className="bg-white border border-[#E3E5E2] rounded-[28px] p-6 space-y-4"
              data-testid="customer-reservations-panel"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CalendarCheck className="w-4 h-4 text-[#8F5B30]" aria-hidden="true" />
                  <h2 className="font-display text-xl font-semibold text-[#131314]">
                    Production Slot Reservations ({reservations.length})
                  </h2>
                </div>
                <span className="font-mono text-[10px] text-[#5E6063]">Kingston Mill Queue</span>
              </div>

              {reservations.length === 0 ? (
                <p className="text-xs text-[#5E6063]">
                  No mill fabrication slots reserved yet. Reserve a monthly production window from
                  Reality Studio to hold your build allotment.
                </p>
              ) : (
                <div className="divide-y divide-[#E3E5E2]">
                  {reservations.map((r) => (
                    <div key={r.id} className="py-3 space-y-1 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                        <span className="font-semibold text-[#131314]">
                          {r.id} · {r.productionWindow}
                        </span>
                        <span
                          className={`font-semibold ${
                            r.status === 'Cancelled'
                              ? 'text-[#B3261E]'
                              : r.status.startsWith('Confirmed') || r.status === 'In Mill Production'
                                ? 'text-[#1F6E43]'
                                : 'text-[#8F5B30]'
                          }`}
                        >
                          {r.status}
                        </span>
                      </div>
                      <p className="font-semibold text-[#131314]">{r.modelName}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#5E6063] tabular-nums">
                        <span>
                          Deposit ({r.depositPct}%): {formatMoney(r.depositJmd, siteSettings)}
                        </span>
                        <span className="text-[#131314] font-semibold">
                          Total {formatMoney(r.grandTotalJmd, siteSettings)}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#5E6063]">{r.cancellationPolicy}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Standard Models Launchpad */}
      <div className="bg-[#EFF1EE] border border-[#E3E5E2] rounded-[28px] p-6 space-y-4">
        <h2 className="font-display text-xl font-semibold text-[#131314]">
          Start a New House Configuration
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {(['base', 'square-40', 'hall', 'mini', 'front', 'one-piece'] as PresetId[]).map((pid) => {
            const p = HOUSE_PRESETS[pid];
            return (
              <button
                key={pid}
                type="button"
                onClick={() => onOpenPresetInStudio(pid)}
                className="text-left bg-white border border-[#E3E5E2] hover:border-[#131314] rounded-[22px] p-4 transition-all cursor-pointer space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-base font-semibold text-[#131314]">{p.name}</span>
                  <span className="font-mono text-[10px] text-[#5E6063]">
                    {pid === 'one-piece' ? '1 cassette' : `${p.baysX}×${p.baysZ} bays`}
                  </span>
                </div>
                <p className="text-xs text-[#5E6063]">{p.subtitle}</p>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
