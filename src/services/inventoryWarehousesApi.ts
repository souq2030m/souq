import { apiFetch } from '../api/client';

import { autoBilingualPair, type BilingualPair } from '../i18n/autoBilingual';

export type WarehouseStatus = 'active' | 'inactive' | 'archived';

/** Common KSA warehouse labels — EN chrome never shows Arabic for known pairs (and reverse). */
export const WAREHOUSE_NAME_PAIRS: BilingualPair[] = [
  { en: 'First Warehouse', ar: 'المستودع الاول' },
  { en: 'First Warehouse', ar: 'المستودع الأول' },
  { en: 'Second Warehouse', ar: 'المستودع الثاني' },
  { en: 'Third Warehouse', ar: 'المستودع الثالث' },
  { en: 'Main Warehouse', ar: 'المستودع الرئيسي' },
  { en: 'Branch Warehouse', ar: 'مستودع الفرع' },
  { en: 'Returns Warehouse', ar: 'مستودع المرتجعات' },
  { en: 'Fulfillment Warehouse', ar: 'مستودع تنفيذ الطلبات' },
];

/**
 * Locale-aware warehouse label. Prefer name / name_ar by UI locale;
 * known glossary pairs flip Arabic↔English so EN chrome never mixes Arabic labels.
 */
export function warehouseDisplayName(
  row: Pick<WarehouseRow, 'name' | 'name_ar' | 'code'> | null | undefined,
  isAr: boolean,
  fallback?: string | null,
): string {
  const en = String(row?.name || '').trim();
  const ar = String(row?.name_ar || '').trim();
  const code = String(row?.code || '').trim();
  const seed = (isAr ? ar || en : en || ar || fallback || '').trim();
  const fb = String(fallback || '').trim();

  if (seed) {
    const pair = autoBilingualPair(seed, WAREHOUSE_NAME_PAIRS);
    if (isAr) {
      const out = (pair.ar || ar || en || fb).trim();
      if (out) return out;
    } else {
      // EN: glossary hit → English; else Latin name; never prefer Arabic sibling
      if (pair.en && pair.en !== pair.ar) return pair.en;
      if (en && /[A-Za-z0-9]/.test(en)) return en;
      if (pair.en && /[A-Za-z0-9]/.test(pair.en)) return pair.en;
      if (code) return code;
      // Merchant typed Arabic-only with no glossary — show as typed (content exception)
      if (en) return en;
      if (ar) return ar;
      if (fb) {
        const fbPair = autoBilingualPair(fb, WAREHOUSE_NAME_PAIRS);
        if (fbPair.en && fbPair.en !== fbPair.ar) return fbPair.en;
        return fb;
      }
      return '—';
    }
  }

  if (isAr) return ar || en || code || fb || '—';
  if (en && /[A-Za-z0-9]/.test(en)) return en;
  if (code) return code;
  if (fb) {
    const fbPair = autoBilingualPair(fb, WAREHOUSE_NAME_PAIRS);
    if (fbPair.en && fbPair.en !== fbPair.ar) return fbPair.en;
    return fb;
  }
  return en || ar || '—';
}

export function resolveWarehouseDisplayName(
  warehouses: Array<Pick<WarehouseRow, 'id' | 'name' | 'name_ar' | 'code'>>,
  id: string | null | undefined,
  isAr: boolean,
  fallbackName?: string | null,
): string {
  const hit = id ? warehouses.find((w) => w.id === id) : undefined;
  return warehouseDisplayName(hit, isAr, fallbackName);
}

/** Chrome actor labels (requested_by / performed_by) — locale isolated. */
export function inventoryActorLabel(raw: string | null | undefined, isAr: boolean): string {
  const key = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  if (!key) return '—';
  const map: Record<string, [string, string]> = {
    merchant: ['التاجر', 'Merchant'],
    store: ['المتجر', 'Store'],
    admin: ['المسؤول', 'Admin'],
    system: ['النظام', 'System'],
    staff: ['الموظف', 'Staff'],
    customer: ['العميل', 'Customer'],
  };
  const pair = map[key];
  if (pair) return isAr ? pair[0] : pair[1];
  return String(raw).trim();
}

export type WarehouseRow = {
  id: string;
  store_id: string;
  name: string;
  name_ar?: string | null;
  code?: string | null;
  warehouse_type?: string | null;
  country?: string | null;
  city?: string | null;
  address?: string | null;
  postal_code?: string | null;
  contact_name?: string | null;
  phone?: string | null;
  email?: string | null;
  manager_name?: string | null;
  storage_capacity?: number;
  notes?: string | null;
  status: WarehouseStatus | string;
  products_count?: number;
  stock_quantity?: number;
  created_at?: string | null;
  updated_at?: string | null;
};

export type WarehouseListMeta = {
  total: number;
  active: number;
  total_stored_products: number;
  total_storage_capacity: number;
};

export type WarehouseListResponse = {
  data: WarehouseRow[];
  store_id: string;
  meta?: WarehouseListMeta;
};

export type WarehouseWritePayload = {
  name: string;
  name_ar?: string;
  code?: string;
  warehouse_type?: string;
  country?: string;
  city?: string;
  address?: string;
  postal_code?: string;
  contact_name?: string;
  phone?: string;
  email?: string;
  manager_name?: string;
  storage_capacity?: number;
  notes?: string;
  status?: WarehouseStatus | string;
};

function qs(params: Record<string, string | undefined>): string {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v != null && v !== '') sp.set(k, v);
  });
  const s = sp.toString();
  return s ? `?${s}` : '';
}

export async function listWarehousesApi(
  storeId: string,
  filters?: { search?: string; status?: string; city?: string; warehouse_type?: string },
): Promise<WarehouseListResponse> {
  return apiFetch<WarehouseListResponse>(
    `/warehouses${qs({
      store_id: storeId,
      search: filters?.search,
      status: filters?.status,
      city: filters?.city,
      warehouse_type: filters?.warehouse_type,
    })}`,
    { storeId, portal: 'store' },
  );
}

export async function getWarehouseApi(storeId: string, id: string): Promise<{ data: WarehouseRow; store_id: string }> {
  return apiFetch(`/warehouses/${encodeURIComponent(id)}${qs({ store_id: storeId })}`, {
    storeId,
    portal: 'store',
  });
}

export async function createWarehouseApi(
  storeId: string,
  body: WarehouseWritePayload,
): Promise<{ data: WarehouseRow; store_id: string }> {
  return apiFetch('/warehouses', {
    method: 'POST',
    storeId,
    portal: 'store',
    body: { ...body, store_id: storeId },
  });
}

export async function updateWarehouseApi(
  storeId: string,
  id: string,
  body: Partial<WarehouseWritePayload> & { action?: string },
): Promise<{ data: WarehouseRow; store_id: string }> {
  return apiFetch(`/warehouses/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    storeId,
    portal: 'store',
    body: { ...body, store_id: storeId },
  });
}

export async function archiveWarehouseApi(storeId: string, id: string): Promise<{ ok: boolean }> {
  return apiFetch(`/warehouses/${encodeURIComponent(id)}${qs({ store_id: storeId })}`, {
    method: 'DELETE',
    storeId,
    portal: 'store',
  });
}

export type StockMovementType =
  | 'addition'
  | 'deduction'
  | 'transfer'
  | 'adjustment'
  | 'stocktaking'
  | 'reserved'
  | 'fulfilled'
  | 'return'
  | string;

export type StockMovementRow = {
  id: string;
  store_id: string;
  product_id?: string | null;
  product_name?: string | null;
  product_sku?: string | null;
  movement_type: StockMovementType;
  quantity_changed: number;
  quantity_before: number;
  quantity_after: number;
  warehouse_id?: string | null;
  warehouse_name?: string | null;
  reference?: string | null;
  performed_by?: string | null;
  notes?: string | null;
  created_at?: string | null;
};

export type StockMovementMeta = {
  total: number;
  additions: number;
  deductions: number;
  adjustments: number;
  transfers: number;
};

export async function listStockMovementsApi(
  storeId: string,
  filters?: {
    search?: string;
    movement_type?: string;
    warehouse_id?: string;
    from?: string;
    to?: string;
    performed_by?: string;
  },
): Promise<{ data: StockMovementRow[]; store_id: string; meta?: StockMovementMeta }> {
  return apiFetch(
    `/stock-movements${qs({
      store_id: storeId,
      search: filters?.search,
      movement_type: filters?.movement_type,
      warehouse_id: filters?.warehouse_id,
      from: filters?.from,
      to: filters?.to,
      performed_by: filters?.performed_by,
    })}`,
    { storeId, portal: 'store' },
  );
}

export async function createStockMovementApi(
  storeId: string,
  body: {
    product_id?: string;
    product_name?: string;
    product_sku?: string;
    movement_type?: StockMovementType;
    quantity_changed?: number;
    quantity_before: number;
    quantity_after: number;
    warehouse_id?: string;
    warehouse_name?: string;
    reference?: string;
    performed_by?: string;
    notes?: string;
  },
): Promise<{ data: StockMovementRow; store_id: string }> {
  return apiFetch('/stock-movements', {
    method: 'POST',
    storeId,
    portal: 'store',
    body: { ...body, store_id: storeId },
  });
}

/** C6 — Stock transfers (warehouse A → B) */
export type StockTransferStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'in_transit'
  | 'completed'
  | 'cancelled'
  | string;

export type StockTransferProductLine = {
  product_id?: string;
  product_name?: string;
  product_sku?: string;
  available_qty?: number;
  quantity: number;
};

export type StockTransferRow = {
  id: string;
  store_id: string;
  source_warehouse_id: string;
  source_warehouse_name?: string | null;
  dest_warehouse_id: string;
  dest_warehouse_name?: string | null;
  products: StockTransferProductLine[];
  products_count: number;
  total_quantity: number;
  requested_by?: string | null;
  status: StockTransferStatus;
  notes?: string | null;
  expected_arrival?: string | null;
  transfer_date?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

export type StockTransferMeta = {
  total: number;
  pending_approval: number;
  in_progress: number;
  completed: number;
};

export async function listStockTransfersApi(
  storeId: string,
  filters?: {
    status?: string;
    source_warehouse_id?: string;
    dest_warehouse_id?: string;
    from?: string;
    to?: string;
  },
): Promise<{ data: StockTransferRow[]; store_id: string; meta?: StockTransferMeta }> {
  return apiFetch(
    `/stock-transfers${qs({
      store_id: storeId,
      status: filters?.status,
      source_warehouse_id: filters?.source_warehouse_id,
      dest_warehouse_id: filters?.dest_warehouse_id,
      from: filters?.from,
      to: filters?.to,
    })}`,
    { storeId, portal: 'store' },
  );
}

export async function createStockTransferApi(
  storeId: string,
  body: {
    source_warehouse_id: string;
    source_warehouse_name?: string;
    dest_warehouse_id: string;
    dest_warehouse_name?: string;
    products: StockTransferProductLine[];
    requested_by?: string;
    status?: StockTransferStatus;
    submit?: boolean;
    notes?: string;
    expected_arrival?: string;
    transfer_date?: string;
  },
): Promise<{ data: StockTransferRow; store_id: string }> {
  return apiFetch('/stock-transfers', {
    method: 'POST',
    storeId,
    portal: 'store',
    body: { ...body, store_id: storeId },
  });
}

export async function updateStockTransferApi(
  storeId: string,
  id: string,
  body: Partial<{
    status: StockTransferStatus;
    action: string;
    notes: string;
    expected_arrival: string;
    products: StockTransferProductLine[];
    source_warehouse_id: string;
    source_warehouse_name: string;
    dest_warehouse_id: string;
    dest_warehouse_name: string;
    submit: boolean;
  }>,
): Promise<{ data: StockTransferRow; store_id: string }> {
  return apiFetch(`/stock-transfers/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    storeId,
    portal: 'store',
    body: { ...body, store_id: storeId },
  });
}

/** C7 — Inventory adjustments & stocktaking */
export type InventoryAdjustmentType =
  | 'increase'
  | 'decrease'
  | 'damaged'
  | 'missing'
  | 'expired'
  | 'correction'
  | 'manual'
  | 'stocktaking'
  | string;

export type InventoryAdjustmentStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'completed'
  | string;

export type InventoryAdjustmentRow = {
  id: string;
  store_id: string;
  product_id?: string | null;
  product_name?: string | null;
  product_sku?: string | null;
  warehouse_id?: string | null;
  warehouse_name?: string | null;
  previous_qty: number;
  adjustment_amount: number;
  new_qty: number;
  adjustment_type: InventoryAdjustmentType;
  reason?: string | null;
  notes?: string | null;
  document_url?: string | null;
  performed_by?: string | null;
  status: InventoryAdjustmentStatus;
  created_at?: string | null;
  updated_at?: string | null;
};

export type InventoryAdjustmentMeta = {
  total: number;
  pending_approval: number;
  increases: number;
  decreases: number;
};

export async function listInventoryAdjustmentsApi(
  storeId: string,
  filters?: {
    search?: string;
    status?: string;
    adjustment_type?: string;
    warehouse_id?: string;
  },
): Promise<{ data: InventoryAdjustmentRow[]; store_id: string; meta?: InventoryAdjustmentMeta }> {
  return apiFetch(
    `/inventory-adjustments${qs({
      store_id: storeId,
      search: filters?.search,
      status: filters?.status,
      adjustment_type: filters?.adjustment_type,
      warehouse_id: filters?.warehouse_id,
    })}`,
    { storeId, portal: 'store' },
  );
}

export async function createInventoryAdjustmentApi(
  storeId: string,
  body: {
    product_id?: string;
    product_name?: string;
    product_sku?: string;
    warehouse_id?: string;
    warehouse_name?: string;
    previous_qty: number;
    adjustment_amount?: number;
    new_qty?: number;
    adjustment_type?: InventoryAdjustmentType;
    reason?: string;
    notes?: string;
    document_url?: string;
    performed_by?: string;
    status?: InventoryAdjustmentStatus;
    submit?: boolean;
  },
): Promise<{ data: InventoryAdjustmentRow; store_id: string }> {
  return apiFetch('/inventory-adjustments', {
    method: 'POST',
    storeId,
    portal: 'store',
    body: { ...body, store_id: storeId },
  });
}

export async function updateInventoryAdjustmentApi(
  storeId: string,
  id: string,
  body: Partial<{
    status: InventoryAdjustmentStatus;
    action: string;
    reason: string;
    notes: string;
    previous_qty: number;
    adjustment_amount: number;
    new_qty: number;
  }>,
): Promise<{ data: InventoryAdjustmentRow; store_id: string }> {
  return apiFetch(`/inventory-adjustments/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    storeId,
    portal: 'store',
    body: { ...body, store_id: storeId },
  });
}

/** C8 — Inventory & warehouse settings (per store_id) */
export type InventorySettings = {
  enable_inventory_tracking: boolean;
  enable_multi_warehouse: boolean;
  default_warehouse_id: string;
  allow_negative_stock: boolean;
  auto_deduct_on_order_confirm: boolean;
  restore_stock_on_cancel: boolean;
  enable_stock_reservation: boolean;
  reserve_during_checkout: boolean;
  reservation_duration_minutes: number;
  release_reserved_on_cancel: boolean;
  auto_release_expired_reservations: boolean;
  enable_low_stock_alerts: boolean;
  default_min_stock_level: number;
  enable_out_of_stock_alerts: boolean;
  email_notifications: boolean;
  dashboard_notifications: boolean;
  notification_recipients: string;
  enable_transfers_between_warehouses: boolean;
  require_approval_for_transfers: boolean;
  enable_warehouse_manager_assignment: boolean;
  enable_storage_capacity_tracking: boolean;
  default_warehouse_for_products: string;
  allow_manual_adjustments: boolean;
  require_adjustment_reason: boolean;
  require_approval_for_adjustments: boolean;
  record_movement_history: boolean;
  enable_barcode_scanning: boolean;
  enable_bulk_quantity_updates: boolean;
  show_stock_to_customers: boolean;
  display_low_stock_notifications: boolean;
  hide_out_of_stock_products: boolean;
  allow_preorders_oos: boolean;
  enable_notify_when_available: boolean;
};

export async function getInventorySettingsApi(
  storeId: string,
): Promise<{ data: InventorySettings; store_id: string; updated_at?: string | null; defaults?: InventorySettings }> {
  return apiFetch(`/inventory-settings${qs({ store_id: storeId })}`, {
    storeId,
    portal: 'store',
  });
}

export async function saveInventorySettingsApi(
  storeId: string,
  settings: Partial<InventorySettings>,
  opts?: { restore_defaults?: boolean },
): Promise<{ data: InventorySettings; store_id: string; updated_at?: string }> {
  return apiFetch('/inventory-settings', {
    method: 'PUT',
    storeId,
    portal: 'store',
    body: { ...settings, store_id: storeId, restore_defaults: opts?.restore_defaults || undefined },
  });
}
