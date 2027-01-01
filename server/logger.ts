import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export type LogLevel = 'info' | 'warn' | 'error';

export interface StructuredLogEntry {
  timestamp: string;
  level: LogLevel;
  service: string;
  event: string;
  requestId?: string;
  method?: string;
  path?: string;
  statusCode?: number;
  durationMs?: number;
  meta?: Record<string, unknown>;
}

const SERVICE_NAME = 'modular-cassette-studio';

function emit(level: LogLevel, event: string, fields: Omit<StructuredLogEntry, 'timestamp' | 'level' | 'service' | 'event'> = {}): void {
  if (process.env.NODE_ENV === 'test') return;
  const entry: StructuredLogEntry = {
    timestamp: new Date().toISOString(),
    level,
    service: SERVICE_NAME,
    event,
    ...fields,
  };
  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info(event: string, meta?: Record<string, unknown>) {
    emit('info', event, meta ? { meta } : {});
  },
  warn(event: string, meta?: Record<string, unknown>) {
    emit('warn', event, meta ? { meta } : {});
  },
  error(event: string, err?: unknown, meta?: Record<string, unknown>) {
    const errorDetail =
      err instanceof Error
        ? { name: err.name, message: err.message }
        : err !== undefined
          ? { message: String(err) }
          : undefined;
    emit('error', event, {
      meta: {
        ...(meta ?? {}),
        ...(errorDetail ? { error: errorDetail } : {}),
      },
    });
  },
};

export function requestTelemetryMiddleware(req: Request, res: Response, next: NextFunction): void {
  const incomingId = req.headers['x-request-id'];
  const requestId =
    typeof incomingId === 'string' && /^[a-zA-Z0-9_-]{8,64}$/.test(incomingId)
      ? incomingId
      : crypto.randomBytes(8).toString('hex');

  res.setHeader('X-Request-Id', requestId);

  if (!req.path.startsWith('/api/')) {
    next();
    return;
  }

  const startedAt = Date.now();
  res.on('finish', () => {
    const durationMs = Date.now() - startedAt;
    const statusCode = res.statusCode;
    const level: LogLevel = statusCode >= 500 ? 'error' : statusCode >= 400 ? 'warn' : 'info';
    emit(level, 'http.api_request', {
      requestId,
      method: req.method,
      path: req.path,
      statusCode,
      durationMs,
    });
  });

  next();
}
