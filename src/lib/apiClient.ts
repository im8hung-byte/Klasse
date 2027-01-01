import { ConfigState, PresetId } from './cassetteMath';
import { CurrencyCode, FxRatesSnapshot } from './currency';
import { CoordinatorMessage, FactoryStoreState, RequisitionOrder } from './factoryState';
import { JamaicaMaterialItem } from './jamaicaMarketPricing';
import { SiteSettings } from './siteSettings';

export type { CurrencyCode, FxRatesSnapshot };

export type StaffRole = 'admin' | 'staff' | 'setup';
export type UserRole = StaffRole | 'customer';

export interface StaffUser {
  id: number;
  email: string;
  fullName: string;
  role: StaffRole;
  title: string;
  createdAt: string;
}

export interface CustomerUser {
  id: number;
  email: string;
  fullName: string;
  role: UserRole;
  title: string;
  createdAt: string;
}

export interface SavedProjectMetrics {
  baysX?: number;
  baysZ?: number;
  footprintWidthFt?: number;
  footprintDepthFt?: number;
  totalCassettes?: number;
  lowerWallCount?: number;
  upperWallCount?: number;
  roofCount?: number;
  grandTotalJmd?: number;
  allowRotation?: boolean;
}

export interface SavedProject {
  id: string;
  userId: number;
  name: string;
  presetId: PresetId;
  specSystem: 'locked-timber' | 'jackshill-live';
  config: ConfigState;
  metrics: SavedProjectMetrics;
  status: string;
  notes: string;
  shareToken: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface QuotationRecord {
  id: string;
  userId: number | null;
  clientName: string;
  email: string;
  parish: string;
  presetId: string;
  modelName: string;
  cassetteCount: number;
  config: ConfigState | null;
  bom: { label: string; quantity: number; unitPriceJmd: number; subtotalJmd: number; category: string }[];
  milestones: { id: string; label: string; percentage: number; amountJmd: number; amountDisplay: number }[];
  currencyCode: string;
  subtotalJmd: number;
  customizationJmd: number;
  allowancesJmd: number;
  taxJmd: number;
  grandTotalJmd: number;
  status: string;
  validUntil: string;
  termsText: string;
  notes: string;
  staffNotes: string;
  approvedBy: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProductionSlotAvailability {
  windowId: string;
  label: string;
  totalCapacity: number;
  bookedCount: number;
  remainingSlots: number;
  eligible: boolean;
}

export interface ReservationRecord {
  id: string;
  quotationId: string | null;
  userId: number | null;
  clientName: string;
  email: string;
  parish: string;
  presetId: string;
  modelName: string;
  cassetteCount: number;
  productionWindow: string;
  depositPct: number;
  depositJmd: number;
  grandTotalJmd: number;
  config: ConfigState | null;
  status: string;
  cancellationPolicy: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface MillQcRecord {
  id: string;
  orderId: string;
  batchId: string;
  checkpoint: string;
  measuredValue: string;
  status: string;
  inspectorName: string;
  inspectedAt: string;
  notes: string;
}

export interface CustomerOrderSummary {
  id: string;
  createdAt: string;
  clientName: string;
  email: string;
  parish: string;
  siteAddress: string;
  mode: string;
  summaryTitle: string;
  cassetteCount: number;
  totalJmd: number;
  stage: string;
  assemblyPct: number;
  status: string;
  batchBay: string | null;
  batchStatus: string | null;
  batchProgressPct: number | null;
  messageCount: number;
}

export interface AuditLogEntry {
  id: number;
  actorUserId: number | null;
  actorEmail: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  detailJson: string;
  ipHash: string;
  createdAt: string;
}

export interface SystemHealthDetails {
  ok: boolean;
  status: string;
  dialect: 'sqlite' | 'postgres';
  dbPingMs: number;
  uptimeSec: number;
  nodeVersion: string;
  memoryMb: {
    rss: number;
    heapUsed: number;
    heapTotal: number;
  };
  emailProviderConfigured: boolean;
  counts: {
    users: number;
    projects: number;
    orders: number;
    batches: number;
    materials: number;
    auditLogs: number;
    activeSessions: number;
    quotations?: number;
    reservations?: number;
    qcRecords?: number;
  };
  timestamp: string;
}

export interface DatabaseBackupSnapshot {
  schemaVersion: number;
  exportedAt: string;
  dialect: 'sqlite' | 'postgres';
  tables: Record<string, Record<string, unknown>[]>;
  rowCounts: Record<string, number>;
  checksumSha256: string;
}

export interface AuthStatusResponse {
  hasAdmin: boolean;
  envAdminConfigured: boolean;
  oneTimeSetupAvailable: boolean;
  setupLoginEmail: string;
  devSetupCode?: string | null;
  requiresSetup: boolean;
  user: StaffUser | null;
}

export interface SiteConfigResponse {
  settings: SiteSettings;
  needsFirstRunSetup: boolean;
  oneTimeSetupAvailable: boolean;
  setupLoginEmail: string;
  devSetupCode?: string | null;
  envAdminConfigured: boolean;
}

export interface OrderAttachment {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
}

export interface EmailOutboxEntry {
  id: string;
  recipient: string;
  subject: string;
  template: string;
  status: 'sent' | 'queued-local' | 'failed';
  providerId: string | null;
  preview: string;
  createdAt: string;
}

export interface FactoryApiPayload extends FactoryStoreState {
  staffUsers: StaffUser[];
  jamaicaMaterials?: JamaicaMaterialItem[];
  emailProviderConfigured?: boolean;
  emailOutbox?: EmailOutboxEntry[];
  orders: (RequisitionOrder & { attachments?: OrderAttachment[] })[];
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
  attachments?: OrderAttachment[];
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
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'fetch',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

function apiFetch(url: string, init: RequestInit = {}): Promise<Response> {
  return fetch(url, {
    credentials: 'same-origin',
    ...init,
  });
}

export const api = {
  async getConfig(): Promise<SiteConfigResponse> {
    const res = await apiFetch('/api/config');
    return parseJson<SiteConfigResponse>(res);
  },

  async getFxRates(forceRefresh = false): Promise<FxRatesSnapshot> {
    const qs = forceRefresh ? '?refresh=1' : '';
    const res = await apiFetch(`/api/fx-rates${qs}`);
    return parseJson<FxRatesSnapshot>(res);
  },

  async updateSiteSettings(
    token: string | null,
    settings: Partial<SiteSettings>,
  ): Promise<{ settings: SiteSettings }> {
    const res = await apiFetch('/api/admin/settings', {
      method: 'PUT',
      headers: authHeaders(token),
      body: JSON.stringify({ settings }),
    });
    return parseJson<{ settings: SiteSettings }>(res);
  },

  async getAuthStatus(token: string | null): Promise<AuthStatusResponse> {
    const res = await apiFetch('/api/auth/status', {
      headers: authHeaders(token),
    });
    return parseJson<AuthStatusResponse>(res);
  },

  async completeSetup(
    setupToken: string | null,
    payload: {
      fullName: string;
      email: string;
      password: string;
      settings?: Partial<SiteSettings>;
      clearSampleData?: boolean;
    },
  ): Promise<{ token: string; user: StaffUser; settings: SiteSettings }> {
    const res = await apiFetch('/api/auth/complete-setup', {
      method: 'POST',
      headers: authHeaders(setupToken),
      body: JSON.stringify(payload),
    });
    return parseJson<{ token: string; user: StaffUser; settings: SiteSettings }>(res);
  },

  async login(payload: {
    email: string;
    password: string;
  }): Promise<{ token: string; user: StaffUser; requiresSetup?: boolean }> {
    const res = await apiFetch('/api/auth/login', {
      method: 'POST',
      headers: authHeaders(null),
      body: JSON.stringify(payload),
    });
    return parseJson<{ token: string; user: StaffUser; requiresSetup?: boolean }>(res);
  },

  async forgotPassword(email: string): Promise<{ ok: boolean; message: string; devResetCode?: string }> {
    const res = await apiFetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: authHeaders(null),
      body: JSON.stringify({ email }),
    });
    return parseJson<{ ok: boolean; message: string; devResetCode?: string }>(res);
  },

  async resetPassword(payload: {
    email: string;
    code: string;
    newPassword: string;
  }): Promise<{ ok: boolean; message: string }> {
    const res = await apiFetch('/api/auth/reset-password', {
      method: 'POST',
      headers: authHeaders(null),
      body: JSON.stringify(payload),
    });
    return parseJson<{ ok: boolean; message: string }>(res);
  },

  async logout(token: string | null): Promise<void> {
    await apiFetch('/api/auth/logout', {
      method: 'POST',
      headers: authHeaders(token),
    });
  },

  // ==================== CUSTOMER ACCOUNTS & SAVED PROJECTS ====================

  async customerRegister(payload: {
    fullName: string;
    email: string;
    password: string;
  }): Promise<{ token: string; user: CustomerUser }> {
    const res = await apiFetch('/api/customer/register', {
      method: 'POST',
      headers: authHeaders(null),
      body: JSON.stringify(payload),
    });
    return parseJson<{ token: string; user: CustomerUser }>(res);
  },

  async customerLogin(payload: {
    email: string;
    password: string;
  }): Promise<{ token: string; user: CustomerUser }> {
    const res = await apiFetch('/api/customer/login', {
      method: 'POST',
      headers: authHeaders(null),
      body: JSON.stringify(payload),
    });
    return parseJson<{ token: string; user: CustomerUser }>(res);
  },

  async customerMe(token: string | null): Promise<{ user: CustomerUser | null }> {
    const res = await apiFetch('/api/customer/me', {
      headers: authHeaders(token),
    });
    return parseJson<{ user: CustomerUser | null }>(res);
  },

  async customerLogout(token: string | null): Promise<void> {
    await apiFetch('/api/customer/logout', {
      method: 'POST',
      headers: authHeaders(token),
    });
  },

  async listProjects(token: string | null): Promise<{ projects: SavedProject[] }> {
    const res = await apiFetch('/api/projects', {
      headers: authHeaders(token),
    });
    return parseJson<{ projects: SavedProject[] }>(res);
  },

  async createProject(
    token: string | null,
    payload: { name: string; config: ConfigState; notes?: string; status?: string },
  ): Promise<{ project: SavedProject }> {
    const res = await apiFetch('/api/projects', {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify(payload),
    });
    return parseJson<{ project: SavedProject }>(res);
  },

  async updateProject(
    token: string | null,
    projectId: string,
    payload: { name?: string; config?: ConfigState; notes?: string; status?: string },
  ): Promise<{ project: SavedProject }> {
    const res = await apiFetch(`/api/projects/${encodeURIComponent(projectId)}`, {
      method: 'PUT',
      headers: authHeaders(token),
      body: JSON.stringify(payload),
    });
    return parseJson<{ project: SavedProject }>(res);
  },

  async duplicateProject(
    token: string | null,
    projectId: string,
  ): Promise<{ project: SavedProject }> {
    const res = await apiFetch(`/api/projects/${encodeURIComponent(projectId)}/duplicate`, {
      method: 'POST',
      headers: authHeaders(token),
    });
    return parseJson<{ project: SavedProject }>(res);
  },

  async deleteProject(token: string | null, projectId: string): Promise<{ ok: boolean; id: string }> {
    const res = await apiFetch(`/api/projects/${encodeURIComponent(projectId)}`, {
      method: 'DELETE',
      headers: authHeaders(token),
    });
    return parseJson<{ ok: boolean; id: string }>(res);
  },

  async getSharedProject(shareToken: string): Promise<{
    project: {
      id: string;
      name: string;
      presetId: PresetId;
      specSystem: 'locked-timber' | 'jackshill-live';
      config: ConfigState;
      metrics: SavedProjectMetrics;
      version: number;
      updatedAt: string;
    };
  }> {
    const res = await apiFetch(`/api/projects/shared/${encodeURIComponent(shareToken)}`);
    return parseJson(res);
  },

  async listCustomerOrders(token: string | null): Promise<{ orders: CustomerOrderSummary[] }> {
    const res = await apiFetch('/api/customer/orders', {
      headers: authHeaders(token),
    });
    return parseJson<{ orders: CustomerOrderSummary[] }>(res);
  },

  // ==================== ORDERS & MESSAGING ====================

  async submitOrder(payload: {
    clientName: string;
    email: string;
    parish: string;
    siteLocationDetail?: string;
    mode: 'house' | 'cassettes';
    summaryTitle: string;
    cassetteCount: number;
    totalJmd: number;
    notes: string;
    config?: Record<string, unknown>;
    cassetteQuantities?: Record<string, number>;
    siteAttachments?: { fileName: string; dataUrl: string }[];
  }): Promise<{ orderId: string; batchId: string; attachmentsSaved?: number; cassetteCount?: number; totalJmd?: number }> {
    const res = await apiFetch('/api/orders', {
      method: 'POST',
      headers: authHeaders(null),
      body: JSON.stringify(payload),
    });
    return parseJson<{ orderId: string; batchId: string; attachmentsSaved?: number; cassetteCount?: number; totalJmd?: number }>(res);
  },

  async lookupOrder(orderId: string, email: string): Promise<CustomerOrderLookupResponse> {
    const res = await apiFetch('/api/orders/lookup', {
      method: 'POST',
      headers: authHeaders(null),
      body: JSON.stringify({ orderId, email }),
    });
    return parseJson<CustomerOrderLookupResponse>(res);
  },

  async sendOrderMessage(
    orderId: string,
    body: string,
    options: { token?: string | null; email?: string },
  ): Promise<CoordinatorMessage & { orderId: string }> {
    const res = await apiFetch(`/api/orders/${encodeURIComponent(orderId)}/messages`, {
      method: 'POST',
      headers: authHeaders(options.token ?? null),
      body: JSON.stringify({ body, email: options.email }),
    });
    return parseJson<CoordinatorMessage & { orderId: string }>(res);
  },

  // ==================== STAFF & ADMIN PROTECTED ENDPOINTS ====================

  async getFactoryState(token: string | null): Promise<FactoryApiPayload> {
    const res = await apiFetch('/api/staff/factory', {
      headers: authHeaders(token),
    });
    return parseJson<FactoryApiPayload>(res);
  },

  async toggleCnc(token: string | null): Promise<FactoryApiPayload> {
    const res = await apiFetch('/api/staff/cnc/toggle', {
      method: 'POST',
      headers: authHeaders(token),
    });
    return parseJson<FactoryApiPayload>(res);
  },

  async createBatch(
    token: string | null,
    payload: { title: string; clientName: string; parish: string; cassetteCount: number },
  ): Promise<FactoryApiPayload> {
    const res = await apiFetch('/api/staff/batches', {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify(payload),
    });
    return parseJson<FactoryApiPayload>(res);
  },

  async advanceBatch(token: string | null, batchId: string): Promise<FactoryApiPayload> {
    const res = await apiFetch(`/api/staff/batches/${encodeURIComponent(batchId)}/advance`, {
      method: 'POST',
      headers: authHeaders(token),
    });
    return parseJson<FactoryApiPayload>(res);
  },

  async dispatchBatch(token: string | null, batchId: string): Promise<FactoryApiPayload> {
    const res = await apiFetch(`/api/staff/batches/${encodeURIComponent(batchId)}/dispatch`, {
      method: 'POST',
      headers: authHeaders(token),
    });
    return parseJson<FactoryApiPayload>(res);
  },

  async restockInventory(token: string | null, itemId: string, amount = 250): Promise<FactoryApiPayload> {
    const res = await apiFetch(`/api/staff/inventory/${encodeURIComponent(itemId)}/restock`, {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify({ amount }),
    });
    return parseJson<FactoryApiPayload>(res);
  },

  async updateOrder(
    token: string | null,
    orderId: string,
    patch: { status?: string; stage?: string; invoicePaidCount?: number; assemblyPct?: number },
  ): Promise<FactoryApiPayload> {
    const res = await apiFetch(`/api/staff/orders/${encodeURIComponent(orderId)}`, {
      method: 'PATCH',
      headers: authHeaders(token),
      body: JSON.stringify(patch),
    });
    return parseJson<FactoryApiPayload>(res);
  },

  async syncFactory(token: string | null): Promise<FactoryApiPayload> {
    const res = await apiFetch('/api/staff/sync', {
      method: 'POST',
      headers: authHeaders(token),
    });
    return parseJson<FactoryApiPayload>(res);
  },

  async createStaffMember(
    token: string | null,
    payload: { fullName: string; email: string; password: string; title: string; role: StaffRole },
  ): Promise<FactoryApiPayload> {
    const res = await apiFetch('/api/admin/staff', {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify(payload),
    });
    return parseJson<FactoryApiPayload>(res);
  },

  async deleteStaffMember(token: string | null, staffId: number): Promise<FactoryApiPayload> {
    const res = await apiFetch(`/api/admin/staff/${staffId}`, {
      method: 'DELETE',
      headers: authHeaders(token),
    });
    return parseJson<FactoryApiPayload>(res);
  },

  async createMaterialCost(
    token: string | null,
    payload: Omit<JamaicaMaterialItem, 'id' | 'updatedAt'>,
  ): Promise<FactoryApiPayload> {
    const res = await apiFetch('/api/admin/materials', {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify(payload),
    });
    return parseJson<FactoryApiPayload>(res);
  },

  async updateMaterialCost(
    token: string | null,
    materialId: string,
    patch: Partial<Omit<JamaicaMaterialItem, 'id' | 'sku' | 'updatedAt'>>,
  ): Promise<FactoryApiPayload> {
    const res = await apiFetch(`/api/admin/materials/${encodeURIComponent(materialId)}`, {
      method: 'PATCH',
      headers: authHeaders(token),
      body: JSON.stringify(patch),
    });
    return parseJson<FactoryApiPayload>(res);
  },

  async deleteMaterialCost(token: string | null, materialId: string): Promise<FactoryApiPayload> {
    const res = await apiFetch(`/api/admin/materials/${encodeURIComponent(materialId)}`, {
      method: 'DELETE',
      headers: authHeaders(token),
    });
    return parseJson<FactoryApiPayload>(res);
  },

  async resetMaterialCosts(token: string | null): Promise<FactoryApiPayload> {
    const res = await apiFetch('/api/admin/materials/reset', {
      method: 'POST',
      headers: authHeaders(token),
    });
    return parseJson<FactoryApiPayload>(res);
  },

  // ==================== ADMIN HEALTH, AUDIT LOGS & BACKUP/RESTORE ====================

  async getAuditLogs(token: string | null, limit = 100): Promise<{ logs: AuditLogEntry[] }> {
    const res = await apiFetch(`/api/admin/audit-logs?limit=${limit}`, {
      headers: authHeaders(token),
    });
    return parseJson<{ logs: AuditLogEntry[] }>(res);
  },

  async getSystemHealth(token: string | null): Promise<SystemHealthDetails> {
    const res = await apiFetch('/api/admin/health-details', {
      headers: authHeaders(token),
    });
    return parseJson<SystemHealthDetails>(res);
  },

  async downloadBackup(token: string | null): Promise<DatabaseBackupSnapshot> {
    const res = await apiFetch('/api/admin/backup', {
      headers: authHeaders(token),
    });
    return parseJson<DatabaseBackupSnapshot>(res);
  },

  async restoreBackup(
    token: string | null,
    backup: DatabaseBackupSnapshot,
  ): Promise<{ ok: boolean; restoredCounts: Record<string, number>; factory: FactoryApiPayload }> {
    const res = await apiFetch('/api/admin/restore', {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify({ backup }),
    });
    return parseJson<{ ok: boolean; restoredCounts: Record<string, number>; factory: FactoryApiPayload }>(res);
  },

  // ==================== QUOTATIONS, RESERVATIONS, QC & ELEVATION ====================

  async createQuotation(payload: {
    clientName: string;
    email: string;
    parish: string;
    currencyCode: string;
    config: ConfigState;
    notes?: string;
  }): Promise<{ quotation: QuotationRecord }> {
    const res = await apiFetch('/api/quotations', {
      method: 'POST',
      headers: authHeaders(null),
      body: JSON.stringify(payload),
    });
    return parseJson<{ quotation: QuotationRecord }>(res);
  },

  async lookupQuotation(id: string, email: string): Promise<{ quotation: QuotationRecord }> {
    const q = new URLSearchParams({ id: id.trim(), email: email.trim() });
    const res = await apiFetch(`/api/quotations/lookup?${q.toString()}`);
    return parseJson<{ quotation: QuotationRecord }>(res);
  },

  async listCustomerQuotations(token: string | null): Promise<{ quotations: QuotationRecord[] }> {
    const res = await apiFetch('/api/customer/quotations', {
      headers: authHeaders(token),
    });
    return parseJson<{ quotations: QuotationRecord[] }>(res);
  },

  async getReservationAvailability(): Promise<{
    slots: ProductionSlotAvailability[];
    cancellationPolicy: string;
    depositPct: number;
  }> {
    const res = await apiFetch('/api/reservations/availability');
    return parseJson<{
      slots: ProductionSlotAvailability[];
      cancellationPolicy: string;
      depositPct: number;
    }>(res);
  },

  async createReservation(payload: {
    clientName: string;
    email: string;
    parish: string;
    productionWindow: string;
    quotationId?: string | null;
    config: ConfigState;
    notes?: string;
  }): Promise<{ reservation: ReservationRecord }> {
    const res = await apiFetch('/api/reservations', {
      method: 'POST',
      headers: authHeaders(null),
      body: JSON.stringify(payload),
    });
    return parseJson<{ reservation: ReservationRecord }>(res);
  },

  async listCustomerReservations(token: string | null): Promise<{ reservations: ReservationRecord[] }> {
    const res = await apiFetch('/api/customer/reservations', {
      headers: authHeaders(token),
    });
    return parseJson<{ reservations: ReservationRecord[] }>(res);
  },

  async getOrderQcRecords(orderId: string, email: string): Promise<{ records: MillQcRecord[] }> {
    const q = new URLSearchParams({ email: email.trim() });
    const res = await apiFetch(`/api/orders/${encodeURIComponent(orderId)}/qc?${q.toString()}`);
    return parseJson<{ records: MillQcRecord[] }>(res);
  },

  async lookupSiteElevation(lat: number, lng: number): Promise<{
    source: string;
    available: boolean;
    highElevationFt?: number;
    lowElevationFt?: number;
    elevationRunFt?: number;
    note: string;
  }> {
    const q = new URLSearchParams({ lat: String(lat), lng: String(lng) });
    const res = await apiFetch(`/api/site/elevation?${q.toString()}`);
    return parseJson<{
      source: string;
      available: boolean;
      highElevationFt?: number;
      lowElevationFt?: number;
      elevationRunFt?: number;
      note: string;
    }>(res);
  },

  async listStaffQuotations(token: string | null): Promise<{ quotations: QuotationRecord[] }> {
    const res = await apiFetch('/api/staff/quotations', {
      headers: authHeaders(token),
    });
    return parseJson<{ quotations: QuotationRecord[] }>(res);
  },

  async updateStaffQuotation(
    token: string | null,
    id: string,
    payload: { status?: string; staffNotes?: string },
  ): Promise<{ quotation: QuotationRecord }> {
    const res = await apiFetch(`/api/staff/quotations/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: authHeaders(token),
      body: JSON.stringify(payload),
    });
    return parseJson<{ quotation: QuotationRecord }>(res);
  },

  async listStaffReservations(token: string | null): Promise<{ reservations: ReservationRecord[] }> {
    const res = await apiFetch('/api/staff/reservations', {
      headers: authHeaders(token),
    });
    return parseJson<{ reservations: ReservationRecord[] }>(res);
  },

  async updateStaffReservation(
    token: string | null,
    id: string,
    payload: { status: string },
  ): Promise<{ reservation: ReservationRecord }> {
    const res = await apiFetch(`/api/staff/reservations/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: authHeaders(token),
      body: JSON.stringify(payload),
    });
    return parseJson<{ reservation: ReservationRecord }>(res);
  },

  async listStaffQcRecords(token: string | null, orderId?: string): Promise<{ records: MillQcRecord[] }> {
    const suffix = orderId ? `?orderId=${encodeURIComponent(orderId)}` : '';
    const res = await apiFetch(`/api/staff/qc-records${suffix}`, {
      headers: authHeaders(token),
    });
    return parseJson<{ records: MillQcRecord[] }>(res);
  },

  async createStaffQcRecord(
    token: string | null,
    payload: {
      orderId: string;
      batchId?: string;
      checkpoint: string;
      measuredValue?: string;
      status: string;
      notes?: string;
    },
  ): Promise<{ record: MillQcRecord }> {
    const res = await apiFetch('/api/staff/qc-records', {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify(payload),
    });
    return parseJson<{ record: MillQcRecord }>(res);
  },
};
