import { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  Building2,
  Download,
  Edit3,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  TrendingDown,
  X,
} from 'lucide-react';
import {
  computeProcurementPortfolio,
  DEFAULT_JAMAICA_MATERIALS,
  generateJamaicaProcurementCsv,
  JamaicaMaterialItem,
  MATERIAL_CATEGORIES,
  MATERIAL_PRICE_SOURCES,
  MaterialCategory,
  MaterialPriceSource,
  PRICE_SOURCE_LABELS,
} from '../lib/jamaicaMarketPricing';
import { formatMoney, SiteSettings } from '../lib/siteSettings';

interface AdminJamaicaMaterialsPanelProps {
  materials: JamaicaMaterialItem[];
  siteSettings: SiteSettings;
  isAdmin: boolean;
  busy?: boolean;
  onCreateMaterial: (payload: Omit<JamaicaMaterialItem, 'id' | 'updatedAt'>) => Promise<void>;
  onUpdateMaterial: (
    materialId: string,
    patch: Partial<Omit<JamaicaMaterialItem, 'id' | 'sku' | 'updatedAt'>>,
  ) => Promise<void>;
  onDeleteMaterial: (materialId: string) => Promise<void>;
  onResetMaterials: () => Promise<void>;
}

type SortKey = 'savings' | 'acquisition' | 'savingsPct' | 'category';

interface MaterialDraft {
  sku: string;
  name: string;
  category: MaterialCategory;
  cassetteUsage: string;
  unit: string;
  qtyPerBaseHouse: number;
  marketAvgJmd: number;
  currentPurchaseJmd: number;
  currentOverheadJmd: number;
  currentSupplier: string;
  bestSupplier: string;
  bestSupplierParish: string;
  bestPurchaseJmd: number;
  bestOverheadJmd: number;
  bestSupplierMoq: string;
  leadTimeDays: number;
  marketNote: string;
  priceSource: MaterialPriceSource;
}

const EMPTY_DRAFT: MaterialDraft = {
  sku: '',
  name: '',
  category: 'Timber & Ply',
  cassetteUsage: 'Wall & roof cassette fabrication',
  unit: 'sheet',
  qtyPerBaseHouse: 10,
  marketAvgJmd: 4500,
  currentPurchaseJmd: 4300,
  currentOverheadJmd: 250,
  currentSupplier: 'Hardware & Lumber (Kingston)',
  bestSupplier: 'Tank-Weld Metals & Lumber (Wholesale)',
  bestSupplierParish: 'St. Catherine / Ferry',
  bestPurchaseJmd: 3850,
  bestOverheadJmd: 180,
  bestSupplierMoq: '25 units',
  leadTimeDays: 3,
  marketNote: '',
  priceSource: 'manual',
};

const MODAL_INPUT =
  'w-full px-3.5 py-2 rounded-2xl bg-[#F7F8F7] border border-[#E3E5E2] text-[#131314] focus:outline-none focus:bg-white focus:border-[#131314] transition-colors';

export function AdminJamaicaMaterialsPanel({
  materials,
  siteSettings,
  isAdmin,
  busy = false,
  onCreateMaterial,
  onUpdateMaterial,
  onDeleteMaterial,
  onResetMaterials,
}: AdminJamaicaMaterialsPanelProps) {
  const activeList = materials.length > 0 ? materials : DEFAULT_JAMAICA_MATERIALS;

  const [houseScale, setHouseScale] = useState<number>(1);
  const [includeGct, setIncludeGct] = useState<boolean>(false);
  const [categoryFilter, setCategoryFilter] = useState<MaterialCategory | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<SortKey>('savings');
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState<boolean>(false);

  const [editingId, setEditingId] = useState<string | 'new' | null>(null);
  const [draft, setDraft] = useState<MaterialDraft>(EMPTY_DRAFT);

  const portfolio = useMemo(
    () =>
      computeProcurementPortfolio(
        activeList,
        houseScale,
        includeGct,
        siteSettings.taxRatePct || 15,
      ),
    [activeList, houseScale, includeGct, siteSettings.taxRatePct],
  );

  const visibleRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = portfolio.rows.filter((r) => {
      if (categoryFilter !== 'All' && r.item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        r.item.name.toLowerCase().includes(q) ||
        r.item.sku.toLowerCase().includes(q) ||
        r.item.currentSupplier.toLowerCase().includes(q) ||
        r.item.bestSupplier.toLowerCase().includes(q) ||
        r.item.cassetteUsage.toLowerCase().includes(q)
      );
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (sortBy === 'savings') return b.scalableDifferenceJmd - a.scalableDifferenceJmd;
      if (sortBy === 'acquisition') return b.scaledCurrentAcquisitionJmd - a.scaledCurrentAcquisitionJmd;
      if (sortBy === 'savingsPct') return b.unitSavingsPct - a.unitSavingsPct;
      return a.item.category.localeCompare(b.item.category) || a.item.sku.localeCompare(b.item.sku);
    });
    return sorted;
  }, [portfolio.rows, categoryFilter, searchQuery, sortBy]);

  const openEditModal = (item: JamaicaMaterialItem) => {
    setEditingId(item.id);
    setDraft({
      sku: item.sku,
      name: item.name,
      category: item.category,
      cassetteUsage: item.cassetteUsage,
      unit: item.unit,
      qtyPerBaseHouse: item.qtyPerBaseHouse,
      marketAvgJmd: item.marketAvgJmd,
      currentPurchaseJmd: item.currentPurchaseJmd,
      currentOverheadJmd: item.currentOverheadJmd,
      currentSupplier: item.currentSupplier,
      bestSupplier: item.bestSupplier,
      bestSupplierParish: item.bestSupplierParish,
      bestPurchaseJmd: item.bestPurchaseJmd,
      bestOverheadJmd: item.bestOverheadJmd,
      bestSupplierMoq: item.bestSupplierMoq,
      leadTimeDays: item.leadTimeDays,
      marketNote: item.marketNote,
      priceSource: item.priceSource ?? 'estimated',
    });
    setErrorMsg(null);
  };

  const openAddModal = () => {
    setEditingId('new');
    setDraft(EMPTY_DRAFT);
    setErrorMsg(null);
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      if (editingId === 'new') {
        await onCreateMaterial(draft);
        setNotice(`Added "${draft.name}" to the Jamaican Market Material Index.`);
      } else {
        await onUpdateMaterial(editingId, draft);
        setNotice(`Updated Jamaican market & supplier pricing for "${draft.name}".`);
      }
      setEditingId(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save material pricing.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: JamaicaMaterialItem) => {
    setSaving(true);
    setErrorMsg(null);
    try {
      await onDeleteMaterial(item.id);
      setNotice(`Removed "${item.name}" from the Jamaican material index.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete material item.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setSaving(true);
    setErrorMsg(null);
    try {
      await onResetMaterials();
      setNotice('Restored all 15 Jamaican market construction benchmarks.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reset benchmarks.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = () => {
    const csv = generateJamaicaProcurementCsv(portfolio);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jamaica-material-procurement-${houseScale}x-houses-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice(`Exported Jamaican procurement CSV for ${houseScale}× Base house scale.`);
  };

  const purchaseVsMarketTotal = portfolio.totalCurrentPurchaseJmd - portfolio.totalMarketBenchmarkJmd;
  const totalOverheadScaled = portfolio.totalCurrentAcquisitionJmd - portfolio.totalCurrentPurchaseJmd;

  return (
    <div className="space-y-6" data-testid="admin-jm-market-panel">
      {/* Top Executive Title & Build-Scale Controls */}
      <div className="bg-white border border-[#E3E5E2] rounded-[28px] p-6 sm:p-7 shadow-[0_12px_36px_-24px_rgba(19,19,20,0.08)] space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#8F5B30]">
              Kingston &amp; Islandwide Procurement Intelligence · JMD Benchmarks
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#131314] tracking-tight mt-0.5">
              Jamaican Market Material Costing &amp; Supplier Spread
            </h2>
            <p className="text-xs text-[#5F6368] mt-1 max-w-2xl">
              Tracks every raw material used in the 50&quot; cassette system against current Jamaican hardware
              market averages, active yard purchasing price, landed acquisition cost (freight &amp; handling),
              best-priced potential Jamaican suppliers, and scalable savings across multi-house runs.
            </p>
            <div
              data-testid="jm-price-source-legend"
              className="mt-2.5 flex flex-wrap items-center gap-2 text-[10px] font-mono"
            >
              <span className="px-2 py-0.5 rounded-full bg-[#F7F8F7] border border-[#E3E5E2] text-[#5F6368]">
                Estimated Benchmark = seeded reference index (not a live supplier quote)
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#FDF3E7] border border-[#E6C7A3] text-[#8F5B30]">
                Manual Yard Entry = staff-updated yard rate
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#E7F4EC] border border-[#C3E2CF] text-[#1F6E43]">
                Verified Supplier Quote = confirmed pro-forma invoice
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium bg-[#EFF1EE] text-[#131314] hover:bg-[#E3E5E2] transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export CSV
            </button>
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={saving || busy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium bg-white text-[#5F6368] border border-[#E3E5E2] hover:text-[#131314] hover:border-[#131314] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Reset Benchmarks
                </button>
                <button
                  type="button"
                  onClick={openAddModal}
                  disabled={saving || busy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Add Material
                </button>
              </>
            )}
          </div>
        </div>

        {/* Interactive Build Scale Selector + GCT Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E3E5E2]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] text-[#5F6368]">Build Scale (Residence 9×6):</span>
            {[1, 5, 10, 25].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setHouseScale(n)}
                aria-pressed={houseScale === n}
                className={`px-3.5 py-1.5 rounded-full text-xs font-mono font-medium transition-colors cursor-pointer ${
                  houseScale === n
                    ? 'bg-[#131314] text-[#F2F3F1]'
                    : 'bg-[#EFF1EE] text-[#131314] hover:bg-[#E3E5E2]'
                }`}
              >
                {n}× {n === 1 ? 'House' : 'Houses'}
              </button>
            ))}
            <label className="inline-flex items-center gap-1.5 ml-1 text-xs text-[#5F6368] font-mono">
              <span>Custom:</span>
              <input
                type="number"
                min={1}
                max={100}
                value={houseScale}
                aria-label="Custom house scale count"
                onChange={(e) => {
                  const v = Math.max(1, Math.min(100, Math.round(Number(e.target.value) || 1)));
                  setHouseScale(v);
                }}
                className="w-16 px-2.5 py-1.5 rounded-xl bg-[#F7F8F7] border border-[#E3E5E2] text-[#131314] text-xs font-mono tabular-nums"
              />
            </label>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[#131314] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeGct}
              onChange={(e) => setIncludeGct(e.target.checked)}
              className="accent-[#131314] w-3.5 h-3.5"
            />
            <span>Include {siteSettings.taxRatePct || 15}% {siteSettings.taxLabel || 'GCT'} on totals</span>
          </label>
        </div>

        {(notice || errorMsg) && (
          <div
            role="status"
            className={`rounded-2xl px-4 py-2.5 text-xs flex items-center justify-between gap-2 border ${
              errorMsg
                ? 'bg-[#FCECEC] border-[#F3C8C5] text-[#B3261E]'
                : 'bg-[#E7F4EC] border-[#C3E2CF] text-[#1F6E43]'
            }`}
          >
            <span>{errorMsg || notice}</span>
            <button
              type="button"
              onClick={() => {
                setNotice(null);
                setErrorMsg(null);
              }}
              className="underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* 4 Executive Financial KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E3E5E2] rounded-[24px] p-5 space-y-1.5">
          <p className="font-mono text-[11px] text-[#5F6368] uppercase tracking-wider">
            JM Market Cost ({houseScale}×)
          </p>
          <p
            className="font-mono text-2xl font-semibold text-[#131314] tabular-nums"
            data-testid="jm-total-market"
          >
            {formatMoney(portfolio.totalMarketBenchmarkJmd, siteSettings)}
          </p>
          <p className="text-[11px] text-[#5F6368] font-mono tabular-nums">
            {formatMoney(Math.round(portfolio.totalMarketBenchmarkJmd / houseScale), siteSettings)} / house avg
          </p>
        </div>

        <div className="bg-white border border-[#E3E5E2] rounded-[24px] p-5 space-y-1.5">
          <p className="font-mono text-[11px] text-[#5F6368] uppercase tracking-wider">
            Current Purchasing ({houseScale}×)
          </p>
          <p
            className="font-mono text-2xl font-semibold text-[#131314] tabular-nums"
            data-testid="jm-total-purchase"
          >
            {formatMoney(portfolio.totalCurrentPurchaseJmd, siteSettings)}
          </p>
          <p className="text-[11px] font-mono tabular-nums text-[#1F6E43]">
            {purchaseVsMarketTotal <= 0
              ? `${formatMoney(Math.abs(purchaseVsMarketTotal), siteSettings)} under JM market`
              : `${formatMoney(purchaseVsMarketTotal, siteSettings)} above JM market`}
          </p>
        </div>

        <div className="bg-white border border-[#E3E5E2] rounded-[24px] p-5 space-y-1.5">
          <p className="font-mono text-[11px] text-[#5F6368] uppercase tracking-wider">
            Current Acquisition ({houseScale}×)
          </p>
          <p
            className="font-mono text-2xl font-semibold text-[#131314] tabular-nums"
            data-testid="jm-total-acquisition"
          >
            {formatMoney(portfolio.totalCurrentAcquisitionJmd, siteSettings)}
          </p>
          <p className="text-[11px] text-[#5F6368] font-mono tabular-nums">
            Includes {formatMoney(totalOverheadScaled, siteSettings)} haulage &amp; handling
          </p>
        </div>

        <div className="bg-[#131314] text-[#F2F3F1] rounded-[24px] p-5 space-y-1.5 shadow-[0_14px_32px_-18px_rgba(19,19,20,0.4)]">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[11px] text-[#D9A77A] uppercase tracking-wider">
              Scalable Difference ({houseScale}×)
            </p>
            <TrendingDown className="w-4 h-4 text-[#D9A77A]" aria-hidden="true" />
          </div>
          <p
            className="font-mono text-2xl font-semibold text-white tabular-nums"
            data-testid="jm-scalable-savings"
          >
            {formatMoney(portfolio.totalScalableDifferenceJmd, siteSettings)}
          </p>
          <p className="text-[11px] font-mono text-[#C4C7C5] tabular-nums">
            -{portfolio.savingsPctOfAcquisition}% landed · {formatMoney(portfolio.perHouseSavingsJmd, siteSettings)} / house saved
          </p>
        </div>
      </div>

      {/* Executive Scale Ladder (1x, 5x, 10x, 25x Houses) */}
      <div className="bg-[#EFF1EE] border border-[#E3E5E2] rounded-[28px] p-5 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#5F6368]">
            Scalable Acquisition Difference Ladder · Click Any Tier to Project
          </p>
          <p className="font-mono text-[11px] text-[#1F6E43] font-semibold tabular-nums">
            Best-Supplier Landed ({houseScale}×): {formatMoney(portfolio.totalBestAcquisitionJmd, siteSettings)}
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {portfolio.scaleLadder.map((tier) => {
            const active = houseScale === tier.houses;
            return (
              <button
                key={tier.houses}
                type="button"
                onClick={() => setHouseScale(tier.houses)}
                className={`text-left rounded-[22px] p-4 border transition-all cursor-pointer ${
                  active
                    ? 'bg-[#131314] text-[#F2F3F1] border-[#131314] shadow-sm'
                    : 'bg-white border-[#E3E5E2] hover:border-[#131314]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-xs font-semibold ${active ? 'text-white' : 'text-[#131314]'}`}>
                    {tier.label}
                  </span>
                  <span
                    className={`font-mono text-[10px] font-semibold ${
                      active ? 'text-[#D9A77A]' : 'text-[#1F6E43]'
                    }`}
                  >
                    -{portfolio.savingsPctOfAcquisition}%
                  </span>
                </div>
                <p
                  className={`mt-2 font-mono text-lg font-semibold tabular-nums ${
                    active ? 'text-white' : 'text-[#1F6E43]'
                  }`}
                >
                  Save {formatMoney(tier.scalableDifferenceJmd, siteSettings)}
                </p>
                <p
                  className={`mt-1 font-mono text-[10px] tabular-nums ${
                    active ? 'text-[#C4C7C5]' : 'text-[#5F6368]'
                  }`}
                >
                  Curr {formatMoney(tier.currentAcquisitionJmd, siteSettings)} → Best{' '}
                  {formatMoney(tier.bestAcquisitionJmd, siteSettings)}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filter, Search & Sort Controls + Full Material Procurement Table */}
      <div className="bg-white border border-[#E3E5E2] rounded-[28px] overflow-hidden shadow-[0_12px_36px_-24px_rgba(19,19,20,0.08)]">
        <div className="p-5 border-b border-[#E3E5E2] flex flex-wrap items-center justify-between gap-3 bg-[#F7F8F7]">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Material categories">
            {(['All', ...MATERIAL_CATEGORIES] as const).map((cat) => {
              const count =
                cat === 'All'
                  ? activeList.length
                  : activeList.filter((m) => m.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    categoryFilter === cat
                      ? 'bg-[#131314] text-[#F2F3F1]'
                      : 'bg-white text-[#5F6368] border border-[#E3E5E2] hover:text-[#131314]'
                  }`}
                >
                  {cat} ({count})
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-[#5F6368] absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search material or supplier..."
                aria-label="Search materials or Jamaican suppliers"
                className="pl-9 pr-3.5 py-1.5 rounded-full bg-white border border-[#E3E5E2] text-xs text-[#131314] w-56 focus:outline-none focus:border-[#131314]"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              aria-label="Sort materials by"
              className="px-3.5 py-1.5 rounded-full bg-white border border-[#E3E5E2] text-xs text-[#131314] cursor-pointer focus:outline-none focus:border-[#131314]"
            >
              <option value="savings">Sort: Highest Scalable Savings</option>
              <option value="acquisition">Sort: Highest Acquisition Spend</option>
              <option value="savingsPct">Sort: Highest % Reduction</option>
              <option value="category">Sort: Material Category</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E3E5E2] bg-[#EFF1EE] font-mono text-[10px] uppercase tracking-wider text-[#5F6368]">
                <th className="py-3 px-4">Material &amp; Qty ({houseScale}×)</th>
                <th className="py-3 px-3 text-right">JM Market Cost</th>
                <th className="py-3 px-3 text-right">Current Purchase</th>
                <th className="py-3 px-3 text-right">Current Acquisition</th>
                <th className="py-3 px-4">Best Potential Supplier</th>
                <th className="py-3 px-4 text-right">Scalable Diff ({houseScale}×)</th>
                {isAdmin && <th className="py-3 px-3 text-right">Edit</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E5E2] text-xs">
              {visibleRows.map((row) => {
                const { item } = row;
                return (
                  <tr key={item.id} className="hover:bg-[#F7F8F7] transition-colors align-top">
                    <td className="py-3.5 px-4 max-w-[270px]">
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                        <span className="text-[#8F5B30] font-semibold">{item.sku}</span>
                        <span className="text-[#5F6368]">· {item.category}</span>
                        <span
                          data-testid={`material-price-source-${item.id}`}
                          className={`px-1.5 py-0.5 rounded-full border text-[9px] font-semibold ${
                            (item.priceSource ?? 'estimated') === 'verified'
                              ? 'bg-[#E7F4EC] border-[#C3E2CF] text-[#1F6E43]'
                              : (item.priceSource ?? 'estimated') === 'manual'
                                ? 'bg-[#FDF3E7] border-[#E6C7A3] text-[#8F5B30]'
                                : 'bg-[#F7F8F7] border-[#E3E5E2] text-[#5F6368]'
                          }`}
                        >
                          {PRICE_SOURCE_LABELS[item.priceSource ?? 'estimated']}
                        </span>
                      </div>
                      <p className="font-semibold text-[#131314] mt-0.5 leading-snug">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-[#5F6368] mt-0.5 leading-snug">
                        {item.cassetteUsage}
                      </p>
                      <p className="font-mono text-[10px] text-[#131314] mt-1 tabular-nums">
                        {row.scaledQty.toLocaleString()} {item.unit} ({item.qtyPerBaseHouse}/house)
                      </p>
                    </td>

                    <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      <p className="font-semibold text-[#131314]">
                        {formatMoney(item.marketAvgJmd, siteSettings)}
                      </p>
                      <p className="text-[10px] text-[#5F6368]">per {item.unit}</p>
                      <p className="text-[10px] text-[#5F6368] mt-1">
                        {formatMoney(row.scaledMarketTotalJmd, siteSettings)} total
                      </p>
                    </td>

                    <td className="py-3.5 px-3 text-right font-mono tabular-nums">
                      <p className="font-semibold text-[#131314] whitespace-nowrap">
                        {formatMoney(item.currentPurchaseJmd, siteSettings)}
                      </p>
                      <p
                        className={`text-[10px] whitespace-nowrap ${
                          row.purchaseVsMarketUnitJmd <= 0 ? 'text-[#1F6E43]' : 'text-[#8F5B30]'
                        }`}
                      >
                        {row.purchaseVsMarketUnitJmd <= 0 ? '' : '+'}
                        {formatMoney(row.purchaseVsMarketUnitJmd, siteSettings)} vs mkt
                      </p>
                      <p className="font-sans text-[10px] text-[#5F6368] mt-1 max-w-[155px] ml-auto leading-tight">
                        {item.currentSupplier}
                      </p>
                    </td>

                    <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      <p className="font-semibold text-[#131314]">
                        {formatMoney(row.currentAcquisitionUnitJmd, siteSettings)}
                      </p>
                      <p className="text-[10px] text-[#5F6368]">
                        +{formatMoney(item.currentOverheadJmd, siteSettings)} haul/waste
                      </p>
                      <p className="text-[10px] text-[#131314] font-medium mt-1">
                        {formatMoney(row.scaledCurrentAcquisitionJmd, siteSettings)}
                      </p>
                    </td>

                    <td className="py-3.5 px-4 max-w-[260px]">
                      <div className="flex items-start gap-1.5">
                        <Building2
                          className="w-3.5 h-3.5 text-[#1F6E43] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <div>
                          <p className="font-semibold text-[#131314] leading-snug">
                            {item.bestSupplier}
                          </p>
                          <p className="font-mono text-[10px] text-[#5F6368] mt-0.5">
                            {item.bestSupplierParish} · MOQ {item.bestSupplierMoq} · {item.leadTimeDays}d
                          </p>
                          <p className="font-mono text-[11px] text-[#1F6E43] font-semibold mt-1 tabular-nums">
                            {formatMoney(item.bestPurchaseJmd, siteSettings)} buy ·{' '}
                            {formatMoney(row.bestAcquisitionUnitJmd, siteSettings)} landed
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                      <div className="inline-flex items-center gap-1 text-[#1F6E43] font-semibold text-xs">
                        <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
                        {formatMoney(row.scalableDifferenceJmd, siteSettings)}
                      </div>
                      <p className="text-[10px] text-[#1F6E43] font-medium mt-0.5">
                        -{formatMoney(row.unitSavingsJmd, siteSettings)} / unit ({row.unitSavingsPct}%)
                      </p>
                      <p className="text-[10px] text-[#5F6368] mt-0.5">
                        Best total: {formatMoney(row.scaledBestAcquisitionJmd, siteSettings)}
                      </p>
                    </td>

                    {isAdmin && (
                      <td className="py-3.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            aria-label={`Edit pricing for ${item.name}`}
                            className="p-2 rounded-full text-[#5F6368] hover:text-[#131314] hover:bg-[#EFF1EE] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            disabled={saving || activeList.length <= 1}
                            aria-label={`Delete ${item.name}`}
                            className="p-2 rounded-full text-[#5F6368] hover:text-[#B3261E] hover:bg-[#FCECEC] disabled:opacity-35 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}

              {visibleRows.length === 0 && (
                <tr>
                  <td
                    colSpan={isAdmin ? 7 : 6}
                    className="py-10 text-center text-xs text-[#5F6368]"
                  >
                    No Jamaican materials match that filter. Clear the search box to view all materials.
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[#E3E5E2] bg-[#F7F8F7] font-mono text-xs font-semibold text-[#131314] tabular-nums">
                <td className="py-3.5 px-4">
                  Filtered Totals ({visibleRows.length} materials · {houseScale}×{' '}
                  {houseScale === 1 ? 'House' : 'Houses'})
                </td>
                <td className="py-3.5 px-3 text-right">
                  {formatMoney(
                    visibleRows.reduce((s, r) => s + r.scaledMarketTotalJmd, 0),
                    siteSettings,
                  )}
                </td>
                <td className="py-3.5 px-3 text-right">
                  {formatMoney(
                    visibleRows.reduce((s, r) => s + r.scaledPurchaseTotalJmd, 0),
                    siteSettings,
                  )}
                </td>
                <td className="py-3.5 px-3 text-right">
                  {formatMoney(
                    visibleRows.reduce((s, r) => s + r.scaledCurrentAcquisitionJmd, 0),
                    siteSettings,
                  )}
                </td>
                <td className="py-3.5 px-4 text-right text-[#1F6E43]">
                  Best Landed:{' '}
                  {formatMoney(
                    visibleRows.reduce((s, r) => s + r.scaledBestAcquisitionJmd, 0),
                    siteSettings,
                  )}
                </td>
                <td className="py-3.5 px-4 text-right text-[#1F6E43]">
                  Save{' '}
                  {formatMoney(
                    visibleRows.reduce((s, r) => s + r.scalableDifferenceJmd, 0),
                    siteSettings,
                  )}
                </td>
                {isAdmin && <td />}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Add / Edit Jamaican Material Costing Modal */}
      {editingId && (
        <div
          className="fixed inset-0 z-50 bg-[#131314]/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingId === 'new' ? 'Add Jamaican Material' : 'Edit Jamaican Material Pricing'}
        >
          <form
            onSubmit={handleSaveModal}
            className="bg-white border border-[#E3E5E2] rounded-[28px] max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-[0_24px_80px_rgba(19,19,20,0.28)]"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E3E5E2] pb-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8F5B30]">
                  Jamaican Procurement Ledger · SQL Persisted
                </p>
                <h3 className="font-display text-lg font-semibold text-[#131314] mt-0.5">
                  {editingId === 'new' ? 'Add Jamaican Material & Supplier' : `Edit ${draft.sku}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingId(null)}
                aria-label="Close material editor"
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#EFF1EE] text-[#5F6368] hover:text-[#131314] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-mono text-[11px] text-[#5F6368] mb-1.5">
                  Material Name
                </label>
                <input
                  type="text"
                  required
                  value={draft.name}
                  onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                  placeholder="e.g. 2x4x16 Treated SYP #2 Prime"
                  className={MODAL_INPUT}
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] text-[#5F6368] mb-1.5">Category</label>
                <select
                  value={draft.category}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, category: e.target.value as MaterialCategory }))
                  }
                  className={MODAL_INPUT}
                >
                  {MATERIAL_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-mono text-[11px] text-[#5F6368] mb-1.5">
                  Unit / Qty per Base House
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={draft.unit}
                    onChange={(e) => setDraft((d) => ({ ...d, unit: e.target.value }))}
                    placeholder="sheet / stick"
                    className={MODAL_INPUT}
                  />
                  <input
                    type="number"
                    required
                    min={0.1}
                    step="any"
                    value={draft.qtyPerBaseHouse}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, qtyPerBaseHouse: Number(e.target.value) || 1 }))
                    }
                    className={`${MODAL_INPUT} font-mono tabular-nums`}
                  />
                </div>
              </div>

              <div>
                <label className="block font-mono text-[11px] text-[#5F6368] mb-1.5">
                  Cassette System Usage
                </label>
                <input
                  type="text"
                  value={draft.cassetteUsage}
                  onChange={(e) => setDraft((d) => ({ ...d, cassetteUsage: e.target.value }))}
                  className={MODAL_INPUT}
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] text-[#5F6368] mb-1.5">
                  Price Source Verification
                </label>
                <select
                  value={draft.priceSource}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, priceSource: e.target.value as MaterialPriceSource }))
                  }
                  className={MODAL_INPUT}
                >
                  {MATERIAL_PRICE_SOURCES.map((src) => (
                    <option key={src} value={src}>
                      {PRICE_SOURCE_LABELS[src]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-4 rounded-[22px] bg-[#EFF1EE] space-y-3">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#5F6368] font-semibold">
                  Jamaican Market &amp; Current Purchasing
                </p>
                <div>
                  <label className="block font-mono text-[10px] text-[#5F6368] mb-1">
                    JM Market Avg (JMD)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={draft.marketAvgJmd}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, marketAvgJmd: Number(e.target.value) || 0 }))
                    }
                    className="w-full px-3 py-1.5 rounded-xl bg-white border border-[#E3E5E2] font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-[#5F6368] mb-1">
                    Current Purchase Price (JMD)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={draft.currentPurchaseJmd}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, currentPurchaseJmd: Number(e.target.value) || 0 }))
                    }
                    className="w-full px-3 py-1.5 rounded-xl bg-white border border-[#E3E5E2] font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-[#5F6368] mb-1">
                    Current Delivery / Handling Overhead (JMD)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={draft.currentOverheadJmd}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, currentOverheadJmd: Number(e.target.value) || 0 }))
                    }
                    className="w-full px-3 py-1.5 rounded-xl bg-white border border-[#E3E5E2] font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-[#5F6368] mb-1">
                    Current Supplier
                  </label>
                  <input
                    type="text"
                    required
                    value={draft.currentSupplier}
                    onChange={(e) => setDraft((d) => ({ ...d, currentSupplier: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-xl bg-white border border-[#E3E5E2]"
                  />
                </div>
              </div>

              <div className="p-4 rounded-[22px] bg-[#E7F4EC] border border-[#C3E2CF] space-y-3">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#1F6E43] font-semibold">
                  Best-Priced Potential Supplier
                </p>
                <div>
                  <label className="block font-mono text-[10px] text-[#1F6E43] mb-1">
                    Best Supplier Name
                  </label>
                  <input
                    type="text"
                    required
                    value={draft.bestSupplier}
                    onChange={(e) => setDraft((d) => ({ ...d, bestSupplier: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-xl bg-white border border-[#C3E2CF]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-mono text-[10px] text-[#1F6E43] mb-1">
                      Best Price (JMD)
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={draft.bestPurchaseJmd}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, bestPurchaseJmd: Number(e.target.value) || 0 }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-[#C3E2CF] font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] text-[#1F6E43] mb-1">
                      Best Haulage (JMD)
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={draft.bestOverheadJmd}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, bestOverheadJmd: Number(e.target.value) || 0 }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-[#C3E2CF] font-mono tabular-nums"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-mono text-[10px] text-[#1F6E43] mb-1">
                      Parish / Hub
                    </label>
                    <input
                      type="text"
                      value={draft.bestSupplierParish}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, bestSupplierParish: e.target.value }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-[#C3E2CF]"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] text-[#1F6E43] mb-1">
                      MOQ Tier
                    </label>
                    <input
                      type="text"
                      value={draft.bestSupplierMoq}
                      onChange={(e) => setDraft((d) => ({ ...d, bestSupplierMoq: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-[#C3E2CF]"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E3E5E2]">
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="px-4 py-2 rounded-full text-xs font-medium text-[#5F6368] hover:text-[#131314] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-full text-xs font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Material Pricing'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
