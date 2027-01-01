import { useEffect, useState } from 'react';
import {
  Activity,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Database,
  Download,
  Factory,
  FileText,
  GanttChart,
  Image as ImageIcon,
  Mail,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Send,
  Shield,
  ShieldCheck,
  Sliders,
  Trash2,
  TrendingDown,
  Truck,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  FACTORY_BAYS,
  FactoryBatch,
  FactoryBayId,
  generateFactoryCsv,
  generateShippingManifestText,
} from '../lib/factoryState';
import {
  AuditLogEntry,
  DatabaseBackupSnapshot,
  FactoryApiPayload,
  MillQcRecord,
  QuotationRecord,
  ReservationRecord,
  StaffRole,
  StaffUser,
  SystemHealthDetails,
} from '../lib/apiClient';
import { JamaicaMaterialItem } from '../lib/jamaicaMarketPricing';
import { formatMoney, SiteSettings } from '../lib/siteSettings';
import { FactoryDigitalTwin3D } from './FactoryDigitalTwin3D';
import { AdminSiteSettingsPanel } from './AdminSiteSettingsPanel';
import { AdminJamaicaMaterialsPanel } from './AdminJamaicaMaterialsPanel';

export type StaffSectionTab =
  | 'twin'
  | 'ops'
  | 'requisitions'
  | 'commercial'
  | 'materials'
  | 'team'
  | 'settings'
  | 'system';

interface FactoryWorkspaceProps {
  activeSection: StaffSectionTab;
  onChangeSection: (section: StaffSectionTab) => void;
  currentUser: StaffUser;
  siteSettings: SiteSettings;
  baseSiteSettings?: SiteSettings;
  factoryState: FactoryApiPayload;
  busy?: boolean;
  onToggleCnc: () => Promise<void>;
  onAdvanceBatch: (batchId: string) => Promise<void>;
  onRestockItem: (itemId: string) => Promise<void>;
  onReleaseDispatch: (batchId: string) => Promise<void>;
  onAddManualWorkOrder: (
    title: string,
    client: string,
    parish: string,
    cassettes: number,
  ) => Promise<void>;
  onUpdateOrder: (
    orderId: string,
    patch: { status?: string; stage?: string; invoicePaidCount?: number; assemblyPct?: number },
  ) => Promise<void>;
  onSendStaffMessage: (orderId: string, body: string) => Promise<void>;
  onSyncDispatch: () => Promise<void>;
  onCreateStaffMember: (payload: {
    fullName: string;
    email: string;
    password: string;
    title: string;
    role: StaffRole;
  }) => Promise<void>;
  onDeleteStaffMember: (staffId: number) => Promise<void>;
  onSaveSiteSettings: (next: Partial<SiteSettings>) => Promise<void>;
  onCreateMaterial: (payload: Omit<JamaicaMaterialItem, 'id' | 'updatedAt'>) => Promise<void>;
  onUpdateMaterial: (
    materialId: string,
    patch: Partial<Omit<JamaicaMaterialItem, 'id' | 'sku' | 'updatedAt'>>,
  ) => Promise<void>;
  onDeleteMaterial: (materialId: string) => Promise<void>;
  onResetMaterials: () => Promise<void>;
  onFetchAuditLogs?: () => Promise<AuditLogEntry[]>;
  onFetchSystemHealth?: () => Promise<SystemHealthDetails>;
  onDownloadBackup?: () => Promise<DatabaseBackupSnapshot>;
  onRestoreBackup?: (backup: DatabaseBackupSnapshot) => Promise<{ restoredCounts: Record<string, number> }>;
  onFetchStaffQuotations?: () => Promise<QuotationRecord[]>;
  onUpdateStaffQuotation?: (
    id: string,
    patch: { status?: string; staffNotes?: string },
  ) => Promise<QuotationRecord>;
  onFetchStaffReservations?: () => Promise<ReservationRecord[]>;
  onUpdateStaffReservation?: (id: string, status: string) => Promise<ReservationRecord>;
  onFetchStaffQcRecords?: (orderId?: string) => Promise<MillQcRecord[]>;
  onCreateStaffQcRecord?: (payload: {
    orderId: string;
    batchId?: string;
    checkpoint: string;
    measuredValue?: string;
    status: string;
    notes?: string;
  }) => Promise<MillQcRecord>;
}

const ORDER_STAGES = [
  'Deposit Settled',
  'Mill Fabrication',
  'Dispatch',
  'On-Site Bolt Assembly',
] as const;

const FIELD_CLASS =
  'w-full px-3.5 py-2 text-xs rounded-2xl bg-[#F7F8F7] border border-[#E3E5E2] text-[#131314] focus:outline-none focus:bg-white focus:border-[#131314] transition-colors';

export function FactoryWorkspace({
  activeSection,
  onChangeSection,
  currentUser,
  siteSettings,
  baseSiteSettings,
  factoryState,
  busy = false,
  onToggleCnc,
  onAdvanceBatch,
  onRestockItem,
  onReleaseDispatch,
  onAddManualWorkOrder,
  onUpdateOrder,
  onSendStaffMessage,
  onSyncDispatch,
  onCreateStaffMember,
  onDeleteStaffMember,
  onSaveSiteSettings,
  onCreateMaterial,
  onUpdateMaterial,
  onDeleteMaterial,
  onResetMaterials,
  onFetchAuditLogs,
  onFetchSystemHealth,
  onDownloadBackup,
  onRestoreBackup,
  onFetchStaffQuotations,
  onUpdateStaffQuotation,
  onFetchStaffReservations,
  onUpdateStaffReservation,
  onFetchStaffQcRecords,
  onCreateStaffQcRecord,
}: FactoryWorkspaceProps) {
  const [selectedBay, setSelectedBay] = useState<FactoryBayId | 'all'>('all');
  const [shiftFilter, setShiftFilter] = useState<'All' | 'Shift A' | 'Shift B'>('All');
  const [manifestBatch, setManifestBatch] = useState<FactoryBatch | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [systemHealth, setSystemHealth] = useState<SystemHealthDetails | null>(null);
  const [systemLoading, setSystemLoading] = useState(false);

  const [staffQuotations, setStaffQuotations] = useState<QuotationRecord[]>([]);
  const [staffReservations, setStaffReservations] = useState<ReservationRecord[]>([]);
  const [qcRecords, setQcRecords] = useState<MillQcRecord[]>([]);
  const [commercialLoading, setCommercialLoading] = useState(false);
  const [qcOrderId, setQcOrderId] = useState<string>(factoryState.orders[0]?.id ?? '');
  const [qcCheckpoint, setQcCheckpoint] = useState('CNC Dado Groove Tolerance');
  const [qcMeasured, setQcMeasured] = useState('0.502 in (±0.015)');
  const [qcStatus, setQcStatus] = useState<'Passed' | 'Hold — Rework Required' | 'Pending'>('Passed');
  const [qcNotes, setQcNotes] = useState('');

  const [showNewWo, setShowNewWo] = useState(false);
  const [woTitle, setWoTitle] = useState('');
  const [woClient, setWoClient] = useState('');
  const [woParish, setWoParish] = useState<string>(siteSettings.defaultRegion);
  const [woCount, setWoCount] = useState(14);

  const [selectedOrderId, setSelectedOrderId] = useState<string>(
    factoryState.orders[0]?.id ?? '',
  );
  const [replyDraft, setReplyDraft] = useState('');

  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffTitle, setStaffTitle] = useState('CNC & Bay Operator');
  const [staffRole, setStaffRole] = useState<StaffRole>('staff');
  const [staffPassword, setStaffPassword] = useState('');

  const refreshSystemPanel = async () => {
    if (currentUser.role !== 'admin') return;
    setSystemLoading(true);
    setActionError(null);
    try {
      const [logs, health] = await Promise.all([
        onFetchAuditLogs ? onFetchAuditLogs() : Promise.resolve([]),
        onFetchSystemHealth ? onFetchSystemHealth() : Promise.resolve(null),
      ]);
      setAuditLogs(logs);
      if (health) setSystemHealth(health);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to load system diagnostics.');
    } finally {
      setSystemLoading(false);
    }
  };

  const refreshCommercialPanel = async () => {
    setCommercialLoading(true);
    setActionError(null);
    try {
      const [quotes, reservations, qcs] = await Promise.all([
        onFetchStaffQuotations ? onFetchStaffQuotations() : Promise.resolve([]),
        onFetchStaffReservations ? onFetchStaffReservations() : Promise.resolve([]),
        onFetchStaffQcRecords ? onFetchStaffQcRecords() : Promise.resolve([]),
      ]);
      setStaffQuotations(quotes);
      setStaffReservations(reservations);
      setQcRecords(qcs);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to load commercial desk records.');
    } finally {
      setCommercialLoading(false);
    }
  };

  useEffect(() => {
    if (activeSection === 'system' && currentUser.role === 'admin') {
      void refreshSystemPanel();
    } else if (activeSection === 'commercial') {
      void refreshCommercialPanel();
    }
  }, [activeSection, currentUser.role]);

  const activeOrder =
    factoryState.orders.find((o) => o.id === selectedOrderId) ?? factoryState.orders[0];

  const orderMessages = factoryState.messages.filter((m) => {
    const withOrder = m as typeof m & { orderId?: string };
    return !activeOrder || !withOrder.orderId || withOrder.orderId === activeOrder.id;
  });

  const totalCassettesInMill = factoryState.batches
    .filter((b) => b.status !== 'Dispatched')
    .reduce((sum, b) => sum + b.cassetteCount, 0);

  const lumberItem = factoryState.inventory.find((i) => i.id === 'inv-lumber');
  const lumberLow = lumberItem ? lumberItem.onHandQty < lumberItem.reorderThreshold : false;

  const visibleBatches = factoryState.batches.filter(
    (b) => shiftFilter === 'All' || b.shift === shiftFilter,
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '1') onChangeSection('twin');
      else if (e.key === '2') onChangeSection('ops');
      else if (e.key === '3') onChangeSection('requisitions');
      else if (e.key === '4') onChangeSection('materials');
      else if (e.key === '5' && currentUser.role === 'admin') onChangeSection('team');
      else if (e.key === '6' && currentUser.role === 'admin') onChangeSection('settings');
      else if (e.key.toLowerCase() === 'c') {
        void onToggleCnc();
      } else if (e.key.toLowerCase() === 'n' && activeSection === 'ops') {
        setShowNewWo((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeSection, currentUser.role, onChangeSection, onToggleCnc]);

  const runSafe = async (fn: () => Promise<void>, successText?: string) => {
    setActionError(null);
    try {
      await fn();
      if (successText) setStatusNotice(successText);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Operation failed.');
    }
  };

  const handleExportCsv = () => {
    const csv = generateFactoryCsv(factoryState);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bucht-werke-factory-schedule-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadManifest = (batch: FactoryBatch) => {
    const txt = generateShippingManifestText(batch, siteSettings);
    const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `manifest-${batch.id.toLowerCase()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmitWorkOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!woTitle.trim()) return;
    await runSafe(async () => {
      await onAddManualWorkOrder(
        woTitle.trim(),
        woClient.trim() || 'Kingston Yard Order',
        woParish,
        woCount,
      );
      setWoTitle('');
      setWoClient('');
      setWoCount(14);
      setShowNewWo(false);
    }, 'New mill work order added to Bay 01 queue.');
  };

  const handleSubmitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrder || !replyDraft.trim()) return;
    await runSafe(async () => {
      await onSendStaffMessage(activeOrder.id, replyDraft.trim());
      setReplyDraft('');
    }, `Coordinator reply logged to Order ${activeOrder.id}.`);
  };

  const handleSubmitCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    await runSafe(async () => {
      await onCreateStaffMember({
        fullName: staffName.trim(),
        email: staffEmail.trim(),
        password: staffPassword,
        title: staffTitle.trim() || 'Mill Operator',
        role: staffRole,
      });
      setStaffName('');
      setStaffEmail('');
      setStaffPassword('');
    }, 'Staff account created in SQL.');
  };

  return (
    <section className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-7 space-y-6">
      {/* Google Carbon Executive Header Strip */}
      <div className="bg-white border border-[#E3E5E2] rounded-[28px] px-6 py-5 flex flex-wrap items-center justify-between gap-4 shadow-[0_12px_36px_-24px_rgba(19,19,20,0.08)]">
        <div>
          <p className="font-mono text-[11px] text-[#8F5B30]">
            {siteSettings.studioName} · {siteSettings.millName} · {currentUser.fullName} ({currentUser.role}) · Sync {factoryState.lastSyncedAt}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#131314] tracking-tight mt-0.5">
            Factory Operations &amp; Administration
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-3 font-mono text-[11px] text-[#5F6368]">
            <span className="inline-flex items-center gap-1.5 text-[#1F6E43] font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-[#1F6E43]" aria-hidden="true" />
              {factoryState.cncRunning ? 'CNC In Tolerance' : 'CNC Paused'}
            </span>
            {lumberLow && (
              <span className="inline-flex items-center gap-1.5 text-[#8F5B30] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-[#8F5B30]" aria-hidden="true" />
                2×4 Low Stock
              </span>
            )}
            <span className="hidden md:inline text-[#5F6368]">
              Keys: <kbd className="px-1.5 py-0.5 rounded-md bg-[#EFF1EE] text-[#131314]">1–6</kbd> views ·{' '}
              <kbd className="px-1.5 py-0.5 rounded-md bg-[#EFF1EE] text-[#131314]">C</kbd> CNC ·{' '}
              <kbd className="px-1.5 py-0.5 rounded-md bg-[#EFF1EE] text-[#131314]">N</kbd> work order
            </span>
          </div>
        </div>

        <div
          className="flex flex-wrap items-center gap-1 bg-[#EFF1EE] p-1 rounded-full border border-[#E3E5E2]"
          role="tablist"
          aria-label="Administration sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeSection === 'twin'}
            onClick={() => onChangeSection('twin')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
              activeSection === 'twin'
                ? 'bg-[#131314] text-[#F2F3F1] font-semibold'
                : 'text-[#5F6368] hover:text-[#131314]'
            }`}
          >
            <Factory className="w-3.5 h-3.5" aria-hidden="true" />
            3D Mill Twin
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSection === 'ops'}
            onClick={() => onChangeSection('ops')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
              activeSection === 'ops'
                ? 'bg-[#131314] text-[#F2F3F1] font-semibold'
                : 'text-[#5F6368] hover:text-[#131314]'
            }`}
          >
            <GanttChart className="w-3.5 h-3.5" aria-hidden="true" />
            Operations &amp; Gantt
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSection === 'requisitions'}
            onClick={() => onChangeSection('requisitions')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
              activeSection === 'requisitions'
                ? 'bg-[#131314] text-[#F2F3F1] font-semibold'
                : 'text-[#5F6368] hover:text-[#131314]'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" aria-hidden="true" />
            Requisitions ({factoryState.orders.length})
          </button>
          <button
            type="button"
            role="tab"
            data-testid="staff-tab-commercial"
            aria-selected={activeSection === 'commercial'}
            onClick={() => onChangeSection('commercial')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
              activeSection === 'commercial'
                ? 'bg-[#131314] text-[#F2F3F1] font-semibold'
                : 'text-[#5F6368] hover:text-[#131314]'
            }`}
          >
            <CalendarCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Quotes, Slots &amp; QC
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSection === 'materials'}
            onClick={() => onChangeSection('materials')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
              activeSection === 'materials'
                ? 'bg-[#131314] text-[#F2F3F1] font-semibold'
                : 'text-[#5F6368] hover:text-[#131314]'
            }`}
          >
            <TrendingDown className="w-3.5 h-3.5" aria-hidden="true" />
            JM Market
          </button>
          {currentUser.role === 'admin' && (
            <>
              <button
                type="button"
                role="tab"
                aria-selected={activeSection === 'team'}
                onClick={() => onChangeSection('team')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                  activeSection === 'team'
                    ? 'bg-[#131314] text-[#F2F3F1] font-semibold'
                    : 'text-[#5F6368] hover:text-[#131314]'
                }`}
              >
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                Team ({factoryState.staffUsers.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeSection === 'settings'}
                onClick={() => onChangeSection('settings')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                  activeSection === 'settings'
                    ? 'bg-[#131314] text-[#F2F3F1] font-semibold'
                    : 'text-[#5F6368] hover:text-[#131314]'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
                Site Settings
              </button>
              <button
                type="button"
                role="tab"
                data-testid="staff-tab-system"
                aria-selected={activeSection === 'system'}
                onClick={() => onChangeSection('system')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                  activeSection === 'system'
                    ? 'bg-[#131314] text-[#F2F3F1] font-semibold'
                    : 'text-[#5F6368] hover:text-[#131314]'
                }`}
              >
                <Activity className="w-3.5 h-3.5" aria-hidden="true" />
                Health &amp; Backup
              </button>
            </>
          )}
        </div>
      </div>

      {statusNotice && (
        <div
          role="status"
          className="bg-[#E7F4EC] border border-[#C3E2CF] text-[#1F6E43] rounded-2xl px-4 py-3 text-xs flex items-center justify-between gap-3"
        >
          <span>{statusNotice}</span>
          <button type="button" onClick={() => setStatusNotice(null)} className="underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="bg-[#FCECEC] border border-[#F3C8C5] text-[#B3261E] rounded-2xl px-4 py-3 text-xs flex items-center justify-between gap-3"
        >
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} className="underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* === TAB 1: PHOTOREALISTIC 3D DIGITAL TWIN === */}
      {activeSection === 'twin' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-8 flex flex-col rounded-[28px] overflow-hidden border border-[#E3E5E2] bg-white shadow-[0_20px_54px_-28px_rgba(19,19,20,0.1)]">
            <FactoryDigitalTwin3D
              selectedBay={selectedBay}
              onSelectBay={setSelectedBay}
              cncRunning={factoryState.cncRunning}
            />

            <div className="border-t border-[#E3E5E2] bg-[#F7F8F7] px-5 py-4 grid grid-cols-2 sm:grid-cols-4 gap-4 font-mono text-xs tabular-nums">
              <div>
                <span className="block text-[11px] text-[#5F6368]">Groove Depth (Bay 02)</span>
                <span className="text-sm font-semibold text-[#131314]">0.502 in (±0.015)</span>
              </div>
              <div>
                <span className="block text-[11px] text-[#5F6368]">Edge-Bolt Alignment</span>
                <span className="text-sm font-semibold text-[#131314]">±0.020 in · M12</span>
              </div>
              <div>
                <span className="block text-[11px] text-[#5F6368]">CNC Spindle / Feed</span>
                <span className="text-sm font-semibold text-[#131314]">
                  {factoryState.cncRunning
                    ? `${factoryState.cncSpindleRpm.toLocaleString()} RPM · ${factoryState.cncFeedRateMMin} m/m`
                    : 'Paused (Hold)'}
                </span>
              </div>
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runSafe(onToggleCnc, 'Updated Bay 02 CNC router state.')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {factoryState.cncRunning ? (
                    <>
                      <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                      Pause CNC
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      Resume CNC
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          <aside className="lg:col-span-4 bg-white border border-[#E3E5E2] rounded-[28px] p-6 flex flex-col justify-between gap-6 shadow-[0_20px_54px_-28px_rgba(19,19,20,0.08)]">
            <div className="space-y-6">
              <div className="pb-4 border-b border-[#E3E5E2]">
                <p className="font-mono text-[10px] tracking-[0.14em] text-[#8F5B30] uppercase">
                  {siteSettings.brandName} · {siteSettings.millName}
                </p>
                <p className="font-display text-lg font-semibold text-[#131314] mt-0.5">
                  CNC Router: {factoryState.cncRunning ? 'Running · In Tolerance' : 'Operator Hold'}
                </p>
              </div>

              <div>
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#5F6368] mb-3">
                  Live Mill Inventory
                </p>
                <ul className="space-y-2.5 text-xs font-mono tabular-nums">
                  {factoryState.inventory.map((inv) => (
                    <li key={inv.id} className="flex items-baseline justify-between gap-2">
                      <span className="text-[#131314] truncate">{inv.name}</span>
                      <span
                        className={
                          inv.onHandQty < inv.reorderThreshold
                            ? 'text-[#8F5B30] font-semibold shrink-0'
                            : 'text-[#5F6368] shrink-0'
                        }
                      >
                        {inv.onHandQty.toLocaleString()} / {inv.requiredQty.toLocaleString()}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#5F6368] mb-3">
                  Active Mill Batches
                </p>
                <div className="space-y-3">
                  {factoryState.batches.slice(0, 3).map((b) => (
                    <div
                      key={b.id}
                      className="bg-[#EFF1EE] rounded-[20px] p-4 space-y-2"
                    >
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-mono font-semibold text-[#131314]">
                          {b.id} · {b.clientName}
                        </span>
                        <span className="font-mono text-[11px] text-[#1F6E43] font-semibold tabular-nums">
                          {b.progressPct}%
                        </span>
                      </div>
                      <p className="text-[11px] text-[#5F6368] font-mono">
                        {FACTORY_BAYS[b.bay].code} · {b.cassetteCount} cassettes · {b.status}
                      </p>
                      <div className="w-full h-1.5 rounded-full bg-[#DCE0DC] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#131314]"
                          style={{ width: `${b.progressPct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            runSafe(() => onAdvanceBatch(b.id), `Advanced batch ${b.id} to next bay.`)
                          }
                          className="font-mono text-[11px] font-semibold text-[#131314] hover:text-[#8F5B30] cursor-pointer"
                        >
                          Advance Stage →
                        </button>
                        <button
                          type="button"
                          onClick={() => setManifestBatch(b)}
                          className="font-mono text-[11px] text-[#5F6368] hover:text-[#131314] cursor-pointer"
                        >
                          Manifest
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#E3E5E2] space-y-2.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#5F6368]">
                {siteSettings.currencyCode} Dispatch Controls
              </p>
              <button
                type="button"
                onClick={() =>
                  runSafe(onSyncDispatch, `Synced Bay 01–04 schedules with ${siteSettings.millName}.`)
                }
                className="w-full py-2.5 px-4 rounded-full bg-[#131314] text-[#F2F3F1] text-xs font-semibold hover:bg-[#282A2C] transition-colors cursor-pointer"
              >
                Sync Mill Dispatch
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedBay('bay-04')}
                  className="py-2 px-3 rounded-full text-xs font-medium bg-[#EFF1EE] text-[#131314] hover:bg-[#E3E5E2] cursor-pointer"
                >
                  Inspect Bay 04
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (factoryState.batches[0]) setManifestBatch(factoryState.batches[0]);
                  }}
                  className="py-2 px-3 rounded-full text-xs font-medium bg-[#EFF1EE] text-[#131314] hover:bg-[#E3E5E2] cursor-pointer"
                >
                  Manifest
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* === TAB 2: OPERATIONS CONTROL CENTER & BAY GANTT === */}
      {activeSection === 'ops' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E3E5E2] rounded-[24px] p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#5F6368]">
                  Cassettes in Mill
                </p>
                <span className="text-[10px] font-mono text-[#5F6368]">Active</span>
              </div>
              <p className="font-mono text-3xl font-semibold text-[#131314] tabular-nums mt-1.5">
                {totalCassettesInMill}
              </p>
              <p className="text-xs text-[#5F6368] mt-1">
                Across {factoryState.batches.filter((b) => b.status !== 'Dispatched').length} active batches
              </p>
            </div>
            <div className="bg-white border border-[#E3E5E2] rounded-[24px] p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#5F6368]">
                  Bay 02 CNC Load
                </p>
                <span
                  className={`text-[10px] font-mono font-semibold ${
                    factoryState.cncRunning ? 'text-[#1F6E43]' : 'text-[#8F5B30]'
                  }`}
                >
                  {factoryState.cncRunning ? 'Running' : 'Paused'}
                </span>
              </div>
              <p className="font-mono text-3xl font-semibold text-[#131314] tabular-nums mt-1.5">
                {factoryState.cncRunning ? '88%' : '0%'}
              </p>
              <p className="text-xs text-[#1F6E43] mt-1">
                {factoryState.cncRunning ? '0.502" dado grooves in tolerance' : 'Press C to resume spindle'}
              </p>
            </div>
            <div className="bg-white border border-[#E3E5E2] rounded-[24px] p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#5F6368]">
                  2×4 Lumber Stock
                </p>
                <span
                  className={`text-[10px] font-mono font-semibold ${
                    lumberLow ? 'text-[#8F5B30]' : 'text-[#1F6E43]'
                  }`}
                >
                  {lumberLow ? 'Low Stock' : 'Nominal'}
                </span>
              </div>
              <p
                className={`font-mono text-3xl font-semibold tabular-nums mt-1.5 ${
                  lumberLow ? 'text-[#8F5B30]' : 'text-[#131314]'
                }`}
              >
                {lumberItem?.onHandQty.toLocaleString() ?? 0}
              </p>
              <p className="text-xs text-[#5F6368] mt-1">
                {lumberLow ? 'Below 1,500 stick threshold' : 'Above reorder threshold'}
              </p>
            </div>
            <div className="bg-white border border-[#E3E5E2] rounded-[24px] p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#5F6368]">
                  Pending Dispatch
                </p>
                <span className="text-[10px] font-mono text-[#5F6368]">
                  {siteSettings.currencyCode}
                </span>
              </div>
              <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#131314] tabular-nums mt-1.5">
                {formatMoney(
                  factoryState.batches
                    .filter((b) => b.status !== 'Dispatched')
                    .reduce((s, b) => s + b.estimatedJmd, 0),
                  siteSettings,
                )}
              </p>
              <p className="text-xs text-[#5F6368] mt-1">{siteSettings.millName} ex-factory</p>
            </div>
          </div>

          <div className="bg-white border border-[#E3E5E2] rounded-[28px] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#131314]">
                  Live Bay Production Schedule (06:00 – 18:00 EST)
                </h2>
                <p className="text-xs text-[#5F6368]">
                  Zero-lag bay progression across Bays 01–04. Press N to queue a new work order.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center bg-[#EFF1EE] p-1 rounded-full border border-[#E3E5E2] text-xs">
                  {(['All', 'Shift A', 'Shift B'] as const).map((sh) => (
                    <button
                      key={sh}
                      type="button"
                      onClick={() => setShiftFilter(sh)}
                      className={`px-3 py-1 rounded-full cursor-pointer whitespace-nowrap transition-colors ${
                        shiftFilter === sh
                          ? 'bg-[#131314] text-[#F2F3F1] font-semibold'
                          : 'text-[#5F6368] hover:text-[#131314]'
                      }`}
                    >
                      {sh}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewWo((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  New Work Order
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium bg-[#EFF1EE] text-[#131314] hover:bg-[#E3E5E2] cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Export CSV
                </button>
              </div>
            </div>

            {showNewWo && (
              <form
                onSubmit={handleSubmitWorkOrder}
                className="bg-[#EFF1EE] rounded-[22px] p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
              >
                <div className="sm:col-span-2">
                  <label htmlFor="wo-title" className="block font-mono text-[11px] text-[#5F6368] mb-1">
                    Batch / Model Description
                  </label>
                  <input
                    id="wo-title"
                    type="text"
                    required
                    value={woTitle}
                    onChange={(e) => setWoTitle(e.target.value)}
                    placeholder="e.g. Studio 4×3 (14 lower + 14 upper + 8 roof = 36 pcs)"
                    className="w-full px-3.5 py-2 text-xs rounded-2xl bg-white border border-[#E3E5E2] text-[#131314] focus:outline-none focus:border-[#131314]"
                  />
                </div>
                <div>
                  <label htmlFor="wo-client" className="block font-mono text-[11px] text-[#5F6368] mb-1">
                    Client Name
                  </label>
                  <input
                    id="wo-client"
                    type="text"
                    value={woClient}
                    onChange={(e) => setWoClient(e.target.value)}
                    placeholder="Client / Yard"
                    className="w-full px-3.5 py-2 text-xs rounded-2xl bg-white border border-[#E3E5E2] text-[#131314] focus:outline-none focus:border-[#131314]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="wo-parish" className="block font-mono text-[11px] text-[#5F6368] mb-1">
                      Parish
                    </label>
                    <select
                      id="wo-parish"
                      value={woParish}
                      onChange={(e) => setWoParish(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs rounded-2xl bg-white border border-[#E3E5E2] text-[#131314]"
                    >
                      {siteSettings.regionsList.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="wo-count" className="block font-mono text-[11px] text-[#5F6368] mb-1">
                      Units
                    </label>
                    <input
                      id="wo-count"
                      type="number"
                      min={1}
                      max={200}
                      value={woCount}
                      onChange={(e) => setWoCount(Number(e.target.value))}
                      className="w-full px-2.5 py-2 text-xs rounded-2xl bg-white border border-[#E3E5E2] font-mono text-[#131314]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="py-2.5 px-4 rounded-full bg-[#131314] text-[#F2F3F1] text-xs font-semibold hover:bg-[#282A2C] cursor-pointer"
                >
                  Queue in Bay 01
                </button>
              </form>
            )}

            <div className="overflow-x-auto">
              <div className="min-w-[700px] space-y-2">
                <div className="grid grid-cols-12 text-[11px] font-mono text-[#5F6368] border-b border-[#E3E5E2] pb-2">
                  <span className="col-span-3">Station</span>
                  <div className="col-span-9 grid grid-cols-6">
                    <span>06:00</span>
                    <span>08:00</span>
                    <span>10:00</span>
                    <span>12:00</span>
                    <span>14:00</span>
                    <span className="text-right">18:00</span>
                  </div>
                </div>

                {(Object.keys(FACTORY_BAYS) as FactoryBayId[]).map((bayId) => {
                  const bayInfo = FACTORY_BAYS[bayId];
                  const bayBatches = visibleBatches.filter((b) => b.bay === bayId);
                  return (
                    <div
                      key={bayId}
                      className="grid grid-cols-12 items-center py-2.5 border-b border-[#EFF1EE] gap-2"
                    >
                      <div className="col-span-3">
                        <p className="font-mono text-xs font-semibold text-[#131314]">
                          {bayInfo.code} · {bayInfo.shortName}
                        </p>
                        <p className="text-[11px] text-[#5F6368]">{bayInfo.tolerance}</p>
                      </div>
                      <div className="col-span-9 relative h-12 rounded-2xl bg-[#F7F8F7] border border-[#E3E5E2]">
                        {bayBatches.map((batch) => {
                          const leftPct = Math.max(0, Math.min(82, ((batch.startHour - 6) / 12) * 100));
                          const widthPct = Math.max(
                            16,
                            Math.min(100 - leftPct, ((batch.endHour - batch.startHour) / 12) * 100),
                          );
                          return (
                            <button
                              key={batch.id}
                              type="button"
                              onClick={() =>
                                runSafe(
                                  () => onAdvanceBatch(batch.id),
                                  `Advanced ${batch.id} (${batch.clientName}).`,
                                )
                              }
                              title={`Click to advance ${batch.id} to next bay`}
                              style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                              className={`absolute top-1 bottom-1 px-3 rounded-xl text-left overflow-hidden flex flex-col justify-center cursor-pointer transition-colors ${
                                batch.status === 'Dispatched'
                                  ? 'bg-[#5F6368] text-white'
                                  : batch.status === 'Ready to Dispatch'
                                    ? 'bg-[#1F6E43] text-white'
                                    : 'bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C]'
                              }`}
                            >
                              <span className="font-mono text-[10px] font-semibold truncate">
                                {batch.id} · {batch.title}
                              </span>
                              <span className="font-mono text-[9px] opacity-80 truncate">
                                {batch.progressPct}% · {batch.status}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-white border border-[#E3E5E2] rounded-[28px] p-6 space-y-3">
              <h2 className="font-display text-lg font-semibold text-[#131314]">
                Raw Material Inventory &amp; Reorder
              </h2>
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E3E5E2] font-mono text-[11px] text-[#5F6368]">
                    <th className="py-2 pr-2 font-medium">Material</th>
                    <th className="py-2 pr-2 font-medium text-right">On Hand</th>
                    <th className="py-2 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFF1EE]">
                  {factoryState.inventory.map((inv) => {
                    const low = inv.onHandQty < inv.reorderThreshold;
                    return (
                      <tr key={inv.id}>
                        <td className="py-3 pr-2">
                          <p className="font-medium text-[#131314]">{inv.name}</p>
                          <p className="font-mono text-[10px] text-[#5F6368]">
                            {FACTORY_BAYS[inv.destinationBay].code} · {low ? 'Low Stock — Reorder' : 'Healthy Stock'}
                          </p>
                        </td>
                        <td
                          className={`py-3 pr-2 text-right font-mono tabular-nums ${
                            low ? 'text-[#8F5B30] font-semibold' : 'text-[#131314]'
                          }`}
                        >
                          {inv.onHandQty.toLocaleString()} {inv.unit}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              runSafe(
                                () => onRestockItem(inv.id),
                                `Restocked +250 ${inv.unit} of ${inv.name}.`,
                              )
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full font-mono text-[11px] bg-[#EFF1EE] hover:bg-[#131314] text-[#131314] hover:text-[#F2F3F1] transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <RefreshCw className="w-3 h-3" aria-hidden="true" />
                            +250
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="lg:col-span-6 bg-white border border-[#E3E5E2] rounded-[28px] p-6 space-y-3">
              <h2 className="font-display text-lg font-semibold text-[#131314]">
                Dispatch Queue &amp; Shipping Manifests
              </h2>
              <div className="divide-y divide-[#EFF1EE]">
                {factoryState.batches.map((b) => (
                  <div key={b.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-mono font-semibold text-[#131314]">
                        {b.id} · {b.clientName} ({b.parish})
                      </p>
                      <p className="text-[#5F6368]">
                        {b.title} · {b.carrier} · {b.status}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setManifestBatch(b)}
                        className="px-3 py-1.5 rounded-full text-[11px] font-medium bg-[#EFF1EE] text-[#131314] hover:bg-[#E3E5E2] cursor-pointer"
                      >
                        Manifest
                      </button>
                      {b.status !== 'Dispatched' ? (
                        <button
                          type="button"
                          onClick={() =>
                            runSafe(
                              () => onReleaseDispatch(b.id),
                              `Released batch ${b.id} to ${b.carrier}.`,
                            )
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] cursor-pointer whitespace-nowrap"
                        >
                          <Truck className="w-3 h-3" aria-hidden="true" />
                          Release
                        </button>
                      ) : (
                        <span className="font-mono text-[11px] font-semibold text-[#1F6E43]">Dispatched</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* === TAB 3: STAFF CLIENT REQUISITIONS DESK === */}
      {activeSection === 'requisitions' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 4 cols: Orders Queue */}
          <aside className="lg:col-span-4 bg-white border border-[#E3E5E2] rounded-[28px] p-5 space-y-2.5">
            <p className="font-mono text-[11px] text-[#5F6368] px-2 pb-2 border-b border-[#E3E5E2]">
              CLIENT REQUISITIONS ({factoryState.orders.length})
            </p>
            {factoryState.orders.map((ord) => {
              const active = activeOrder?.id === ord.id;
              return (
                <button
                  key={ord.id}
                  type="button"
                  onClick={() => setSelectedOrderId(ord.id)}
                  className={`w-full text-left p-4 rounded-2xl border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#131314] text-[#F2F3F1] border-[#131314]'
                      : 'bg-[#F7F8F7] text-[#131314] border-[#E3E5E2] hover:border-[#131314]'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2 font-mono text-xs">
                    <span className="font-semibold">{ord.id}</span>
                    <span className="tabular-nums">{formatMoney(ord.totalJmd, siteSettings)}</span>
                  </div>
                  <p className="text-xs font-semibold mt-0.5 truncate">{ord.clientName}</p>
                  <p className={`text-[11px] mt-0.5 ${active ? 'text-[#C4C7C5]' : 'text-[#5F6368]'}`}>
                    {ord.parish} · {ord.status}
                  </p>
                </button>
              );
            })}
          </aside>

          {/* Right 8 cols: Order Management & Coordinator Reply */}
          {activeOrder && (
            <div className="lg:col-span-8 space-y-6">
              <div className="bg-white border border-[#E3E5E2] rounded-[28px] p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E3E5E2] pb-4">
                  <div>
                    <p className="font-mono text-xs text-[#5F6368]">
                      {activeOrder.id} · {activeOrder.email} · {activeOrder.parish}
                    </p>
                    <h2 className="font-display text-2xl font-semibold text-[#131314] tracking-tight mt-1">
                      {activeOrder.clientName} — {activeOrder.summaryTitle}
                    </h2>
                    <p className="text-xs text-[#5F6368] mt-1">Site Notes: {activeOrder.notes}</p>
                  </div>
                  <div className="text-right font-mono">
                    <p className="text-xl font-semibold text-[#131314] tabular-nums">
                      {formatMoney(activeOrder.totalJmd, siteSettings)}
                    </p>
                    <p className="text-xs text-[#8F5B30] font-semibold">{activeOrder.cassetteCount} cassettes</p>
                  </div>
                </div>

                {/* Staff Stage & Milestone Controls */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {ORDER_STAGES.map((stage, idx) => {
                    const isCurrent = activeOrder.stage === stage;
                    return (
                      <button
                        key={stage}
                        type="button"
                        onClick={() =>
                          runSafe(
                            () =>
                              onUpdateOrder(activeOrder.id, {
                                stage,
                                status:
                                  idx === 0
                                    ? 'Approved'
                                    : idx === 1
                                      ? 'In Mill'
                                      : idx === 2
                                        ? 'Scheduled'
                                        : 'Dispatched',
                                assemblyPct: (idx + 1) * 25,
                              }),
                            `Updated ${activeOrder.id} to ${stage}.`,
                          )
                        }
                        className={`p-3.5 rounded-2xl border text-left text-xs cursor-pointer transition-colors ${
                          isCurrent
                            ? 'bg-[#131314] text-[#F2F3F1] border-[#131314]'
                            : 'bg-[#F7F8F7] text-[#131314] border-[#E3E5E2] hover:border-[#131314]'
                        }`}
                      >
                        <div className="flex items-center gap-1 font-mono text-[10px] mb-1 opacity-75">
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          <span>Stage 0{idx + 1}</span>
                        </div>
                        <p className="font-semibold">{stage}</p>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E3E5E2]">
                  <p className="font-mono text-xs text-[#5F6368]">
                    Wire Milestones Settled: <strong className="text-[#131314]">{activeOrder.invoicePaidCount} / 4</strong>
                  </p>
                  <button
                    type="button"
                    disabled={activeOrder.invoicePaidCount >= 4}
                    onClick={() =>
                      runSafe(
                        () =>
                          onUpdateOrder(activeOrder.id, {
                            invoicePaidCount: Math.min(4, activeOrder.invoicePaidCount + 1),
                          }),
                        `Recorded wire milestone payment for ${activeOrder.id}.`,
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] disabled:opacity-40 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    Record Next 25% Wire Settled
                  </button>
                </div>

                {activeOrder.attachments && activeOrder.attachments.length > 0 && (
                  <div className="pt-4 border-t border-[#E3E5E2] space-y-2.5">
                    <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#5F6368]">
                      <ImageIcon className="w-3.5 h-3.5 text-[#8F5B30]" aria-hidden="true" />
                      <span>CLIENT SITE &amp; PARCEL PHOTOS ({activeOrder.attachments.length})</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {activeOrder.attachments.map((att) => (
                        <figure
                          key={att.id}
                          className="rounded-2xl overflow-hidden border border-[#E3E5E2] bg-[#F7F8F7]"
                        >
                          <img
                            src={att.dataUrl}
                            alt={att.fileName}
                            className="w-full h-28 object-cover"
                          />
                          <figcaption className="px-3 py-1.5 font-mono text-[10px] text-[#5F6368] truncate">
                            {att.fileName}
                          </figcaption>
                        </figure>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Staff Coordinator Reply Thread */}
              <div className="bg-white border border-[#E3E5E2] rounded-[28px] p-6 space-y-4">
                <h3 className="font-display text-lg font-semibold text-[#131314]">
                  Client Correspondence ({activeOrder.id})
                </h3>
                <div className="space-y-2.5 max-h-60 overflow-y-auto">
                  {orderMessages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3.5 rounded-2xl text-xs border ${
                        m.sender === 'coordinator'
                          ? 'bg-[#131314] text-[#F2F3F1] border-[#131314]'
                          : 'bg-[#F7F8F7] text-[#131314] border-[#E3E5E2]'
                      }`}
                    >
                      <div className="flex items-center justify-between font-mono text-[10px] opacity-75 mb-1">
                        <span>{m.author}</span>
                        <span>{m.timestamp}</span>
                      </div>
                      <p>{m.body}</p>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleSubmitReply} className="flex gap-2">
                  <input
                    type="text"
                    value={replyDraft}
                    onChange={(e) => setReplyDraft(e.target.value)}
                    placeholder={`Reply to ${activeOrder.clientName} as ${currentUser.fullName}...`}
                    className="flex-1 px-4 py-2.5 text-xs rounded-full bg-[#F7F8F7] border border-[#E3E5E2] text-[#131314] focus:outline-none focus:bg-white focus:border-[#131314]"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    Send Reply
                  </button>
                </form>
              </div>

              {/* Transactional Email Outbox Audit Log */}
              <div className="bg-white border border-[#E3E5E2] rounded-[28px] p-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3E5E2] pb-3">
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-[#8F5B30]" aria-hidden="true" />
                    <h3 className="font-display text-lg font-semibold text-[#131314]">
                      Notification Outbox
                    </h3>
                  </div>
                  <span
                    className={`font-mono text-[10px] font-semibold ${
                      factoryState.emailProviderConfigured
                        ? 'text-[#1F6E43]'
                        : 'text-[#5F6368]'
                    }`}
                  >
                    {factoryState.emailProviderConfigured
                      ? 'Resend API Active'
                      : 'SQL Outbox Log (Set RESEND_API_KEY to dispatch)'}
                  </span>
                </div>
                {factoryState.emailOutbox && factoryState.emailOutbox.length > 0 ? (
                  <div className="divide-y divide-[#EFF1EE] max-h-48 overflow-y-auto">
                    {factoryState.emailOutbox.slice(0, 8).map((entry) => (
                      <div key={entry.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <p className="font-medium text-[#131314] truncate">{entry.subject}</p>
                          <p className="font-mono text-[10px] text-[#5F6368] truncate">
                            To: {entry.recipient} · {entry.template} · {entry.createdAt}
                          </p>
                        </div>
                        <span
                          className={`font-mono text-[10px] font-semibold shrink-0 uppercase ${
                            entry.status === 'sent'
                              ? 'text-[#1F6E43]'
                              : entry.status === 'failed'
                                ? 'text-[#B3261E]'
                                : 'text-[#5F6368]'
                          }`}
                        >
                          {entry.status}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#5F6368]">
                    Order confirmations, coordinator replies, and password recovery emails appear here automatically.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* === TAB 3B: COMMERCIAL QUOTATIONS, SLOT RESERVATIONS & MILL QC === */}
      {activeSection === 'commercial' && (
        <div className="space-y-6" data-testid="staff-commercial-panel">
          <div className="bg-white border border-[#E3E5E2] rounded-[28px] p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#8F5B30]">
                SQL Commercial Ledger &amp; Bay Quality Sign-Off
              </p>
              <h2 className="font-display text-2xl font-semibold text-[#131314] mt-0.5">
                Formal Quotations, Production Slots &amp; Mill QC
              </h2>
            </div>
            <button
              type="button"
              onClick={() => void refreshCommercialPanel()}
              disabled={commercialLoading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium bg-[#EFF1EE] text-[#131314] hover:bg-[#E3E5E2] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${commercialLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Refresh Desk
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Formal Quotations Desk */}
            <div className="bg-white border border-[#E3E5E2] rounded-[28px] p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#E3E5E2] pb-3">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#8F5B30]" aria-hidden="true" />
                  <h3 className="font-display text-lg font-semibold text-[#131314]">
                    Formal Quotations ({staffQuotations.length})
                  </h3>
                </div>
                <span className="font-mono text-[10px] text-[#5F6368]">QT-YYYYMMDD</span>
              </div>
              {staffQuotations.length === 0 ? (
                <p className="text-xs text-[#5F6368]">
                  No formal quotations logged yet. Customer quotes submitted from Reality Studio or
                  the Model Comparator appear here immediately.
                </p>
              ) : (
                <div className="divide-y divide-[#EFF1EE] max-h-[380px] overflow-y-auto">
                  {staffQuotations.map((q) => (
                    <div key={q.id} className="py-3.5 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                        <span className="font-semibold text-[#131314]">
                          {q.id} · {q.clientName}
                        </span>
                        <span className="text-[#1F6E43] font-semibold">{q.status}</span>
                      </div>
                      <p className="text-[#131314] font-medium">{q.modelName}</p>
                      <p className="font-mono text-[11px] text-[#5F6368] tabular-nums">
                        {q.email} · {q.parish} · {q.cassetteCount} pcs ·{' '}
                        <strong className="text-[#131314]">{formatMoney(q.grandTotalJmd, siteSettings)}</strong>
                      </p>
                      {onUpdateStaffQuotation && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              void runSafe(async () => {
                                const updated = await onUpdateStaffQuotation(q.id, {
                                  status: 'Approved & Issued',
                                });
                                setStaffQuotations((prev) =>
                                  prev.map((item) => (item.id === q.id ? updated : item)),
                                );
                              }, `Approved formal quotation ${q.id}.`)
                            }
                            className="px-3 py-1.5 rounded-full text-[11px] font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] cursor-pointer"
                          >
                            Approve &amp; Issue
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void runSafe(async () => {
                                const updated = await onUpdateStaffQuotation(q.id, {
                                  status: 'Converted to Order',
                                });
                                setStaffQuotations((prev) =>
                                  prev.map((item) => (item.id === q.id ? updated : item)),
                                );
                              }, `Marked quotation ${q.id} converted.`)
                            }
                            className="px-3 py-1.5 rounded-full text-[11px] font-medium bg-[#EFF1EE] text-[#131314] hover:bg-[#E3E5E2] cursor-pointer"
                          >
                            Mark Converted
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Production Slot Reservations Desk */}
            <div className="bg-white border border-[#E3E5E2] rounded-[28px] p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#E3E5E2] pb-3">
                <div className="flex items-center gap-2">
                  <CalendarCheck className="w-4 h-4 text-[#8F5B30]" aria-hidden="true" />
                  <h3 className="font-display text-lg font-semibold text-[#131314]">
                    Production Slot Reservations ({staffReservations.length})
                  </h3>
                </div>
                <span className="font-mono text-[10px] text-[#5F6368]">Capacity Guarded</span>
              </div>
              {staffReservations.length === 0 ? (
                <p className="text-xs text-[#5F6368]">
                  No mill slot reservations logged yet. Customers can reserve available monthly
                  production windows directly from Reality Studio.
                </p>
              ) : (
                <div className="divide-y divide-[#EFF1EE] max-h-[380px] overflow-y-auto">
                  {staffReservations.map((r) => (
                    <div key={r.id} className="py-3.5 space-y-2 text-xs">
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
                      <p className="text-[#131314] font-medium">
                        {r.clientName} — {r.modelName} ({r.cassetteCount} pcs)
                      </p>
                      <p className="font-mono text-[11px] text-[#5F6368] tabular-nums">
                        Deposit ({r.depositPct}%): {formatMoney(r.depositJmd, siteSettings)} · Total{' '}
                        {formatMoney(r.grandTotalJmd, siteSettings)}
                      </p>
                      {onUpdateStaffReservation && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={r.status.startsWith('Confirmed') || r.status === 'In Mill Production'}
                            onClick={() =>
                              void runSafe(async () => {
                                const updated = await onUpdateStaffReservation(
                                  r.id,
                                  'Confirmed — Deposit Received',
                                );
                                setStaffReservations((prev) =>
                                  prev.map((item) => (item.id === r.id ? updated : item)),
                                );
                              }, `Confirmed deposit for slot reservation ${r.id}.`)
                            }
                            className="px-3 py-1.5 rounded-full text-[11px] font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] disabled:opacity-40 cursor-pointer"
                          >
                            Confirm Deposit
                          </button>
                          <button
                            type="button"
                            disabled={r.status === 'Cancelled'}
                            onClick={() =>
                              void runSafe(async () => {
                                const updated = await onUpdateStaffReservation(r.id, 'Cancelled');
                                setStaffReservations((prev) =>
                                  prev.map((item) => (item.id === r.id ? updated : item)),
                                );
                              }, `Cancelled reservation ${r.id} and released mill slot capacity.`)
                            }
                            className="px-3 py-1.5 rounded-full text-[11px] font-medium border border-[#F3C8C5] text-[#B3261E] hover:bg-[#FCECEC] disabled:opacity-40 cursor-pointer"
                          >
                            Cancel &amp; Release Slot
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Mill Quality-Control Checkpoints Log */}
          <div className="bg-white border border-[#E3E5E2] rounded-[28px] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3E5E2] pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#1F6E43]" aria-hidden="true" />
                <h3 className="font-display text-xl font-semibold text-[#131314]">
                  Mill Quality-Control Checkpoints ({qcRecords.length})
                </h3>
              </div>
              <span className="font-mono text-[10px] text-[#5F6368]">
                Visible on customer Track Order dossier
              </span>
            </div>

            {onCreateStaffQcRecord && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const targetOrder = qcOrderId || factoryState.orders[0]?.id;
                  if (!targetOrder || !qcCheckpoint.trim()) return;
                  void runSafe(async () => {
                    const created = await onCreateStaffQcRecord({
                      orderId: targetOrder,
                      checkpoint: qcCheckpoint.trim(),
                      measuredValue: qcMeasured.trim() || undefined,
                      status: qcStatus,
                      notes: qcNotes.trim() || undefined,
                    });
                    setQcRecords((prev) => [created, ...prev]);
                    setQcNotes('');
                  }, `Recorded QC checkpoint (${qcStatus}) for order ${targetOrder}.`);
                }}
                className="bg-[#F7F8F7] border border-[#E3E5E2] rounded-[22px] p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
              >
                <div className="md:col-span-2">
                  <label htmlFor="qc-order-id" className="block font-mono text-[10px] text-[#5F6368] mb-1">
                    Order Ref
                  </label>
                  <select
                    id="qc-order-id"
                    value={qcOrderId || factoryState.orders[0]?.id || ''}
                    onChange={(e) => setQcOrderId(e.target.value)}
                    className={FIELD_CLASS}
                  >
                    {factoryState.orders.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.id} · {o.clientName}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-3">
                  <label htmlFor="qc-checkpoint" className="block font-mono text-[10px] text-[#5F6368] mb-1">
                    Inspection Checkpoint
                  </label>
                  <input
                    id="qc-checkpoint"
                    type="text"
                    required
                    value={qcCheckpoint}
                    onChange={(e) => setQcCheckpoint(e.target.value)}
                    placeholder="e.g. M12 Edge-Bolt Dry Fit"
                    className={FIELD_CLASS}
                  />
                </div>
                <div className="md:col-span-2">
                  <label htmlFor="qc-measured" className="block font-mono text-[10px] text-[#5F6368] mb-1">
                    Measured Value
                  </label>
                  <input
                    id="qc-measured"
                    type="text"
                    value={qcMeasured}
                    onChange={(e) => setQcMeasured(e.target.value)}
                    placeholder="0.502 in"
                    className={FIELD_CLASS}
                  />
                </div>
                <div className="md:col-span-1">
                  <label htmlFor="qc-status" className="block font-mono text-[10px] text-[#5F6368] mb-1">
                    Result
                  </label>
                  <select
                    id="qc-status"
                    value={qcStatus}
                    onChange={(e) =>
                      setQcStatus(e.target.value as 'Passed' | 'Hold — Rework Required' | 'Pending')
                    }
                    className={FIELD_CLASS}
                  >
                    <option value="Passed">Passed</option>
                    <option value="Hold — Rework Required">Hold — Rework Required</option>
                    <option value="Pending">Pending</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label htmlFor="qc-notes" className="block font-mono text-[10px] text-[#5F6368] mb-1">
                    Inspector Notes
                  </label>
                  <input
                    id="qc-notes"
                    type="text"
                    value={qcNotes}
                    onChange={(e) => setQcNotes(e.target.value)}
                    placeholder="Optional tolerance notes"
                    className={FIELD_CLASS}
                  />
                </div>
                <div className="md:col-span-2">
                  <button
                    type="submit"
                    className="w-full py-2 px-4 rounded-full bg-[#131314] text-[#F2F3F1] text-xs font-semibold hover:bg-[#282A2C] cursor-pointer"
                  >
                    Log QC Sign-Off
                  </button>
                </div>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#EFF1EE] border-b border-[#E3E5E2] font-mono text-[10px] uppercase tracking-wider text-[#5F6368]">
                    <th className="py-2.5 px-3">Order</th>
                    <th className="py-2.5 px-3">Checkpoint</th>
                    <th className="py-2.5 px-3">Measured</th>
                    <th className="py-2.5 px-3">Result</th>
                    <th className="py-2.5 px-3">Inspector</th>
                    <th className="py-2.5 px-3">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFF1EE]">
                  {qcRecords.map((qc) => (
                    <tr key={qc.id}>
                      <td className="py-2.5 px-3 font-mono font-semibold text-[#131314]">{qc.orderId}</td>
                      <td className="py-2.5 px-3 font-medium text-[#131314]">{qc.checkpoint}</td>
                      <td className="py-2.5 px-3 font-mono text-[#5F6368]">{qc.measuredValue || '—'}</td>
                      <td className="py-2.5 px-3 font-mono font-semibold">
                        <span
                          className={
                            qc.status.startsWith('Pass')
                              ? 'text-[#1F6E43]'
                              : qc.status.startsWith('Hold')
                                ? 'text-[#B3261E]'
                                : 'text-[#8F5B30]'
                          }
                        >
                          {qc.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[#5F6368]">
                        {qc.inspectorName}
                      </td>
                      <td className="py-2.5 px-3 text-[#5F6368]">{qc.notes || '—'}</td>
                    </tr>
                  ))}
                  {qcRecords.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-[#5F6368]">
                        No mill quality-control records logged yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* === TAB 5: ADMIN-ONLY TEAM & ACCESS MANAGEMENT === */}
      {activeSection === 'team' && currentUser.role === 'admin' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-[#E3E5E2] rounded-[28px] p-6 space-y-4">
            <div className="border-b border-[#E3E5E2] pb-3">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#8F5B30]">
                Verified SQL Staff Directory
              </p>
              <h2 className="font-display text-2xl font-semibold text-[#131314] tracking-tight mt-0.5">
                Authorized Mill Staff &amp; Administrators
              </h2>
            </div>

            <div className="divide-y divide-[#EFF1EE]">
              {factoryState.staffUsers.map((member) => (
                <div key={member.id} className="py-3.5 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#131314] text-sm">{member.fullName}</span>
                      <span className="font-mono text-[11px] text-[#1F6E43] font-semibold">
                        {member.role === 'admin' ? 'Administrator' : 'Staff'}
                      </span>
                    </div>
                    <p className="font-mono text-[11px] text-[#5F6368] mt-0.5">
                      {member.email} · {member.title}
                    </p>
                  </div>
                  {member.id !== currentUser.id && (
                    <button
                      type="button"
                      onClick={() =>
                        runSafe(
                          () => onDeleteStaffMember(member.id),
                          `Revoked access for ${member.email}.`,
                        )
                      }
                      aria-label={`Revoke access for ${member.fullName}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#F3C8C5] text-[#B3261E] hover:bg-[#FCECEC] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Revoke
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <aside className="lg:col-span-5 bg-white border border-[#E3E5E2] rounded-[28px] p-6 space-y-4">
            <div className="border-b border-[#E3E5E2] pb-3">
              <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#8F5B30]">
                <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Provision Staff Credential</span>
              </div>
              <h3 className="font-display text-xl font-semibold text-[#131314] mt-0.5">
                Add Kingston Mill Staff
              </h3>
            </div>

            <form onSubmit={handleSubmitCreateStaff} className="space-y-3.5">
              <div>
                <label htmlFor="new-staff-name" className="block font-mono text-[11px] text-[#5F6368] mb-1.5">
                  Full Name
                </label>
                <input
                  id="new-staff-name"
                  type="text"
                  required
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  placeholder="Sarah Vance"
                  className={FIELD_CLASS}
                />
              </div>
              <div>
                <label htmlFor="new-staff-email" className="block font-mono text-[11px] text-[#5F6368] mb-1.5">
                  Work Email
                </label>
                <input
                  id="new-staff-email"
                  type="email"
                  required
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  placeholder="sarah@buchtwerke.jm"
                  className={FIELD_CLASS}
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="new-staff-title" className="block font-mono text-[11px] text-[#5F6368] mb-1.5">
                    Station / Title
                  </label>
                  <input
                    id="new-staff-title"
                    type="text"
                    value={staffTitle}
                    onChange={(e) => setStaffTitle(e.target.value)}
                    className={FIELD_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="new-staff-role" className="block font-mono text-[11px] text-[#5F6368] mb-1.5">
                    Access Level
                  </label>
                  <select
                    id="new-staff-role"
                    value={staffRole}
                    onChange={(e) => setStaffRole(e.target.value as StaffRole)}
                    className={FIELD_CLASS}
                  >
                    <option value="staff">Staff Operator</option>
                    <option value="admin">Administrator</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="new-staff-pass" className="block font-mono text-[11px] text-[#5F6368] mb-1.5">
                  Temporary Password (min 8 chars)
                </label>
                <input
                  id="new-staff-pass"
                  type="password"
                  required
                  minLength={8}
                  value={staffPassword}
                  onChange={(e) => setStaffPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className={FIELD_CLASS}
                />
              </div>
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full bg-[#131314] text-[#F2F3F1] text-xs font-semibold hover:bg-[#282A2C] transition-colors cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                Create Staff Account
              </button>
            </form>
          </aside>
        </div>
      )}

      {/* === TAB 4: JAMAICAN MARKET MATERIAL COSTING & PROCUREMENT === */}
      {activeSection === 'materials' && (
        <AdminJamaicaMaterialsPanel
          materials={factoryState.jamaicaMaterials ?? []}
          siteSettings={siteSettings}
          isAdmin={currentUser.role === 'admin'}
          busy={busy}
          onCreateMaterial={onCreateMaterial}
          onUpdateMaterial={onUpdateMaterial}
          onDeleteMaterial={onDeleteMaterial}
          onResetMaterials={onResetMaterials}
        />
      )}

      {/* === TAB 6: ADMIN-ONLY SITE SETTINGS === */}
      {activeSection === 'settings' && currentUser.role === 'admin' && (
        <AdminSiteSettingsPanel settings={baseSiteSettings ?? siteSettings} onSave={onSaveSiteSettings} />
      )}

      {/* === TAB 7: ADMIN-ONLY OPERATIONAL HEALTH, AUDIT LOGS & BACKUP/RESTORE === */}
      {activeSection === 'system' && currentUser.role === 'admin' && (
        <div className="space-y-6" data-testid="admin-system-health-panel">
          <div className="bg-white border border-[#E3E5E2] rounded-[28px] p-6 sm:p-7 shadow-[0_12px_36px_-24px_rgba(19,19,20,0.08)] space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#8F5B30]">
                  Operational Monitoring · Disaster Recovery · Security Audit
                </p>
                <h2 className="font-display text-2xl font-semibold text-[#131314] mt-0.5">
                  System Health, Verified Backups &amp; Audit Trail
                </h2>
                <p className="text-xs text-[#5F6368] mt-1 max-w-2xl">
                  Inspect live SQL database liveness, export SHA-256 verified JSON backups, restore from
                  saved snapshots transactionally, and audit administrative and client security events.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void refreshSystemPanel()}
                  disabled={systemLoading}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium bg-[#EFF1EE] text-[#131314] hover:bg-[#E3E5E2] cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${systemLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                  Refresh Diagnostics
                </button>
                {onDownloadBackup && (
                  <button
                    type="button"
                    data-testid="admin-download-backup-btn"
                    onClick={() =>
                      void runSafe(async () => {
                        const snapshot = await onDownloadBackup();
                        const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
                          type: 'application/json',
                        });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `modular-cassette-backup-${snapshot.dialect}-${new Date().toISOString().slice(0, 10)}.json`;
                        a.click();
                        URL.revokeObjectURL(url);
                        await refreshSystemPanel();
                      }, 'Verified JSON backup snapshot exported (SHA-256 checksum embedded).')
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    Export JSON Backup
                  </button>
                )}
                {onRestoreBackup && (
                  <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium border border-[#E3E5E2] bg-white text-[#131314] hover:border-[#131314] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Restore JSON Backup</span>
                    <input
                      type="file"
                      accept="application/json,.json"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        await runSafe(async () => {
                          const text = await file.text();
                          const parsed = JSON.parse(text) as DatabaseBackupSnapshot;
                          const result = await onRestoreBackup(parsed);
                          await refreshSystemPanel();
                          const summary = Object.entries(result.restoredCounts)
                            .map(([k, v]) => `${k}: ${v}`)
                            .join(', ');
                          setStatusNotice(`Database backup verified & restored (${summary}).`);
                        });
                      }}
                    />
                  </label>
                )}
              </div>
            </div>

            {systemHealth && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
                <div className="rounded-[22px] bg-[#F7F8F7] border border-[#E3E5E2] p-4 space-y-1">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#5F6368]">
                    SQL Database Engine
                  </p>
                  <p className="font-mono text-lg font-semibold text-[#1F6E43] uppercase">
                    {systemHealth.dialect} · {systemHealth.status}
                  </p>
                  <p className="font-mono text-[11px] text-[#5F6368] tabular-nums">
                    Live ping: {systemHealth.dbPingMs} ms · Node {systemHealth.nodeVersion}
                  </p>
                </div>
                <div className="rounded-[22px] bg-[#F7F8F7] border border-[#E3E5E2] p-4 space-y-1">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#5F6368]">
                    Runtime &amp; Memory
                  </p>
                  <p className="font-mono text-lg font-semibold text-[#131314] tabular-nums">
                    {systemHealth.memoryMb.rss} MB RSS
                  </p>
                  <p className="font-mono text-[11px] text-[#5F6368] tabular-nums">
                    Heap {systemHealth.memoryMb.heapUsed}/{systemHealth.memoryMb.heapTotal} MB · Up {systemHealth.uptimeSec}s
                  </p>
                </div>
                <div className="rounded-[22px] bg-[#F7F8F7] border border-[#E3E5E2] p-4 space-y-1">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#5F6368]">
                    Persisted Records
                  </p>
                  <p className="font-mono text-lg font-semibold text-[#131314] tabular-nums">
                    {systemHealth.counts.projects} Projects · {systemHealth.counts.orders} Orders
                  </p>
                  <p className="font-mono text-[11px] text-[#5F6368] tabular-nums">
                    {systemHealth.counts.quotations ?? 0} Quotes · {systemHealth.counts.reservations ?? 0} Slots ·{' '}
                    {systemHealth.counts.qcRecords ?? 0} QC · {systemHealth.counts.users} Users
                  </p>
                </div>
                <div className="rounded-[22px] bg-[#131314] text-[#F2F3F1] p-4 space-y-1">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#D9A77A]">
                    Security &amp; Audit
                  </p>
                  <p className="font-mono text-lg font-semibold text-white tabular-nums">
                    {systemHealth.counts.auditLogs} Audit Events
                  </p>
                  <p className="font-mono text-[11px] text-[#C4C7C5] tabular-nums">
                    {systemHealth.counts.activeSessions} active sessions · Email:{' '}
                    {systemHealth.emailProviderConfigured ? 'Resend Live' : 'Local Outbox'}
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="bg-white border border-[#E3E5E2] rounded-[28px] overflow-hidden shadow-[0_12px_36px_-24px_rgba(19,19,20,0.08)]">
            <div className="px-6 py-4 bg-[#F7F8F7] border-b border-[#E3E5E2] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-[#8F5B30]" aria-hidden="true" />
                <h3 className="font-display text-lg font-semibold text-[#131314]">
                  Recent Audit Log ({auditLogs.length})
                </h3>
              </div>
              <span className="font-mono text-[10px] text-[#5F6368]">
                Immutable SQL activity stream
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#EFF1EE] border-b border-[#E3E5E2] font-mono text-[10px] uppercase tracking-wider text-[#5F6368]">
                    <th className="py-2.5 px-4">Timestamp</th>
                    <th className="py-2.5 px-3">Actor</th>
                    <th className="py-2.5 px-3">Action</th>
                    <th className="py-2.5 px-3">Resource</th>
                    <th className="py-2.5 px-4">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E5E2]">
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#F7F8F7]">
                      <td className="py-2.5 px-4 font-mono text-[11px] text-[#5F6368] whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-medium text-[#131314]">{log.actorEmail}</span>
                        <span className="ml-1.5 font-mono text-[10px] text-[#8F5B30] uppercase">
                          {log.actorRole}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] font-semibold text-[#131314] whitespace-nowrap">
                        {log.action}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[#5F6368] whitespace-nowrap">
                        {log.resourceType}
                        {log.resourceId ? ` · ${log.resourceId}` : ''}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[10px] text-[#5F6368] max-w-xs truncate">
                        {log.detailJson}
                      </td>
                    </tr>
                  ))}
                  {auditLogs.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-[#5F6368]">
                        No audit entries recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Shipping Manifest Modal */}
      {manifestBatch && (
        <div
          className="fixed inset-0 z-50 bg-[#131314]/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Shipping Manifest"
        >
          <div className="bg-white border border-[#E3E5E2] rounded-[28px] max-w-lg w-full p-6 space-y-4 shadow-[0_24px_80px_rgba(19,19,20,0.28)]">
            <div className="flex items-start justify-between gap-4 border-b border-[#E3E5E2] pb-3">
              <div>
                <p className="font-mono text-[11px] text-[#8F5B30] uppercase">
                  {siteSettings.studioName} · {siteSettings.millName}
                </p>
                <h3 className="font-display text-xl font-semibold text-[#131314]">
                  Shipping Manifest · {manifestBatch.id}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setManifestBatch(null)}
                className="px-3 py-1 rounded-full text-xs font-medium bg-[#EFF1EE] text-[#131314] hover:bg-[#E3E5E2] cursor-pointer"
              >
                Close
              </button>
            </div>
            <pre className="bg-[#F7F8F7] border border-[#E3E5E2] rounded-2xl p-4 font-mono text-xs text-[#131314] whitespace-pre-wrap leading-relaxed">
              {generateShippingManifestText(manifestBatch, siteSettings)}
            </pre>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => handleDownloadManifest(manifestBatch)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Download Manifest (.TXT)
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
