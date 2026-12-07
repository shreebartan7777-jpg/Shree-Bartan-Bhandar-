import type {
  Customer,
  CustomerLoginPayload,
  CustomerSessionActivityPayload,
  Folder,
  LedgerWindowMeta,
  Product,
  ShopProfile,
  Transaction,
} from '../types/database';
import {apiFetch} from './apiClient';
import {normalizePhone10} from './utils';

// All database traffic — both public catalog (/api/shop/*) and private customer
// ledger (/api/customer/*) — flows exclusively through the Express server.
// Zero Supabase URLs or API keys are exposed in browser code.

export async function fetchShopProfile(): Promise<ShopProfile | null> {
  const res = await apiFetch('/api/shop/profile', {
    method: 'GET',
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Shop profile fetch failed (${res.status})`);
  }
  const data = (await res.json()) as {profile?: ShopProfile | null};
  return data.profile ?? null;
}

export async function fetchFolders(): Promise<Folder[]> {
  const res = await apiFetch('/api/shop/folders', {
    method: 'GET',
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Folders fetch failed (${res.status})`);
  }
  const data = (await res.json()) as {folders?: Folder[]};
  return Array.isArray(data.folders) ? data.folders : [];
}

export async function fetchInStockProducts(): Promise<Product[]> {
  const res = await apiFetch('/api/shop/products', {
    method: 'GET',
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Products fetch failed (${res.status})`);
  }
  const data = (await res.json()) as {products?: Product[]};
  return Array.isArray(data.products) ? data.products : [];
}

export async function fetchProductById(
  productId: number | string
): Promise<Product | null> {
  const res = await apiFetch(
    `/api/shop/products/${encodeURIComponent(String(productId))}`,
    {
      method: 'GET',
      cache: 'no-store',
    }
  );
  if (!res.ok) {
    throw new Error(`Product fetch failed (${res.status})`);
  }
  const data = (await res.json()) as {product?: Product | null};
  return data.product ?? null;
}

// --- Authenticated Server-Proxied Customer Data Functions ---
// All private customer reads & writes go through Express `/api/customer/*`
// verified by the HMAC-signed HttpOnly WhatsApp session cookie (or native Bearer token).

export async function findCustomersByPhone(phone10: string): Promise<Customer[]> {
  const clean = normalizePhone10(phone10);
  if (clean.length !== 10) return [];

  const res = await apiFetch(
    `/api/customer/accounts?phone=${encodeURIComponent(clean)}`,
    {
      method: 'GET',
      cache: 'no-store',
    }
  );

  if (!res.ok) {
    throw new Error(`Account lookup failed (${res.status})`);
  }

  const data = (await res.json()) as {customers?: Customer[]};
  return Array.isArray(data.customers) ? data.customers : [];
}

export type CustomerLedgerFetchResult =
  | {
      status: 'valid';
      customer: Customer;
      transactions: Transaction[];
      ledgerMeta: LedgerWindowMeta | null;
      samePhoneAccounts: Customer[];
    }
  | {status: 'mismatch'; reason: 'deleted' | 'phone_changed'}
  | {status: 'unauthorized'}
  | {status: 'network_error'};

export async function fetchCustomerLedger(
  customerId: number,
  expectedPhone10: string
): Promise<CustomerLedgerFetchResult> {
  try {
    const cleanPhone = normalizePhone10(expectedPhone10);
    const qs = cleanPhone
      ? `?expectedPhone=${encodeURIComponent(cleanPhone)}`
      : '';
    const res = await apiFetch(
      `/api/customer/ledger/${encodeURIComponent(String(customerId))}${qs}`,
      {
        method: 'GET',
        cache: 'no-store',
      }
    );

    if (res.status === 401 || res.status === 403) {
      return {status: 'unauthorized'};
    }

    if (!res.ok) {
      return {status: 'network_error'};
    }

    const data = (await res.json()) as {
      status?: string;
      reason?: 'deleted' | 'phone_changed';
      customer?: Customer;
      transactions?: Transaction[];
      ledgerMeta?: LedgerWindowMeta | null;
      samePhoneAccounts?: Customer[];
    };

    if (data.status === 'mismatch') {
      return {
        status: 'mismatch',
        reason: data.reason === 'deleted' ? 'deleted' : 'phone_changed',
      };
    }

    if (data.status === 'valid' && data.customer) {
      return {
        status: 'valid',
        customer: data.customer,
        transactions: Array.isArray(data.transactions) ? data.transactions : [],
        ledgerMeta: data.ledgerMeta ?? null,
        samePhoneAccounts: Array.isArray(data.samePhoneAccounts)
          ? data.samePhoneAccounts
          : [],
      };
    }

    return {status: 'network_error'};
  } catch {
    return {status: 'network_error'};
  }
}

export async function recordCustomerLogin(
  payload: CustomerLoginPayload
): Promise<boolean> {
  const attempt = async (): Promise<boolean> => {
    try {
      const res = await apiFetch('/api/customer/login-log', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'sbb-app',
        },
        body: JSON.stringify(payload),
      });
      return res.ok;
    } catch {
      return false;
    }
  };

  if (await attempt()) return true;
  await new Promise((r) => setTimeout(r, 1200));
  return attempt();
}

export async function postCustomerSessionActivity(
  payload: CustomerSessionActivityPayload,
  timeoutMs = 4000
): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await apiFetch('/api/customer/session-activity', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'sbb-app',
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
        keepalive: payload.event === 'logout',
      });
      return res.ok;
    } finally {
      window.clearTimeout(timer);
    }
  } catch {
    return false;
  }
}

export function sendCustomerSessionHeartbeat(params: {
  customer_name: string;
  phone: string;
  device_model: string;
  device_info: string;
}): Promise<boolean> {
  return postCustomerSessionActivity({
    event: 'heartbeat',
    ...params,
  });
}

export function recordCustomerLogout(params: {
  customer_name: string;
  phone: string;
  device_model: string;
  device_info: string;
}): Promise<boolean> {
  return postCustomerSessionActivity(
    {
      event: 'logout',
      ...params,
    },
    2500
  );
}
