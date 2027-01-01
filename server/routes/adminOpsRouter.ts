import { Router, Request, Response, NextFunction } from 'express';
import type { DatabaseBackupPayload, SqlAdapter } from '../db.ts';
import {
  exportDatabaseBackup,
  restoreDatabaseBackup,
  writeAuditLog,
} from '../db.ts';
import type { SafeUser } from '../auth.ts';
import { logger } from '../logger.ts';

export interface AdminOpsRouterDeps {
  db: SqlAdapter;
  requireAdmin: (req: Request & { authUser?: SafeUser }, res: Response, next: NextFunction) => void;
  buildFactoryStatePayload: () => Promise<unknown>;
  getClientIp: (req: Request) => string;
}

export function createAdminOpsRouter(deps: AdminOpsRouterDeps): Router {
  const { db, requireAdmin, buildFactoryStatePayload, getClientIp } = deps;
  const router = Router();

  router.get('/api/admin/audit-logs', requireAdmin, async (req, res) => {
    try {
      const limit = Math.max(10, Math.min(200, Number(req.query.limit ?? 100) || 100));
      const rows = await db.query<Record<string, unknown>>(
        'SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?',
        [limit],
      );
      res.json({
        logs: rows.map((r) => ({
          id: Number(r.id),
          actorUserId: r.actor_user_id != null ? Number(r.actor_user_id) : null,
          actorEmail: String(r.actor_email),
          actorRole: String(r.actor_role),
          action: String(r.action),
          resourceType: String(r.resource_type),
          resourceId: String(r.resource_id ?? ''),
          detailJson: String(r.detail_json ?? '{}'),
          ipHash: String(r.ip_hash ?? ''),
          createdAt: String(r.created_at),
        })),
      });
    } catch (err) {
      logger.error('admin.audit_logs_failed', err);
      res.status(500).json({ error: 'Unable to load audit logs.' });
    }
  });

  router.get('/api/admin/health-details', requireAdmin, async (_req, res) => {
    try {
      const pingStart = Date.now();
      await db.get('SELECT 1 as ok');
      const dbPingMs = Date.now() - pingStart;
      const [
        usersRow,
        projectsRow,
        ordersRow,
        batchesRow,
        materialsRow,
        auditRow,
        sessionsRow,
        quotationsRow,
        reservationsRow,
        qcRow,
      ] = await Promise.all([
        db.get<{ cnt: number | string }>('SELECT COUNT(*) as cnt FROM users'),
        db.get<{ cnt: number | string }>('SELECT COUNT(*) as cnt FROM customer_projects'),
        db.get<{ cnt: number | string }>('SELECT COUNT(*) as cnt FROM orders'),
        db.get<{ cnt: number | string }>('SELECT COUNT(*) as cnt FROM factory_batches'),
        db.get<{ cnt: number | string }>('SELECT COUNT(*) as cnt FROM jamaica_material_costs'),
        db.get<{ cnt: number | string }>('SELECT COUNT(*) as cnt FROM audit_logs'),
        db.get<{ cnt: number | string }>('SELECT COUNT(*) as cnt FROM sessions'),
        db.get<{ cnt: number | string }>('SELECT COUNT(*) as cnt FROM quotations'),
        db.get<{ cnt: number | string }>('SELECT COUNT(*) as cnt FROM reservations'),
        db.get<{ cnt: number | string }>('SELECT COUNT(*) as cnt FROM mill_qc_records'),
      ]);
      const mem = process.memoryUsage();
      res.json({
        ok: true,
        status: 'ready',
        dialect: db.dialect,
        dbPingMs,
        uptimeSec: Math.round(process.uptime()),
        nodeVersion: process.version,
        memoryMb: {
          rss: Math.round(mem.rss / 1024 / 1024),
          heapUsed: Math.round(mem.heapUsed / 1024 / 1024),
          heapTotal: Math.round(mem.heapTotal / 1024 / 1024),
        },
        emailProviderConfigured: Boolean(process.env.RESEND_API_KEY?.trim()),
        counts: {
          users: Number(usersRow?.cnt ?? 0),
          projects: Number(projectsRow?.cnt ?? 0),
          orders: Number(ordersRow?.cnt ?? 0),
          batches: Number(batchesRow?.cnt ?? 0),
          materials: Number(materialsRow?.cnt ?? 0),
          auditLogs: Number(auditRow?.cnt ?? 0),
          activeSessions: Number(sessionsRow?.cnt ?? 0),
          quotations: Number(quotationsRow?.cnt ?? 0),
          reservations: Number(reservationsRow?.cnt ?? 0),
          qcRecords: Number(qcRow?.cnt ?? 0),
        },
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      logger.error('admin.health_details_failed', err);
      res.status(503).json({ ok: false, status: 'degraded', error: 'Database diagnostic check failed.' });
    }
  });

  router.get('/api/admin/backup', requireAdmin, async (req: Request & { authUser?: SafeUser }, res) => {
    try {
      const backup = await exportDatabaseBackup(db);
      await writeAuditLog(db, {
        actorUserId: req.authUser?.id,
        actorEmail: req.authUser?.email ?? 'admin',
        actorRole: req.authUser?.role ?? 'admin',
        action: 'system.backup_export',
        resourceType: 'database',
        detail: { rowCounts: backup.rowCounts, checksum: backup.checksumSha256.slice(0, 12) },
        clientIp: getClientIp(req),
      });
      res.json(backup);
    } catch (err) {
      logger.error('admin.backup_export_failed', err);
      res.status(500).json({ error: 'Unable to generate database backup snapshot.' });
    }
  });

  router.post('/api/admin/restore', requireAdmin, async (req: Request & { authUser?: SafeUser }, res) => {
    try {
      const payload = (req.body?.backup ?? req.body) as DatabaseBackupPayload;
      const result = await restoreDatabaseBackup(db, payload);
      await writeAuditLog(db, {
        actorUserId: req.authUser?.id,
        actorEmail: req.authUser?.email ?? 'admin',
        actorRole: req.authUser?.role ?? 'admin',
        action: 'system.backup_restore',
        resourceType: 'database',
        detail: {
          restoredCounts: result.restoredCounts,
          checksum: String(payload?.checksumSha256 ?? '').slice(0, 12),
        },
        clientIp: getClientIp(req),
      });
      res.json({
        ok: true,
        restoredCounts: result.restoredCounts,
        factory: await buildFactoryStatePayload(),
      });
    } catch (err) {
      logger.warn('admin.backup_restore_rejected', {
        reason: err instanceof Error ? err.message : 'Invalid payload',
      });
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to restore database backup.',
      });
    }
  });

  router.get('/api/health', async (_req, res) => {
    try {
      const pingStart = Date.now();
      await db.get('SELECT 1 as ok');
      const mem = process.memoryUsage();
      res.json({
        ok: true,
        status: 'ready',
        dbConnected: true,
        dialect: db.dialect,
        dbPingMs: Date.now() - pingStart,
        uptimeSec: Math.round(process.uptime()),
        memoryMb: Math.round(mem.rss / 1024 / 1024),
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      logger.error('health.ping_failed', err);
      res.status(503).json({
        ok: false,
        status: 'degraded',
        dbConnected: false,
        uptimeSec: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      });
    }
  });

  return router;
}
