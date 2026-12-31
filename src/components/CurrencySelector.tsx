import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Globe, RefreshCw } from 'lucide-react';
import {
  CurrencyCode,
  formatFxShortDate,
  getFxSnapshot,
  getSupportedCurrencies,
} from '../lib/currency';

interface CurrencySelectorProps {
  value: CurrencyCode;
  onChange: (code: CurrencyCode) => void;
  onRefreshRates?: () => Promise<void> | void;
  variant?: 'dark-bar' | 'light-bar' | 'mobile-grid';
  align?: 'left' | 'right';
  direction?: 'down' | 'up';
}

export function CurrencySelector({
  value,
  onChange,
  onRefreshRates,
  variant = 'dark-bar',
  align = 'right',
  direction = 'down',
}: CurrencySelectorProps) {
  const [open, setOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const fx = getFxSnapshot();
  const currencies = getSupportedCurrencies(fx);
  const isLive = fx.source === 'live';
  const isCached = fx.source === 'cached';

  useEffect(() => {
    if (!open) return;
    const handlePointer = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointer);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const handleRefresh = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onRefreshRates || refreshing) return;
    setRefreshing(true);
    try {
      await onRefreshRates();
    } finally {
      window.setTimeout(() => setRefreshing(false), 350);
    }
  };

  if (variant === 'mobile-grid') {
    return (
      <div className="px-3 py-2.5 space-y-2 border-t border-white/10 mt-1">
        <div className="flex items-center justify-between text-[11px] font-mono text-[#8E918F]">
          <span className="inline-flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-[#D9A77A]" aria-hidden="true" />
            Display Currency
          </span>
          <span className={isLive ? 'text-[#5BB974]' : 'text-[#D9A77A]'}>
            {isLive ? 'Live FX' : isCached ? 'Cached FX' : 'Ref FX'}
          </span>
        </div>
        <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label="Select display currency">
          {currencies.map((c) => {
            const active = c.code === value;
            return (
              <button
                key={c.code}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChange(c.code)}
                className={`py-2 rounded-full text-xs font-mono transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#F2F3F1] text-[#131314] font-semibold'
                    : 'bg-[#1E1F20] text-[#C4C7C5] hover:bg-[#282A2C] hover:text-white'
                }`}
              >
                {c.code}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const activeCurrency =
    currencies.find((c) => c.code === value) ?? currencies[0];

  const triggerClass =
    variant === 'dark-bar'
      ? 'h-9 inline-flex items-center gap-1.5 px-3 rounded-full text-xs font-mono font-medium text-[#F2F3F1] bg-[#1E1F20] hover:bg-[#282A2C] transition-colors cursor-pointer whitespace-nowrap shrink-0'
      : 'h-9 inline-flex items-center gap-1.5 px-3 rounded-full text-xs font-mono font-medium text-[#131314] bg-[#EFF1EE] hover:bg-[#E4E7E3] border border-[#E3E5E2] transition-colors cursor-pointer whitespace-nowrap shrink-0';

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Display currency: ${activeCurrency.code} (${activeCurrency.name})`}
        data-testid="currency-selector-trigger"
        className={triggerClass}
      >
        <Globe className="w-3.5 h-3.5 text-[#D9A77A] shrink-0" aria-hidden="true" />
        <span>{activeCurrency.code}</span>
        {isLive && (
          <span
            aria-hidden="true"
            title="Live mid-market FX rates active"
            className="w-1.5 h-1.5 rounded-full bg-[#5BB974] shrink-0"
          />
        )}
        <ChevronDown
          className={`w-3 h-3 opacity-70 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Select display currency"
          className={`absolute ${direction === 'up' ? 'bottom-full mb-2' : 'top-full mt-2'} w-72 rounded-[24px] bg-[#131314] text-[#F2F3F1] border border-white/12 shadow-[0_20px_48px_-16px_rgba(19,19,20,0.65)] p-1.5 z-50 ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <div className="px-3 py-2 border-b border-white/10 mb-1 flex items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isLive ? 'bg-[#5BB974]' : isCached ? 'bg-[#D9A77A]' : 'bg-[#9AA0A6]'
                  }`}
                />
                <span className={isLive ? 'text-[#5BB974]' : 'text-[#D9A77A]'}>
                  {isLive ? 'Live FX Feed' : isCached ? 'Cached Live FX' : 'Reference Band'}
                </span>
              </p>
              <p className="text-[11px] text-[#9AA0A6] mt-0.5">
                {isLive || isCached
                  ? `${formatFxShortDate(fx)} · 1 USD = J$${fx.jmdPerUnit.USD.toFixed(2)}`
                  : 'Offline fallback · Yard invoices in JMD'}
              </p>
            </div>
            {onRefreshRates && (
              <button
                type="button"
                onClick={handleRefresh}
                disabled={refreshing}
                aria-label="Refresh live FX rates"
                title="Refresh live exchange rates"
                className="p-1.5 rounded-full bg-[#1E1F20] hover:bg-[#282A2C] text-[#E3E5E2] cursor-pointer disabled:opacity-50 shrink-0"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
              </button>
            )}
          </div>
          {currencies.map((c) => {
            const active = c.code === value;
            return (
              <button
                key={c.code}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(c.code);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#F2F3F1] text-[#131314]'
                    : 'text-[#E3E5E2] hover:bg-[#282A2C]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold">{c.code}</span>
                    <span
                      className={`font-mono text-[11px] ${
                        active ? 'text-[#5F6368]' : 'text-[#D9A77A]'
                      }`}
                    >
                      {c.symbol}
                    </span>
                  </div>
                  <p
                    className={`text-[11px] truncate ${
                      active ? 'text-[#5F6368]' : 'text-[#9AA0A6]'
                    }`}
                  >
                    {c.name}
                    {c.code !== 'JMD' ? ` · 1 = J$${c.jmdPerUnit.toFixed(2)}` : ' · Base Yard'}
                  </p>
                </div>
                {active && <Check className="w-4 h-4 shrink-0 text-[#131314]" aria-hidden="true" />}
              </button>
            );
          })}
          <p className="px-3 pt-1.5 pb-1 font-mono text-[10px] text-[#8E918F] truncate">
            {fx.provider}
          </p>
        </div>
      )}
    </div>
  );
}
