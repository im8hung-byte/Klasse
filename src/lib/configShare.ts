/**
 * Pure URL sharing codec for 3D house configurations + Jamaican ridge parcel presets.
 */

import {
  ConfigState,
  createInitialConfig,
  FloorBayType,
  FloorType,
  HOUSE_PRESETS,
  InteriorPartitionLayout,
  normalizeFloorBays,
  normalizeRoofBays,
  normalizeUpperWalls,
  PresetId,
  RoofBayType,
  SpecSystemId,
  UpperBayType,
  WallBayType,
  WallSide,
} from './cassetteMath';
import {
  CustomizationSelection,
  sanitizeCustomizationForModel,
} from './customizationCatalog';

export interface ParcelPreset {
  id: string;
  name: string;
  parish: string;
  elevationFt: number;
  defaultPitchDeg: number;
  carryDistanceFt: number;
  coordinates: string;
  accessNote: string;
}

export const PARCEL_PRESETS: ParcelPreset[] = [
  {
    id: 'jacks-hill-upper',
    name: 'Jack’s Hill Upper Ridge',
    parish: 'St Andrew',
    elevationFt: 1480,
    defaultPitchDeg: 22,
    carryDistanceFt: 85,
    coordinates: '18.0462° N, 76.7689° W',
    accessNote: 'Limestone ridge overlooking Kingston Harbour; 2-person track carry from lane turn.',
  },
  {
    id: 'irish-town-slope',
    name: 'Irish Town Foothill Terrace',
    parish: 'St Andrew',
    elevationFt: 2250,
    defaultPitchDeg: 26,
    carryDistanceFt: 110,
    coordinates: '18.0719° N, 76.7274° W',
    accessNote: 'Cool mountain breeze; stepped reinforced piers recommended above 24°.',
  },
  {
    id: 'stony-hill-crest',
    name: 'Stony Hill Limestone Crest',
    parish: 'St Andrew',
    elevationFt: 1320,
    defaultPitchDeg: 14,
    carryDistanceFt: 45,
    coordinates: '18.0811° N, 76.7848° W',
    accessNote: 'Gentle compacted marl terrace suitable for level block perimeter curb.',
  },
  {
    id: 'blue-mountain-view',
    name: 'Redlight / Blue Mountain Ridge',
    parish: 'St Andrew',
    elevationFt: 3120,
    defaultPitchDeg: 28,
    carryDistanceFt: 140,
    coordinates: '18.0884° N, 76.7068° W',
    accessNote: 'High-altitude ridge track; zero crane access—hand-carried 50" cassettes ideal.',
  },
  {
    id: 'port-antonio-bluff',
    name: 'Port Antonio Coastal Bluff',
    parish: 'Portland',
    elevationFt: 240,
    defaultPitchDeg: 12,
    carryDistanceFt: 60,
    coordinates: '18.1758° N, 76.4494° W',
    accessNote: 'Salt-air trade wind exposure; galvanized zinc lap + marine stainless fasteners.',
  },
  {
    id: 'mandeville-plateau',
    name: 'Mandeville Cool Plateau',
    parish: 'Manchester',
    elevationFt: 2060,
    defaultPitchDeg: 8,
    carryDistanceFt: 30,
    coordinates: '18.0417° N, 77.5071° W',
    accessNote: 'Level red-earth highland pad with direct flatbed drop-off.',
  },
];

const VALID_PRESETS = new Set<PresetId>(Object.keys(HOUSE_PRESETS) as PresetId[]);
const VALID_SPECS = new Set<SpecSystemId>(['locked-timber', 'jackshill-live']);
const VALID_FLOORS = new Set<FloorType>(['slab', 'block-curb', 'ply-cassettes']);
const VALID_BAYS = new Set<WallBayType>(['SO', 'GL', 'LV', 'DR', 'SV']);
const VALID_UPPERS = new Set<UpperBayType>(['UG', 'UL', 'US']);
const VALID_ROOFS = new Set<RoofBayType>(['ZN', 'SK', 'IN']);
const VALID_FLOORS_BAYS = new Set<FloorBayType>(['PL', 'CD', 'CN']);
const VALID_INTERIORS = new Set<InteriorPartitionLayout>([
  'open',
  'studio-wetcore',
  'two-bedroom',
  'architect-office',
]);

interface CompactSharePayload {
  v: 1;
  s: SpecSystemId;
  p: PresetId;
  f: FloorType;
  u: 0 | 1;
  r: 0 | 1;
  i?: InteriorPartitionLayout;
  a: [0 | 1, 0 | 1, 0 | 1, 0 | 1];
  w: {
    f: WallBayType[];
    r: WallBayType[];
    b: WallBayType[];
    l: WallBayType[];
  };
  uw?: {
    f: UpperBayType[];
    r: UpperBayType[];
    b: UpperBayType[];
    l: UpperBayType[];
  };
  rb?: RoofBayType[];
  fb?: FloorBayType[];
  c?: Partial<CustomizationSelection>;
}

function toBase64Url(input: string): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(input, 'utf8')
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '');
  }
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(input: string): string | null {
  try {
    const padded = input.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const base64 = padded + '='.repeat(padLen);
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(base64, 'base64').toString('utf8');
    }
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

export function encodeConfigToShareParam(config: ConfigState): string {
  const payload: CompactSharePayload = {
    v: 1,
    s: config.specSystem,
    p: config.presetId,
    f: config.floorType,
    u: config.upperRow ? 1 : 0,
    r: config.roofOn ? 1 : 0,
    i: config.interiorLayout ?? 'open',
    a: [
      config.allowances.includeFoundation ? 1 : 0,
      config.allowances.includeHaulage ? 1 : 0,
      config.allowances.includeFastenersAndSealants ? 1 : 0,
      config.allowances.includeGctTax ? 1 : 0,
    ],
    w: {
      f: config.walls.front,
      r: config.walls.right,
      b: config.walls.rear,
      l: config.walls.left,
    },
    uw: config.upperWalls
      ? {
          f: config.upperWalls.front,
          r: config.upperWalls.right,
          b: config.upperWalls.rear,
          l: config.upperWalls.left,
        }
      : undefined,
    rb: config.roofBays,
    fb: config.floorBays,
    c: config.customization,
  };
  return toBase64Url(JSON.stringify(payload));
}

function sanitizeBayArray(raw: unknown, maxLen = 12): WallBayType[] | null {
  if (!Array.isArray(raw) || raw.length > maxLen) return null;
  const out: WallBayType[] = [];
  for (const item of raw) {
    if (typeof item !== 'string' || !VALID_BAYS.has(item as WallBayType)) return null;
    out.push(item as WallBayType);
  }
  return out;
}

export function decodeConfigFromShareParam(param: string): ConfigState | null {
  if (!param || param.length > 1800) return null;
  const decoded = fromBase64Url(param);
  if (!decoded) return null;

  try {
    const parsed = JSON.parse(decoded) as Partial<CompactSharePayload>;
    if (parsed.v !== 1) return null;
    if (!parsed.s || !VALID_SPECS.has(parsed.s)) return null;
    if (!parsed.p || !VALID_PRESETS.has(parsed.p)) return null;
    if (!parsed.f || !VALID_FLOORS.has(parsed.f)) return null;

    const front = sanitizeBayArray(parsed.w?.f);
    const right = sanitizeBayArray(parsed.w?.r, 10);
    const rear = sanitizeBayArray(parsed.w?.b);
    const left = sanitizeBayArray(parsed.w?.l, 10);
    if (!front || front.length < 1 || !right || !rear || !left) return null;

    const isEnclosed = right.length > 0 || left.length > 0;
    if (isEnclosed && (right.length !== left.length || front.length !== rear.length || right.length < 2)) {
      return null;
    }

    const base = createInitialConfig(parsed.p, parsed.s);
    const interiorLayout: InteriorPartitionLayout =
      parsed.i && VALID_INTERIORS.has(parsed.i) ? parsed.i : 'open';

    const walls: Record<WallSide, WallBayType[]> = {
      front,
      right,
      rear,
      left,
    };

    const sanitizeTyped = <T extends string>(raw: unknown, valid: Set<T>, maxLen = 12): T[] | undefined => {
      if (!Array.isArray(raw) || raw.length > maxLen) return undefined;
      const out: T[] = [];
      for (const item of raw) {
        if (typeof item !== 'string' || !valid.has(item as T)) return undefined;
        out.push(item as T);
      }
      return out;
    };

    const rawUw = parsed.uw
      ? {
          front: sanitizeTyped(parsed.uw.f, VALID_UPPERS) ?? [],
          right: sanitizeTyped(parsed.uw.r, VALID_UPPERS, 10) ?? [],
          rear: sanitizeTyped(parsed.uw.b, VALID_UPPERS) ?? [],
          left: sanitizeTyped(parsed.uw.l, VALID_UPPERS, 10) ?? [],
        }
      : undefined;

    const approxSqFt =
      parsed.p === 'one-piece'
        ? 0
        : Math.round(((front.length * 50) / 12) * ((Math.max(1, right.length) * 50) / 12));

    return {
      ...base,
      specSystem: parsed.s,
      presetId: parsed.p,
      floorType: parsed.f,
      upperRow: parsed.u === 1,
      roofOn: parsed.r === 1,
      interiorLayout,
      customization: sanitizeCustomizationForModel(parsed.c, parsed.p, approxSqFt),
      walls,
      upperWalls: normalizeUpperWalls(walls, rawUw),
      roofBays: normalizeRoofBays(front.length, sanitizeTyped(parsed.rb, VALID_ROOFS)),
      floorBays: normalizeFloorBays(front.length, sanitizeTyped(parsed.fb, VALID_FLOORS_BAYS)),
      allowances: {
        includeFoundation: parsed.a?.[0] === 1,
        includeHaulage: parsed.a?.[1] === 1,
        includeFastenersAndSealants: parsed.a?.[2] === 1,
        includeGctTax: parsed.a?.[3] === 1,
      },
    };
  } catch {
    return null;
  }
}

export function extractCfgParamFromHash(hash: string): string | null {
  const qIdx = hash.indexOf('?');
  if (qIdx === -1) return null;
  const params = new URLSearchParams(hash.slice(qIdx + 1));
  return params.get('cfg');
}

export function buildShareableConfigUrl(config: ConfigState, baseHref: string): string {
  const cleanBase = baseHref.split('#')[0];
  const encoded = encodeConfigToShareParam(config);
  return `${cleanBase}#studio?cfg=${encoded}`;
}
