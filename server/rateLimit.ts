import crypto from 'node:crypto';
import type { SqlAdapter } from './db.ts';

export interface RateLimitCheckResult {
  allowed: boolean;
  count: number;
  retryAfterSec: number;
}

/**
 * Hashes client identifiers with SHA-256 so raw IP addresses are never persisted
 * in the shared rate_limits table.
 */
export function hashRateLimitKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey).digest('hex');
}

/**
 * Atomic fixed-window rate limit check backed by SQLite or PostgreSQL.
 * Safe across multi-process deployments and restarts.
 */
export async function checkDbRateLimit(
  db: SqlAdapter,
  options: {
    bucket: string;
    clientKey: string;
    maxRequests: number;
    windowMs: number;
    nowMs?: number;
  },
): Promise<RateLimitCheckResult> {
  const nowMs = options.nowMs ?? Date.now();
  const windowMs = Math.max(1000, options.windowMs);
  const windowStart = Math.floor(nowMs / windowMs) * windowMs;
  const keyHash = hashRateLimitKey(`${options.bucket}:${options.clientKey}`);

  const row = await db.get<{ count: number | string }>(
    `INSERT INTO rate_limits (key_hash, bucket, window_start, count)
     VALUES (?, ?, ?, 1)
     ON CONFLICT(key_hash, bucket, window_start)
     DO UPDATE SET count = rate_limits.count + 1
     RETURNING count`,
    [keyHash, options.bucket, windowStart],
  );

  const count = Number(row?.count ?? 1);
  const windowEndMs = windowStart + windowMs;
  const retryAfterSec = Math.max(1, Math.ceil((windowEndMs - nowMs) / 1000));

  // Opportunistic pruning of stale buckets older than 2 windows
  if (Math.random() < 0.02) {
    await db
      .run('DELETE FROM rate_limits WHERE bucket = ? AND window_start < ?', [
        options.bucket,
        windowStart - windowMs,
      ])
      .catch(() => undefined);
  }

  return {
    allowed: count <= options.maxRequests,
    count,
    retryAfterSec,
  };
}
