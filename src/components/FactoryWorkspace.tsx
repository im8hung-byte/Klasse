import { useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Download,
  Factory,
  FileText,
  GanttChart,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Send,
  Shield,
  Sliders,
  Trash2,
  Truck,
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
import { FactoryApiPayload, StaffRole, StaffUser } from '../lib/apiClient';
import { formatMoney, SiteSettings } from '../lib/siteSettings';
import { FactoryDigitalTwin3D } from './FactoryDigitalTwin3D';
import { AdminSiteSettingsPanel } from './AdminSiteSettingsPanel';

export type StaffSectionTab = 'twin' | 'ops' | 'requisitions' | 'team' | 'settings';

interface FactoryWorkspaceProps {
  activeSection: StaffSectionTab;
  onChangeSection: (section: StaffSectionTab) => void;
  currentUser: StaffUser;
  siteSettings: SiteSettings;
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
}

const ORDER_STAGES = [
  'Deposit Settled',
  'Mill Fabrication',
  'Dispatch',
  'On-Site Bolt Assembly',
] as const;

export function FactoryWorkspace({
  activeSection,
  onChangeSection,
  currentUser,
  siteSettings,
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
}: FactoryWorkspaceProps) {
  const [selectedBay, setSelectedBay] = useState<FactoryBayId | 'all'>('all');
  const [shiftFilter, setShiftFilter] = useState<'All' | 'Shift A' | 'Shift B'>('All');
  const [manifestBatch, setManifestBatch] = useState<FactoryBatch | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Create Work Order inline state
  const [showNewWo, setShowNewWo] = useState(false);
  const [woTitle, setWoTitle] = useState('');
  const [woClient, setWoClient] = useState('');
  const [woParish, setWoParish] = useState<string>(siteSettings.defaultRegion);
  const [woCount, setWoCount] = useState(14);

  // Requisitions Desk state
  const [selectedOrderId, setSelectedOrderId] = useState<string>(
    factoryState.orders[0]?.id ?? '',
  );
  const [replyDraft, setReplyDraft] = useState('');

  // Team & Access Management (Admin only)
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffTitle, setStaffTitle] = useState('CNC & Bay Operator');
  const [staffRole, setStaffRole] = useState<StaffRole>('staff');
  const [staffPassword, setStaffPassword] = useState('');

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
    const txt = generateShippingManifestText(batch);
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
    <section className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8 py-7 space-y-6">
      {/* Staff Executive Header Strip */}
      <div className="bg-white border border-[#E6E2D8] px-6 py-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-xs text-[#6B665E]">
            {siteSettings.studioName} · {siteSettings.millName} · Signed in as {currentUser.fullName} ({currentUser.role}) · Sync {factoryState.lastSyncedAt}
          </p>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#141311] mt-0.5">
            Factory Operations &amp; Administration
          </h1>
        </div>

        <div
          className="flex flex-wrap items-center gap-1 bg-[#F2EFE8] p-1"
          role="tablist"
          aria-label="Administration sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeSection === 'twin'}
            onClick={() => onChangeSection('twin')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
              activeSection === 'twin'
                ? 'bg-[#141311] text-[#FAF9F6]'
                : 'text-[#524E48] hover:text-[#141311]'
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
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
              activeSection === 'ops'
                ? 'bg-[#141311] text-[#FAF9F6]'
                : 'text-[#524E48] hover:text-[#141311]'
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
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
              activeSection === 'requisitions'
                ? 'bg-[#141311] text-[#FAF9F6]'
                : 'text-[#524E48] hover:text-[#141311]'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" aria-hidden="true" />
            Requisitions ({factoryState.orders.length})
          </button>
          {currentUser.role === 'admin' && (
            <>
              <button
                type="button"
                role="tab"
                aria-selected={activeSection === 'team'}
                onClick={() => onChangeSection('team')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                  activeSection === 'team'
                    ? 'bg-[#141311] text-[#FAF9F6]'
                    : 'text-[#524E48] hover:text-[#141311]'
                }`}
              >
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                Team &amp; Access ({factoryState.staffUsers.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeSection === 'settings'}
                onClick={() => onChangeSection('settings')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                  activeSection === 'settings'
                    ? 'bg-[#141311] text-[#FAF9F6]'
                    : 'text-[#524E48] hover:text-[#141311]'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
                Site Settings
              </button>
            </>
          )}
        </div>
      </div>

      {statusNotice && (
        <div
          role="status"
          className="bg-[#15372C] text-[#FAF9F6] px-4 py-2.5 text-xs flex items-center justify-between gap-3"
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
          className="bg-[#FEF2F2] border border-[#FECACA] text-[#9A3412] px-4 py-2.5 text-xs flex items-center justify-between gap-3"
        >
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} className="underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* === TAB 1: 3D DIGITAL TWIN === */}
      {activeSection === 'twin' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#E6E2D8] bg-white">
          <div className="lg:col-span-8 flex flex-col">
            <FactoryDigitalTwin3D
              selectedBay={selectedBay}
              onSelectBay={setSelectedBay}
              cncRunning={factoryState.cncRunning}
            />

            <div className="border-t border-[#E6E2D8] bg-[#FAF9F6] p-4 grid grid-cols-2 sm:grid-cols-4 gap-4 font-mono text-xs tabular-nums">
              <div>
                <span className="block text-[11px] text-[#6B665E]">Groove Depth (Bay 02)</span>
                <span className="text-sm font-medium text-[#141311]">0.502 in (±0.015)</span>
              </div>
              <div>
                <span className="block text-[11px] text-[#6B665E]">Edge-Bolt Alignment</span>
                <span className="text-sm font-medium text-[#141311]">±0.020 in · M12</span>
              </div>
              <div>
                <span className="block text-[11px] text-[#6B665E]">CNC Spindle / Feed</span>
                <span className="text-sm font-medium text-[#141311]">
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
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#141311] text-[#141311] hover:bg-[#141311] hover:text-[#FAF9F6] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {factoryState.cncRunning ? (
                    <>
                      <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                      Pause CNC Router
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      Resume CNC Router
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          <aside className="lg:col-span-4 bg-[#14171A] text-[#F5F3EE] p-5 flex flex-col justify-between gap-6">
            <div className="space-y-6">
              <div className="pb-4 border-b border-white/10">
                <p className="font-mono text-xs tracking-wide text-[#CBD5E1] uppercase">
                  {siteSettings.brandName} / {siteSettings.studioName}
                </p>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  CNC Router: {factoryState.cncRunning ? 'Running · Within Spec' : 'Paused by Operator'}
                </p>
              </div>

              <div>
                <p className="font-mono text-[11px] text-[#94A3B8] mb-2.5">LIVE MILL INVENTORY</p>
                <ul className="space-y-2 text-xs font-mono tabular-nums">
                  {factoryState.inventory.map((inv) => (
                    <li key={inv.id} className="flex items-baseline justify-between gap-2">
                      <span className="text-[#CBD5E1] truncate">{inv.name}</span>
                      <span
                        className={
                          inv.onHandQty < inv.reorderThreshold
                            ? 'text-[#FBBF24] shrink-0'
                            : 'text-[#F8FAFC] shrink-0'
                        }
                      >
                        {inv.onHandQty.toLocaleString()} / {inv.requiredQty.toLocaleString()}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="font-mono text-[11px] text-[#94A3B8] mb-2.5">ACTIVE MILL BATCHES</p>
                <div className="space-y-2.5">
                  {factoryState.batches.slice(0, 3).map((b) => (
                    <div key={b.id} className="bg-white/5 border border-white/10 p-3 space-y-2">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-mono font-medium text-white">
                          {b.id} · {b.clientName}
                        </span>
                        <span className="font-mono text-[11px] text-[#CBD5E1] tabular-nums">
                          {b.progressPct}%
                        </span>
                      </div>
                      <p className="text-[11px] text-[#94A3B8] font-mono">
                        {FACTORY_BAYS[b.bay].code} · {b.cassetteCount} cassettes · {b.status}
                      </p>
                      <div className="w-full h-1 bg-white/10 overflow-hidden">
                        <div className="h-full bg-[#34D399]" style={{ width: `${b.progressPct}%` }} />
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            runSafe(() => onAdvanceBatch(b.id), `Advanced batch ${b.id} to next bay.`)
                          }
                          className="font-mono text-[11px] text-[#E2E8F0] hover:text-white underline cursor-pointer"
                        >
                          Advance Stage →
                        </button>
                        <button
                          type="button"
                          onClick={() => setManifestBatch(b)}
                          className="font-mono text-[11px] text-[#94A3B8] hover:text-white cursor-pointer"
                        >
                          Manifest
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 space-y-2">
              <p className="font-mono text-[11px] text-[#94A3B8]">JMD DISPATCH CONTROLS</p>
              <button
                type="button"
                onClick={() =>
                  runSafe(onSyncDispatch, 'Synced Bay 01–04 schedules with JMD Dispatch.')
                }
                className="w-full py-2.5 px-3 bg-[#FAF9F6] text-[#141311] text-xs font-medium hover:bg-white transition-colors cursor-pointer"
              >
                Sync to JMD Dispatch
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedBay('bay-04')}
                  className="py-2 px-2.5 text-xs border border-white/20 text-[#E2E8F0] hover:border-white cursor-pointer"
                >
                  Inspect Bay 04 QC
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (factoryState.batches[0]) setManifestBatch(factoryState.batches[0]);
                  }}
                  className="py-2 px-2.5 text-xs border border-white/20 text-[#E2E8F0] hover:border-white cursor-pointer"
                >
                  Generate Manifest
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
            <div className="bg-white border border-[#E6E2D8] p-5">
              <p className="font-mono text-[11px] text-[#6B665E]">CASSETTES IN PRODUCTION</p>
              <p className="font-mono text-3xl font-medium text-[#141311] tabular-nums mt-1">
                {totalCassettesInMill}
              </p>
              <p className="text-xs text-[#6B665E] mt-1">
                Across {factoryState.batches.filter((b) => b.status !== 'Dispatched').length} active batches
              </p>
            </div>
            <div className="bg-white border border-[#E6E2D8] p-5">
              <p className="font-mono text-[11px] text-[#6B665E]">CNC ROUTER UTILIZATION</p>
              <p className="font-mono text-3xl font-medium text-[#141311] tabular-nums mt-1">
                {factoryState.cncRunning ? '88%' : '0%'}
              </p>
              <p className="text-xs text-[#15372C] mt-1">
                {factoryState.cncRunning ? 'Bay 02 milling 1/2" grooves' : 'Router paused'}
              </p>
            </div>
            <div className="bg-white border border-[#E6E2D8] p-5">
              <p className="font-mono text-[11px] text-[#6B665E]">2×4 LUMBER STOCK</p>
              <p
                className={`font-mono text-3xl font-medium tabular-nums mt-1 ${
                  lumberLow ? 'text-[#B45309]' : 'text-[#141311]'
                }`}
              >
                {lumberItem?.onHandQty.toLocaleString() ?? 0}
              </p>
              <p className="text-xs text-[#6B665E] mt-1">
                {lumberLow ? 'Below 1,500 stick threshold' : 'Above reorder threshold'}
              </p>
            </div>
            <div className="bg-white border border-[#E6E2D8] p-5">
              <p className="font-mono text-[11px] text-[#6B665E]">PENDING DISPATCH VALUE</p>
              <p className="font-mono text-2xl sm:text-3xl font-medium text-[#141311] tabular-nums mt-1">
                {formatMoney(
                  factoryState.batches
                    .filter((b) => b.status !== 'Dispatched')
                    .reduce((s, b) => s + b.estimatedJmd, 0),
                  siteSettings,
                )}
              </p>
              <p className="text-xs text-[#6B665E] mt-1">{siteSettings.millName} ex-factory</p>
            </div>
          </div>

          <div className="bg-white border border-[#E6E2D8] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-xl font-medium text-[#141311]">
                  Live Bay Production Schedule (06:00 – 18:00 EST)
                </h2>
                <p className="text-xs text-[#6B665E]">
                  Advance any batch through Bays 01–04 or release completed builds to dispatch.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center bg-[#F2EFE8] p-0.5 text-xs">
                  {(['All', 'Shift A', 'Shift B'] as const).map((sh) => (
                    <button
                      key={sh}
                      type="button"
                      onClick={() => setShiftFilter(sh)}
                      className={`px-2.5 py-1 cursor-pointer whitespace-nowrap ${
                        shiftFilter === sh ? 'bg-[#141311] text-[#FAF9F6]' : 'text-[#524E48]'
                      }`}
                    >
                      {sh}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewWo((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#15372C] text-[#FAF9F6] hover:bg-[#0F2A22] cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Create Work Order
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#DBD6CA] text-[#141311] hover:border-[#141311] cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Export CSV
                </button>
              </div>
            </div>

            {showNewWo && (
              <form
                onSubmit={handleSubmitWorkOrder}
                className="bg-[#FAF9F6] border border-[#E6E2D8] p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
              >
                <div className="sm:col-span-2">
                  <label htmlFor="wo-title" className="block font-mono text-[11px] text-[#6B665E] mb-1">
                    Batch / Model Description
                  </label>
                  <input
                    id="wo-title"
                    type="text"
                    required
                    value={woTitle}
                    onChange={(e) => setWoTitle(e.target.value)}
                    placeholder="e.g. Mini Studio (14 wall + 12 roof)"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-[#DBD6CA]"
                  />
                </div>
                <div>
                  <label htmlFor="wo-client" className="block font-mono text-[11px] text-[#6B665E] mb-1">
                    Client Name
                  </label>
                  <input
                    id="wo-client"
                    type="text"
                    value={woClient}
                    onChange={(e) => setWoClient(e.target.value)}
                    placeholder="Client / Yard"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-[#DBD6CA]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="wo-parish" className="block font-mono text-[11px] text-[#6B665E] mb-1">
                      Parish
                    </label>
                      <select
                        id="wo-parish"
                        value={woParish}
                        onChange={(e) => setWoParish(e.target.value)}
                        className="w-full px-2 py-1.5 text-xs bg-white border border-[#DBD6CA]"
                      >
                        {siteSettings.regionsList.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                  </div>
                  <div>
                    <label htmlFor="wo-count" className="block font-mono text-[11px] text-[#6B665E] mb-1">
                      Units
                    </label>
                    <input
                      id="wo-count"
                      type="number"
                      min={1}
                      max={200}
                      value={woCount}
                      onChange={(e) => setWoCount(Number(e.target.value))}
                      className="w-full px-2 py-1.5 text-xs bg-white border border-[#DBD6CA] font-mono"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="py-2 px-3 bg-[#141311] text-[#FAF9F6] text-xs font-medium hover:bg-[#15372C] cursor-pointer"
                >
                  Queue in Bay 01
                </button>
              </form>
            )}

            <div className="overflow-x-auto">
              <div className="min-w-[700px] space-y-2">
                <div className="grid grid-cols-12 text-[11px] font-mono text-[#6B665E] border-b border-[#EFECE4] pb-1.5">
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
                      className="grid grid-cols-12 items-center py-2 border-b border-[#F2EFE8] gap-2"
                    >
                      <div className="col-span-3">
                        <p className="font-mono text-xs font-medium text-[#141311]">
                          {bayInfo.code} · {bayInfo.shortName}
                        </p>
                        <p className="text-[11px] text-[#6B665E]">{bayInfo.tolerance}</p>
                      </div>
                      <div className="col-span-9 relative h-11 bg-[#FAF9F6] border border-[#EFECE4]">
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
                              className={`absolute top-1 bottom-1 px-2 text-left overflow-hidden flex flex-col justify-center cursor-pointer transition-colors ${
                                batch.status === 'Dispatched'
                                  ? 'bg-[#6B665E] text-white'
                                  : batch.status === 'Ready to Dispatch'
                                    ? 'bg-[#15372C] text-[#FAF9F6]'
                                    : 'bg-[#141311] text-[#FAF9F6] hover:bg-[#15372C]'
                              }`}
                            >
                              <span className="font-mono text-[10px] font-medium truncate">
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
            <div className="lg:col-span-6 bg-white border border-[#E6E2D8] p-5 space-y-3">
              <h2 className="font-serif text-lg font-medium text-[#141311]">
                Raw Material Inventory &amp; Reorder
              </h2>
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E6E2D8] font-mono text-[11px] text-[#6B665E]">
                    <th className="py-2 pr-2 font-medium">Material</th>
                    <th className="py-2 pr-2 font-medium text-right">On Hand</th>
                    <th className="py-2 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2EFE8]">
                  {factoryState.inventory.map((inv) => {
                    const low = inv.onHandQty < inv.reorderThreshold;
                    return (
                      <tr key={inv.id}>
                        <td className="py-2.5 pr-2">
                          <p className="font-medium text-[#141311]">{inv.name}</p>
                          <p className="font-mono text-[10px] text-[#6B665E]">
                            {FACTORY_BAYS[inv.destinationBay].code} · {low ? 'Low Stock — Reorder' : 'Healthy Stock'}
                          </p>
                        </td>
                        <td
                          className={`py-2.5 pr-2 text-right font-mono tabular-nums ${
                            low ? 'text-[#B45309] font-medium' : 'text-[#141311]'
                          }`}
                        >
                          {inv.onHandQty.toLocaleString()} {inv.unit}
                        </td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              runSafe(
                                () => onRestockItem(inv.id),
                                `Restocked +250 ${inv.unit} of ${inv.name}.`,
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 font-mono text-[11px] border border-[#DBD6CA] hover:border-[#141311] text-[#141311] cursor-pointer whitespace-nowrap"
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

            <div className="lg:col-span-6 bg-white border border-[#E6E2D8] p-5 space-y-3">
              <h2 className="font-serif text-lg font-medium text-[#141311]">
                Dispatch Queue &amp; Shipping Manifests
              </h2>
              <div className="divide-y divide-[#F2EFE8]">
                {factoryState.batches.map((b) => (
                  <div key={b.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-mono font-medium text-[#141311]">
                        {b.id} · {b.clientName} ({b.parish})
                      </p>
                      <p className="text-[#6B665E]">
                        {b.title} · {b.carrier} · {b.status}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setManifestBatch(b)}
                        className="px-2.5 py-1 text-[11px] border border-[#DBD6CA] text-[#2E2B27] hover:border-[#141311] cursor-pointer"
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
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] bg-[#15372C] text-[#FAF9F6] hover:bg-[#0F2A22] cursor-pointer whitespace-nowrap"
                        >
                          <Truck className="w-3 h-3" aria-hidden="true" />
                          Release
                        </button>
                      ) : (
                        <span className="font-mono text-[11px] text-[#15372C]">Dispatched</span>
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
          <aside className="lg:col-span-4 bg-white border border-[#E6E2D8] p-4 space-y-2">
            <p className="font-mono text-[11px] text-[#6B665E] px-2 pb-1 border-b border-[#EFECE4]">
              CLIENT REQUISITIONS ({factoryState.orders.length})
            </p>
            {factoryState.orders.map((ord) => {
              const active = activeOrder?.id === ord.id;
              return (
                <button
                  key={ord.id}
                  type="button"
                  onClick={() => setSelectedOrderId(ord.id)}
                  className={`w-full text-left p-3 border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#141311] text-[#FAF9F6] border-[#141311]'
                      : 'bg-[#FAF9F6] text-[#141311] border-[#EAE5DA] hover:border-[#141311]'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2 font-mono text-xs">
                    <span className="font-medium">{ord.id}</span>
                    <span className="tabular-nums">{formatMoney(ord.totalJmd, siteSettings)}</span>
                  </div>
                  <p className="text-xs font-medium mt-0.5 truncate">{ord.clientName}</p>
                  <p className={`text-[11px] mt-0.5 ${active ? 'text-[#D6D2C9]' : 'text-[#6B665E]'}`}>
                    {ord.parish} · {ord.status}
                  </p>
                </button>
              );
            })}
          </aside>

          {/* Right 8 cols: Order Management & Coordinator Reply */}
          {activeOrder && (
            <div className="lg:col-span-8 space-y-6">
              <div className="bg-white border border-[#E6E2D8] p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFECE4] pb-4">
                  <div>
                    <p className="font-mono text-xs text-[#6B665E]">
                      {activeOrder.id} · {activeOrder.email} · {activeOrder.parish}
                    </p>
                    <h2 className="font-serif text-2xl font-medium text-[#141311] mt-1">
                      {activeOrder.clientName} — {activeOrder.summaryTitle}
                    </h2>
                    <p className="text-xs text-[#524E48] mt-1">Site Notes: {activeOrder.notes}</p>
                  </div>
                  <div className="text-right font-mono">
                    <p className="text-xl font-medium text-[#141311] tabular-nums">
                      {formatMoney(activeOrder.totalJmd, siteSettings)}
                    </p>
                    <p className="text-xs text-[#15372C]">{activeOrder.cassetteCount} cassettes</p>
                  </div>
                </div>

                {/* Staff Stage & Milestone Controls */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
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
                        className={`p-3 border text-left text-xs cursor-pointer transition-colors ${
                          isCurrent
                            ? 'bg-[#15372C] text-[#FAF9F6] border-[#15372C]'
                            : 'bg-[#FAF9F6] text-[#2E2B27] border-[#E6E2D8] hover:border-[#141311]'
                        }`}
                      >
                        <div className="flex items-center gap-1 font-mono text-[10px] mb-1 opacity-80">
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          <span>Stage 0{idx + 1}</span>
                        </div>
                        <p className="font-medium">{stage}</p>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EFECE4]">
                  <p className="font-mono text-xs text-[#524E48]">
                    Wire Milestones Settled: <strong>{activeOrder.invoicePaidCount} / 4</strong>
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
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#141311] text-[#FAF9F6] hover:bg-[#15372C] disabled:opacity-40 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    Record Next 25% Wire Settled
                  </button>
                </div>
              </div>

              {/* Staff Coordinator Reply Thread */}
              <div className="bg-white border border-[#E6E2D8] p-6 space-y-4">
                <h3 className="font-serif text-lg font-medium text-[#141311]">
                  Client Correspondence ({activeOrder.id})
                </h3>
                <div className="space-y-2.5 max-h-60 overflow-y-auto">
                  {orderMessages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3 text-xs border ${
                        m.sender === 'coordinator'
                          ? 'bg-[#141311] text-[#FAF9F6] border-[#141311]'
                          : 'bg-[#FAF9F6] text-[#141311] border-[#E6E2D8]'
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
                    className="flex-1 px-3 py-2 text-xs bg-[#FAF9F6] border border-[#DBD6CA]"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#15372C] text-[#FAF9F6] hover:bg-[#0F2A22] cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    Send Reply
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* === TAB 4: ADMIN-ONLY TEAM & ACCESS MANAGEMENT === */}
      {activeSection === 'team' && currentUser.role === 'admin' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-[#E6E2D8] p-6 space-y-4">
            <div className="border-b border-[#EFECE4] pb-3">
              <p className="font-mono text-[11px] text-[#6B665E]">VERIFIED SQL STAFF DIRECTORY</p>
              <h2 className="font-serif text-2xl font-medium text-[#141311] mt-0.5">
                Authorized Mill Staff &amp; Administrators
              </h2>
            </div>

            <div className="divide-y divide-[#F2EFE8]">
              {factoryState.staffUsers.map((member) => (
                <div key={member.id} className="py-3.5 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-[#141311] text-sm">{member.fullName}</span>
                      <span className="font-mono text-[11px] text-[#15372C]">
                        {member.role === 'admin' ? 'Administrator' : 'Staff'}
                      </span>
                    </div>
                    <p className="font-mono text-[11px] text-[#6B665E] mt-0.5">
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
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#E6E2D8] text-[#9A3412] hover:border-[#9A3412] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Revoke
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <aside className="lg:col-span-5 bg-white border border-[#E6E2D8] p-6 space-y-4">
            <div className="border-b border-[#EFECE4] pb-3">
              <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#15372C]">
                <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                <span>PROVISION STAFF CREDENTIAL</span>
              </div>
              <h3 className="font-serif text-xl font-medium text-[#141311] mt-0.5">
                Add Kingston Mill Staff
              </h3>
            </div>

            <form onSubmit={handleSubmitCreateStaff} className="space-y-3">
              <div>
                <label htmlFor="new-staff-name" className="block font-mono text-[11px] text-[#6B665E] mb-1">
                  Full Name
                </label>
                <input
                  id="new-staff-name"
                  type="text"
                  required
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  placeholder="Sarah Vance"
                  className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#DBD6CA]"
                />
              </div>
              <div>
                <label htmlFor="new-staff-email" className="block font-mono text-[11px] text-[#6B665E] mb-1">
                  Work Email
                </label>
                <input
                  id="new-staff-email"
                  type="email"
                  required
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  placeholder="sarah@buchtwerke.jm"
                  className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#DBD6CA]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="new-staff-title" className="block font-mono text-[11px] text-[#6B665E] mb-1">
                    Station / Title
                  </label>
                  <input
                    id="new-staff-title"
                    type="text"
                    value={staffTitle}
                    onChange={(e) => setStaffTitle(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#DBD6CA]"
                  />
                </div>
                <div>
                  <label htmlFor="new-staff-role" className="block font-mono text-[11px] text-[#6B665E] mb-1">
                    Access Level
                  </label>
                  <select
                    id="new-staff-role"
                    value={staffRole}
                    onChange={(e) => setStaffRole(e.target.value as StaffRole)}
                    className="w-full px-2.5 py-2 text-xs bg-[#FAF9F6] border border-[#DBD6CA]"
                  >
                    <option value="staff">Staff Operator</option>
                    <option value="admin">Administrator</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="new-staff-pass" className="block font-mono text-[11px] text-[#6B665E] mb-1">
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
                  className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#DBD6CA]"
                />
              </div>
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 bg-[#141311] text-[#FAF9F6] text-xs font-medium hover:bg-[#15372C] cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                Create Staff Account
              </button>
            </form>
          </aside>
        </div>
      )}

      {/* === TAB 5: ADMIN-ONLY SITE SETTINGS === */}
      {activeSection === 'settings' && currentUser.role === 'admin' && (
        <AdminSiteSettingsPanel settings={siteSettings} onSave={onSaveSiteSettings} />
      )}

      {/* Shipping Manifest Modal */}
      {manifestBatch && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Shipping Manifest"
        >
          <div className="bg-white border border-[#141311] max-w-lg w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-4 border-b border-[#EFECE4] pb-3">
              <div>
                <p className="font-mono text-[11px] text-[#6B665E]">BUCHT WERKE · KINGSTON YARD</p>
                <h3 className="font-serif text-xl font-medium text-[#141311]">
                  Shipping Manifest · {manifestBatch.id}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setManifestBatch(null)}
                className="text-xs font-mono text-[#6B665E] hover:text-[#141311] cursor-pointer"
              >
                Close
              </button>
            </div>
            <pre className="bg-[#FAF9F6] border border-[#E6E2D8] p-4 font-mono text-xs text-[#141311] whitespace-pre-wrap leading-relaxed">
              {generateShippingManifestText(manifestBatch)}
            </pre>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => handleDownloadManifest(manifestBatch)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#141311] text-[#FAF9F6] hover:bg-[#15372C] cursor-pointer"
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
