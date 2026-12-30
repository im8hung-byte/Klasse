import { CoordinatorMessage, FactoryStoreState, RequisitionOrder } from './factoryState';
import { SiteSettings } from './siteSettings';

export type StaffRole = 'admin' | 'staff';

export interface StaffUser {
  id: number;
  email: string;
  fullName: string;
  role: StaffRole;
  title: string;
  createdAt: string;
}

export interface AuthStatusResponse {
  hasAdmin: boolean;
  envAdminConfigured: boolean;
  user: StaffUser | null;
}

export interface SiteConfigResponse {
  settings: SiteSettings;
  needsFirstRunSetup: boolean;
  envAdminConfigured: boolean;
}

export interface FactoryApiPayload extends FactoryStoreState {
  staffUsers: StaffUser[];
}

export interface CustomerOrderLookupResponse {
  order: RequisitionOrder;
  batch: {
    id: string;
    bay: string;
    status: string;
    progressPct: number;
    carrier: string;
  } | null;
  messages: (CoordinatorMessage & { orderId: string })[];
}

async function parseJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

function authHeaders(token: string | null): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export const api = {
  async getConfig(): Promise<SiteConfigResponse> {
    const res = await fetch('/api/config');
    return parseJson<SiteConfigResponse>(res);
  },

  async updateSiteSettings(
    token: string,
    settings: Partial<SiteSettings>,
  ): Promise<{ settings: SiteSettings }> {
    const res = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: authHeaders(token),
      body: JSON.stringify({ settings }),
    });
    return parseJson<{ settings: SiteSettings }>(res);
  },

  async getAuthStatus(token: string | null): Promise<AuthStatusResponse> {
    const res = await fetch('/api/auth/status', {
      headers: authHeaders(token),
    });
    return parseJson<AuthStatusResponse>(res);
  },

  async setupAdmin(payload: {
    fullName: string;
    email: string;
    password: string;
    settings?: Partial<SiteSettings>;
    clearSampleData?: boolean;
  }): Promise<{ token: string; user: StaffUser; settings: SiteSettings }> {
    const res = await fetch('/api/auth/setup-admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return parseJson<{ token: string; user: StaffUser; settings: SiteSettings }>(res);
  },

  async login(payload: {
    email: string;
    password: string;
  }): Promise<{ token: string; user: StaffUser }> {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return parseJson<{ token: string; user: StaffUser }>(res);
  },

  async logout(token: string | null): Promise<void> {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: authHeaders(token),
    });
  },

  async submitOrder(payload: {
    clientName: string;
    email: string;
    parish: string;
    mode: 'house' | 'cassettes';
    summaryTitle: string;
    cassetteCount: number;
    totalJmd: number;
    notes: string;
  }): Promise<{ orderId: string; batchId: string }> {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return parseJson<{ orderId: string; batchId: string }>(res);
  },

  async lookupOrder(orderId: string, email: string): Promise<CustomerOrderLookupResponse> {
    const res = await fetch('/api/orders/lookup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId, email }),
    });
    return parseJson<CustomerOrderLookupResponse>(res);
  },

  async sendOrderMessage(
    orderId: string,
    body: string,
    options: { token?: string | null; email?: string },
  ): Promise<CoordinatorMessage & { orderId: string }> {
    const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/messages`, {
      method: 'POST',
      headers: authHeaders(options.token ?? null),
      body: JSON.stringify({ body, email: options.email }),
    });
    return parseJson<CoordinatorMessage & { orderId: string }>(res);
  },

  // Staff & Admin protected endpoints
  async getFactoryState(token: string): Promise<FactoryApiPayload> {
    const res = await fetch('/api/staff/factory', {
      headers: authHeaders(token),
    });
    return parseJson<FactoryApiPayload>(res);
  },

  async toggleCnc(token: string): Promise<FactoryApiPayload> {
    const res = await fetch('/api/staff/cnc/toggle', {
      method: 'POST',
      headers: authHeaders(token),
    });
    return parseJson<FactoryApiPayload>(res);
  },

  async createBatch(
    token: string,
    payload: { title: string; clientName: string; parish: string; cassetteCount: number },
  ): Promise<FactoryApiPayload> {
    const res = await fetch('/api/staff/batches', {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify(payload),
    });
    return parseJson<FactoryApiPayload>(res);
  },

  async advanceBatch(token: string, batchId: string): Promise<FactoryApiPayload> {
    const res = await fetch(`/api/staff/batches/${encodeURIComponent(batchId)}/advance`, {
      method: 'POST',
      headers: authHeaders(token),
    });
    return parseJson<FactoryApiPayload>(res);
  },

  async dispatchBatch(token: string, batchId: string): Promise<FactoryApiPayload> {
    const res = await fetch(`/api/staff/batches/${encodeURIComponent(batchId)}/dispatch`, {
      method: 'POST',
      headers: authHeaders(token),
    });
    return parseJson<FactoryApiPayload>(res);
  },

  async restockInventory(token: string, itemId: string, amount = 250): Promise<FactoryApiPayload> {
    const res = await fetch(`/api/staff/inventory/${encodeURIComponent(itemId)}/restock`, {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify({ amount }),
    });
    return parseJson<FactoryApiPayload>(res);
  },

  async updateOrder(
    token: string,
    orderId: string,
    patch: { status?: string; stage?: string; invoicePaidCount?: number; assemblyPct?: number },
  ): Promise<FactoryApiPayload> {
    const res = await fetch(`/api/staff/orders/${encodeURIComponent(orderId)}`, {
      method: 'PATCH',
      headers: authHeaders(token),
      body: JSON.stringify(patch),
    });
    return parseJson<FactoryApiPayload>(res);
  },

  async syncFactory(token: string): Promise<FactoryApiPayload> {
    const res = await fetch('/api/staff/sync', {
      method: 'POST',
      headers: authHeaders(token),
    });
    return parseJson<FactoryApiPayload>(res);
  },

  async createStaffMember(
    token: string,
    payload: { fullName: string; email: string; password: string; title: string; role: StaffRole },
  ): Promise<FactoryApiPayload> {
    const res = await fetch('/api/admin/staff', {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify(payload),
    });
    return parseJson<FactoryApiPayload>(res);
  },

  async deleteStaffMember(token: string, staffId: number): Promise<FactoryApiPayload> {
    const res = await fetch(`/api/admin/staff/${staffId}`, {
      method: 'DELETE',
      headers: authHeaders(token),
    });
    return parseJson<FactoryApiPayload>(res);
  },
};
