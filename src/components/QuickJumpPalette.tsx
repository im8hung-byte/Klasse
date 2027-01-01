import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Box,
  Compass,
  Globe,
  Layers,
  Lock,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import {
  buildCommandPaletteActions,
  CommandPaletteAction,
  filterCommandActions,
} from '../lib/navigationIndex';

interface QuickJumpPaletteProps {
  isOpen: boolean;
  needsFirstRunSetup: boolean;
  brandName: string;
  onClose: () => void;
  onSelectAction: (action: CommandPaletteAction) => void;
}

const GROUP_ORDER: CommandPaletteAction['group'][] = [
  'Workspaces',
  'Studio Presets',
  'Cassette Hardware',
  'Currency',
  'Operations',
];

export function QuickJumpPalette({
  isOpen,
  needsFirstRunSetup,
  brandName,
  onClose,
  onSelectAction,
}: QuickJumpPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const allActions = useMemo(
    () => buildCommandPaletteActions(needsFirstRunSetup),
    [needsFirstRunSetup],
  );
  const filtered = useMemo(
    () => filterCommandActions(allActions, query),
    [allActions, query],
  );

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (filtered.length === 0 ? 0 : (i + 1) % filtered.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) =>
          filtered.length === 0 ? 0 : (i - 1 + filtered.length) % filtered.length,
        );
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        onSelectAction(filtered[activeIndex]);
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, filtered, activeIndex, onSelectAction, onClose]);

  if (!isOpen) return null;

  const grouped = GROUP_ORDER.map((group) => ({
    group,
    items: filtered.filter((a) => a.group === group),
  })).filter((section) => section.items.length > 0);

  const renderIcon = (action: CommandPaletteAction) => {
    if (action.target.kind === 'preset') {
      return <Box className="w-4 h-4 text-[#8F5B30] shrink-0" aria-hidden="true" />;
    }
    if (action.target.kind === 'cassette') {
      return <Layers className="w-4 h-4 text-[#1F6E43] shrink-0" aria-hidden="true" />;
    }
    if (action.target.kind === 'currency') {
      return <Globe className="w-4 h-4 text-[#8F5B30] shrink-0" aria-hidden="true" />;
    }
    if (action.target.kind === 'staff') {
      return <Lock className="w-4 h-4 text-[#5F6368] shrink-0" aria-hidden="true" />;
    }
    if (action.target.kind === 'drawer') {
      return <ShoppingBag className="w-4 h-4 text-[#5F6368] shrink-0" aria-hidden="true" />;
    }
    return <Compass className="w-4 h-4 text-[#5F6368] shrink-0" aria-hidden="true" />;
  };

  let flatCursor = -1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Quick jump navigation for ${brandName}`}
      className="fixed inset-0 z-50 bg-[#131314]/50 backdrop-blur-sm flex items-start justify-center pt-[10vh] px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-[#F7F8F7] border border-[#E3E5E2] rounded-[28px] shadow-[0_30px_80px_-20px_rgba(19,19,20,0.34)] overflow-hidden animate-page-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Row */}
        <div className="flex items-center gap-3 px-5 py-4 bg-white border-b border-[#E3E5E2]">
          <Search className="w-4 h-4 text-[#5F6368] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a page, house model (Studio 4×3, Residence 9×6), or cassette code (SO, GL, RF)..."
            aria-label="Search navigation targets"
            className="flex-1 bg-transparent text-sm text-[#131314] placeholder:text-[#747775] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick jump"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#5F6368] hover:text-[#131314] hover:bg-[#EFF1EE] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[56vh] overflow-y-auto py-2.5 px-2.5 space-y-3">
          {grouped.length === 0 ? (
            <div className="py-10 text-center space-y-1">
              <p className="text-sm font-medium text-[#131314]">No matching workspace or module</p>
              <p className="text-xs text-[#5F6368]">
                Try &ldquo;Residence&rdquo;, &ldquo;GL&rdquo;, &ldquo;Journal&rdquo;, or &ldquo;Track&rdquo;.
              </p>
            </div>
          ) : (
            grouped.map((section) => (
              <div key={section.group} className="space-y-1">
                <p className="px-3.5 pt-1.5 pb-1 font-mono text-[10px] tracking-[0.14em] uppercase text-[#5F6368]">
                  {section.group}
                </p>
                {section.items.map((action) => {
                  flatCursor += 1;
                  const idx = flatCursor;
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={action.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        onSelectAction(action);
                        onClose();
                      }}
                      className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-white text-[#131314] shadow-xs ring-1 ring-[#E3E5E2]'
                          : 'text-[#131314] hover:bg-white/75'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {renderIcon(action)}
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#131314] truncate">
                            {action.title}
                          </p>
                          <p className="text-[11px] text-[#5F6368] truncate">
                            {action.subtitle}
                          </p>
                        </div>
                      </div>
                      <ArrowRight
                        className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                          isActive ? 'text-[#131314] translate-x-0.5' : 'text-[#9AA0A6]'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Quiet Keyboard Hint Footer */}
        <div className="px-5 py-3 bg-[#EFF1EE] border-t border-[#E3E5E2] flex items-center justify-between text-[11px] text-[#5F6368]">
          <span>Navigate with ↑ ↓ · Enter to open · Esc to close</span>
          <span className="font-mono text-[10px] text-[#131314]">{filtered.length} destinations</span>
        </div>
      </div>
    </div>
  );
}
