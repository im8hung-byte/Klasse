import crypto from 'node:crypto';
import { Router, Request, Response, NextFunction } from 'express';
import type { SqlAdapter } from '../db.ts';
import { getSiteSettings, writeAuditLog } from '../db.ts';
import type { SafeUser } from '../auth.ts';
import {
  computeHouseMetrics,
  ConfigState,
  createInitialConfig,
  HOUSE_PRESETS,
  PresetId,
} from '../../src/lib/cassetteMath.ts';
import { logger } from '../logger.ts';

export interface ProjectsRouterDeps {
  db: SqlAdapter;
  requireCustomer: (req: Request & { authUser?: SafeUser }, res: Response, next: NextFunction) => void;
  normalizeHouseConfigPayload: (raw: Record<string, unknown>) => { config?: ConfigState; error?: string };
  makeOpaqueId: (prefix: string, byteLen?: number) => string;
  getClientIp: (req: Request) => string;
}

function formatProjectRow(row: Record<string, unknown>) {
  let config: ConfigState | null = null;
  let metrics: Record<string, unknown> = {};
  try {
    config = JSON.parse(String(row.config_json)) as ConfigState;
  } catch {
    config = createInitialConfig('base');
  }
  try {
    metrics = JSON.parse(String(row.metrics_json)) as Record<string, unknown>;
  } catch {
    metrics = {};
  }
  return {
    id: String(row.id),
    userId: Number(row.user_id),
    name: String(row.name),
    presetId: String(row.preset_id) as PresetId,
    specSystem: String(row.spec_system) as 'locked-timber' | 'jackshill-live',
    config,
    metrics,
    status: String(row.status),
    notes: String(row.notes ?? ''),
    shareToken: String(row.share_token),
    version: Number(row.version ?? 1),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function createProjectsRouter(deps: ProjectsRouterDeps): Router {
  const { db, requireCustomer, normalizeHouseConfigPayload, makeOpaqueId, getClientIp } = deps;
  const router = Router();

  router.get('/api/projects', requireCustomer, async (req: Request & { authUser?: SafeUser }, res) => {
    try {
      const rows = await db.query<Record<string, unknown>>(
        'SELECT * FROM customer_projects WHERE user_id = ? ORDER BY updated_at DESC, created_at DESC',
        [req.authUser!.id],
      );
      res.json({ projects: rows.map(formatProjectRow) });
    } catch (err) {
      logger.error('projects.list_failed', err);
      res.status(500).json({ error: 'Unable to load saved projects.' });
    }
  });

  router.post('/api/projects', requireCustomer, async (req: Request & { authUser?: SafeUser }, res) => {
    try {
      const name = String(req.body?.name ?? '').trim().slice(0, 120);
      const notes = String(req.body?.notes ?? '').trim().slice(0, 600);
      const statusRaw = String(req.body?.status ?? 'Draft').trim();
      const status = ['Draft', 'Ready for Quote', 'Submitted', 'Archived'].includes(statusRaw)
        ? statusRaw
        : 'Draft';

      if (name.length < 2) {
        res.status(400).json({ error: 'Project name must be at least 2 characters.' });
        return;
      }
      if (!req.body?.config || typeof req.body.config !== 'object') {
        res.status(400).json({ error: 'Project house configuration is required.' });
        return;
      }

      const norm = normalizeHouseConfigPayload(req.body.config as Record<string, unknown>);
      if (norm.error || !norm.config) {
        res.status(400).json({ error: norm.error || 'Invalid configuration.' });
        return;
      }

      const siteCfg = await getSiteSettings(db);
      const metrics = computeHouseMetrics(norm.config, siteCfg);
      const id = makeOpaqueId('PRJ', 4);
      const shareToken = crypto.randomBytes(16).toString('hex');
      const nowIso = new Date().toISOString();

      await db.run(
        `INSERT INTO customer_projects (
          id, user_id, name, preset_id, spec_system, config_json, metrics_json,
          status, notes, share_token, version, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
        [
          id,
          req.authUser!.id,
          name,
          norm.config.presetId,
          norm.config.specSystem,
          JSON.stringify(norm.config),
          JSON.stringify({
            baysX: metrics.baysX,
            baysZ: metrics.baysZ,
            footprintWidthFt: metrics.frontSpanFt,
            footprintDepthFt: metrics.depthSpanFt,
            totalCassettes: metrics.totalCassettes,
            lowerWallCount: metrics.wallBayCount,
            upperWallCount: metrics.upperCassetteCount,
            roofCount: metrics.roofCassetteCount,
            grandTotalJmd: Math.round(metrics.grandTotalJmd),
            allowRotation: HOUSE_PRESETS[norm.config.presetId].allowRotation,
          }),
          status,
          notes,
          shareToken,
          nowIso,
          nowIso,
        ],
      );

      await writeAuditLog(db, {
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'project.create',
        resourceType: 'customer_project',
        resourceId: id,
        detail: { name, presetId: norm.config.presetId, totalCassettes: metrics.totalCassettes },
        clientIp: getClientIp(req),
      });

      const created = await db.get<Record<string, unknown>>(
        'SELECT * FROM customer_projects WHERE id = ? AND user_id = ?',
        [id, req.authUser!.id],
      );
      res.status(201).json({ project: created ? formatProjectRow(created) : null });
    } catch (err) {
      logger.error('projects.create_failed', err);
      res.status(500).json({ error: 'Unable to save project right now.' });
    }
  });

  router.get('/api/projects/shared/:token', async (req, res) => {
    try {
      const shareToken = String(req.params.token ?? '').trim();
      if (!/^[a-f0-9]{24,64}$/i.test(shareToken)) {
        res.status(404).json({ error: 'Shared project not found.' });
        return;
      }
      const row = await db.get<Record<string, unknown>>(
        'SELECT * FROM customer_projects WHERE share_token = ?',
        [shareToken],
      );
      if (!row) {
        res.status(404).json({ error: 'Shared project not found.' });
        return;
      }
      const formatted = formatProjectRow(row);
      res.json({
        project: {
          id: formatted.id,
          name: formatted.name,
          presetId: formatted.presetId,
          specSystem: formatted.specSystem,
          config: formatted.config,
          metrics: formatted.metrics,
          version: formatted.version,
          updatedAt: formatted.updatedAt,
        },
      });
    } catch (err) {
      logger.error('projects.shared_failed', err);
      res.status(500).json({ error: 'Unable to load shared project.' });
    }
  });

  router.get('/api/projects/:id', requireCustomer, async (req: Request & { authUser?: SafeUser }, res) => {
    try {
      const projectId = String(req.params.id ?? '').trim();
      const row = await db.get<Record<string, unknown>>(
        'SELECT * FROM customer_projects WHERE id = ? AND user_id = ?',
        [projectId, req.authUser!.id],
      );
      if (!row) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      res.json({ project: formatProjectRow(row) });
    } catch (err) {
      logger.error('projects.get_failed', err);
      res.status(500).json({ error: 'Unable to load project.' });
    }
  });

  router.put('/api/projects/:id', requireCustomer, async (req: Request & { authUser?: SafeUser }, res) => {
    try {
      const projectId = String(req.params.id ?? '').trim();
      const existing = await db.get<Record<string, unknown>>(
        'SELECT * FROM customer_projects WHERE id = ? AND user_id = ?',
        [projectId, req.authUser!.id],
      );
      if (!existing) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }

      const nextName =
        typeof req.body?.name === 'string' && req.body.name.trim().length >= 2
          ? req.body.name.trim().slice(0, 120)
          : String(existing.name);
      const nextNotes =
        typeof req.body?.notes === 'string'
          ? req.body.notes.trim().slice(0, 600)
          : String(existing.notes ?? '');
      const statusRaw = String(req.body?.status ?? existing.status).trim();
      const nextStatus = ['Draft', 'Ready for Quote', 'Submitted', 'Archived'].includes(statusRaw)
        ? statusRaw
        : String(existing.status);

      let nextConfig: ConfigState;
      if (req.body?.config && typeof req.body.config === 'object') {
        const norm = normalizeHouseConfigPayload(req.body.config as Record<string, unknown>);
        if (norm.error || !norm.config) {
          res.status(400).json({ error: norm.error || 'Invalid configuration.' });
          return;
        }
        nextConfig = norm.config;
      } else {
        nextConfig = JSON.parse(String(existing.config_json)) as ConfigState;
      }

      const siteCfg = await getSiteSettings(db);
      const metrics = computeHouseMetrics(nextConfig, siteCfg);
      const nextVersion = Number(existing.version ?? 1) + 1;
      const nowIso = new Date().toISOString();

      await db.run(
        `UPDATE customer_projects
         SET name = ?, preset_id = ?, spec_system = ?, config_json = ?, metrics_json = ?,
             status = ?, notes = ?, version = ?, updated_at = ?
         WHERE id = ? AND user_id = ?`,
        [
          nextName,
          nextConfig.presetId,
          nextConfig.specSystem,
          JSON.stringify(nextConfig),
          JSON.stringify({
            baysX: metrics.baysX,
            baysZ: metrics.baysZ,
            footprintWidthFt: metrics.frontSpanFt,
            footprintDepthFt: metrics.depthSpanFt,
            totalCassettes: metrics.totalCassettes,
            lowerWallCount: metrics.wallBayCount,
            upperWallCount: metrics.upperCassetteCount,
            roofCount: metrics.roofCassetteCount,
            grandTotalJmd: Math.round(metrics.grandTotalJmd),
            allowRotation: HOUSE_PRESETS[nextConfig.presetId].allowRotation,
          }),
          nextStatus,
          nextNotes,
          nextVersion,
          nowIso,
          projectId,
          req.authUser!.id,
        ],
      );

      await writeAuditLog(db, {
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'project.update',
        resourceType: 'customer_project',
        resourceId: projectId,
        detail: { name: nextName, version: nextVersion },
        clientIp: getClientIp(req),
      });

      const updated = await db.get<Record<string, unknown>>(
        'SELECT * FROM customer_projects WHERE id = ? AND user_id = ?',
        [projectId, req.authUser!.id],
      );
      res.json({ project: updated ? formatProjectRow(updated) : null });
    } catch (err) {
      logger.error('projects.update_failed', err);
      res.status(500).json({ error: 'Unable to update project.' });
    }
  });

  router.post('/api/projects/:id/duplicate', requireCustomer, async (req: Request & { authUser?: SafeUser }, res) => {
    try {
      const projectId = String(req.params.id ?? '').trim();
      const existing = await db.get<Record<string, unknown>>(
        'SELECT * FROM customer_projects WHERE id = ? AND user_id = ?',
        [projectId, req.authUser!.id],
      );
      if (!existing) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }

      const newId = makeOpaqueId('PRJ', 4);
      const newShareToken = crypto.randomBytes(16).toString('hex');
      const nowIso = new Date().toISOString();
      const copyName = `${String(existing.name).slice(0, 110)} (Copy)`;

      await db.run(
        `INSERT INTO customer_projects (
          id, user_id, name, preset_id, spec_system, config_json, metrics_json,
          status, notes, share_token, version, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Draft', ?, ?, 1, ?, ?)`,
        [
          newId,
          req.authUser!.id,
          copyName,
          String(existing.preset_id),
          String(existing.spec_system),
          String(existing.config_json),
          String(existing.metrics_json),
          String(existing.notes ?? ''),
          newShareToken,
          nowIso,
          nowIso,
        ],
      );

      await writeAuditLog(db, {
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'project.duplicate',
        resourceType: 'customer_project',
        resourceId: newId,
        detail: { sourceId: projectId },
        clientIp: getClientIp(req),
      });

      const created = await db.get<Record<string, unknown>>(
        'SELECT * FROM customer_projects WHERE id = ? AND user_id = ?',
        [newId, req.authUser!.id],
      );
      res.status(201).json({ project: created ? formatProjectRow(created) : null });
    } catch (err) {
      logger.error('projects.duplicate_failed', err);
      res.status(500).json({ error: 'Unable to duplicate project.' });
    }
  });

  router.delete('/api/projects/:id', requireCustomer, async (req: Request & { authUser?: SafeUser }, res) => {
    try {
      const projectId = String(req.params.id ?? '').trim();
      const result = await db.run(
        'DELETE FROM customer_projects WHERE id = ? AND user_id = ?',
        [projectId, req.authUser!.id],
      );
      if (result.changes === 0) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      await writeAuditLog(db, {
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'project.delete',
        resourceType: 'customer_project',
        resourceId: projectId,
        clientIp: getClientIp(req),
      });
      res.json({ ok: true, id: projectId });
    } catch (err) {
      logger.error('projects.delete_failed', err);
      res.status(500).json({ error: 'Unable to delete project.' });
    }
  });

  return router;
}
