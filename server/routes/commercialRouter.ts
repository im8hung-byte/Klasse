import { Router, Request, Response, NextFunction } from 'express';
import type { SqlAdapter } from '../db.ts';
import { acquireAdvisoryLock, getSiteSettings, writeAuditLog } from '../db.ts';
import { isValidEmail, normalizeEmail, SafeUser } from '../auth.ts';
import {
  computeHouseMetrics,
  ConfigState,
  HOUSE_PRESETS,
  PresetId,
} from '../../src/lib/cassetteMath.ts';
import {
  computePaymentSchedule,
  DEFAULT_PAYMENT_MILESTONES,
} from '../../src/lib/financingEngine.ts';
import type { CurrencyCode } from '../../src/lib/currency.ts';
import { sendTransactionalEmail } from '../mailer.ts';
import { logger } from '../logger.ts';

export type RateLimitMiddleware = (req: Request, res: Response, next: NextFunction) => void;

export interface CommercialRouterDeps {
  db: SqlAdapter;
  requireCustomer: (req: Request & { authUser?: SafeUser }, res: Response, next: NextFunction) => void;
  getOptionalCustomer: (req: Request) => Promise<SafeUser | null>;
  requireStaff: (req: Request & { authUser?: SafeUser }, res: Response, next: NextFunction) => void;
  normalizeHouseConfigPayload: (raw: Record<string, unknown>) => { config?: ConfigState; error?: string };
  makeOpaqueId: (prefix: string, byteLen?: number) => string;
  getClientIp: (req: Request) => string;
  writeRateLimit?: RateLimitMiddleware;
  lookupRateLimit?: RateLimitMiddleware;
  elevationRateLimit?: RateLimitMiddleware;
}

export interface ProductionSlotAvailability {
  windowId: string;
  label: string;
  totalCapacity: number;
  bookedCount: number;
  remainingSlots: number;
  eligible: boolean;
}

const SLOT_CAPACITY_PER_WINDOW = 4;
const RESERVATION_LOCK_KEY = 420819;

const CANCELLATION_POLICY_TEXT =
  'Reservations hold your fabrication slot and ex-factory rate for 14 calendar days pending 10% wire deposit. Full deposit refund within 7 business days prior to CNC milling commencement; after milling starts, deposit converts to finished cassette equity.';

const QUOTATION_TERMS_TEXT =
  'Ex-factory quotation valid for 30 calendar days. Estimate remains subject to site access check and authorized staff sign-off before converting to a binding manufacturing contract. Site clearing, municipal permits, retaining walls, and MEP rough-in excluded unless explicitly itemized.';

function buildUpcomingProductionWindows(): { windowId: string; label: string }[] {
  const now = new Date();
  const windows: { windowId: string; label: string }[] = [];
  const monthNames = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];
  for (let offset = 1; offset <= 4; offset += 1) {
    const dt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1));
    const y = dt.getUTCFullYear();
    const m = dt.getUTCMonth();
    const windowId = `${y}-${String(m + 1).padStart(2, '0')}`;
    windows.push({ windowId, label: `${monthNames[m]} ${y} Mill Window` });
  }
  return windows;
}

function formatQuotationRow(row: Record<string, unknown>) {
  let config: ConfigState | null = null;
  let bom: unknown[] = [];
  let milestones: unknown[] = [];
  try {
    config = JSON.parse(String(row.config_json)) as ConfigState;
  } catch {
    config = null;
  }
  try {
    bom = JSON.parse(String(row.bom_json)) as unknown[];
  } catch {
    bom = [];
  }
  try {
    milestones = JSON.parse(String(row.milestones_json)) as unknown[];
  } catch {
    milestones = [];
  }
  return {
    id: String(row.id),
    userId: row.user_id != null ? Number(row.user_id) : null,
    clientName: String(row.client_name),
    email: String(row.email),
    parish: String(row.parish),
    presetId: String(row.preset_id) as PresetId,
    modelName: String(row.model_name),
    cassetteCount: Number(row.cassette_count),
    config,
    bom,
    milestones,
    currencyCode: String(row.currency_code),
    subtotalJmd: Number(row.subtotal_jmd),
    customizationJmd: Number(row.customization_jmd ?? 0),
    allowancesJmd: Number(row.allowances_jmd ?? 0),
    taxJmd: Number(row.tax_jmd ?? 0),
    grandTotalJmd: Number(row.grand_total_jmd),
    status: String(row.status),
    validUntil: String(row.valid_until),
    termsText: String(row.terms_text),
    notes: String(row.notes ?? ''),
    staffNotes: String(row.staff_notes ?? ''),
    approvedBy: row.approved_by ? String(row.approved_by) : null,
    approvedAt: row.approved_at ? String(row.approved_at) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function formatReservationRow(row: Record<string, unknown>) {
  let config: ConfigState | null = null;
  try {
    config = JSON.parse(String(row.config_json)) as ConfigState;
  } catch {
    config = null;
  }
  return {
    id: String(row.id),
    quotationId: row.quotation_id ? String(row.quotation_id) : null,
    userId: row.user_id != null ? Number(row.user_id) : null,
    clientName: String(row.client_name),
    email: String(row.email),
    parish: String(row.parish),
    presetId: String(row.preset_id) as PresetId,
    modelName: String(row.model_name),
    cassetteCount: Number(row.cassette_count),
    productionWindow: String(row.production_window),
    depositPct: Number(row.deposit_pct ?? 10),
    depositJmd: Number(row.deposit_jmd),
    grandTotalJmd: Number(row.grand_total_jmd),
    config,
    status: String(row.status),
    cancellationPolicy: String(row.cancellation_policy),
    notes: String(row.notes ?? ''),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function formatQcRow(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    orderId: String(row.order_id),
    batchId: String(row.batch_id ?? ''),
    checkpoint: String(row.checkpoint),
    measuredValue: String(row.measured_value ?? ''),
    status: String(row.status),
    inspectorName: String(row.inspector_name),
    inspectedAt: String(row.inspected_at),
    notes: String(row.notes ?? ''),
  };
}

export function createCommercialRouter(deps: CommercialRouterDeps): Router {
  const {
    db,
    requireCustomer,
    getOptionalCustomer,
    requireStaff,
    normalizeHouseConfigPayload,
    makeOpaqueId,
    getClientIp,
    writeRateLimit,
    lookupRateLimit,
    elevationRateLimit,
  } = deps;
  const router = Router();
  const passthrough: RateLimitMiddleware = (_req, _res, next) => next();
  const limitWrite = writeRateLimit ?? passthrough;
  const limitLookup = lookupRateLimit ?? passthrough;
  const limitElevation = elevationRateLimit ?? passthrough;

  // === 1. FORMAL QUOTATION ENGINE ===
  router.post('/api/quotations', limitWrite, async (req, res) => {
    try {
      const clientName = String(req.body?.clientName ?? '').trim().slice(0, 120);
      const email = normalizeEmail(String(req.body?.email ?? ''));
      const parish = String(req.body?.parish ?? 'St Andrew').trim().slice(0, 60);
      const notes = String(req.body?.notes ?? '').trim().slice(0, 800);
      const currencyRaw = String(req.body?.currencyCode ?? 'JMD').toUpperCase();
      const currencyCode: CurrencyCode =
        currencyRaw === 'USD' || currencyRaw === 'CAD' || currencyRaw === 'GBP' || currencyRaw === 'EUR'
          ? (currencyRaw as CurrencyCode)
          : 'JMD';

      if (clientName.length < 2) {
        res.status(400).json({ error: 'Customer full name is required.' });
        return;
      }
      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'A valid customer email address is required.' });
        return;
      }

      const rawCfg = (req.body?.config ?? {}) as Record<string, unknown>;
      const normalized = normalizeHouseConfigPayload(rawCfg);
      if (!normalized.config) {
        res.status(400).json({ error: normalized.error || 'Invalid house configuration.' });
        return;
      }

      const siteSettings = await getSiteSettings(db);
      const metrics = computeHouseMetrics(normalized.config, {
        piecePrices: siteSettings.piecePrices,
        taxRatePct: siteSettings.taxRatePct,
      });
      const schedule = computePaymentSchedule({
        totalJmd: metrics.grandTotalJmd,
        currency: currencyCode,
        stages: siteSettings.paymentMilestones ?? DEFAULT_PAYMENT_MILESTONES,
        commercialUsdRateOverride: siteSettings.commercialUsdRate,
      });

      const customer = await getOptionalCustomer(req);
      const now = new Date();
      const nowIso = now.toISOString();
      const validUntil = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const quoteId = makeOpaqueId('QT', 4).toUpperCase();
      const modelName = HOUSE_PRESETS[normalized.config.presetId].name;

      await db.run(
        `INSERT INTO quotations (
          id, user_id, client_name, email, parish, preset_id, model_name, cassette_count,
          config_json, bom_json, milestones_json, currency_code,
          subtotal_jmd, customization_jmd, allowances_jmd, tax_jmd, grand_total_jmd,
          status, valid_until, terms_text, notes, staff_notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?)`,
        [
          quoteId,
          customer?.id ?? null,
          clientName,
          email,
          parish,
          normalized.config.presetId,
          modelName,
          metrics.totalCassettes,
          JSON.stringify(normalized.config),
          JSON.stringify(metrics.bomItems),
          JSON.stringify(schedule.rows),
          currencyCode,
          metrics.cassettesAndHardwareSubtotalJmd,
          metrics.customizationSubtotalJmd,
          metrics.allowancesSubtotalJmd,
          metrics.gctTaxJmd,
          metrics.grandTotalJmd,
          'Estimated — Pending Review',
          validUntil,
          QUOTATION_TERMS_TEXT,
          notes,
          nowIso,
          nowIso,
        ],
      );

      await writeAuditLog(db, {
        actorUserId: customer?.id ?? null,
        actorEmail: email,
        actorRole: customer ? 'customer' : 'public',
        action: 'quotation.created',
        resourceType: 'quotation',
        resourceId: quoteId,
        detail: {
          presetId: normalized.config.presetId,
          cassetteCount: metrics.totalCassettes,
          grandTotalJmd: metrics.grandTotalJmd,
        },
        clientIp: getClientIp(req),
      });

      const created = await db.get<Record<string, unknown>>(
        'SELECT * FROM quotations WHERE id = ?',
        [quoteId],
      );

      const formattedTotal = `${siteSettings.currencySymbol}${Math.round(metrics.grandTotalJmd).toLocaleString('en-US')}`;
      await Promise.all([
        sendTransactionalEmail(db, {
          to: email,
          subject: `${siteSettings.brandName} · Formal Quotation ${quoteId} (${modelName})`,
          template: 'quotation-confirmation',
          safePreview: `Formal quotation ${quoteId} · ${modelName} (${metrics.totalCassettes} pcs) · ${formattedTotal}`,
          textBody:
            `Hello ${clientName},\n\n` +
            `Your formal modular timber quotation ${quoteId} has been recorded.\n` +
            `Model: ${modelName} (${metrics.totalCassettes} cassettes)\n` +
            `Ex-Factory Total: ${formattedTotal} (${currencyCode} display)\n` +
            `Valid Until: ${validUntil}\n` +
            `Parish: ${parish}\n\n` +
            `You can review this quotation in your Customer Dashboard or reference ${quoteId} to reserve a monthly mill production slot.`,
        }),
        sendTransactionalEmail(db, {
          to: siteSettings.contactEmail,
          subject: `[Sales Desk] Formal Quotation ${quoteId} · ${modelName} (${parish})`,
          template: 'quotation-staff-alert',
          safePreview: `New quotation ${quoteId} by ${clientName} · ${modelName} · ${formattedTotal}`,
          textBody:
            `Quotation ${quoteId} created by ${clientName} (${email}).\n` +
            `Model: ${modelName} · ${metrics.totalCassettes} cassettes · ${formattedTotal}.\n` +
            `Parish: ${parish} · Valid Until: ${validUntil}.`,
        }),
      ]).catch((emailErr) => {
        logger.error('quotations.email_dispatch_failed', emailErr);
      });

      res.status(201).json({ quotation: created ? formatQuotationRow(created) : null });
    } catch (err) {
      logger.error('quotations.create_failed', err);
      res.status(500).json({ error: 'Unable to record formal quotation.' });
    }
  });

  router.get('/api/quotations/lookup', limitLookup, async (req, res) => {
    try {
      const id = String(req.query.id ?? '').trim().toUpperCase();
      const email = normalizeEmail(String(req.query.email ?? ''));
      if (!id || !isValidEmail(email)) {
        res.status(400).json({ error: 'Quotation reference and matching email are required.' });
        return;
      }
      const row = await db.get<Record<string, unknown>>(
        'SELECT * FROM quotations WHERE UPPER(id) = ? AND LOWER(email) = ?',
        [id, email],
      );
      if (!row) {
        res.status(404).json({ error: 'No matching quotation found.' });
        return;
      }
      res.json({ quotation: formatQuotationRow(row) });
    } catch (err) {
      logger.error('quotations.lookup_failed', err);
      res.status(500).json({ error: 'Unable to look up quotation.' });
    }
  });

  router.get('/api/customer/quotations', requireCustomer, async (req: Request & { authUser?: SafeUser }, res) => {
    try {
      const rows = await db.query<Record<string, unknown>>(
        'SELECT * FROM quotations WHERE user_id = ? OR LOWER(email) = ? ORDER BY created_at DESC',
        [req.authUser!.id, normalizeEmail(req.authUser!.email)],
      );
      res.json({ quotations: rows.map(formatQuotationRow) });
    } catch (err) {
      logger.error('quotations.customer_list_failed', err);
      res.status(500).json({ error: 'Unable to load your quotations.' });
    }
  });

  // === 2. LIVE PRODUCTION SLOT AVAILABILITY & RESERVATION ENGINE ===
  router.get('/api/reservations/availability', async (_req, res) => {
    try {
      const windows = buildUpcomingProductionWindows();
      const activeCounts = await db.query<{ production_window: string; cnt: number | string }>(
        `SELECT production_window, COUNT(*) as cnt
         FROM reservations
         WHERE status != 'Cancelled'
         GROUP BY production_window`,
      );
      const countMap = new Map<string, number>();
      for (const r of activeCounts) {
        countMap.set(String(r.production_window), Number(r.cnt ?? 0));
      }

      const slots: ProductionSlotAvailability[] = windows.map((w) => {
        const bookedCount = countMap.get(w.windowId) ?? 0;
        const remainingSlots = Math.max(0, SLOT_CAPACITY_PER_WINDOW - bookedCount);
        return {
          windowId: w.windowId,
          label: w.label,
          totalCapacity: SLOT_CAPACITY_PER_WINDOW,
          bookedCount,
          remainingSlots,
          eligible: remainingSlots > 0,
        };
      });

      res.json({
        slots,
        cancellationPolicy: CANCELLATION_POLICY_TEXT,
        depositPct: 10,
      });
    } catch (err) {
      logger.error('reservations.availability_failed', err);
      res.status(500).json({ error: 'Unable to check mill slot availability.' });
    }
  });

  router.post('/api/reservations', limitWrite, async (req, res) => {
    try {
      const clientName = String(req.body?.clientName ?? '').trim().slice(0, 120);
      const email = normalizeEmail(String(req.body?.email ?? ''));
      const parish = String(req.body?.parish ?? 'St Andrew').trim().slice(0, 60);
      const notes = String(req.body?.notes ?? '').trim().slice(0, 600);
      const quotationId = req.body?.quotationId ? String(req.body.quotationId).trim().toUpperCase().slice(0, 40) : null;
      const validWindows = buildUpcomingProductionWindows();
      const requestedWindow = String(req.body?.productionWindow ?? validWindows[0]?.windowId ?? '').trim();

      if (clientName.length < 2) {
        res.status(400).json({ error: 'Customer full name is required.' });
        return;
      }
      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'A valid customer email address is required.' });
        return;
      }
      if (!validWindows.some((w) => w.windowId === requestedWindow)) {
        res.status(400).json({ error: 'Please select a valid upcoming mill production window.' });
        return;
      }

      const rawCfg = (req.body?.config ?? {}) as Record<string, unknown>;
      const normalized = normalizeHouseConfigPayload(rawCfg);
      if (!normalized.config) {
        res.status(400).json({ error: normalized.error || 'Invalid house configuration.' });
        return;
      }

      const siteSettings = await getSiteSettings(db);
      const metrics = computeHouseMetrics(normalized.config, {
        piecePrices: siteSettings.piecePrices,
        taxRatePct: siteSettings.taxRatePct,
      });
      const depositPct = siteSettings.paymentMilestones?.[0]?.percentage ?? 10;
      const depositJmd = Math.round((metrics.grandTotalJmd * depositPct) / 100);
      const customer = await getOptionalCustomer(req);
      const modelName = HOUSE_PRESETS[normalized.config.presetId].name;
      const nowIso = new Date().toISOString();
      const resId = makeOpaqueId('RES', 4).toUpperCase();

      const txOutcome = await db.transaction(async (tx) => {
        await acquireAdvisoryLock(tx, RESERVATION_LOCK_KEY);

        // Prevent duplicate active reservation for the same customer, window, and model
        const dup = await tx.get<{ id: string }>(
          `SELECT id FROM reservations
           WHERE LOWER(email) = ? AND production_window = ? AND preset_id = ? AND status != 'Cancelled'`,
          [email, requestedWindow, normalized.config!.presetId],
        );
        if (dup) {
          return { conflict: `An active reservation (${dup.id}) already exists for this model in ${requestedWindow}.` };
        }

        // Enforce authoritative mill window slot capacity
        const booked = await tx.get<{ cnt: number | string }>(
          `SELECT COUNT(*) as cnt FROM reservations WHERE production_window = ? AND status != 'Cancelled'`,
          [requestedWindow],
        );
        if (Number(booked?.cnt ?? 0) >= SLOT_CAPACITY_PER_WINDOW) {
          return { conflict: `Production window ${requestedWindow} is fully allocated. Please select the next available window.` };
        }

        await tx.run(
          `INSERT INTO reservations (
            id, quotation_id, user_id, client_name, email, parish, preset_id, model_name,
            cassette_count, production_window, deposit_pct, deposit_jmd, grand_total_jmd,
            config_json, status, cancellation_policy, notes, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            resId,
            quotationId,
            customer?.id ?? null,
            clientName,
            email,
            parish,
            normalized.config!.presetId,
            modelName,
            metrics.totalCassettes,
            requestedWindow,
            depositPct,
            depositJmd,
            metrics.grandTotalJmd,
            JSON.stringify(normalized.config),
            'Reserved — Deposit Pending',
            CANCELLATION_POLICY_TEXT,
            notes,
            nowIso,
            nowIso,
          ],
        );

        const inserted = await tx.get<Record<string, unknown>>(
          'SELECT * FROM reservations WHERE id = ?',
          [resId],
        );
        return { reservation: inserted ? formatReservationRow(inserted) : null };
      });

      if ('conflict' in txOutcome && txOutcome.conflict) {
        res.status(409).json({ error: txOutcome.conflict });
        return;
      }

      await writeAuditLog(db, {
        actorUserId: customer?.id ?? null,
        actorEmail: email,
        actorRole: customer ? 'customer' : 'public',
        action: 'reservation.created',
        resourceType: 'reservation',
        resourceId: resId,
        detail: {
          productionWindow: requestedWindow,
          presetId: normalized.config.presetId,
          depositJmd,
        },
        clientIp: getClientIp(req),
      });

      const formattedDeposit = `${siteSettings.currencySymbol}${Math.round(depositJmd).toLocaleString('en-US')}`;
      const formattedTotal = `${siteSettings.currencySymbol}${Math.round(metrics.grandTotalJmd).toLocaleString('en-US')}`;
      await Promise.all([
        sendTransactionalEmail(db, {
          to: email,
          subject: `${siteSettings.brandName} · Production Slot Reserved ${resId} (${requestedWindow})`,
          template: 'reservation-confirmation',
          safePreview: `Slot reservation ${resId} for ${requestedWindow} · ${modelName} · Deposit ${formattedDeposit}`,
          textBody:
            `Hello ${clientName},\n\n` +
            `Your Kingston mill production slot reservation ${resId} is logged for ${requestedWindow}.\n` +
            `Model: ${modelName} (${metrics.totalCassettes} cassettes)\n` +
            `Deposit Due (${depositPct}%): ${formattedDeposit} (Total ${formattedTotal})\n` +
            `${quotationId ? `Linked Quotation: ${quotationId}\n` : ''}` +
            `Parish: ${parish}\n\n` +
            `${CANCELLATION_POLICY_TEXT}`,
        }),
        sendTransactionalEmail(db, {
          to: siteSettings.contactEmail,
          subject: `[Mill Schedule] Slot Reservation ${resId} · ${requestedWindow} (${modelName})`,
          template: 'reservation-staff-alert',
          safePreview: `Slot ${resId} booked by ${clientName} (${requestedWindow}) · Deposit ${formattedDeposit}`,
          textBody:
            `Reservation ${resId} booked by ${clientName} (${email}) for ${requestedWindow}.\n` +
            `Model: ${modelName} (${metrics.totalCassettes} cassettes) · Deposit ${formattedDeposit} (${depositPct}%).`,
        }),
      ]).catch((emailErr) => {
        logger.error('reservations.email_dispatch_failed', emailErr);
      });

      res.status(201).json({ reservation: txOutcome.reservation });
    } catch (err) {
      logger.error('reservations.create_failed', err);
      res.status(500).json({ error: 'Unable to record production reservation.' });
    }
  });

  router.get('/api/customer/reservations', requireCustomer, async (req: Request & { authUser?: SafeUser }, res) => {
    try {
      const rows = await db.query<Record<string, unknown>>(
        'SELECT * FROM reservations WHERE user_id = ? OR LOWER(email) = ? ORDER BY created_at DESC',
        [req.authUser!.id, normalizeEmail(req.authUser!.email)],
      );
      res.json({ reservations: rows.map(formatReservationRow) });
    } catch (err) {
      logger.error('reservations.customer_list_failed', err);
      res.status(500).json({ error: 'Unable to load your reservations.' });
    }
  });

  // === 3. CUSTOMER-SAFE MILL QC CHECKPOINTS FOR ORDER TRACKING ===
  router.get('/api/orders/:id/qc', limitLookup, async (req, res) => {
    try {
      const orderId = String(req.params.id ?? '').trim();
      const email = normalizeEmail(String(req.query.email ?? ''));
      if (!orderId || !isValidEmail(email)) {
        res.status(400).json({ error: 'Order reference and matching email are required.' });
        return;
      }
      const order = await db.get<{ id: string }>(
        'SELECT id FROM orders WHERE UPPER(id) = UPPER(?) AND LOWER(email) = ?',
        [orderId, email],
      );
      if (!order) {
        res.status(404).json({ error: 'Order not found for provided reference and email.' });
        return;
      }
      const rows = await db.query<Record<string, unknown>>(
        'SELECT * FROM mill_qc_records WHERE UPPER(order_id) = UPPER(?) ORDER BY inspected_at DESC',
        [order.id],
      );
      res.json({ records: rows.map(formatQcRow) });
    } catch (err) {
      logger.error('qc.customer_list_failed', err);
      res.status(500).json({ error: 'Unable to load order quality-control records.' });
    }
  });

  // === 4. BOUNDED PUBLIC ELEVATION LOOKUP FOR HILLSIDE SITE-FIT SCREENING ===
  router.get('/api/site/elevation', limitElevation, async (req, res) => {
    try {
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < 17.5 ||
        lat > 18.7 ||
        lng < -78.6 ||
        lng > -76.0
      ) {
        res.status(400).json({
          error: 'Coordinates must fall within Jamaica bounds (lat 17.5–18.7, lng -78.6 to -76.0).',
        });
        return;
      }

      // Sample center + ~65 ft north/south offset to estimate terrain delta cleanly via public SRTM DEM
      const dLat = 0.00018;
      const locations = `${lat.toFixed(5)},${lng.toFixed(5)}|${(lat + dLat).toFixed(5)},${lng.toFixed(5)}|${(lat - dLat).toFixed(5)},${lng.toFixed(5)}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      try {
        const upstream = await fetch(
          `https://api.open-elevation.com/api/v1/lookup?locations=${encodeURIComponent(locations)}`,
          { signal: controller.signal, headers: { Accept: 'application/json' } },
        );
        if (!upstream.ok) {
          throw new Error(`Upstream HTTP ${upstream.status}`);
        }
        const json = (await upstream.json()) as {
          results?: { elevation?: number }[];
        };
        const elevationsM = (json.results ?? [])
          .map((r) => Number(r.elevation))
          .filter((n) => Number.isFinite(n));
        if (elevationsM.length === 0) {
          throw new Error('No DEM elevation returned');
        }
        const highFt = Math.round(Math.max(...elevationsM) * 3.28084);
        const lowFt = Math.round(Math.min(...elevationsM) * 3.28084);
        res.json({
          source: 'srtm-dem-30m',
          available: true,
          highElevationFt: highFt,
          lowElevationFt: lowFt,
          elevationRunFt: 130,
          note: 'Sampled from public 30m SRTM Open-Elevation DEM. Always verify with a commissioned topographic land survey before foundation design.',
        });
      } catch {
        res.json({
          source: 'unavailable',
          available: false,
          note: 'Live DEM elevation service unreachable right now. Enter surveyed high/low spot elevations manually to compute exact slope.',
        });
      } finally {
        clearTimeout(timer);
      }
    } catch (err) {
      logger.error('site.elevation_failed', err);
      res.status(500).json({ error: 'Unable to query elevation.' });
    }
  });

  // === 5. STAFF-PROTECTED QUOTATIONS, RESERVATIONS & MILL QC OPERATIONS ===
  router.get('/api/staff/quotations', requireStaff, async (_req, res) => {
    try {
      const rows = await db.query<Record<string, unknown>>(
        'SELECT * FROM quotations ORDER BY created_at DESC LIMIT 100',
      );
      res.json({ quotations: rows.map(formatQuotationRow) });
    } catch (err) {
      logger.error('staff.quotations_list_failed', err);
      res.status(500).json({ error: 'Unable to load quotations.' });
    }
  });

  router.patch('/api/staff/quotations/:id', requireStaff, async (req: Request & { authUser?: SafeUser }, res) => {
    try {
      const id = String(req.params.id ?? '').trim().toUpperCase();
      const existing = await db.get<Record<string, unknown>>(
        'SELECT * FROM quotations WHERE UPPER(id) = ?',
        [id],
      );
      if (!existing) {
        res.status(404).json({ error: 'Quotation not found.' });
        return;
      }

      const allowedStatuses = [
        'Estimated — Pending Review',
        'Under Engineering Review',
        'Approved & Issued',
        'Converted to Reservation',
        'Converted to Order',
        'Expired',
      ];
      const requestedStatus = req.body?.status != null ? String(req.body.status).trim() : null;
      if (requestedStatus !== null && !allowedStatuses.includes(requestedStatus)) {
        res.status(400).json({ error: `Unsupported quotation status "${requestedStatus}".` });
        return;
      }
      const nextStatus = requestedStatus ?? String(existing.status);
      const staffNotes =
        typeof req.body?.staffNotes === 'string'
          ? req.body.staffNotes.trim().slice(0, 1000)
          : String(existing.staff_notes ?? '');
      const nowIso = new Date().toISOString();
      const isApproving = nextStatus === 'Approved & Issued' && !existing.approved_at;

      await db.run(
        `UPDATE quotations
         SET status = ?, staff_notes = ?, approved_by = ?, approved_at = ?, updated_at = ?
         WHERE id = ?`,
        [
          nextStatus,
          staffNotes,
          isApproving ? req.authUser!.email : existing.approved_by ?? null,
          isApproving ? nowIso : existing.approved_at ?? null,
          nowIso,
          String(existing.id),
        ],
      );

      await writeAuditLog(db, {
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'quotation.updated',
        resourceType: 'quotation',
        resourceId: String(existing.id),
        detail: { status: nextStatus },
        clientIp: getClientIp(req),
      });

      const updated = await db.get<Record<string, unknown>>(
        'SELECT * FROM quotations WHERE id = ?',
        [String(existing.id)],
      );
      res.json({ quotation: updated ? formatQuotationRow(updated) : null });
    } catch (err) {
      logger.error('staff.quotation_update_failed', err);
      res.status(500).json({ error: 'Unable to update quotation.' });
    }
  });

  router.get('/api/staff/reservations', requireStaff, async (_req, res) => {
    try {
      const rows = await db.query<Record<string, unknown>>(
        'SELECT * FROM reservations ORDER BY created_at DESC LIMIT 100',
      );
      res.json({ reservations: rows.map(formatReservationRow) });
    } catch (err) {
      logger.error('staff.reservations_list_failed', err);
      res.status(500).json({ error: 'Unable to load reservations.' });
    }
  });

  router.patch('/api/staff/reservations/:id', requireStaff, async (req: Request & { authUser?: SafeUser }, res) => {
    try {
      const id = String(req.params.id ?? '').trim().toUpperCase();
      const existing = await db.get<Record<string, unknown>>(
        'SELECT * FROM reservations WHERE UPPER(id) = ?',
        [id],
      );
      if (!existing) {
        res.status(404).json({ error: 'Reservation not found.' });
        return;
      }

      const statusAliases: Record<string, string> = {
        Confirmed: 'Confirmed — Deposit Received',
        Pending: 'Reserved — Deposit Pending',
      };
      const allowedStatuses = [
        'Reserved — Deposit Pending',
        'Confirmed — Deposit Received',
        'In Mill Production',
        'Cancelled',
      ];
      const rawStatus = String(req.body?.status ?? '').trim();
      const mappedStatus = statusAliases[rawStatus] ?? rawStatus;
      if (!allowedStatuses.includes(mappedStatus)) {
        res.status(400).json({ error: `Unsupported reservation status "${rawStatus}".` });
        return;
      }
      const nextStatus = mappedStatus;
      const nowIso = new Date().toISOString();

      await db.run(
        'UPDATE reservations SET status = ?, updated_at = ? WHERE id = ?',
        [nextStatus, nowIso, String(existing.id)],
      );

      await writeAuditLog(db, {
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'reservation.updated',
        resourceType: 'reservation',
        resourceId: String(existing.id),
        detail: { status: nextStatus },
        clientIp: getClientIp(req),
      });

      const updated = await db.get<Record<string, unknown>>(
        'SELECT * FROM reservations WHERE id = ?',
        [String(existing.id)],
      );
      res.json({ reservation: updated ? formatReservationRow(updated) : null });
    } catch (err) {
      logger.error('staff.reservation_update_failed', err);
      res.status(500).json({ error: 'Unable to update reservation.' });
    }
  });

  router.get('/api/staff/qc-records', requireStaff, async (req, res) => {
    try {
      const orderId = String(req.query.orderId ?? '').trim();
      const rows = orderId
        ? await db.query<Record<string, unknown>>(
            'SELECT * FROM mill_qc_records WHERE UPPER(order_id) = UPPER(?) ORDER BY inspected_at DESC',
            [orderId],
          )
        : await db.query<Record<string, unknown>>(
            'SELECT * FROM mill_qc_records ORDER BY inspected_at DESC LIMIT 100',
          );
      res.json({ records: rows.map(formatQcRow) });
    } catch (err) {
      logger.error('staff.qc_list_failed', err);
      res.status(500).json({ error: 'Unable to load QC inspection records.' });
    }
  });

  router.post('/api/staff/qc-records', requireStaff, async (req: Request & { authUser?: SafeUser }, res) => {
    try {
      const orderId = String(req.body?.orderId ?? '').trim().slice(0, 60);
      const batchId = String(req.body?.batchId ?? '').trim().slice(0, 60);
      const checkpoint = String(req.body?.checkpoint ?? '').trim().slice(0, 120);
      const measuredValue = String(req.body?.measuredValue ?? '').trim().slice(0, 120);
      const statusRaw = String(req.body?.status ?? 'Passed').trim();
      const qcAliases: Record<string, string> = {
        Pass: 'Passed',
        Passed: 'Passed',
        Hold: 'Hold — Rework Required',
        Rework: 'Hold — Rework Required',
        'Hold — Rework Required': 'Hold — Rework Required',
        Pending: 'Pending',
      };
      const status = qcAliases[statusRaw];
      if (!status) {
        res.status(400).json({ error: `Unsupported QC status "${statusRaw}".` });
        return;
      }
      const notes = String(req.body?.notes ?? '').trim().slice(0, 600);

      if (!orderId || checkpoint.length < 3) {
        res.status(400).json({ error: 'Order reference and inspection checkpoint are required.' });
        return;
      }

      const orderExists = await db.get<{ id: string }>(
        'SELECT id FROM orders WHERE UPPER(id) = UPPER(?)',
        [orderId],
      );
      if (!orderExists) {
        res.status(404).json({ error: `Order ${orderId} does not exist.` });
        return;
      }

      const qcId = makeOpaqueId('QC', 4).toUpperCase();
      const nowIso = new Date().toISOString();

      await db.run(
        `INSERT INTO mill_qc_records (
          id, order_id, batch_id, checkpoint, measured_value, status,
          inspector_name, inspector_email, notes, inspected_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          qcId,
          orderExists.id,
          batchId,
          checkpoint,
          measuredValue,
          status,
          req.authUser!.fullName,
          req.authUser!.email,
          notes,
          nowIso,
        ],
      );

      await writeAuditLog(db, {
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'mill_qc.recorded',
        resourceType: 'order',
        resourceId: orderExists.id,
        detail: { qcId, checkpoint, status, measuredValue },
        clientIp: getClientIp(req),
      });

      const created = await db.get<Record<string, unknown>>(
        'SELECT * FROM mill_qc_records WHERE id = ?',
        [qcId],
      );
      res.status(201).json({ record: created ? formatQcRow(created) : null });
    } catch (err) {
      logger.error('staff.qc_create_failed', err);
      res.status(500).json({ error: 'Unable to record QC checkpoint.' });
    }
  });

  return router;
}
