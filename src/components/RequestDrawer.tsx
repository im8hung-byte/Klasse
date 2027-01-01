import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileCheck2,
  Loader2,
  MapPin,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  ConfigState,
  HOUSE_PRESETS,
  HouseMetrics,
  PIECE_CATALOGUE,
  PieceCode,
} from '../lib/cassetteMath';
import { ParcelPreset } from '../lib/configShare';
import {
  formatMoney,
  getEffectivePiecePrice,
  SiteSettings,
} from '../lib/siteSettings';
import {
  computeBagLogistics,
  computeEnvelopePerformance,
} from '../lib/architecturalAnalytics';
import {
  api,
  CustomerUser,
  ProductionSlotAvailability,
  QuotationRecord,
  ReservationRecord,
} from '../lib/apiClient';

export interface RequestDrawerProps {
  isOpen: boolean;
  mode: 'house' | 'cassettes';
  initialActionTab?: 'quote' | 'reserve' | 'order';
  config: ConfigState;
  metrics: HouseMetrics;
  pieceBag: Record<PieceCode, number>;
  selectedParcel?: ParcelPreset;
  siteSettings: SiteSettings;
  customerUser?: CustomerUser | null;
  onClose: () => void;
  onSubmitOrder: (payload: {
    clientName: string;
    email: string;
    parish: string;
    siteLocationDetail?: string;
    notes: string;
    siteAttachments?: { fileName: string; dataUrl: string }[];
  }) => Promise<string>;
  onCommercialRecordCreated?: () => void;
  onTrackOrder: (orderId: string, email: string) => void;
}

const ALLOWED_UPLOAD_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_ATTACHMENTS = 3;
const MAX_RAW_FILE_BYTES = 8 * 1024 * 1024;

async function compressSitePhoto(file: File): Promise<{ fileName: string; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file is not a valid image.'));
      img.onload = () => {
        const maxDim = 1200;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ fileName: file.name, dataUrl: String(reader.result) });
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        const cleanName = file.name.replace(/\.[^.]+$/, '') + '.jpg';
        resolve({ fileName: cleanName.slice(0, 72), dataUrl });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

const BAG_CODES: PieceCode[] = ['SO', 'GL', 'DR', 'UP', 'FL', 'RF', 'LV', 'SV'];

export function RequestDrawer({
  isOpen,
  mode,
  initialActionTab = 'quote',
  config,
  metrics,
  pieceBag,
  selectedParcel,
  siteSettings,
  customerUser,
  onClose,
  onSubmitOrder,
  onCommercialRecordCreated,
  onTrackOrder,
}: RequestDrawerProps) {
  const [actionTab, setActionTab] = useState<'quote' | 'reserve' | 'order'>(
    mode === 'cassettes' ? 'order' : initialActionTab,
  );
  const [clientName, setClientName] = useState(customerUser?.fullName ?? '');
  const [email, setEmail] = useState(customerUser?.email ?? '');
  const [parish, setParish] = useState(
    selectedParcel?.parish || siteSettings.defaultRegion || siteSettings.regionsList[0] || 'St Andrew',
  );
  const [siteLocationDetail, setSiteLocationDetail] = useState(
    selectedParcel ? `${selectedParcel.name} (${selectedParcel.coordinates})` : '',
  );
  const [notes, setNotes] = useState('');
  const [attachments, setAttachments] = useState<{ fileName: string; dataUrl: string }[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [submittedOrderId, setSubmittedOrderId] = useState<string | null>(null);
  const [createdQuote, setCreatedQuote] = useState<QuotationRecord | null>(null);
  const [createdReservation, setCreatedReservation] = useState<ReservationRecord | null>(null);

  const [slots, setSlots] = useState<ProductionSlotAvailability[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedWindow, setSelectedWindow] = useState<string>('');
  const [slotPolicy, setSlotPolicy] = useState<string>('');
  const [slotDepositPct, setSlotDepositPct] = useState<number>(10);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setActionTab(mode === 'cassettes' ? 'order' : initialActionTab);
      if (customerUser) {
        setClientName((prev) => prev || customerUser.fullName);
        setEmail((prev) => prev || customerUser.email);
      }
      if (selectedParcel) {
        if (siteSettings.regionsList.includes(selectedParcel.parish)) {
          setParish(selectedParcel.parish);
        }
        setSiteLocationDetail(`${selectedParcel.name} · ${selectedParcel.coordinates}`);
      } else if (siteSettings.defaultRegion) {
        setParish(siteSettings.defaultRegion);
      }
    } else {
      setSubmittedOrderId(null);
      setCreatedQuote(null);
      setCreatedReservation(null);
    }
  }, [isOpen, mode, initialActionTab, customerUser, selectedParcel, siteSettings.defaultRegion, siteSettings.regionsList]);

  useEffect(() => {
    if (!isOpen || mode !== 'house' || actionTab !== 'reserve') return;
    let active = true;
    setSlotsLoading(true);
    api
      .getReservationAvailability()
      .then((res) => {
        if (!active) return;
        setSlots(res.slots);
        setSlotPolicy(res.cancellationPolicy);
        setSlotDepositPct(res.depositPct);
        const firstOpen = res.slots.find((s) => s.eligible && s.remainingSlots > 0);
        setSelectedWindow((prev) => prev || firstOpen?.windowId || '');
      })
      .catch(() => {
        if (active) setError('Unable to load live production window availability.');
      })
      .finally(() => {
        if (active) setSlotsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, mode, actionTab]);

  if (!isOpen) return null;

  const handleFileSelection = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    setError(null);
    const remaining = MAX_ATTACHMENTS - attachments.length;
    if (remaining <= 0) {
      setError(`Maximum of ${MAX_ATTACHMENTS} site photos attached.`);
      return;
    }

    const nextItems: { fileName: string; dataUrl: string }[] = [];
    for (const file of files.slice(0, remaining)) {
      if (!ALLOWED_UPLOAD_TYPES.has(file.type)) {
        setError('Only JPG, PNG, or WebP site photos are accepted.');
        continue;
      }
      if (file.size > MAX_RAW_FILE_BYTES) {
        setError(`"${file.name}" exceeds the 8 MB upload limit.`);
        continue;
      }
      try {
        const compressed = await compressSitePhoto(file);
        nextItems.push(compressed);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to process site photo.');
      }
    }

    if (nextItems.length > 0) {
      setAttachments((prev) => [...prev, ...nextItems].slice(0, MAX_ATTACHMENTS));
    }
  };

  const bagLines = BAG_CODES.filter((code) => (pieceBag[code] ?? 0) > 0).map((code) => {
    const qty = pieceBag[code] ?? 0;
    const unitPrice = getEffectivePiecePrice(code, siteSettings);
    return {
      code,
      name: PIECE_CATALOGUE[code].name,
      qty,
      unitPrice,
      subtotal: qty * unitPrice,
    };
  });

  const bagTotal = bagLines.reduce((acc, item) => acc + item.subtotal, 0);
  const isBag = mode === 'cassettes';
  const totalAmount = isBag ? bagTotal : metrics.grandTotalJmd;
  const totalPieces = isBag
    ? bagLines.reduce((acc, item) => acc + item.qty, 0)
    : metrics.totalCassettes;
  const bagLogistics = computeBagLogistics(pieceBag, siteSettings);
  const housePerf = computeEnvelopePerformance(config, metrics);
  const summaryWeightLbs = isBag ? bagLogistics.totalWeightLbs : housePerf.totalWeightLbs;
  const summaryFlatbeds = isBag ? bagLogistics.flatbedLoads : housePerf.flatbedLoads;
  const summaryBolts = isBag ? bagLogistics.concealedM12Bolts : housePerf.concealedM12Bolts;
  const activePreset = HOUSE_PRESETS[config.presetId];
  const estimatedDepositJmd = Math.round((metrics.grandTotalJmd * slotDepositPct) / 100);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!clientName.trim() || !email.trim()) {
      setError('Please enter your name and email address.');
      return;
    }
    if (isBag && bagLines.length === 0) {
      setError('Add at least one cassette module before submitting a yard requisition.');
      return;
    }
    if (!isBag && actionTab === 'reserve' && !selectedWindow) {
      setError('Select an available production window before reserving a slot.');
      return;
    }

    setSubmitting(true);
    try {
      if (!isBag && actionTab === 'quote') {
        const res = await api.createQuotation({
          clientName: clientName.trim(),
          email: email.trim().toLowerCase(),
          parish,
          currencyCode: siteSettings.currencyCode,
          config,
          notes: [siteLocationDetail.trim(), notes.trim()].filter(Boolean).join(' — '),
        });
        setCreatedQuote(res.quotation);
        onCommercialRecordCreated?.();
      } else if (!isBag && actionTab === 'reserve') {
        const res = await api.createReservation({
          clientName: clientName.trim(),
          email: email.trim().toLowerCase(),
          parish,
          productionWindow: selectedWindow,
          quotationId: createdQuote?.id ?? null,
          config,
          notes: [siteLocationDetail.trim(), notes.trim()].filter(Boolean).join(' — '),
        });
        setCreatedReservation(res.reservation);
        onCommercialRecordCreated?.();
      } else {
        const orderId = await onSubmitOrder({
          clientName: clientName.trim(),
          email: email.trim().toLowerCase(),
          parish,
          siteLocationDetail: siteLocationDetail.trim() || undefined,
          notes: notes.trim(),
          siteAttachments: attachments.length > 0 ? attachments : undefined,
        });
        setSubmittedOrderId(orderId);
        setAttachments([]);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to record commercial request. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#131314]/45 backdrop-blur-sm p-2 sm:p-3"
      role="dialog"
      aria-modal="true"
      aria-label="Commercial Quotation, Reservation & Requisition Drawer"
      data-testid="request-drawer"
    >
      <div className="flex-1" onClick={onClose} aria-hidden="true" />
      <aside className="relative w-full max-w-lg bg-white h-full overflow-y-auto rounded-[28px] shadow-[0_24px_80px_rgba(19,19,20,0.22)] border border-[#E3E5E2] flex flex-col">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-md border-b border-[#E3E5E2] px-6 py-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#131314] tracking-tight">
              {isBag
                ? 'Cassette Yard Requisition'
                : actionTab === 'quote'
                  ? 'Formal Architectural Quotation'
                  : actionTab === 'reserve'
                    ? 'Reserve Mill Production Slot'
                    : 'Direct Build Requisition'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-[#EFF1EE] hover:bg-[#E3E5E2] flex items-center justify-center text-[#131314] transition-colors cursor-pointer"
              aria-label="Close commercial drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {!isBag && !submittedOrderId && !createdReservation && (
            <div className="grid grid-cols-3 p-1 rounded-full bg-[#EFF1EE] border border-[#E3E5E2]" role="tablist">
              {(
                [
                  ['quote', 'Formal Quote'],
                  ['reserve', 'Reserve Slot'],
                  ['order', 'Direct Order'],
                ] as const
              ).map(([tabId, label]) => (
                <button
                  key={tabId}
                  type="button"
                  role="tab"
                  data-testid={`drawer-tab-${tabId}`}
                  aria-selected={actionTab === tabId}
                  onClick={() => {
                    setActionTab(tabId);
                    setError(null);
                    if (tabId !== 'quote') setCreatedQuote(null);
                  }}
                  className={`py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                    actionTab === tabId
                      ? 'bg-[#131314] text-[#F2F3F1] font-semibold'
                      : 'text-[#5F6368] hover:text-[#131314]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Body */}
        <div className="p-6 flex-1 space-y-6">
          {createdReservation ? (
            <div
              data-testid="reservation-confirmation"
              className="bg-[#F7F8F7] border border-[#E3E5E2] rounded-[28px] p-7 text-center space-y-4"
            >
              <div className="w-12 h-12 rounded-2xl bg-[#E7F4EC] text-[#1F6E43] flex items-center justify-center mx-auto">
                <CalendarClock className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#1F6E43] font-semibold">
                  Production Slot Reserved · {createdReservation.productionWindow}
                </p>
                <h3 className="font-display text-2xl font-semibold text-[#131314]">
                  {createdReservation.id}
                </h3>
                <p className="text-xs text-[#5F6368] leading-relaxed">
                  {createdReservation.modelName} ({createdReservation.cassetteCount} cassettes) is held in our SQL production schedule. Required {createdReservation.depositPct}% milestone deposit:{' '}
                  <strong className="text-[#131314]">
                    {formatMoney(createdReservation.depositJmd, siteSettings)}
                  </strong>.
                </p>
                <p className="text-[11px] text-[#5F6368] pt-1">{createdReservation.cancellationPolicy}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full bg-[#131314] hover:bg-[#282A2C] text-[#F2F3F1] rounded-full px-6 py-3 text-sm font-medium cursor-pointer"
              >
                Return to Studio
              </button>
            </div>
          ) : createdQuote && actionTab === 'quote' ? (
            <div
              data-testid="quotation-confirmation"
              className="bg-[#F7F8F7] border border-[#E3E5E2] rounded-[28px] p-6 space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#E7F4EC] text-[#1F6E43] flex items-center justify-center shrink-0">
                  <FileCheck2 className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#1F6E43] font-semibold">
                    Persisted Formal Quotation · Valid Until {createdQuote.validUntil}
                  </p>
                  <h3 className="font-display text-xl font-semibold text-[#131314]">
                    {createdQuote.id} — {createdQuote.modelName}
                  </h3>
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-[#E3E5E2] p-4 space-y-2 text-xs">
                <div className="flex justify-between font-mono">
                  <span className="text-[#5F6368]">Cassettes</span>
                  <span className="font-semibold text-[#131314]">{createdQuote.cassetteCount} pcs</span>
                </div>
                <div className="flex justify-between font-mono">
                  <span className="text-[#5F6368]">Authoritative Total</span>
                  <span className="font-semibold text-[#131314] tabular-nums">
                    {formatMoney(createdQuote.grandTotalJmd, siteSettings)}
                  </span>
                </div>
                <div className="pt-2 border-t border-[#EFF1EE] space-y-1">
                  <p className="font-mono text-[10px] text-[#5F6368] uppercase">Payment Milestones</p>
                  {createdQuote.milestones.map((m) => (
                    <div key={m.id} className="flex justify-between text-[11px]">
                      <span className="text-[#5F6368]">{m.label} ({m.percentage}%)</span>
                      <span className="font-mono font-medium text-[#131314] tabular-nums">
                        {formatMoney(m.amountJmd, siteSettings)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <p className="text-[11px] text-[#5F6368] leading-relaxed">{createdQuote.termsText}</p>

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="button"
                  data-testid="quotation-download-pdf-btn"
                  onClick={async () => {
                    try {
                      const { downloadArchitecturalPdfProposal } = await import('../lib/pdfProposal');
                      await downloadArchitecturalPdfProposal({
                        config: createdQuote.config ?? config,
                        metrics,
                        siteSettings,
                        hillsidePitchDeg: selectedParcel?.defaultPitchDeg ?? 14,
                        selectedParcel: selectedParcel ?? null,
                        proposalRef: createdQuote.id,
                        validUntil: createdQuote.validUntil,
                        customerName: createdQuote.clientName,
                        customerEmail: createdQuote.email,
                      });
                    } catch {
                      // Browser download guard
                    }
                  }}
                  className="inline-flex items-center justify-center gap-1.5 bg-[#131314] hover:bg-[#282A2C] text-[#F2F3F1] rounded-full px-5 py-3 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Download Formal PDF
                </button>
                <button
                  type="button"
                  onClick={() => setActionTab('reserve')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 bg-[#8F5B30] hover:bg-[#7A4D27] text-white rounded-full px-5 py-3 text-xs font-semibold cursor-pointer"
                >
                  Reserve Slot with {createdQuote.id}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="bg-white border border-[#E3E5E2] hover:border-[#131314] text-[#131314] rounded-full px-5 py-3 text-xs font-medium cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          ) : submittedOrderId ? (
            <div className="bg-[#F7F8F7] border border-[#E3E5E2] rounded-[28px] p-7 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#E7F4EC] text-[#1F6E43] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#1F6E43] font-semibold">
                  Logged in {siteSettings.millName} Queue
                </p>
                <h3 className="font-display text-2xl font-semibold text-[#131314] tracking-tight">
                  Requisition {submittedOrderId}
                </h3>
                <p className="text-sm text-[#5F6368] leading-relaxed">
                  Your cut-list and cassette allocation have been saved to our SQL production ledger. Our mill engineering desk will verify site access before issuing an invoice.
                </p>
              </div>
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onTrackOrder(submittedOrderId, email.trim())}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#131314] hover:bg-[#282A2C] text-[#F2F3F1] rounded-full px-6 py-3 text-sm font-medium transition-colors cursor-pointer"
                >
                  Track Live Status
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full sm:w-auto inline-flex items-center justify-center bg-white border border-[#E3E5E2] hover:border-[#131314] text-[#131314] rounded-full px-5 py-3 text-sm font-medium transition-colors cursor-pointer"
                >
                  Continue Browsing
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Summary Card */}
              <div className="bg-[#EFF1EE] rounded-[24px] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#131314]">
                    {isBag
                      ? `${totalPieces} Modular Cassette${totalPieces === 1 ? '' : 's'}`
                      : config.presetId === 'one-piece'
                        ? `${activePreset.name} · 1 Standalone Cassette`
                        : `${activePreset.name} · ${metrics.baysX}×${metrics.baysZ} Bays`}
                  </span>
                  <span className="font-mono text-[11px] text-[#5F6368]">
                    {config.specSystem === 'locked-timber'
                      ? '50×90" Locked Timber'
                      : '50×98" Live System'}
                  </span>
                </div>

                {totalPieces > 0 && (
                  <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#FFFFFF] border border-[#E3E5E2] px-3 py-2 font-mono text-[10.5px] tabular-nums">
                    <div>
                      <span className="text-[#5F6368] block">Dry Weight</span>
                      <span className="font-semibold text-[#131314]">
                        {summaryWeightLbs.toLocaleString()} lbs
                      </span>
                    </div>
                    <div>
                      <span className="text-[#5F6368] block">18′ Flatbeds</span>
                      <span className="font-semibold text-[#131314]">
                        {summaryFlatbeds} {summaryFlatbeds === 1 ? 'load' : 'loads'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#5F6368] block">M12 Bolts</span>
                      <span className="font-semibold text-[#8F5B30]">{summaryBolts} pcs</span>
                    </div>
                  </div>
                )}

                <div className="divide-y divide-[#E3E5E2] text-xs">
                  {isBag ? (
                    bagLines.length === 0 ? (
                      <p className="py-2 text-[#5F6368]">
                        No standalone cassettes selected yet.
                      </p>
                    ) : (
                      bagLines.map((line) => (
                        <div
                          key={line.code}
                          className="py-2 flex items-center justify-between gap-2"
                        >
                          <span className="text-[#131314]">
                            <span className="font-mono font-semibold text-[#8F5B30] mr-1.5">
                              {line.code}
                            </span>
                            {line.name} × {line.qty}
                          </span>
                          <span className="font-mono font-medium text-[#131314] tabular-nums">
                            {formatMoney(line.subtotal, siteSettings)}
                          </span>
                        </div>
                      ))
                    )
                  ) : (
                    metrics.bomItems.slice(0, 10).map((item) => (
                      <div
                        key={item.label}
                        className="py-1.5 flex items-center justify-between gap-2"
                      >
                        <span className="text-[#3C4043]">
                          {item.label} ({item.quantity})
                        </span>
                        <span className="font-mono font-medium text-[#131314] tabular-nums">
                          {formatMoney(item.subtotalJmd, siteSettings)}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <div className="pt-3 border-t border-[#E3E5E2] flex items-baseline justify-between">
                  <span className="text-xs font-medium text-[#5F6368]">
                    Estimated Total ({siteSettings.currencyCode})
                  </span>
                  <span className="font-mono text-lg font-semibold text-[#131314] tabular-nums">
                    {formatMoney(totalAmount, siteSettings)}
                  </span>
                </div>
              </div>

              {/* Live Production Window Picker (Reserve Tab) */}
              {!isBag && actionTab === 'reserve' && (
                <div className="space-y-2.5" data-testid="reservation-window-picker">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#131314]">
                      Select Available Production Window
                    </span>
                    <span className="font-mono text-[10px] text-[#8F5B30]">
                      Deposit: {slotDepositPct}% ({formatMoney(estimatedDepositJmd, siteSettings)})
                    </span>
                  </div>
                  {slotsLoading ? (
                    <div className="rounded-2xl bg-[#F7F8F7] border border-[#E3E5E2] p-4 text-xs text-[#5F6368] flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Checking live Kingston Mill capacity...
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      {slots.map((slot) => {
                        const open = slot.eligible && slot.remainingSlots > 0;
                        const active = selectedWindow === slot.windowId;
                        return (
                          <button
                            key={slot.windowId}
                            type="button"
                            disabled={!open}
                            data-testid={`slot-option-${slot.windowId}`}
                            onClick={() => setSelectedWindow(slot.windowId)}
                            className={`rounded-2xl p-3 text-left border transition-colors ${
                              !open
                                ? 'bg-[#F7F8F7] border-[#E3E5E2] opacity-50 cursor-not-allowed'
                                : active
                                  ? 'bg-[#131314] text-[#F2F3F1] border-[#131314] cursor-pointer'
                                  : 'bg-white border-[#E3E5E2] hover:border-[#131314] cursor-pointer'
                            }`}
                          >
                            <p className="text-xs font-semibold">{slot.label}</p>
                            <p className={`font-mono text-[10px] mt-0.5 tabular-nums ${active ? 'text-[#D9A77A]' : 'text-[#5F6368]'}`}>
                              {open ? `${slot.remainingSlots} of ${slot.totalCapacity} open` : 'Waitlist / Full'}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {slotPolicy && (
                    <p className="text-[11px] text-[#5F6368] leading-relaxed">{slotPolicy}</p>
                  )}
                </div>
              )}

              {/* Client Details Form */}
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#131314] mb-1.5">
                    Client / Architect Full Name
                  </label>
                  <input
                    type="text"
                    required
                    data-testid="drawer-client-name"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="e.g. Marcus Campbell"
                    className="w-full px-4 py-2.5 rounded-2xl bg-[#F7F8F7] border border-[#E3E5E2] text-sm text-[#131314] focus:outline-none focus:bg-white focus:border-[#131314] transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#131314] mb-1.5">
                    Email for Documentation &amp; Tracking
                  </label>
                  <input
                    type="email"
                    required
                    data-testid="drawer-client-email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@domain.com"
                    className="w-full px-4 py-2.5 rounded-2xl bg-[#F7F8F7] border border-[#E3E5E2] text-sm text-[#131314] focus:outline-none focus:bg-white focus:border-[#131314] transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#131314] mb-1.5">
                    Delivery Region / Site District
                  </label>
                  <select
                    value={parish}
                    onChange={(e) => setParish(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-2xl bg-[#F7F8F7] border border-[#E3E5E2] text-sm text-[#131314] focus:outline-none focus:bg-white focus:border-[#131314] transition-colors"
                  >
                    {siteSettings.regionsList.map((region: string) => (
                      <option key={region} value={region}>
                        {region}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#131314] mb-1.5">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#8F5B30]" aria-hidden="true" />
                      Parcel Address or Ridge GPS Coordinates
                    </span>
                  </label>
                  <input
                    type="text"
                    value={siteLocationDetail}
                    onChange={(e) => setSiteLocationDetail(e.target.value)}
                    placeholder="e.g. Lot 14 Jack’s Hill Rd · 18.0462° N, 76.7689° W"
                    className="w-full px-4 py-2.5 rounded-2xl bg-[#F7F8F7] border border-[#E3E5E2] text-sm text-[#131314] focus:outline-none focus:bg-white focus:border-[#131314] transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#131314] mb-1.5">
                    Hillside Track, Carry Distance &amp; Site Notes
                  </label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Share track width, slope orientation, slab readiness, or finish notes..."
                    className="w-full px-4 py-2.5 rounded-2xl bg-[#F7F8F7] border border-[#E3E5E2] text-sm text-[#131314] focus:outline-none focus:bg-white focus:border-[#131314] transition-colors resize-none"
                  />
                </div>

                {(isBag || actionTab === 'order') && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-medium text-[#131314]">
                        Site &amp; Track Photos (Optional · up to 3)
                      </label>
                      <span className="font-mono text-[10px] text-[#5F6368]">
                        {attachments.length}/{MAX_ATTACHMENTS} · JPG/PNG/WebP
                      </span>
                    </div>

                    {attachments.length < MAX_ATTACHMENTS && (
                      <label className="flex items-center justify-center gap-2 w-full px-4 py-3.5 rounded-2xl border border-dashed border-[#C7CBC6] bg-[#F7F8F7] hover:bg-[#EFF1EE] text-xs text-[#5F6368] hover:text-[#131314] transition-colors cursor-pointer">
                        <Camera className="w-4 h-4 text-[#8F5B30]" aria-hidden="true" />
                        <span>Upload clearing, slope, or track access photo</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          multiple
                          onChange={handleFileSelection}
                          className="sr-only"
                        />
                      </label>
                    )}

                    {attachments.length > 0 && (
                      <div className="grid grid-cols-3 gap-2">
                        {attachments.map((att, idx) => (
                          <div
                            key={`${att.fileName}-${idx}`}
                            className="relative rounded-2xl overflow-hidden border border-[#E3E5E2] bg-[#EFF1EE]"
                          >
                            <img
                              src={att.dataUrl}
                              alt={att.fileName}
                              className="w-full h-20 object-cover"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setAttachments((prev) => prev.filter((_, i) => i !== idx))
                              }
                              aria-label={`Remove ${att.fileName}`}
                              className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-[#131314]/80 text-[#F2F3F1] flex items-center justify-center hover:bg-[#131314] cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {error && (
                  <div className="rounded-2xl bg-[#FCECEC] border border-[#F3C8C5] px-4 py-3 text-xs text-[#B3261E]">
                    {error}
                  </div>
                )}

                <div className="flex items-start gap-2.5 text-[11px] text-[#5F6368] leading-relaxed bg-[#F7F8F7] border border-[#E3E5E2] rounded-2xl p-3.5">
                  <ShieldCheck className="w-4 h-4 text-[#1F6E43] shrink-0 mt-0.5" />
                  <span>
                    Zero card checkout. All pricing is server-validated from the authoritative {siteSettings.millName} schedule and recorded directly in SQL.
                  </span>
                </div>

                <button
                  type="submit"
                  data-testid="drawer-submit-btn"
                  disabled={submitting || (isBag && bagLines.length === 0)}
                  className="w-full inline-flex items-center justify-center gap-2 bg-[#131314] hover:bg-[#282A2C] disabled:opacity-50 text-[#F2F3F1] rounded-full px-6 py-3.5 text-sm font-medium transition-colors cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Processing...
                    </>
                  ) : !isBag && actionTab === 'quote' ? (
                    <>
                      <FileCheck2 className="w-4 h-4" />
                      Generate Formal Quotation (QT)
                    </>
                  ) : !isBag && actionTab === 'reserve' ? (
                    <>
                      <CalendarClock className="w-4 h-4" />
                      Confirm Production Slot Reservation
                    </>
                  ) : (
                    <>
                      <ClipboardCheck className="w-4 h-4" />
                      Submit Requisition to {siteSettings.millName}
                    </>
                  )}
                </button>
              </form>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
