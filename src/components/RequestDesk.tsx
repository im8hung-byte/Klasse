import { FormEvent, useEffect, useState } from 'react';
import { Check, Printer, Trash2 } from 'lucide-react';
import {
  computeHouseMetrics,
  ConfigState,
  formatJmd,
  HOUSE_PRESETS,
  HouseMetrics,
  JAMAICAN_PARISHES,
  PIECE_CATALOGUE,
  PieceCode,
} from '../lib/cassetteMath';

interface RequestDeskProps {
  config: ConfigState;
  metrics: HouseMetrics;
  requestMode: 'house' | 'cassettes';
  onChangeRequestMode: (mode: 'house' | 'cassettes') => void;
  standaloneQuantities: Record<PieceCode, number>;
  onUpdateStandaloneQty: (code: PieceCode, qty: number) => void;
}

interface SavedInquiry {
  id: string;
  createdAt: string;
  name: string;
  contact: string;
  parish: string;
  mode: 'house' | 'cassettes';
  summary: string;
  specLabel: string;
  totalJmd: number;
  slope: string;
  access: string;
  facing: string;
  note: string;
}

const STORAGE_KEY = 'jackshill_saved_requests_v1';
const PIECE_ORDER: PieceCode[] = ['SO', 'GL', 'LV', 'DR', 'SV', 'UP', 'FL', 'RF'];

function loadSavedInquiries(): SavedInquiry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function RequestDesk({
  config,
  metrics,
  requestMode,
  onChangeRequestMode,
  standaloneQuantities,
  onUpdateStandaloneQty,
}: RequestDeskProps) {
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [parish, setParish] = useState<(typeof JAMAICAN_PARISHES)[number]>('St Andrew');
  const [copies, setCopies] = useState(1);
  const [slope, setSlope] = useState<'Level' | 'Mild' | 'Steep'>('Mild');
  const [access, setAccess] = useState<'Road' | 'Track' | 'Carry'>('Track');
  const [facing, setFacing] = useState('');
  const [note, setNote] = useState('');
  const [acceptedHold, setAcceptedHold] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedInquiries, setSavedInquiries] = useState<SavedInquiry[]>([]);
  const [justSubmittedId, setJustSubmittedId] = useState<string | null>(null);

  useEffect(() => {
    setSavedInquiries(loadSavedInquiries());
  }, []);

  const standaloneItems = PIECE_ORDER.filter((code) => standaloneQuantities[code] > 0).map(
    (code) => ({
      code,
      name: PIECE_CATALOGUE[code].name,
      qty: standaloneQuantities[code],
      unit: PIECE_CATALOGUE[code].priceJmd,
      subtotal: standaloneQuantities[code] * PIECE_CATALOGUE[code].priceJmd,
    }),
  );

  const standaloneSubtotal = standaloneItems.reduce((s, item) => s + item.subtotal, 0);
  const standaloneCount = standaloneItems.reduce((s, item) => s + item.qty, 0);

  const activeTotalJmd =
    requestMode === 'house'
      ? metrics.grandTotalJmd * Math.max(1, copies)
      : standaloneSubtotal;

  const activePreset = HOUSE_PRESETS[config.presetId];

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError('Please enter your name before sending the layout request.');
      return;
    }
    if (!contact.trim()) {
      setFormError('Please provide a phone number or email so the shop can reply.');
      return;
    }
    if (requestMode === 'cassettes' && standaloneCount === 0) {
      setFormError('Add at least one cassette quantity below before sending.');
      return;
    }
    if (!acceptedHold) {
      setFormError('Please confirm the six-month price-hold acknowledgment.');
      return;
    }

    const refId = `JH-${new Date().getFullYear()}-${String(
      Math.floor(1000 + Math.random() * 9000),
    )}`;

    const summary =
      requestMode === 'house'
        ? `${copies > 1 ? `${copies} × ` : ''}${activePreset.name} (${metrics.baysX}${
            metrics.baysZ > 0 ? `×${metrics.baysZ}` : ''
          } bays, ${metrics.totalCassettes} cassettes)`
        : `${standaloneCount} standalone cassette${standaloneCount === 1 ? '' : 's'} (${standaloneItems
            .map((i) => `${i.qty}×${i.code}`)
            .join(', ')})`;

    const entry: SavedInquiry = {
      id: refId,
      createdAt: new Date().toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
      name: name.trim(),
      contact: contact.trim(),
      parish,
      mode: requestMode,
      summary,
      specLabel:
        config.specSystem === 'locked-timber'
          ? 'Locked Timber (50×90 · Zero Steel)'
          : 'Jack’s Hill Live (50×98 · 3" Tubes)',
      totalJmd: activeTotalJmd,
      slope,
      access,
      facing: facing.trim() || 'Not specified',
      note: note.trim(),
    };

    const next = [entry, ...savedInquiries];
    setSavedInquiries(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }

    setJustSubmittedId(refId);
    setNote('');
  };

  const handleDeleteInquiry = (id: string) => {
    const next = savedInquiries.filter((item) => item.id !== id);
    setSavedInquiries(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

  const freshHouseBom = computeHouseMetrics(config);

  return (
    <section id="request" className="border-t border-[#DFD9CD] bg-[#F7F4EE] py-20 px-6">
      <div className="mx-auto max-w-[1200px]">
        <div className="max-w-2xl pb-10">
          <p className="font-mono text-xs text-[#57534E]">
            Specification &amp; Request Desk · No Account Required · No Card Payment
          </p>
          <h2 className="mt-2 text-3xl md:text-4xl font-medium tracking-tight text-[#1C1917]">
            Ask for a layout, or a run of loose pieces.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#44403C]">
            Recording a request locks this itemized price for six months through 26 June 2027. Settlement happens directly with the workshop before timber is milled—this site never takes a card.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Request Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 bg-white border border-[#DCD5C8] p-6 md:p-8 space-y-6"
            noValidate
          >
            {/* Mode Switch */}
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Request type">
              <button
                type="button"
                onClick={() => onChangeRequestMode('house')}
                className={`px-4 py-2 text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  requestMode === 'house'
                    ? 'bg-[#173B31] text-[#F7F4EE] border-[#173B31]'
                    : 'bg-[#F7F4EE] text-[#292524] border-[#D4CCB9] hover:border-[#1C1917]'
                }`}
              >
                Configured House ({activePreset.name})
              </button>
              <button
                type="button"
                onClick={() => onChangeRequestMode('cassettes')}
                className={`px-4 py-2 text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  requestMode === 'cassettes'
                    ? 'bg-[#173B31] text-[#F7F4EE] border-[#173B31]'
                    : 'bg-[#F7F4EE] text-[#292524] border-[#D4CCB9] hover:border-[#1C1917]'
                }`}
              >
                Cassettes Only ({standaloneCount})
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="req-name"
                  className="block text-xs font-medium text-[#44403C] mb-1.5"
                >
                  Your name
                </label>
                <input
                  id="req-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full name"
                  className="w-full bg-[#FBF9F5] border border-[#D4CCB9] px-3.5 py-2.5 text-sm text-[#1C1917] focus:outline-none focus:border-[#173B31]"
                  required
                />
              </div>
              <div>
                <label
                  htmlFor="req-contact"
                  className="block text-xs font-medium text-[#44403C] mb-1.5"
                >
                  Phone or email
                </label>
                <input
                  id="req-contact"
                  type="text"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="+1 876 … or email"
                  className="w-full bg-[#FBF9F5] border border-[#D4CCB9] px-3.5 py-2.5 text-sm text-[#1C1917] focus:outline-none focus:border-[#173B31]"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="req-parish"
                  className="block text-xs font-medium text-[#44403C] mb-1.5"
                >
                  Parish
                </label>
                <select
                  id="req-parish"
                  value={parish}
                  onChange={(e) =>
                    setParish(e.target.value as (typeof JAMAICAN_PARISHES)[number])
                  }
                  className="w-full bg-[#FBF9F5] border border-[#D4CCB9] px-3 py-2.5 text-sm text-[#1C1917] focus:outline-none focus:border-[#173B31]"
                >
                  {JAMAICAN_PARISHES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="req-slope"
                  className="block text-xs font-medium text-[#44403C] mb-1.5"
                >
                  Site slope
                </label>
                <select
                  id="req-slope"
                  value={slope}
                  onChange={(e) => setSlope(e.target.value as 'Level' | 'Mild' | 'Steep')}
                  className="w-full bg-[#FBF9F5] border border-[#D4CCB9] px-3 py-2.5 text-sm text-[#1C1917] focus:outline-none focus:border-[#173B31]"
                >
                  <option value="Level">Level</option>
                  <option value="Mild">Mild</option>
                  <option value="Steep">Steep hillside</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="req-access"
                  className="block text-xs font-medium text-[#44403C] mb-1.5"
                >
                  Site access
                </label>
                <select
                  id="req-access"
                  value={access}
                  onChange={(e) => setAccess(e.target.value as 'Road' | 'Track' | 'Carry')}
                  className="w-full bg-[#FBF9F5] border border-[#D4CCB9] px-3 py-2.5 text-sm text-[#1C1917] focus:outline-none focus:border-[#173B31]"
                >
                  <option value="Road">Paved / vehicle road</option>
                  <option value="Track">Hillside track</option>
                  <option value="Carry">Footpath two-person carry</option>
                </select>
              </div>
            </div>

            {requestMode === 'house' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#ECE7DD]">
                <div>
                  <label
                    htmlFor="req-copies"
                    className="block text-xs font-medium text-[#44403C] mb-1.5"
                  >
                    Copies of this layout
                  </label>
                  <input
                    id="req-copies"
                    type="number"
                    min={1}
                    max={12}
                    value={copies}
                    onChange={(e) => setCopies(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full bg-[#FBF9F5] border border-[#D4CCB9] px-3.5 py-2 text-sm font-mono tabular-nums text-[#1C1917]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="req-facing"
                    className="block text-xs font-medium text-[#44403C] mb-1.5"
                  >
                    Front wall facing
                  </label>
                  <input
                    id="req-facing"
                    type="text"
                    value={facing}
                    onChange={(e) => setFacing(e.target.value)}
                    placeholder="e.g. North, to the hill"
                    className="w-full bg-[#FBF9F5] border border-[#D4CCB9] px-3.5 py-2 text-sm text-[#1C1917]"
                  />
                </div>
              </div>
            ) : (
              <fieldset className="pt-2 border-t border-[#ECE7DD]">
                <legend className="text-xs font-medium text-[#44403C] mb-3">
                  Select loose cassette quantities (fence, outdoor shower, deck wall, or future bay expansion)
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {PIECE_ORDER.map((code) => {
                    const p = PIECE_CATALOGUE[code];
                    return (
                      <div
                        key={code}
                        className="flex items-center justify-between gap-2 bg-[#F7F4EE] border border-[#E5DFD3] px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#1C1917] truncate">
                            {p.name} ({code})
                          </p>
                          <p className="font-mono text-[11px] text-[#57534E] tabular-nums">
                            {formatJmd(p.priceJmd)}
                          </p>
                        </div>
                        <input
                          type="number"
                          min={0}
                          max={200}
                          aria-label={`${p.name} quantity`}
                          value={standaloneQuantities[code]}
                          onChange={(e) =>
                            onUpdateStandaloneQty(code, Math.max(0, Number(e.target.value) || 0))
                          }
                          className="w-16 bg-white border border-[#D4CCB9] px-2 py-1 text-right font-mono text-xs tabular-nums"
                        />
                      </div>
                    );
                  })}
                </div>
              </fieldset>
            )}

            <div>
              <label
                htmlFor="req-note"
                className="block text-xs font-medium text-[#44403C] mb-1.5"
              >
                Site or joinery notes (optional)
              </label>
              <textarea
                id="req-note"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Share parcel access details, target timeline, or special bay swaps."
                className="w-full bg-[#FBF9F5] border border-[#D4CCB9] px-3.5 py-2.5 text-sm text-[#1C1917] focus:outline-none focus:border-[#173B31]"
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[#292524] cursor-pointer">
              <input
                type="checkbox"
                checked={acceptedHold}
                onChange={(e) => setAcceptedHold(e.target.checked)}
                className="mt-0.5 accent-[#173B31]"
              />
              <span>
                I acknowledge this records a specification request with price held through 26 June 2027. Settlement is arranged directly with Bucht Werke before milling; no card is charged here.
              </span>
            </label>

            {formError && (
              <p role="alert" className="text-xs font-medium text-[#9A3412] bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5">
                {formError}
              </p>
            )}

            {justSubmittedId && (
              <div
                role="status"
                className="flex items-start gap-2 text-xs text-[#173B31] bg-[#EDF5F1] border border-[#BDD6C9] px-3.5 py-3"
              >
                <Check className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-medium">
                    Request recorded — Reference <span className="font-mono">{justSubmittedId}</span>
                  </p>
                  <p className="mt-0.5 text-[#294E43]">
                    Saved locally in your specification log below. Use Print Spec Sheet to archive or share with your builder.
                  </p>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="submit"
                className="px-6 py-3 text-sm font-medium bg-[#173B31] text-[#F7F4EE] hover:bg-[#112C24] transition-colors cursor-pointer whitespace-nowrap"
              >
                Record Request at Desk
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-3 text-xs font-medium border border-[#D4CCB9] text-[#292524] hover:border-[#1C1917] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                Print Spec Sheet
              </button>
            </div>
          </form>

          {/* Right Column: Live Itemized Quote + Saved Requests Log */}
          <aside className="lg:col-span-5 space-y-6">
            <div className="bg-[#EFECE4] border border-[#D8D1C4] p-6">
              <p className="font-mono text-xs text-[#57534E]">
                {requestMode === 'house'
                  ? `Active Quote · ${activePreset.name}`
                  : 'Active Quote · Standalone Cassettes'}
              </p>
              <p
                className="mt-2 font-mono text-3xl font-medium text-[#1C1917] tabular-nums"
                data-testid="request-total-jmd"
              >
                {formatJmd(activeTotalJmd)}
              </p>
              <p className="mt-1 text-xs text-[#57534E] tabular-nums">
                {requestMode === 'house'
                  ? `${freshHouseBom.totalCassettes} cassettes · ~${freshHouseBom.materialsSummary.estimatedShopDays} shop days after settlement`
                  : `${standaloneCount} loose cassette${standaloneCount === 1 ? '' : 's'} · ~${Math.max(1, Math.ceil(standaloneCount / 4))} shop days`}
              </p>

              <ul className="mt-5 pt-4 border-t border-[#D8D1C4] space-y-2 text-xs">
                {requestMode === 'house' ? (
                  <>
                    {freshHouseBom.bomItems.map((line) => (
                      <li key={line.label} className="flex items-baseline justify-between gap-4">
                        <span className="text-[#44403C]">
                          {line.quantity > 1 ? `${line.quantity} × ` : ''}
                          {line.label}
                        </span>
                        <span className="font-mono text-[#1C1917] tabular-nums shrink-0">
                          {formatJmd(line.subtotalJmd)}
                        </span>
                      </li>
                    ))}
                    {freshHouseBom.gctTaxJmd > 0 && (
                      <li className="flex items-baseline justify-between gap-4 pt-2 border-t border-[#DED8CA]">
                        <span className="text-[#44403C]">Jamaica GCT (15%)</span>
                        <span className="font-mono text-[#1C1917] tabular-nums shrink-0">
                          {formatJmd(freshHouseBom.gctTaxJmd)}
                        </span>
                      </li>
                    )}
                    {copies > 1 && (
                      <li className="flex items-baseline justify-between gap-4 pt-2 border-t border-[#DED8CA] font-medium">
                        <span>Multiplier ({copies} copies)</span>
                        <span className="font-mono tabular-nums">
                          {formatJmd(activeTotalJmd)}
                        </span>
                      </li>
                    )}
                  </>
                ) : standaloneItems.length > 0 ? (
                  standaloneItems.map((item) => (
                    <li key={item.code} className="flex items-baseline justify-between gap-4">
                      <span className="text-[#44403C]">
                        {item.qty} × {item.name} ({item.code})
                      </span>
                      <span className="font-mono text-[#1C1917] tabular-nums shrink-0">
                        {formatJmd(item.subtotal)}
                      </span>
                    </li>
                  ))
                ) : (
                  <li className="text-[#78716C] italic">
                    No standalone pieces selected yet. Add pieces from the catalogue or enter quantities on the left.
                  </li>
                )}
              </ul>
            </div>

            {/* Saved Requests History */}
            <div className="bg-white border border-[#DCD5C8] p-6">
              <div className="flex items-baseline justify-between">
                <h3 className="text-lg font-medium text-[#1C1917]">Saved Specification Log</h3>
                <span className="font-mono text-xs text-[#57534E] tabular-nums">
                  {savedInquiries.length} recorded
                </span>
              </div>

              {savedInquiries.length === 0 ? (
                <p className="mt-3 text-xs text-[#78716C] leading-relaxed">
                  Submitted layout requests are stored in this browser so you can compare configurations and keep your reference numbers before contacting the shop.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-[#ECE7DD]" data-testid="saved-requests-list">
                  {savedInquiries.map((inq) => (
                    <li key={inq.id} className="py-3.5 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-mono text-xs font-medium text-[#173B31]">
                          {inq.id} · {inq.createdAt}
                        </p>
                        <p className="text-sm font-medium text-[#1C1917] mt-0.5">
                          {inq.name} — {inq.parish}
                        </p>
                        <p className="text-xs text-[#44403C] mt-0.5">{inq.summary}</p>
                        <p className="font-mono text-xs text-[#1C1917] mt-1 tabular-nums">
                          {formatJmd(inq.totalJmd)} · {inq.slope} / {inq.access}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteInquiry(inq.id)}
                        aria-label={`Remove request ${inq.id}`}
                        className="p-1.5 text-[#78716C] hover:text-[#9A3412] transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
