import type {
  Customer,
  Folder,
  LedgerWindowMeta,
  Product,
  SavedAccount,
  ShopProfile,
  Transaction,
} from '../types/database';

const ACTIVE_SESSION_KEY = 'sbb_active_session_v1';
const SAVED_ACCOUNTS_KEY = 'sbb_saved_accounts_v1';
const PINS_KEY = 'sbb_customer_pins_v1';
const CACHE_SHOP_KEY = 'sbb_cache_shop_v1';
const CACHE_PRODUCTS_KEY = 'sbb_cache_products_v1';
const CACHE_FOLDERS_KEY = 'sbb_cache_folders_v1';
const CACHE_TX_PREFIX = 'sbb_cache_tx_v1_';
const CACHE_LEDGER_META_PREFIX = 'sbb_cache_ledger_meta_v1_';
const CACHE_CUSTOMER_PREFIX = 'sbb_cache_customer_v1_';
const FAVORITES_KEY = 'sbb_favorite_products_v1';
const RECENTLY_VIEWED_KEY = 'sbb_recently_viewed_products_v1';
const MAX_RECENTLY_VIEWED = 6;

export function getRecentlyViewedProductIds(): number[] {
  try {
    const raw = localStorage.getItem(RECENTLY_VIEWED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed
          .filter(
            (id): id is number => typeof id === 'number' && Number.isFinite(id)
          )
          .slice(0, MAX_RECENTLY_VIEWED)
      : [];
  } catch {
    return [];
  }
}

export function recordRecentlyViewedProductId(productId: number): number[] {
  if (typeof productId !== 'number' || !Number.isFinite(productId)) {
    return getRecentlyViewedProductIds();
  }
  const current = getRecentlyViewedProductIds();
  const next = [
    productId,
    ...current.filter((id) => id !== productId),
  ].slice(0, MAX_RECENTLY_VIEWED);
  try {
    localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function clearRecentlyViewedProductIds(): number[] {
  try {
    localStorage.removeItem(RECENTLY_VIEWED_KEY);
  } catch {
    // ignore storage errors
  }
  return [];
}

export function getFavoriteProductIds(): number[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is number => typeof id === 'number' && Number.isFinite(id))
      : [];
  } catch {
    return [];
  }
}

export function toggleFavoriteProductId(productId: number): number[] {
  const current = getFavoriteProductIds();
  const exists = current.includes(productId);
  const next = exists
    ? current.filter((id) => id !== productId)
    : [productId, ...current].slice(0, 200);
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export interface ActiveSession {
  customerId: number;
  phone10: string;
}

export function getActiveSession(): ActiveSession | null {
  try {
    const raw = localStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ActiveSession;
  } catch {
    return null;
  }
}

export function setActiveSession(session: ActiveSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(ACTIVE_SESSION_KEY);
    } else {
      localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore storage errors
  }
}

export function getSavedAccounts(): SavedAccount[] {
  try {
    const raw = localStorage.getItem(SAVED_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedAccount[]) : [];
  } catch {
    return [];
  }
}

export function upsertSavedAccount(account: SavedAccount): SavedAccount[] {
  const existing = getSavedAccounts();
  const filtered = existing.filter((a) => a.customerId !== account.customerId);
  const updated = [account, ...filtered].slice(0, 12);
  try {
    localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

export function removeSavedAccount(customerId: number): SavedAccount[] {
  const updated = getSavedAccounts().filter((a) => a.customerId !== customerId);
  try {
    localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

function hashPin(phone10: string, pin: string): string {
  const input = `sbb:${phone10}:${pin}:v2`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 16777619);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 2246822519);
  }
  return `h2:${(h1 >>> 0).toString(16)}_${(h2 >>> 0).toString(16)}`;
}

function getPinMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(PINS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, string>;
  } catch {
    return {};
  }
}

export function hasCustomPin(phone10: string): boolean {
  const stored = getPinMap()[phone10];
  return Boolean(
    stored && (stored.startsWith('h2:') || /^\d{4}$/.test(stored))
  );
}

export function getCustomPinHash(phone10: string): string | null {
  const stored = getPinMap()[phone10];
  if (!stored) return null;
  if (stored.startsWith('h2:')) return stored;
  if (/^\d{4}$/.test(stored)) {
    const hashed = hashPin(phone10, stored);
    const map = getPinMap();
    map[phone10] = hashed;
    try {
      localStorage.setItem(PINS_KEY, JSON.stringify(map));
    } catch {
      // ignore
    }
    return hashed;
  }
  return null;
}

export function saveCustomPinHash(phone10: string, pinHash: string): void {
  if (!phone10 || !pinHash.startsWith('h2:')) return;
  const map = getPinMap();
  map[phone10] = pinHash;
  try {
    localStorage.setItem(PINS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function getEffectivePin(phone10: string): string {
  const map = getPinMap();
  if (map[phone10] && /^\d{4}$/.test(map[phone10])) {
    return map[phone10];
  }
  return phone10.slice(-4);
}

export function verifyPin(phone10: string, enteredPin: string): boolean {
  const trimmed = enteredPin.trim();
  if (!/^\d{4}$/.test(trimmed)) return false;
  const map = getPinMap();
  const stored = map[phone10];
  if (stored && stored.startsWith('h2:')) {
    return stored === hashPin(phone10, trimmed);
  }
  if (stored && /^\d{4}$/.test(stored)) {
    const ok = trimmed === stored;
    if (ok) {
      setCustomPin(phone10, trimmed);
    }
    return ok;
  }
  return trimmed === phone10.slice(-4);
}

export function setCustomPin(phone10: string, newPin: string): string {
  const hashed = hashPin(phone10, newPin);
  saveCustomPinHash(phone10, hashed);
  return hashed;
}

export function saveCachedShopProfile(profile: ShopProfile): void {
  try {
    localStorage.setItem(CACHE_SHOP_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

export function getCachedShopProfile(): ShopProfile | null {
  try {
    const raw = localStorage.getItem(CACHE_SHOP_KEY);
    return raw ? (JSON.parse(raw) as ShopProfile) : null;
  } catch {
    return null;
  }
}

export function saveCachedProducts(products: Product[]): void {
  try {
    localStorage.setItem(CACHE_PRODUCTS_KEY, JSON.stringify(products));
  } catch {
    // ignore
  }
}

export function getCachedProducts(): Product[] {
  try {
    const raw = localStorage.getItem(CACHE_PRODUCTS_KEY);
    return raw ? (JSON.parse(raw) as Product[]) : [];
  } catch {
    return [];
  }
}

export function saveCachedFolders(folders: Folder[]): void {
  try {
    localStorage.setItem(CACHE_FOLDERS_KEY, JSON.stringify(folders));
  } catch {
    // ignore
  }
}

export function getCachedFolders(): Folder[] {
  try {
    const raw = localStorage.getItem(CACHE_FOLDERS_KEY);
    return raw ? (JSON.parse(raw) as Folder[]) : [];
  } catch {
    return [];
  }
}

export function saveCachedCustomer(customer: Customer): void {
  try {
    localStorage.setItem(
      `${CACHE_CUSTOMER_PREFIX}${customer.id}`,
      JSON.stringify(customer)
    );
  } catch {
    // ignore
  }
}

export function getCachedCustomer(customerId: number): Customer | null {
  try {
    const raw = localStorage.getItem(`${CACHE_CUSTOMER_PREFIX}${customerId}`);
    return raw ? (JSON.parse(raw) as Customer) : null;
  } catch {
    return null;
  }
}

export function saveCachedTransactions(
  customerId: number,
  txs: Transaction[]
): void {
  try {
    localStorage.setItem(`${CACHE_TX_PREFIX}${customerId}`, JSON.stringify(txs));
  } catch {
    // ignore
  }
}

export function getCachedTransactions(customerId: number): Transaction[] {
  try {
    const raw = localStorage.getItem(`${CACHE_TX_PREFIX}${customerId}`);
    return raw ? (JSON.parse(raw) as Transaction[]) : [];
  } catch {
    return [];
  }
}

export function saveCachedLedgerMeta(
  customerId: number,
  meta: LedgerWindowMeta | null
): void {
  try {
    if (!meta) {
      localStorage.removeItem(`${CACHE_LEDGER_META_PREFIX}${customerId}`);
    } else {
      localStorage.setItem(
        `${CACHE_LEDGER_META_PREFIX}${customerId}`,
        JSON.stringify(meta)
      );
    }
  } catch {
    // ignore
  }
}

export function getCachedLedgerMeta(
  customerId: number
): LedgerWindowMeta | null {
  try {
    const raw = localStorage.getItem(`${CACHE_LEDGER_META_PREFIX}${customerId}`);
    return raw ? (JSON.parse(raw) as LedgerWindowMeta) : null;
  } catch {
    return null;
  }
}

export function clearCachedCustomerData(customerId: number): void {
  try {
    localStorage.removeItem(`${CACHE_CUSTOMER_PREFIX}${customerId}`);
    localStorage.removeItem(`${CACHE_TX_PREFIX}${customerId}`);
    localStorage.removeItem(`${CACHE_LEDGER_META_PREFIX}${customerId}`);
  } catch {
    // ignore
  }
}
