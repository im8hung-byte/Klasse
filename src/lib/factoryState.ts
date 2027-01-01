/**
 * Pure domain state, reducers, and export utilities for the Modular Timber Studio
 * Backend Factory (3D Digital Twin, Bay Gantt Schedule, Inventory & BOM,
 * Dispatch Controls, and Client Assembly Portal).
 */

import { computeHouseMetrics, ConfigState, createInitialConfig, formatJmd, HOUSE_PRESETS, HouseMetrics } from './cassetteMath';
import { formatMoney, SiteSettings } from './siteSettings';

export type FactoryBayId = 'bay-01' | 'bay-02' | 'bay-03' | 'bay-04';

export type BatchStatus = 'Queued' | 'In Progress' | 'QC Hold' | 'Ready to Dispatch' | 'Dispatched';

export interface FactoryBatch {
  id: string;
  title: string;
  projectRef: string;
  clientName: string;
  parish: string;
  bay: FactoryBayId;
  cassetteCount: number;
  estimatedJmd: number;
  progressPct: number;
  status: BatchStatus;
  shift: 'Shift A' | 'Shift B';
  startHour: number; // e.g., 8.5 for 08:30
  endHour: number;   // e.g., 11.5 for 11:30
  carrier: string;
  createdAt: string;
}

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  spec: string;
  destinationBay: FactoryBayId;
  unit: string;
  requiredQty: number;
  onHandQty: number;
  reorderThreshold: number;
  reorderPackQty: number;
}

export interface RequisitionOrder {
  id: string;
  createdAt: string;
  clientName: string;
  email: string;
  parish: string;
  siteAddress: string;
  mode: 'house' | 'cassettes';
  summaryTitle: string;
  cassetteCount: number;
  totalJmd: number;
  notes: string;
  stage: 'Deposit Settled' | 'Mill Fabrication' | 'Dispatch' | 'On-Site Bolt Assembly';
  assemblyPct: number;
  invoicePaidCount: number;
  status: 'Pending Review' | 'Queued in Mill' | 'Dispatched';
}

export interface CoordinatorMessage {
  id: string;
  sender: 'coordinator' | 'client';
  author: string;
  timestamp: string;
  body: string;
}

export interface FactoryStoreState {
  batches: FactoryBatch[];
  inventory: InventoryItem[];
  orders: RequisitionOrder[];
  messages: CoordinatorMessage[];
  cncRunning: boolean;
  cncSpindleRpm: number;
  cncFeedRateMMin: number;
  lastSyncedAt: string;
}

export const FACTORY_BAYS: Record<
  FactoryBayId,
  {
    id: FactoryBayId;
    code: string;
    name: string;
    shortName: string;
    operation: string;
    tolerance: string;
    crewLead: string;
  }
> = {
  'bay-01': {
    id: 'bay-01',
    code: 'BAY 01',
    name: 'Framing & Cutting: 2×4×16 Sticks',
    shortName: 'Framing & Cutting',
    operation: 'Cross-cut KD treated SYP #2 framing lumber into 50" rails and 90"/98" stiles with square-end accuracy.',
    tolerance: '±0.030 in length',
    crewLead: 'D. Campbell',
  },
  'bay-02': {
    id: 'bay-02',
    code: 'BAY 02',
    name: 'Routing 1/2" Inner Grooves',
    shortName: 'Routing 1/2" Grooves',
    operation: 'CNC gantry mills continuous 1/2-inch compression dado grooves along inner cassette perimeters.',
    tolerance: '0.502 in (±0.015 in)',
    crewLead: 'R. Hylton',
  },
  'bay-03': {
    id: 'bay-03',
    code: 'BAY 03',
    name: 'Concealed Edge-Bolt Prep',
    shortName: 'Edge-Bolt Prep',
    operation: 'Horizontal boring & internal countersink pockets for M12 side-to-side bolts (zero face fasteners).',
    tolerance: '±0.020 in alignment',
    crewLead: 'K. Reid',
  },
  'bay-04': {
    id: 'bay-04',
    code: 'BAY 04',
    name: 'Assembly & QC Staging',
    shortName: 'Assembly & QC',
    operation: 'Overhead bridge crane squaring, oiled cedar finishing, zinc roof lapping, and flat-bed staging.',
    tolerance: 'Diagonal Δ ≤ 1/16 in',
    crewLead: 'M. Clarke',
  },
};

export function createSeedFactoryState(): FactoryStoreState {
  const baseTotal = computeHouseMetrics(createInitialConfig('base', 'locked-timber')).grandTotalJmd;
  const miniTotal = computeHouseMetrics(createInitialConfig('mini', 'locked-timber')).grandTotalJmd;
  const hallTotal = computeHouseMetrics(createInitialConfig('hall', 'locked-timber')).grandTotalJmd;
  return {
    cncRunning: true,
    cncSpindleRpm: 16500,
    cncFeedRateMMin: 24.5,
    lastSyncedAt: '14:49 EST',
    batches: [
      {
        id: 'JH-04A',
        title: 'Lot 205 · Residence 9×6 Framing & Cutting',
        projectRef: 'JH-8842-B96',
        clientName: 'Mark Harrison',
        parish: 'St Andrew',
        bay: 'bay-01',
        cassetteCount: 96,
        estimatedJmd: baseTotal,
        progressPct: 84,
        status: 'In Progress',
        shift: 'Shift A',
        startHour: 10.5,
        endHour: 13.75,
        carrier: 'Truck 03 · Kingston Yard',
        createdAt: '2026-12-27',
      },
      {
        id: 'JH-04B',
        title: 'Lot 204 · Routing 1/2" Grooves (Upper Units)',
        projectRef: 'JH-8845-MN',
        clientName: 'Nadia Grant',
        parish: 'Portland',
        bay: 'bay-02',
        cassetteCount: 36,
        estimatedJmd: miniTotal,
        progressPct: 72,
        status: 'In Progress',
        shift: 'Shift A',
        startHour: 11.25,
        endHour: 14.5,
        carrier: 'Truck 02 · North Coast',
        createdAt: '2026-12-28',
      },
      {
        id: 'JH-04C',
        title: 'Lot 204 · M12 Edge-Bolt Prep & Inserts',
        projectRef: 'JH-8842-B96',
        clientName: 'Mark Harrison',
        parish: 'St Andrew',
        bay: 'bay-03',
        cassetteCount: 96,
        estimatedJmd: baseTotal,
        progressPct: 62,
        status: 'In Progress',
        shift: 'Shift A',
        startHour: 12.0,
        endHour: 15.25,
        carrier: 'Truck 03 · Kingston Yard',
        createdAt: '2026-12-28',
      },
      {
        id: 'JH-409',
        title: 'Batch #409 · West Valley Site (14 Cassettes)',
        projectRef: 'JH-8839-WV',
        clientName: 'Devon Spence',
        parish: 'St Andrew',
        bay: 'bay-04',
        cassetteCount: 14,
        estimatedJmd: 468837,
        progressPct: 100,
        status: 'Ready to Dispatch',
        shift: 'Shift A',
        startHour: 8.0,
        endHour: 12.0,
        carrier: 'Truck 03 · Load Ready',
        createdAt: '2026-12-26',
      },
      {
        id: 'JH-05A',
        title: 'Lot 206 · Pavilion 6×4 Zinc Roof Assembly & Lap QC',
        projectRef: 'JH-8851-HL',
        clientName: 'Tanya Morrison',
        parish: 'St Ann',
        bay: 'bay-04',
        cassetteCount: 58,
        estimatedJmd: hallTotal,
        progressPct: 20,
        status: 'Queued',
        shift: 'Shift B',
        startHour: 15.5,
        endHour: 18.25,
        carrier: 'Pending Carrier',
        createdAt: '2026-12-29',
      },
    ],
    inventory: [
      {
        id: 'inv-lumber',
        sku: 'LMB-2416',
        name: '2×4×16 Structural Timber Sticks',
        spec: 'KD treated SYP #2 Prime · 16 ft',
        destinationBay: 'bay-01',
        unit: 'pcs',
        requiredQty: 1800,
        onHandQty: 1420,
        reorderThreshold: 1500,
        reorderPackQty: 500,
      },
      {
        id: 'inv-ply',
        sku: 'PLY-12CD',
        name: '1/2" Oiled Cedar Structural Plywood',
        spec: 'CDX cedar-face 4×8 ft sheet',
        destinationBay: 'bay-02',
        unit: 'shts',
        requiredQty: 840,
        onHandQty: 1120,
        reorderThreshold: 600,
        reorderPackQty: 300,
      },
      {
        id: 'inv-bolts',
        sku: 'BLT-M12',
        name: 'M12 × 100mm Concealed Edge Bolts',
        spec: 'HDG hex bolt + 36mm washers (76mm twin stile)',
        destinationBay: 'bay-03',
        unit: 'units',
        requiredQty: 1200,
        onHandQty: 840,
        reorderThreshold: 900,
        reorderPackQty: 600,
      },
      {
        id: 'inv-zinc',
        sku: 'ZNC-26G',
        name: 'Corrugated Galvanized Zinc Panels',
        spec: '26 ga · two-groove lap',
        destinationBay: 'bay-04',
        unit: 'panels',
        requiredQty: 320,
        onHandQty: 384,
        reorderThreshold: 200,
        reorderPackQty: 150,
      },
      {
        id: 'inv-channel',
        sku: 'ALU-6063',
        name: 'Dark Anodized 6063-T5 Glazing Channel',
        spec: 'Slim U-channel · 10 ft bar',
        destinationBay: 'bay-04',
        unit: 'bars',
        requiredQty: 180,
        onHandQty: 240,
        reorderThreshold: 120,
        reorderPackQty: 100,
      },
    ],
    orders: [
      {
        id: 'JH-8842-B96',
        createdAt: '2026-12-12',
        clientName: 'Mark Harrison',
        email: 'm.harrison@ridgeworks.jm',
        parish: 'St Andrew',
        siteAddress: 'Lot 4, Ridge Road, Jack’s Hill',
        mode: 'house',
        summaryTitle: 'Residence 9×6 (37.5 × 25.0 ft · 96 pcs)',
        cassetteCount: 96,
        totalJmd: baseTotal,
        notes: 'Stepped concrete curb ready; 2-person carry path cleared 45m from road.',
        stage: 'On-Site Bolt Assembly',
        assemblyPct: 65,
        invoicePaidCount: 3,
        status: 'Dispatched',
      },
      {
        id: 'JH-8845-MN',
        createdAt: '2026-12-22',
        clientName: 'Nadia Grant',
        email: 'nadia@bluepeaks.jm',
        parish: 'Portland',
        siteAddress: 'Long Bay Hillside Parcel 11',
        mode: 'house',
        summaryTitle: 'Studio 4×3 (16.7 × 12.5 ft · 36 pcs)',
        cassetteCount: 36,
        totalJmd: miniTotal,
        notes: 'Include cedar louver swap on trade-wind east wall.',
        stage: 'Mill Fabrication',
        assemblyPct: 35,
        invoicePaidCount: 2,
        status: 'Queued in Mill',
      },
    ],
    messages: [
      {
        id: 'msg-1',
        sender: 'coordinator',
        author: 'Sarah Vance · Project Coordinator',
        timestamp: '09:15',
        body: 'Hi Mark, the Kingston mill completed torque verification on all 30 lower wall cassettes. Primary sill plates and bays 1–6 are bolted plumb.',
      },
      {
        id: 'msg-2',
        sender: 'client',
        author: 'Mark Harrison',
        timestamp: '10:02',
        body: 'Looks great Sarah — the two-person carry crew cleared the ridge track cleanly. Ready for the upper clerestory row and rear gutter drop.',
      },
    ],
  };
}

export function createWorkOrderFromConfig(
  state: FactoryStoreState,
  config: ConfigState,
  metrics: HouseMetrics,
  clientName: string,
  parish: string,
  notes: string = '',
): { nextState: FactoryStoreState; batchId: string; orderId: string } {
  const num = 210 + state.batches.length;
  const batchId = `JH-${num}`;
  const orderId = `JH-88${50 + state.orders.length}`;
  const presetName = HOUSE_PRESETS[config.presetId].name;
  const dimLabel =
    config.presetId === 'one-piece' ? '1 Standalone Cassette' : `${metrics.baysX}×${metrics.baysZ} Bays`;

  const newBatch: FactoryBatch = {
    id: batchId,
    title: `Lot ${num} · ${presetName} (${dimLabel})`,
    projectRef: orderId,
    clientName: clientName.trim() || 'Studio Requisition',
    parish,
    bay: 'bay-01',
    cassetteCount: metrics.totalCassettes,
    estimatedJmd: metrics.grandTotalJmd,
    progressPct: 10,
    status: 'Queued',
    shift: 'Shift B',
    startHour: 15.0,
    endHour: 18.0,
    carrier: 'Scheduled · Kingston Yard',
    createdAt: new Date().toISOString().slice(0, 10),
  };

  const newOrder: RequisitionOrder = {
    id: orderId,
    createdAt: new Date().toISOString().slice(0, 10),
    clientName: clientName.trim() || 'Studio Requisition',
    email: 'client@jackshill.jm',
    parish,
    siteAddress: `${parish}, Jamaica`,
    mode: 'house',
    summaryTitle:
      config.presetId === 'one-piece'
        ? `${presetName} (1 pc · 50×${metrics.lowerHeightIn}×3.5 in)`
        : `${presetName} (${metrics.baysX}×${metrics.baysZ} · ${config.specSystem === 'locked-timber' ? '50×90' : '50×98'})`,
    cassetteCount: metrics.totalCassettes,
    totalJmd: metrics.grandTotalJmd,
    notes: notes.trim() || 'Submitted from 3D House Configurator.',
    stage: 'Mill Fabrication',
    assemblyPct: 15,
    invoicePaidCount: 1,
    status: 'Queued in Mill',
  };

  return {
    batchId,
    orderId,
    nextState: {
      ...state,
      batches: [newBatch, ...state.batches],
      orders: [newOrder, ...state.orders],
      lastSyncedAt: new Date().toTimeString().slice(0, 5) + ' EST',
    },
  };
}

export function advanceBatchStage(state: FactoryStoreState, batchId: string): FactoryStoreState {
  const bayOrder: FactoryBayId[] = ['bay-01', 'bay-02', 'bay-03', 'bay-04'];
  const nextBatches = state.batches.map((b) => {
    if (b.id !== batchId) return b;
    if (b.status === 'Dispatched') return b;
    if (b.progressPct < 100) {
      const nextPct = Math.min(100, b.progressPct + 25);
      const nextStatus: BatchStatus =
        nextPct >= 100
          ? b.bay === 'bay-04'
            ? 'Ready to Dispatch'
            : 'In Progress'
          : 'In Progress';
      if (nextPct >= 100 && b.bay !== 'bay-04') {
        const nextBay = bayOrder[bayOrder.indexOf(b.bay) + 1];
        return {
          ...b,
          bay: nextBay,
          progressPct: 35,
          status: 'In Progress' as BatchStatus,
        };
      }
      return { ...b, progressPct: nextPct, status: nextStatus };
    }
    return { ...b, status: 'Dispatched' as BatchStatus };
  });

  return {
    ...state,
    batches: nextBatches,
    lastSyncedAt: new Date().toTimeString().slice(0, 5) + ' EST',
  };
}

export function restockInventoryItem(
  state: FactoryStoreState,
  itemId: string,
): FactoryStoreState {
  return {
    ...state,
    inventory: state.inventory.map((item) =>
      item.id === itemId
        ? { ...item, onHandQty: item.onHandQty + item.reorderPackQty }
        : item,
    ),
    lastSyncedAt: new Date().toTimeString().slice(0, 5) + ' EST',
  };
}

export function releaseDispatchBatch(
  state: FactoryStoreState,
  batchId: string,
): FactoryStoreState {
  return {
    ...state,
    batches: state.batches.map((b) =>
      b.id === batchId
        ? { ...b, bay: 'bay-04', progressPct: 100, status: 'Dispatched' }
        : b,
    ),
    lastSyncedAt: new Date().toTimeString().slice(0, 5) + ' EST',
  };
}

export function generateFactoryCsv(state: FactoryStoreState): string {
  const header = 'Batch ID,Project Ref,Title,Client,Parish,Bay,Cassettes,Progress %,Status,Estimated JMD';
  const rows = state.batches.map((b) =>
    [
      b.id,
      b.projectRef,
      `"${b.title.replace(/"/g, '""')}"`,
      `"${b.clientName.replace(/"/g, '""')}"`,
      b.parish,
      FACTORY_BAYS[b.bay].code,
      b.cassetteCount,
      b.progressPct,
      b.status,
      b.estimatedJmd,
    ].join(','),
  );
  return [header, ...rows].join('\n');
}

export function generateShippingManifestText(
  batch: FactoryBatch,
  settings?: Pick<SiteSettings, 'currencyCode' | 'currencySymbol' | 'exchangeRateFromJmd'>,
): string {
  const code = settings?.currencyCode || 'JMD';
  const formattedTotal = settings ? formatMoney(batch.estimatedJmd, settings) : formatJmd(batch.estimatedJmd);
  return [
    '============================================================',
    'BUCHT WERKE / JACKS HILL — SHIPPING & DISPATCH MANIFEST',
    '============================================================',
    `Batch ID:         ${batch.id}`,
    `Project Ref:      ${batch.projectRef}`,
    `Work Order:       ${batch.title}`,
    `Client:           ${batch.clientName}`,
    `Destination:      ${batch.parish}, Jamaica`,
    `Assigned Carrier: ${batch.carrier}`,
    `Total Cassettes:  ${batch.cassetteCount} units`,
    `Valuation (${code}):  ${formattedTotal} (Request-Only / Excl. GCT)`,
    `Mill Status:      ${batch.status} (${batch.progressPct}%)`,
    '------------------------------------------------------------',
    'QC CHECKLIST:',
    '[x] 0.502" front CNC dado groove tolerance verified (±0.015")',
    '[x] Rear-cavity M12 × 100mm twin-stile edge-bolt bores aligned (±0.020")',
    '[x] Zero exposed fasteners on exterior plywood faces',
    '[x] Two-person carry handles & edge protectors fitted',
    '============================================================',
  ].join('\n');
}
