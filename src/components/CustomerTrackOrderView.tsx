import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileText,
  Lock,
  Search,
  Send,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { api, CustomerOrderLookupResponse, MillQcRecord } from '../lib/apiClient';
import { computePaymentSchedule, DEFAULT_PAYMENT_MILESTONES } from '../lib/financingEngine';
import { HOUSE_MEDIA } from '../lib/mediaAssets';
import { formatMoney, SiteSettings } from '../lib/siteSettings';

interface CustomerTrackOrderViewProps {
  initialOrderId?: string;
  initialEmail?: string;
  onOpenStaffPortal: () => void;
  onOpenBuilder: () => void;
  siteSettings: SiteSettings;
}

const TRACKING_STAGES = [
  'Deposit Settled',
  'Mill Fabrication',
  'Dispatch',
  'On-Site Bolt Assembly',
] as const;

export function CustomerTrackOrderView({
  initialOrderId = '',
  initialEmail = '',
  onOpenStaffPortal,
  onOpenBuilder,
  siteSettings,
}: CustomerTrackOrderViewProps) {
  const [orderIdInput, setOrderIdInput] = useState(initialOrderId);
  const [emailInput, setEmailInput] = useState(initialEmail);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [record, setRecord] = useState<CustomerOrderLookupResponse | null>(null);
  const [qcRecords, setQcRecords] = useState<MillQcRecord[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [msgError, setMsgError] = useState<string | null>(null);

  const performLookup = async (id: string, email: string) => {
    setError(null);
    setLoading(true);
    try {
      const [data, qc] = await Promise.all([
        api.lookupOrder(id, email),
        api.getOrderQcRecords(id, email).catch(() => ({ records: [] as MillQcRecord[] })),
      ]);
      setRecord(data);
      setQcRecords(qc.records ?? []);
    } catch (err) {
      setRecord(null);
      setQcRecords([]);
      setError(err instanceof Error ? err.message : 'Unable to locate order.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialOrderId) setOrderIdInput(initialOrderId);
    if (initialEmail) setEmailInput(initialEmail);
    if (initialOrderId && initialEmail) {
      void performLookup(initialOrderId, initialEmail);
    }
  }, [initialOrderId, initialEmail]);

  const paymentSchedule = useMemo(
    () =>
      record
        ? computePaymentSchedule({
            totalJmd: record.order.totalJmd,
            currency: 'JMD',
            stages: siteSettings.paymentMilestones ?? DEFAULT_PAYMENT_MILESTONES,
            commercialUsdRateOverride: siteSettings.commercialUsdRate,
          })
        : null,
    [record, siteSettings.paymentMilestones, siteSettings.commercialUsdRate],
  );

  const handleSubmitLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    await performLookup(orderIdInput, emailInput);
  };

  const handleLoadSample = async (
    sampleId = 'JH-8842',
    sampleEmail = 'mark.harrison@ridgefield.jm',
  ) => {
    setOrderIdInput(sampleId);
    setEmailInput(sampleEmail);
    await performLookup(sampleId, sampleEmail);
  };

  const handleDownloadOrderReceipt = () => {
    if (!record) return;
    const lines = [
      '====================================================================',
      `${siteSettings.brandName.toUpperCase()} — BUILD ALLOTMENT RECEIPT`,
      '====================================================================',
      `Order Reference : ${record.order.id}`,
      `Client          : ${record.order.clientName} (${record.order.email})`,
      `Location        : ${record.order.parish} · ${record.order.siteAddress}`,
      `Configuration   : ${record.order.summaryTitle}`,
      `Cassette Count  : ${record.order.cassetteCount} pcs`,
      `Contract Total  : ${formatMoney(record.order.totalJmd, siteSettings)} (${siteSettings.currencyCode})`,
      `Current Stage   : ${record.order.stage} (${record.order.assemblyPct}% complete)`,
      `Status          : ${record.order.status}`,
      `Logged Date     : ${record.order.createdAt}`,
      '',
      'NOTES:',
      record.order.notes || 'None recorded.',
      '====================================================================',
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${record.order.id.toLowerCase()}-allotment-summary.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!record || !chatDraft.trim()) return;
    setMsgError(null);
    setSendingMsg(true);
    try {
      const created = await api.sendOrderMessage(record.order.id, chatDraft.trim(), {
        email: record.order.email,
      });
      setRecord((prev) =>
        prev ? { ...prev, messages: [...prev.messages, created] } : prev,
      );
      setChatDraft('');
    } catch (err) {
      setMsgError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSendingMsg(false);
    }
  };

  const activeStageIndex = record
    ? Math.max(
        0,
        TRACKING_STAGES.findIndex((s) => s === record.order.stage),
      )
    : 0;

  return (
    <section className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Google Carbon Header */}
      <div className="bg-[#FFFFFF] rounded-[32px] border border-[#E3E5E2] p-7 sm:p-9 flex flex-col md:flex-row md:items-end justify-between gap-6 shadow-[0_8px_28px_-14px_rgba(19,19,20,0.06)]">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#8F5B30]">
            Client Requisition Portal · {siteSettings.millName}
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#131314] mt-2 leading-[1.06] tracking-tight">
            Track Your Build Allotment
          </h1>
          <p className="text-sm sm:text-base text-[#5F6368] mt-3 leading-relaxed">
            Enter your Order Reference and email address to check real-time {siteSettings.millName} fabrication progress, milestone schedules, and coordinator notes.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenStaffPortal}
          className="inline-flex items-center gap-2 self-start md:self-auto px-4 py-2.5 rounded-full text-xs font-medium border border-[#D6D9D5] bg-[#EFF1EE] text-[#131314] hover:bg-[#E4E7E3] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
          Staff &amp; Administration Login
        </button>
      </div>

      {/* Order Lookup Form Card */}
      <div className="bg-[#FFFFFF] border border-[#E3E5E2] rounded-[28px] p-6 sm:p-8 shadow-[0_12px_32px_-20px_rgba(19,19,20,0.08)]">
        <form onSubmit={handleSubmitLookup} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-4">
            <label htmlFor="track-order-id" className="block text-xs font-medium text-[#5F6368] mb-1.5">
              Order Reference
            </label>
            <input
              id="track-order-id"
              type="text"
              value={orderIdInput}
              onChange={(e) => setOrderIdInput(e.target.value)}
              placeholder={`e.g. ${siteSettings.orderPrefix}-8842`}
              className="w-full px-4 py-2.5 rounded-2xl text-sm bg-[#EFF1EE] border border-transparent text-[#131314] focus:border-[#131314] focus:bg-[#FFFFFF] focus:outline-none transition-colors"
            />
          </div>

          <div className="md:col-span-5">
            <label htmlFor="track-order-email" className="block text-xs font-medium text-[#5F6368] mb-1.5">
              Client Email Address
            </label>
            <input
              id="track-order-email"
              type="email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder={siteSettings.contactEmail}
              className="w-full px-4 py-2.5 rounded-2xl text-sm bg-[#EFF1EE] border border-transparent text-[#131314] focus:border-[#131314] focus:bg-[#FFFFFF] focus:outline-none transition-colors"
            />
          </div>

          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              {loading ? 'Checking Yard...' : 'Check Status'}
            </button>
          </div>
        </form>

        <div className="mt-4 pt-4 border-t border-[#E3E5E2] flex flex-wrap items-center justify-between gap-3 text-xs text-[#5F6368]">
          <span>Private lookup verifies both Order Reference and email on file.</span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleLoadSample('JH-8842', 'mark.harrison@ridgefield.jm')}
              className="px-3.5 py-1.5 rounded-full bg-[#EFF1EE] hover:bg-[#131314] hover:text-[#F2F3F1] font-medium text-[#131314] transition-colors cursor-pointer"
            >
              Preview JH-8842 (Residence 9×6) →
            </button>
            <button
              type="button"
              onClick={() => handleLoadSample('JH-8839', 'devon.campbell@portland.jm')}
              className="px-3.5 py-1.5 rounded-full bg-[#EFF1EE] hover:bg-[#131314] hover:text-[#F2F3F1] font-medium text-[#131314] transition-colors cursor-pointer"
            >
              Preview JH-8839 (Pavilion 6×4) →
            </button>
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-4 text-xs text-[#B3261E] bg-[#FCECEC] border border-[#B3261E]/30 rounded-2xl px-4 py-3"
          >
            {error}
          </p>
        )}
      </div>

      {/* Live Order Result */}
      {record ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left 8 cols: 4-Stage Progress & Wire Schedule */}
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-[#FFFFFF] border border-[#E3E5E2] rounded-[28px] p-6 sm:p-8 space-y-6 shadow-[0_12px_32px_-20px_rgba(19,19,20,0.08)]">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E3E5E2] pb-5">
                <div>
                  <p className="font-mono text-xs text-[#8F5B30]">
                    Order {record.order.id} · {record.order.parish} · Logged {record.order.createdAt}
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#131314] mt-1">
                    {record.order.summaryTitle}
                  </h2>
                  <p className="text-sm text-[#5F6368] mt-1">
                    {record.order.clientName} · {record.order.siteAddress}
                  </p>
                </div>

                <div className="text-left sm:text-right">
                  <p className="font-mono text-xs text-[#5F6368]">
                    Contract Total ({siteSettings.currencyCode})
                  </p>
                  <p className="font-mono text-2xl font-semibold text-[#131314] tabular-nums mt-0.5">
                    {formatMoney(record.order.totalJmd, siteSettings)}
                  </p>
                  <p className="font-mono text-xs text-[#1F6E43] font-medium mt-0.5">
                    {record.order.status} · {record.order.cassetteCount} cassettes
                  </p>
                  <button
                    type="button"
                    onClick={handleDownloadOrderReceipt}
                    className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-semibold bg-[#EFF1EE] text-[#131314] hover:bg-[#131314] hover:text-[#F2F3F1] transition-colors cursor-pointer"
                  >
                    <Download className="w-3 h-3" aria-hidden="true" />
                    Download Summary (.txt)
                  </button>
                </div>
              </div>

              {/* 4-Stage Progress Stepper */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs font-mono text-[#5F6368]">
                  <span>Fabrication &amp; Assembly Progress</span>
                  <span className="text-[#131314] font-semibold tabular-nums">
                    {record.order.assemblyPct}% complete
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#EFF1EE] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#131314] transition-all duration-300"
                    style={{ width: `${record.order.assemblyPct}%` }}
                  />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                  {TRACKING_STAGES.map((stage, idx) => {
                    const completed = idx <= activeStageIndex;
                    return (
                      <div
                        key={stage}
                        className={`p-3.5 rounded-2xl border text-xs ${
                          completed
                            ? 'bg-[#E7F4EC] border-[#1F6E43]/25 text-[#131314]'
                            : 'bg-[#EFF1EE] border-transparent text-[#5F6368]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-mono text-[11px] mb-1">
                          <CheckCircle2
                            className={`w-3.5 h-3.5 ${
                              completed ? 'text-[#1F6E43]' : 'text-[#C4C7C5]'
                            }`}
                            aria-hidden="true"
                          />
                          <span>0{idx + 1}</span>
                        </div>
                        <p className="font-semibold">{stage}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Mill Batch Info */}
              {record.batch && (
                <div className="bg-[#EFF1EE] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                  <div className="flex items-center gap-2.5 text-[#131314]">
                    <Truck className="w-4 h-4 text-[#8F5B30]" aria-hidden="true" />
                    <span>
                      Mill Batch <strong className="font-mono">{record.batch.id}</strong> · Station{' '}
                      <strong className="font-mono uppercase">{record.batch.bay}</strong> · Carrier:{' '}
                      {record.batch.carrier}
                    </span>
                  </div>
                  <span className="font-mono font-semibold text-[#1F6E43]">{record.batch.status}</span>
                </div>
              )}

              {/* Payment Schedule Ledger */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-semibold text-[#131314]">
                    Bank Wire / ACH Milestone Ledger
                  </h3>
                  <span className="font-mono text-xs text-[#5F6368]">
                    {record.order.invoicePaidCount} of {paymentSchedule?.rows.length ?? 4} settled
                  </span>
                </div>
                <div className="divide-y divide-[#E3E5E2] border border-[#E3E5E2] rounded-2xl overflow-hidden">
                  {(paymentSchedule?.rows ?? []).map((row, idx) => {
                    const paid = idx < record.order.invoicePaidCount;
                    return (
                      <div
                        key={row.id}
                        className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs bg-[#FFFFFF]"
                      >
                        <span className="text-[#2F3130]">
                          Milestone {idx + 1} · {row.percentage}% {row.label}
                        </span>
                        <div className="flex items-center gap-4 font-mono tabular-nums">
                          <span className="text-[#131314] font-medium">
                            {formatMoney(row.amountJmd, siteSettings)}
                          </span>
                          <span className={paid ? 'text-[#1F6E43] font-semibold' : 'text-[#5F6368]'}>
                            {paid ? 'Settled' : 'Scheduled'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Mill Quality-Control Checkpoints */}
              <div className="space-y-3 pt-2" data-testid="customer-qc-checkpoints">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#1F6E43]" aria-hidden="true" />
                    <h3 className="font-display text-lg font-semibold text-[#131314]">
                      Mill Quality-Control Checkpoints
                    </h3>
                  </div>
                  <span className="font-mono text-xs text-[#5F6368]">
                    {qcRecords.length} logged sign-off{qcRecords.length === 1 ? '' : 's'}
                  </span>
                </div>
                {qcRecords.length === 0 ? (
                  <p className="text-xs text-[#5F6368] bg-[#F7F8F7] border border-[#E3E5E2] rounded-2xl px-4 py-3">
                    No mill inspection checkpoints recorded yet. As your cassettes clear CNC groove
                    tolerance, dry-fit edge-bolt alignment, and cedar oil curing, signed inspector
                    records appear here automatically.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E3E5E2] border border-[#E3E5E2] rounded-2xl overflow-hidden">
                    {qcRecords.map((qc) => (
                      <div
                        key={qc.id}
                        className="px-4 py-3 flex flex-wrap items-start justify-between gap-3 text-xs bg-white"
                      >
                        <div className="space-y-0.5">
                          <p className="font-semibold text-[#131314]">
                            {qc.checkpoint}
                            {qc.measuredValue ? (
                              <span className="ml-2 font-mono text-[11px] font-normal text-[#5F6368]">
                                ({qc.measuredValue})
                              </span>
                            ) : null}
                          </p>
                          <p className="font-mono text-[10px] text-[#5F6368]">
                            Inspector: {qc.inspectorName} · {qc.inspectedAt.slice(0, 16).replace('T', ' ')}
                            {qc.batchId ? ` · Batch ${qc.batchId}` : ''}
                          </p>
                          {qc.notes && <p className="text-[11px] text-[#5F6368]">{qc.notes}</p>}
                        </div>
                        <span
                          className={`font-mono text-[11px] font-semibold ${
                            qc.status.startsWith('Pass')
                              ? 'text-[#1F6E43]'
                              : qc.status.startsWith('Hold')
                                ? 'text-[#B3261E]'
                                : 'text-[#8F5B30]'
                          }`}
                        >
                          {qc.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {record.attachments && record.attachments.length > 0 && (
                <div className="space-y-2.5 pt-2">
                  <h3 className="font-display text-lg font-semibold text-[#131314]">
                    Uploaded Site &amp; Track Photos ({record.attachments.length})
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {record.attachments.map((att) => (
                      <figure
                        key={att.id}
                        className="rounded-2xl overflow-hidden border border-[#E3E5E2] bg-[#EFF1EE]"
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

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <p className="text-xs text-[#5F6368]">Site notes: {record.order.notes}</p>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium border border-[#D6D9D5] text-[#131314] hover:bg-[#EFF1EE] transition-colors cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                  Print Build Dossier
                </button>
              </div>
            </div>
          </div>

          {/* Right 4 cols: Live Coordinator Correspondence */}
          <aside className="lg:col-span-4 bg-[#FFFFFF] border border-[#E3E5E2] rounded-[28px] p-6 space-y-4 shadow-[0_12px_32px_-20px_rgba(19,19,20,0.08)]">
            <div className="border-b border-[#E3E5E2] pb-3.5">
              <p className="font-mono text-[11px] text-[#8F5B30]">
                {siteSettings.millName.toUpperCase()} DESK
              </p>
              <h3 className="font-display text-xl font-semibold text-[#131314] mt-0.5">
                Project Coordinator Notes
              </h3>
            </div>

            <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
              {record.messages.length === 0 ? (
                <p className="text-xs text-[#5F6368] py-4">
                  No messages logged yet. Send a site access or schedule note below.
                </p>
              ) : (
                record.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`p-3.5 rounded-2xl text-xs space-y-1 ${
                      m.sender === 'coordinator'
                        ? 'bg-[#EFF1EE] text-[#131314]'
                        : 'bg-[#131314] text-[#F2F3F1]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px] opacity-75">
                      <span>{m.author}</span>
                      <span>{m.timestamp}</span>
                    </div>
                    <p className="leading-relaxed">{m.body}</p>
                  </div>
                ))
              )}
            </div>

            {msgError && (
              <p role="alert" className="text-xs text-[#B3261E]">
                {msgError}
              </p>
            )}

            <form onSubmit={handleSendMessage} className="flex gap-2 pt-3 border-t border-[#E3E5E2]">
              <input
                type="text"
                value={chatDraft}
                onChange={(e) => setChatDraft(e.target.value)}
                placeholder={`Write a note to ${siteSettings.millName}...`}
                aria-label="Message project coordinator"
                className="flex-1 px-4 py-2 rounded-full text-xs bg-[#EFF1EE] border border-transparent text-[#131314] focus:outline-none focus:border-[#131314] focus:bg-[#FFFFFF]"
              />
              <button
                type="submit"
                disabled={sendingMsg}
                aria-label="Send message"
                className="px-4 py-2 rounded-full bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] disabled:opacity-60 cursor-pointer transition-colors"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </form>
          </aside>
        </div>
      ) : (
        /* Quiet Empty Prompt with Bundled Architectural Photography */
        <div className="grid grid-cols-1 md:grid-cols-12 bg-[#FFFFFF] border border-[#E3E5E2] rounded-[32px] overflow-hidden shadow-[0_12px_32px_-20px_rgba(19,19,20,0.08)]">
          <div className="md:col-span-6 relative min-h-[280px] bg-[#EFF1EE]">
            <img
              src={HOUSE_MEDIA.singleCassetteScale.src}
              alt={HOUSE_MEDIA.singleCassetteScale.alt}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="md:col-span-6 p-8 sm:p-10 flex flex-col justify-center space-y-4">
            <p className="font-mono text-xs text-[#8F5B30]">NEW REQUISITIONS</p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#131314] tracking-tight">
              Haven’t configured your house yet?
            </h2>
            <p className="text-sm text-[#5F6368] leading-relaxed">
              Explore photographic multi-angle views and configure your bay layout in Reality Studio, or select individual oiled-cedar cassettes from the Index. Submitting a specification immediately generates a tracking reference linked to {siteSettings.millName}.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onOpenBuilder}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-semibold bg-[#131314] text-[#F2F3F1] hover:bg-[#282A2C] transition-colors cursor-pointer"
              >
                Open Reality Studio
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
