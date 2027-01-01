import crypto from 'node:crypto';
import type { SqlAdapter } from './db.ts';

export interface EmailOutboxRecord {
  id: string;
  recipient: string;
  subject: string;
  template: string;
  status: 'sent' | 'queued-local' | 'failed';
  providerId: string | null;
  preview: string;
  createdAt: string;
}

export interface SiteAttachmentInput {
  fileName: string;
  dataUrl: string;
}

export interface ValidatedSiteAttachment {
  id: string;
  fileName: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  sizeBytes: number;
  dataUrl: string;
}

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_ATTACHMENTS = 3;
const MAX_ATTACHMENT_BYTES = 1_500_000; // 1.5 MB decoded image cap per photo

/**
 * Strictly validates customer-uploaded site photos (JPG/PNG/WebP data URLs only).
 * Rejects SVG/HTML/script schemes and oversized payloads before touching SQL storage.
 */
export function validateSiteAttachments(raw: unknown): {
  valid: ValidatedSiteAttachment[];
  error?: string;
} {
  if (!raw) return { valid: [] };
  if (!Array.isArray(raw)) {
    return { valid: [], error: 'Site photo attachments must be a list.' };
  }
  if (raw.length > MAX_ATTACHMENTS) {
    return { valid: [], error: `Attach up to ${MAX_ATTACHMENTS} site photos maximum.` };
  }

  const valid: ValidatedSiteAttachment[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i] as Partial<SiteAttachmentInput> | null;
    if (!item || typeof item.dataUrl !== 'string') {
      return { valid: [], error: 'One of the attached site photos is malformed.' };
    }

    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
      item.dataUrl.trim(),
    );
    if (!match) {
      return {
        valid: [],
        error: 'Only JPG, PNG, or WebP site photos are accepted.',
      };
    }

    const mimeType = match[1] as 'image/jpeg' | 'image/png' | 'image/webp';
    const base64Body = match[2];
    if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
      return { valid: [], error: 'Unsupported site photo image format.' };
    }

    const sizeBytes = Math.floor((base64Body.length * 3) / 4);
    if (sizeBytes <= 0 || sizeBytes > MAX_ATTACHMENT_BYTES) {
      return {
        valid: [],
        error: 'Each site photo must be under 1.5 MB.',
      };
    }

    const rawName = typeof item.fileName === 'string' ? item.fileName : `site-photo-${i + 1}.jpg`;
    const safeName =
      rawName
        .replace(/[^a-zA-Z0-9._-\s]/g, '')
        .trim()
        .slice(0, 80) || `site-photo-${i + 1}.jpg`;

    valid.push({
      id: `att-${crypto.randomBytes(6).toString('hex')}`,
      fileName: safeName,
      mimeType,
      sizeBytes,
      dataUrl: `data:${mimeType};base64,${base64Body}`,
    });
  }

  return { valid };
}

/**
 * Dispatches transactional email through Resend API when RESEND_API_KEY is configured,
 * and records every dispatch attempt inside SQL `email_outbox` for operational auditability.
 * Never persists raw secrets or password reset tokens in the outbox preview.
 */
export async function sendTransactionalEmail(
  db: SqlAdapter,
  payload: {
    to: string;
    subject: string;
    template:
      | 'order-confirmation'
      | 'staff-alert'
      | 'yard-reply'
      | 'password-reset'
      | 'quotation-confirmation'
      | 'quotation-staff-alert'
      | 'reservation-confirmation'
      | 'reservation-staff-alert';
    textBody: string;
    safePreview: string;
  },
  env: Record<string, string | undefined> = process.env,
): Promise<EmailOutboxRecord> {
  const id = `mail-${crypto.randomBytes(6).toString('hex')}`;
  const createdAt = new Date().toISOString();
  const apiKey = env.RESEND_API_KEY?.trim() || '';
  const fromAddress = env.EMAIL_FROM?.trim() || 'Modular Timber Studio <onboarding@resend.dev>';

  let status: EmailOutboxRecord['status'] = 'queued-local';
  let providerId: string | null = null;

  if (apiKey) {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [payload.to],
          subject: payload.subject,
          text: payload.textBody,
        }),
      });
      if (response.ok) {
        const json = (await response.json().catch(() => ({}))) as { id?: string };
        status = 'sent';
        providerId = typeof json.id === 'string' ? json.id : 'resend-ok';
      } else {
        status = 'failed';
        providerId = `http-${response.status}`;
      }
    } catch {
      status = 'failed';
      providerId = 'network-error';
    }
  }

  await db.run(
    `INSERT INTO email_outbox (id, recipient, subject, template, status, provider_id, preview, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      payload.to.slice(0, 140),
      payload.subject.slice(0, 180),
      payload.template,
      status,
      providerId,
      payload.safePreview.slice(0, 260),
      createdAt,
    ],
  );

  return {
    id,
    recipient: payload.to,
    subject: payload.subject,
    template: payload.template,
    status,
    providerId,
    preview: payload.safePreview,
    createdAt,
  };
}
