import { PIECE_CATALOGUE, PieceCode, PresetId } from './cassetteMath';
import { CurrencyCode, SUPPORTED_CURRENCIES } from './currency';

export type CustomerPage = 'overview' | 'catalogue' | 'builder' | 'brief' | 'library' | 'track';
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
    description: 'Architectural overview, material honesty, and project dossiers',
    nextPage: 'catalogue',
    nextLabel: 'Cassette Index',
  },
  {
    id: 'catalogue',
    label: 'Cassettes',
    shortLabel: 'Cassettes',
    hash: '#cassettes',
    description: 'Complete 8-module 50-inch timber cassette index and JMD requisition',
    nextPage: 'builder',
    nextLabel: '3D Studio',
  },
  {
    id: 'builder',
    label: '3D Studio',
    shortLabel: '3D Studio',
    hash: '#studio',
    description: 'Interactive 3D orbital house configurator, live BOM, and DXF export',
    nextPage: 'brief',
    nextLabel: 'Design Brief',
  },
  {
    id: 'brief',
    label: 'Design Brief',
    shortLabel: 'Brief',
    hash: '#brief',
    description: '10-picture architect visual guide, builder return directive, and 10 site examples',
    nextPage: 'library',
    nextLabel: 'Journal',
  },
  {
    id: 'library',
    label: 'Journal',
    shortLabel: 'Journal',
    hash: '#journal',
    description: 'Monograph chapters, joinery tolerance papers, and founder chronicle',
    nextPage: 'track',
    nextLabel: 'Track Order',
  },
];

export const ALL_PAGE_META: Record<CustomerPage, NavItemDef> = {
  overview: PRIMARY_CUSTOMER_NAV[0],
  catalogue: PRIMARY_CUSTOMER_NAV[1],
  builder: PRIMARY_CUSTOMER_NAV[2],
  brief: PRIMARY_CUSTOMER_NAV[3],
  library: PRIMARY_CUSTOMER_NAV[4],
  track: {
    id: 'track',
    label: 'Track Order',
    shortLabel: 'Track',
    hash: '#track',
    description: 'Check live mill fabrication progress and message the yard desk',
    nextPage: 'overview',
    nextLabel: 'Overview',
  },
};

const HASH_TO_ROUTE: Record<string, RouteState> = {
  '': { portal: 'customer', customerPage: 'overview' },
  '#': { portal: 'customer', customerPage: 'overview' },
  '#overview': { portal: 'customer', customerPage: 'overview' },
  '#cassettes': { portal: 'customer', customerPage: 'catalogue' },
  '#catalogue': { portal: 'customer', customerPage: 'catalogue' },
  '#studio': { portal: 'customer', customerPage: 'builder' },
  '#builder': { portal: 'customer', customerPage: 'builder' },
  '#brief': { portal: 'customer', customerPage: 'brief' },
  '#journal': { portal: 'customer', customerPage: 'library' },
  '#library': { portal: 'customer', customerPage: 'library' },
  '#track': { portal: 'customer', customerPage: 'track' },
  '#staff': { portal: 'staff', customerPage: 'overview' },
};

export function parseHashToRoute(hash: string): RouteState {
  const normalized = (hash || '').trim().toLowerCase().split('?')[0];
  return HASH_TO_ROUTE[normalized] ?? { portal: 'customer', customerPage: 'overview' };
}

export function routeToHash(route: RouteState): string {
  if (route.portal === 'staff') return '#staff';
  return ALL_PAGE_META[route.customerPage]?.hash ?? '#overview';
}

export interface CommandPaletteAction {
  id: string;
  group: 'Workspaces' | '3D Presets' | 'Cassette Hardware' | 'Currency' | 'Operations';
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
      id: 'preset-mini',
      group: '3D Presets',
      title: 'Mini · 20×20 ft Pavilion',
      subtitle: '5×5 bays · 20 lower cassettes · veranda starter residence',
      keywords: 'mini 20x20 5x5 starter studio pavilion preset 3d',
      target: { kind: 'preset', presetId: 'mini' },
    },
    {
      id: 'preset-base',
      group: '3D Presets',
      title: 'Base · 40×30 ft Ridge Residence',
      subtitle: '9×7 bays · flagship Kingston mountain pavilion',
      keywords: 'base 40x30 9x7 flagship ridge residence preset 3d',
      target: { kind: 'preset', presetId: 'base' },
    },
    {
      id: 'preset-front',
      group: '3D Presets',
      title: 'Front · Veranda Expansion Wall',
      subtitle: '9-bay open terrace elevation kit',
      keywords: 'front veranda terrace expansion bay wall preset 3d',
      target: { kind: 'preset', presetId: 'front' },
    },
    {
      id: 'preset-hall',
      group: '3D Presets',
      title: 'Hall · 30×25 ft Gathering Studio',
      subtitle: '7×4 bays · cross-ventilated open hall',
      keywords: 'hall 30x25 7x4 studio gathering workshop preset 3d',
      target: { kind: 'preset', presetId: 'hall' },
    },
    {
      id: 'preset-square-40',
      group: '3D Presets',
      title: 'Square 40′ × 40′ · Full Ridge Compound',
      subtitle: '9×9 bays · symmetrical 40-ft hillside concrete curb residence',
      keywords: 'square 40 9x9 compound residence large preset 3d',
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
