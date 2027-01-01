import { PIECE_CATALOGUE, PieceCode, PresetId } from './cassetteMath';
import { CurrencyCode, SUPPORTED_CURRENCIES } from './currency';

export type CustomerPage = 'overview' | 'dashboard' | 'catalogue' | 'builder' | 'library' | 'track';
export type AppPortal = 'customer' | 'staff';

export interface RouteState {
  portal: AppPortal;
  customerPage: CustomerPage;
}

export interface NavItemDef {
  id: CustomerPage;
  label: string;
  shortLabel: string;
  hash: string;
  path: string;
  description: string;
  nextPage?: CustomerPage;
  nextLabel?: string;
}

export const PRIMARY_CUSTOMER_NAV: NavItemDef[] = [
  {
    id: 'overview',
    label: 'Overview',
    shortLabel: 'Overview',
    hash: '#overview',
    path: '/',
    description: 'Architectural overview, material honesty, and project dossiers',
    nextPage: 'dashboard',
    nextLabel: 'Dashboard',
  },
  {
    id: 'dashboard',
    label: 'Dashboard',
    shortLabel: 'Projects',
    hash: '#dashboard',
    path: '/dashboard',
    description: 'Customer account, SQL-saved house projects, and requisition history',
    nextPage: 'catalogue',
    nextLabel: 'Cassette Index',
  },
  {
    id: 'catalogue',
    label: 'Cassettes',
    shortLabel: 'Cassettes',
    hash: '#cassettes',
    path: '/cassettes',
    description: 'Complete 8-module 50-inch timber cassette index and JMD requisition',
    nextPage: 'builder',
    nextLabel: 'Reality Studio',
  },
  {
    id: 'builder',
    label: 'Reality Studio',
    shortLabel: 'Studio',
    hash: '#studio',
    path: '/studio',
    description: 'Photographic multi-angle Street View explorer, live BOM, and CAD DXF export',
    nextPage: 'library',
    nextLabel: 'Journal',
  },
  {
    id: 'library',
    label: 'Journal',
    shortLabel: 'Journal',
    hash: '#journal',
    path: '/journal',
    description: 'Monograph chapters, joinery tolerance papers, and founder chronicle',
    nextPage: 'track',
    nextLabel: 'Track Order',
  },
];

export const ALL_PAGE_META: Record<CustomerPage, NavItemDef> = {
  overview: PRIMARY_CUSTOMER_NAV[0],
  dashboard: PRIMARY_CUSTOMER_NAV[1],
  catalogue: PRIMARY_CUSTOMER_NAV[2],
  builder: PRIMARY_CUSTOMER_NAV[3],
  library: PRIMARY_CUSTOMER_NAV[4],
  track: {
    id: 'track',
    label: 'Track Order',
    shortLabel: 'Track',
    hash: '#track',
    path: '/track',
    description: 'Check live mill fabrication progress and message the yard desk',
    nextPage: 'overview',
    nextLabel: 'Overview',
  },
};

const HASH_TO_ROUTE: Record<string, RouteState> = {
  '': { portal: 'customer', customerPage: 'overview' },
  '#': { portal: 'customer', customerPage: 'overview' },
  '#overview': { portal: 'customer', customerPage: 'overview' },
  '#dashboard': { portal: 'customer', customerPage: 'dashboard' },
  '#projects': { portal: 'customer', customerPage: 'dashboard' },
  '#cassettes': { portal: 'customer', customerPage: 'catalogue' },
  '#catalogue': { portal: 'customer', customerPage: 'catalogue' },
  '#studio': { portal: 'customer', customerPage: 'builder' },
  '#builder': { portal: 'customer', customerPage: 'builder' },
  '#journal': { portal: 'customer', customerPage: 'library' },
  '#library': { portal: 'customer', customerPage: 'library' },
  '#track': { portal: 'customer', customerPage: 'track' },
  '#staff': { portal: 'staff', customerPage: 'overview' },
};

const PATH_TO_ROUTE: Record<string, RouteState> = {
  '/': { portal: 'customer', customerPage: 'overview' },
  '/overview': { portal: 'customer', customerPage: 'overview' },
  '/dashboard': { portal: 'customer', customerPage: 'dashboard' },
  '/projects': { portal: 'customer', customerPage: 'dashboard' },
  '/cassettes': { portal: 'customer', customerPage: 'catalogue' },
  '/catalogue': { portal: 'customer', customerPage: 'catalogue' },
  '/studio': { portal: 'customer', customerPage: 'builder' },
  '/builder': { portal: 'customer', customerPage: 'builder' },
  '/journal': { portal: 'customer', customerPage: 'library' },
  '/library': { portal: 'customer', customerPage: 'library' },
  '/track': { portal: 'customer', customerPage: 'track' },
  '/staff': { portal: 'staff', customerPage: 'overview' },
};

export function parseHashToRoute(hash: string): RouteState {
  const normalized = (hash || '').trim().toLowerCase().split('?')[0];
  return HASH_TO_ROUTE[normalized] ?? { portal: 'customer', customerPage: 'overview' };
}

export function parseLocationToRoute(pathname: string, hash: string): RouteState {
  const cleanHash = (hash || '').trim().toLowerCase().split('?')[0];
  if (cleanHash && cleanHash !== '#' && HASH_TO_ROUTE[cleanHash]) {
    return HASH_TO_ROUTE[cleanHash];
  }
  const cleanPath = (pathname || '/').trim().toLowerCase().replace(/\/+$/, '') || '/';
  return PATH_TO_ROUTE[cleanPath] ?? { portal: 'customer', customerPage: 'overview' };
}

export function routeToHash(route: RouteState): string {
  if (route.portal === 'staff') return '#staff';
  return ALL_PAGE_META[route.customerPage]?.hash ?? '#overview';
}

export function routeToPath(route: RouteState): string {
  if (route.portal === 'staff') return '/staff';
  return ALL_PAGE_META[route.customerPage]?.path ?? '/';
}

export interface CommandPaletteAction {
  id: string;
  group: 'Workspaces' | 'Studio Presets' | 'Cassette Hardware' | 'Currency' | 'Operations';
  title: string;
  subtitle: string;
  keywords: string;
  target:
    | { kind: 'page'; page: CustomerPage }
    | { kind: 'preset'; presetId: PresetId }
    | { kind: 'cassette'; code: PieceCode }
    | { kind: 'currency'; code: CurrencyCode }
    | { kind: 'staff' }
    | { kind: 'drawer' };
}

export function buildCommandPaletteActions(needsFirstRunSetup: boolean): CommandPaletteAction[] {
  const pages: CommandPaletteAction[] = [
    ...PRIMARY_CUSTOMER_NAV.map((item) => ({
      id: `page-${item.id}`,
      group: 'Workspaces' as const,
      title: item.label,
      subtitle: item.description,
      keywords: `${item.label} ${item.id} ${item.hash} ${item.description}`.toLowerCase(),
      target: { kind: 'page' as const, page: item.id },
    })),
    {
      id: 'page-track',
      group: 'Workspaces',
      title: 'Track Order',
      subtitle: ALL_PAGE_META.track.description,
      keywords: 'track order status delivery mill allotment receipt',
      target: { kind: 'page', page: 'track' },
    },
  ];

  const presets: CommandPaletteAction[] = [
    {
      id: 'preset-one-piece',
      group: 'Studio Presets',
      title: 'Module 1×0 · Standalone Cassette',
      subtitle: '1×0 bay · 50×90×3.5 in · 1 cassette · 0 sq ft',
      keywords: 'module 1x0 one piece standalone single cassette starter preset streetview',
      target: { kind: 'preset', presetId: 'one-piece' },
    },
    {
      id: 'preset-front',
      group: 'Studio Presets',
      title: 'Veranda 5×0 · Linear Canopy',
      subtitle: '5×0 bays · 20.8 × 4.2 ft canopy · 15 total cassettes',
      keywords: 'veranda 5x0 front terrace expansion 5-bay canopy preset streetview',
      target: { kind: 'preset', presetId: 'front' },
    },
    {
      id: 'preset-mini',
      group: 'Studio Presets',
      title: 'Studio 4×3 · Compact Cabin',
      subtitle: '4×3 bays · 16.7 × 12.5 ft · 36 total cassettes · 208 sq ft',
      keywords: 'studio 4x3 mini 16.7x12.5 starter cabin pavilion preset streetview',
      target: { kind: 'preset', presetId: 'mini' },
    },
    {
      id: 'preset-hall',
      group: 'Studio Presets',
      title: 'Pavilion 6×4 · Gathering Hall',
      subtitle: '6×4 bays · 25.0 × 16.7 ft · 58 total cassettes · 417 sq ft',
      keywords: 'pavilion 6x4 hall 25x16.7 gathering workshop preset streetview',
      target: { kind: 'preset', presetId: 'hall' },
    },
    {
      id: 'preset-base',
      group: 'Studio Presets',
      title: 'Residence 9×6 · Flagship Home',
      subtitle: '9×6 bays · 37.5 × 25.0 ft · 96 total cassettes · 938 sq ft',
      keywords: 'residence 9x6 base 37.5x25 flagship home preset streetview',
      target: { kind: 'preset', presetId: 'base' },
    },
    {
      id: 'preset-square-40',
      group: 'Studio Presets',
      title: 'Estate 8×9 · Large Residence',
      subtitle: '8×9 bays · 33.3 × 37.5 ft · 108 total cassettes · 1,250 sq ft',
      keywords: 'estate 8x9 square 33.3x37.5 compound residence large preset streetview',
      target: { kind: 'preset', presetId: 'square-40' },
    },
  ];

  const cassettes: CommandPaletteAction[] = (Object.keys(PIECE_CATALOGUE) as PieceCode[]).map(
    (code) => {
      const piece = PIECE_CATALOGUE[code];
      return {
        id: `cassette-${code}`,
        group: 'Cassette Hardware',
        title: `${code} — ${piece.name}`,
        subtitle: `${piece.specLine} · ${piece.weightLbs} lbs`,
        keywords: `${code} ${piece.name} ${piece.shortLabel} ${piece.specLine} ${piece.useCase} cassette`.toLowerCase(),
        target: { kind: 'cassette', code },
      };
    },
  );

  const currencies: CommandPaletteAction[] = SUPPORTED_CURRENCIES.map((c) => ({
    id: `currency-${c.code}`,
    group: 'Currency',
    title: `Switch Currency → ${c.code} (${c.symbol})`,
    subtitle: `${c.name} · converts all storefront & studio estimates live`,
    keywords: `currency money price fx ${c.code} ${c.name} ${c.symbol}`.toLowerCase(),
    target: { kind: 'currency', code: c.code },
  }));

  const ops: CommandPaletteAction[] = [
    {
      id: 'ops-drawer',
      group: 'Operations',
      title: 'Open Requisition Summary',
      subtitle: 'Review active yard estimate and submit request',
      keywords: 'requisition bag cart checkout estimate request jmd',
      target: { kind: 'drawer' },
    },
    {
      id: 'ops-staff',
      group: 'Operations',
      title: needsFirstRunSetup ? 'Launch One-Time Setup Login' : 'Staff & Mill Operations Portal',
      subtitle: needsFirstRunSetup
        ? 'Configure brand, currency, tax, and primary administrator'
        : 'Protected CNC mill floor, Gantt dispatch, and order desk',
      keywords: 'staff admin setup login factory mill operations settings',
      target: { kind: 'staff' },
    },
  ];

  return [...pages, ...presets, ...cassettes, ...currencies, ...ops];
}

export function filterCommandActions(
  actions: CommandPaletteAction[],
  query: string,
): CommandPaletteAction[] {
  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) return actions;
  return actions.filter((action) => {
    const haystack = `${action.title} ${action.subtitle} ${action.keywords}`.toLowerCase();
    return tokens.every((tok) => haystack.includes(tok));
  });
}
