import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  Lock,
  Search,
  Send,
  Truck,
} from 'lucide-react';
import { api, CustomerOrderLookupResponse } from '../lib/apiClient';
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
  const [chatDraft, setChatDraft] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [msgError, setMsgError] = useState<string | null>(null);

  const performLookup = async (id: string, email: string) => {
    setError(null);
    setLoading(true);
    try {
      const data = await api.lookupOrder(id, email);
      setRecord(data);
    } catch (err) {
      setRecord(null);
      setError(err instanceof Error ? err.message : 'Unable to locate order.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    await performLookup(orderIdInput, emailInput);
  };

  const handleLoadSample = async () => {
    setOrderIdInput('JH-8842');
    setEmailInput('mark.harrison@ridgefield.jm');
    await performLookup('JH-8842', 'mark.harrison@ridgefield.jm');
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
    <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#E6E2D8] pb-8">
        <div className="max-w-2xl">
          <p className="font-mono text-xs tracking-wider text-[#6B665E]">
            Client Requisition Portal · {siteSettings.millName}
          </p>
          <h1 className="font-serif text-3xl sm:text-5xl font-medium text-[#141311] mt-2 leading-[1.1]">
            Track Your Build Allotment
          </h1>
          <p className="text-sm sm:text-base text-[#524E48] mt-3 leading-relaxed">
            Enter your Order Reference and email address to check real-time {siteSettings.millName} fabrication progress, milestone schedules, and coordinator notes.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenStaffPortal}
          className="inline-flex items-center gap-2 self-start md:self-auto px-4 py-2.5 rounded-md text-xs font-medium border border-[#D4D1C8] bg-white text-[#0E1114] hover:border-[#0D1114] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
          Staff &amp; Administration Login
        </button>
      </div>

      {/* Order Lookup Form Card */}
      <div className="bg-white border border-[#E3E1DB] rounded-lg p-6 sm:p-8">
        <form onSubmit={handleSubmitLookup} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-4">
            <label htmlFor="track-order-id" className="block font-mono text-xs text-[#61676F] mb-1.5">
              Order Reference
            </label>
            <input
              id="track-order-id"
              type="text"
              value={orderIdInput}
              onChange={(e) => setOrderIdInput(e.target.value)}
              placeholder={`e.g. ${siteSettings.orderPrefix}-8842`}
              className="w-full px-3.5 py-2.5 rounded-md text-sm bg-[#F8F7F4] border border-[#D4D1C8] text-[#0E1114] focus:outline-none focus:border-[#0D1114]"
            />
          </div>

          <div className="md:col-span-5">
            <label htmlFor="track-order-email" className="block font-mono text-xs text-[#61676F] mb-1.5">
              Client Email Address
            </label>
            <input
              id="track-order-email"
              type="email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder={siteSettings.contactEmail}
              className="w-full px-3.5 py-2.5 rounded-md text-sm bg-[#F8F7F4] border border-[#D4D1C8] text-[#0E1114] focus:outline-none focus:border-[#0D1114]"
            />
          </div>

          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md text-sm font-semibold bg-[#0D1114] text-white hover:bg-[#1C3D32] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              {loading ? 'Checking Yard...' : 'Check Status'}
            </button>
          </div>
        </form>

        <div className="mt-4 pt-4 border-t border-[#ECEAE4] flex flex-wrap items-center justify-between gap-3 text-xs text-[#61676F]">
          <span>Private lookup verifies both Order Reference and email on file.</span>
          <button
            type="button"
            onClick={handleLoadSample}
            className="font-semibold text-[#8D592C] hover:underline underline-offset-4 cursor-pointer"
          >
            Preview active build JH-8842 →
          </button>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-4 text-xs text-[#9A3412] bg-[#FEF2F2] border border-[#FECACA] px-4 py-3"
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
            <div className="bg-white border border-[#E6E2D8] p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFECE4] pb-5">
                <div>
                  <p className="font-mono text-xs text-[#6B665E]">
                    Order {record.order.id} · {record.order.parish} · Logged {record.order.createdAt}
                  </p>
                  <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#141311] mt-1">
                    {record.order.summaryTitle}
                  </h2>
                  <p className="text-sm text-[#524E48] mt-1">
                    {record.order.clientName} · {record.order.siteAddress}
                  </p>
                </div>

                <div className="text-left sm:text-right">
                  <p className="font-mono text-xs text-[#6B665E]">
                    Contract Total ({siteSettings.currencyCode})
                  </p>
                  <p className="font-mono text-2xl font-medium text-[#141311] tabular-nums mt-0.5">
                    {formatMoney(record.order.totalJmd, siteSettings)}
                  </p>
                  <p className="font-mono text-xs text-[#15372C] mt-0.5">
                    {record.order.status} · {record.order.cassetteCount} cassettes
                  </p>
                </div>
              </div>

              {/* 4-Stage Progress Stepper */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs font-mono text-[#6B665E]">
                  <span>Fabrication &amp; Assembly Progress</span>
                  <span className="text-[#141311] font-medium tabular-nums">
                    {record.order.assemblyPct}% complete
                  </span>
                </div>
                <div className="w-full h-1.5 bg-[#ECE8DE] overflow-hidden">
                  <div
                    className="h-full bg-[#15372C] transition-all duration-300"
                    style={{ width: `${record.order.assemblyPct}%` }}
                  />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                  {TRACKING_STAGES.map((stage, idx) => {
                    const completed = idx <= activeStageIndex;
                    return (
                      <div
                        key={stage}
                        className={`p-3 border text-xs ${
                          completed
                            ? 'bg-[#F5F8F6] border-[#15372C]/30 text-[#141311]'
                            : 'bg-[#FAF9F6] border-[#ECE8DE] text-[#857F75]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-mono text-[11px] mb-1">
                          <CheckCircle2
                            className={`w-3.5 h-3.5 ${
                              completed ? 'text-[#15372C]' : 'text-[#C6C0B4]'
                            }`}
                            aria-hidden="true"
                          />
                          <span>0{idx + 1}</span>
                        </div>
                        <p className="font-medium">{stage}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Mill Batch Info */}
              {record.batch && (
                <div className="bg-[#FAF9F6] border border-[#EAE5DA] p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                  <div className="flex items-center gap-2.5 text-[#141311]">
                    <Truck className="w-4 h-4 text-[#15372C]" aria-hidden="true" />
                    <span>
                      Mill Batch <strong className="font-mono">{record.batch.id}</strong> · Station{' '}
                      <strong className="font-mono uppercase">{record.batch.bay}</strong> · Carrier:{' '}
                      {record.batch.carrier}
                    </span>
                  </div>
                  <span className="font-mono text-[#15372C]">{record.batch.status}</span>
                </div>
              )}

              {/* Payment Schedule Ledger (Read-only for Customers) */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif text-lg font-medium text-[#141311]">
                    Bank Wire / ACH Milestone Ledger
                  </h3>
                  <span className="font-mono text-xs text-[#6B665E]">
                    {record.order.invoicePaidCount} of 4 settled
                  </span>
                </div>
                <div className="divide-y divide-[#EFECE4] border border-[#E6E2D8]">
                  {[
                    'Milestone 1 · 25% Yard Allotment Deposit',
                    'Milestone 2 · 25% CNC Milling & Edge-Bolt Prep',
                    'Milestone 3 · 25% Bay 04 Quality Sign-Off & Dispatch',
                    'Milestone 4 · 25% On-Site Bolt Assembly Sign-Off',
                  ].map((label, idx) => {
                    const paid = idx < record.order.invoicePaidCount;
                    const amount = Math.round(record.order.totalJmd * 0.25);
                    return (
                      <div
                        key={label}
                        className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs bg-white"
                      >
                        <span className="text-[#2E2B27]">{label}</span>
                        <div className="flex items-center gap-4 font-mono tabular-nums">
                          <span className="text-[#141311]">{formatMoney(amount, siteSettings)}</span>
                          <span className={paid ? 'text-[#15372C] font-medium' : 'text-[#857F75]'}>
                            {paid ? 'Settled' : 'Scheduled'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <p className="text-xs text-[#6B665E]">Site notes: {record.order.notes}</p>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#D8D3C8] text-[#141311] hover:border-[#141311] cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                  Print Build Dossier
                </button>
              </div>
            </div>
          </div>

          {/* Right 4 cols: Live Coordinator Correspondence */}
          <aside className="lg:col-span-4 bg-white border border-[#E6E2D8] p-6 space-y-4">
            <div className="border-b border-[#EFECE4] pb-3">
              <p className="font-mono text-[11px] text-[#6B665E]">
                {siteSettings.millName.toUpperCase()} DESK
              </p>
              <h3 className="font-serif text-xl font-medium text-[#141311] mt-0.5">
                Project Coordinator Notes
              </h3>
            </div>

            <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
              {record.messages.length === 0 ? (
                <p className="text-xs text-[#6B665E] py-4">
                  No messages logged yet. Send a site access or schedule note below.
                </p>
              ) : (
                record.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`p-3.5 text-xs space-y-1 border ${
                      m.sender === 'coordinator'
                        ? 'bg-[#FAF9F6] border-[#E6E2D8]'
                        : 'bg-[#141311] text-[#FAF9F6] border-[#141311]'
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
              <p role="alert" className="text-xs text-[#9A3412]">
                {msgError}
              </p>
            )}

            <form onSubmit={handleSendMessage} className="flex gap-2 pt-2 border-t border-[#EFECE4]">
              <input
                type="text"
                value={chatDraft}
                onChange={(e) => setChatDraft(e.target.value)}
                placeholder={`Write a note to ${siteSettings.millName}...`}
                aria-label="Message project coordinator"
                className="flex-1 px-3 py-2 text-xs bg-[#FAF9F6] border border-[#DBD6CA] text-[#141311] focus:outline-none focus:border-[#15372C]"
              />
              <button
                type="submit"
                disabled={sendingMsg}
                aria-label="Send message"
                className="px-3.5 py-2 bg-[#15372C] text-[#FAF9F6] hover:bg-[#0F2A22] disabled:opacity-60 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </form>
          </aside>
        </div>
      ) : (
        /* Quiet Empty Prompt with Architectural Photography */
        <div className="grid grid-cols-1 md:grid-cols-12 bg-white border border-[#E6E2D8] overflow-hidden">
          <div className="md:col-span-6 relative min-h-[260px]">
            <img
              src="/src/assets/images/stage_construction_hillside_1798583853757.jpg"
              alt="Jack's Hill timber cassettes being bolted into place on a Jamaican hillside"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="md:col-span-6 p-8 sm:p-10 flex flex-col justify-center space-y-4">
            <p className="font-mono text-xs text-[#6B665E]">NEW REQUISITIONS</p>
            <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#141311]">
              Haven’t configured your house yet?
            </h2>
            <p className="text-sm text-[#524E48] leading-relaxed">
              Design your bay layout in our interactive 3D Studio or select individual oiled-cedar cassettes from the Index. Submitting a specification immediately generates a tracking reference linked to {siteSettings.millName}.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onOpenBuilder}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#15372C] text-[#FAF9F6] hover:bg-[#0F2A22] transition-colors cursor-pointer"
              >
                Launch 3D Studio
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
