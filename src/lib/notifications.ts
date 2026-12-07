import type {Product, ShopProfile, Transaction} from '../types/database';
import {isNativeApp} from './apiClient';
import {showNativeLocalNotification} from './nativeNotifications';
import {formatINR, getProductPricing} from './utils';

export interface AppNotificationItem {
  id: string;
  kind: 'transaction' | 'product' | 'shop' | 'reminder' | 'system';
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  productId?: number;
  amount?: string;
  imageUrl?: string;
  clickAction?: string;
  hasExplicitTimestamp?: boolean;
}

const SEEN_TX_PREFIX = 'sbb_seen_tx_ids_v1_';
const SEEN_PRODUCTS_KEY = 'sbb_seen_product_ids_v1';
const SEEN_SHOP_UPDATED_KEY = 'sbb_seen_shop_updated_v1';
const FEED_PREFIX = 'sbb_notif_feed_v1_';
const CLEAR_CUTOFF_PREFIX = 'sbb_notif_cleared_at_v1_';
const DISMISSED_KEYS_PREFIX = 'sbb_notif_dismissed_keys_v1_';

export function getSeenTxIds(customerId: number): number[] | null {
  try {
    const raw = localStorage.getItem(`${SEEN_TX_PREFIX}${customerId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as number[]) : null;
  } catch {
    return null;
  }
}

export function saveSeenTxIds(customerId: number, ids: number[]): void {
  try {
    const unique = Array.from(new Set(ids)).slice(-500);
    localStorage.setItem(`${SEEN_TX_PREFIX}${customerId}`, JSON.stringify(unique));
  } catch {
    // ignore storage errors
  }
}

export function getSeenProductIds(): number[] | null {
  try {
    const raw = localStorage.getItem(SEEN_PRODUCTS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as number[]) : null;
  } catch {
    return null;
  }
}

export function saveSeenProductIds(ids: number[]): void {
  try {
    const unique = Array.from(new Set(ids)).slice(-500);
    localStorage.setItem(SEEN_PRODUCTS_KEY, JSON.stringify(unique));
  } catch {
    // ignore
  }
}

export function getSeenShopSignature(): string | null {
  try {
    return localStorage.getItem(SEEN_SHOP_UPDATED_KEY);
  } catch {
    return null;
  }
}

export function saveSeenShopSignature(sig: string): void {
  try {
    localStorage.setItem(SEEN_SHOP_UPDATED_KEY, sig);
  } catch {
    // ignore
  }
}

export function buildShopSignature(profile: ShopProfile): string {
  return [
    profile.updated_at || '',
    profile.announcement || profile.announcement_text || profile.notice || '',
    profile.promo_banner_url || profile.banner_url || '',
  ].join('|');
}

export function extractRawSourceDocId(id: string): string | null {
  const prefixes = ['fs-cn-', 'fs-cust-', 'fs-sum-', 'fs-hist-', 'fs-q-'];
  for (const p of prefixes) {
    if (id.startsWith(p)) {
      const rest = id.slice(p.length).replace(/-mod-.*$/, '').trim();
      return rest || null;
    }
  }
  return null;
}

export function extractNotificationAmount(
  title: string,
  body: string
): string | null {
  const combined = `${title} ${body}`;
  const rupeeMatch = combined.match(/(?:₹|Rs\.?|INR)\s*([\d,]+(?:\.\d+)?)/i);
  if (rupeeMatch) {
    const num = Number(rupeeMatch[1].replace(/,/g, ''));
    if (Number.isFinite(num) && num > 0) return String(Math.round(num));
  }
  return null;
}

function normalizeNotifText(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function isSameNotificationEvent(
  a: AppNotificationItem,
  b: AppNotificationItem
): boolean {
  if (a.id === b.id) return true;

  const rawA = extractRawSourceDocId(a.id);
  const rawB = extractRawSourceDocId(b.id);
  if (rawA && rawB && rawA === rawB) {
    return true;
  }

  const timeDiffMs = Math.abs(
    new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  // Same product offer
  if (a.kind === 'product' && b.kind === 'product') {
    if (a.productId && b.productId && a.productId === b.productId) {
      if (!Number.isFinite(timeDiffMs) || timeDiffMs < 5 * 60 * 1000) return true;
    }
  }

  const sameText =
    normalizeNotifText(a.title) === normalizeNotifText(b.title) &&
    normalizeNotifText(a.body) === normalizeNotifText(b.body);

  if (sameText && (!Number.isFinite(timeDiffMs) || timeDiffMs < 45 * 1000)) {
    return true;
  }

  // Same transaction amount arriving from both Supabase & Firebase within 60s
  if (
    a.kind === 'transaction' &&
    b.kind === 'transaction' &&
    (!Number.isFinite(timeDiffMs) || timeDiffMs < 60 * 1000)
  ) {
    const amtA = a.amount || extractNotificationAmount(a.title, a.body);
    const amtB = b.amount || extractNotificationAmount(b.title, b.body);
    if (amtA && amtB && amtA === amtB) {
      return true;
    }
  }

  // Same payment reminder arriving from multiple Firestore collections / FCM within 30s
  if (
    a.kind === 'reminder' &&
    b.kind === 'reminder' &&
    (!Number.isFinite(timeDiffMs) || timeDiffMs < 30 * 1000)
  ) {
    const amtA = a.amount || extractNotificationAmount(a.title, a.body);
    const amtB = b.amount || extractNotificationAmount(b.title, b.body);
    if ((amtA && amtB && amtA === amtB) || (!amtA && !amtB)) {
      return true;
    }
  }

  // Same shop announcement arriving from both Supabase & Firebase within 60s
  if (
    a.kind === 'shop' &&
    b.kind === 'shop' &&
    (!Number.isFinite(timeDiffMs) || timeDiffMs < 60 * 1000)
  ) {
    return true;
  }

  return false;
}

export function deduplicateNotifications(
  items: AppNotificationItem[]
): AppNotificationItem[] {
  const sorted = [...items].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const result: AppNotificationItem[] = [];
  for (const item of sorted) {
    if (!result.some((existing) => isSameNotificationEvent(existing, item))) {
      result.push(item);
    }
  }
  return result.slice(0, 30);
}

function normalizePersonName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function extractNamedRecipient(text: string): string | null {
  const hiMatch = text.match(/प्रिय\s+([^\n,।!]+?)\s+जी(?:\s*[,।!]|$)/i);
  if (hiMatch && hiMatch[1]) {
    const candidate = hiMatch[1].trim();
    if (candidate && candidate !== 'ग्राहक') {
      return candidate;
    }
  }
  const enMatch = text.match(/^\s*dear\s+([a-z0-9 ._-]{2,40}?)\s*,/im);
  if (enMatch && enMatch[1]) {
    const candidate = enMatch[1].trim();
    if (candidate.toLowerCase() !== 'customer') {
      return candidate;
    }
  }
  return null;
}

export function isNotificationAddressedToOtherCustomer(
  item: {title?: string; body?: string},
  activeCustomerName?: string | null
): boolean {
  const expected = normalizePersonName(activeCustomerName || '');
  if (!expected) return false;
  const recipient = extractNamedRecipient(
    `${item.title || ''}\n${item.body || ''}`
  );
  if (!recipient) return false;
  const normRecipient = normalizePersonName(recipient);
  if (!normRecipient) return false;
  return normRecipient !== expected && !expected.includes(normRecipient) && !normRecipient.includes(expected);
}

export function getNotificationClearCutoff(customerId: number): number {
  try {
    const raw = localStorage.getItem(`${CLEAR_CUTOFF_PREFIX}${customerId}`);
    if (!raw) return 0;
    const num = Number(raw);
    return Number.isFinite(num) && num > 0 ? num : 0;
  } catch {
    return 0;
  }
}

export function saveNotificationClearCutoff(
  customerId: number,
  timestampMs: number
): void {
  try {
    const existing = getNotificationClearCutoff(customerId);
    const next = Math.max(existing, Math.floor(timestampMs));
    if (Number.isFinite(next) && next > 0) {
      localStorage.setItem(`${CLEAR_CUTOFF_PREFIX}${customerId}`, String(next));
    }
  } catch {
    // ignore
  }
}

function buildDismissalKeysForItem(item: AppNotificationItem): string[] {
  const keys: string[] = [];
  if (item.id) {
    keys.push(`id:${item.id}`);
    const rawDocId = extractRawSourceDocId(item.id);
    if (rawDocId) {
      keys.push(`doc:${rawDocId}`);
    }
  }
  const titleNorm = normalizeNotifText(item.title || '');
  const bodyNorm = normalizeNotifText(item.body || '');
  if (titleNorm || bodyNorm) {
    const ts = new Date(item.createdAt).getTime();
    const tsBucket = Number.isFinite(ts) ? Math.floor(ts / 60000) : 0;
    keys.push(`sig:${item.kind}|${titleNorm}|${bodyNorm}|${tsBucket}`);
    if (item.hasExplicitTimestamp === false) {
      keys.push(`notime:${item.kind}|${titleNorm}|${bodyNorm}`);
    }
  }
  return keys;
}

export function getDismissedNotificationKeys(customerId: number): Set<string> {
  try {
    const raw = localStorage.getItem(`${DISMISSED_KEYS_PREFIX}${customerId}`);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((v): v is string => typeof v === 'string'));
  } catch {
    return new Set();
  }
}

export function addDismissedNotificationItems(
  customerId: number,
  items: AppNotificationItem[]
): void {
  if (!items.length) return;
  try {
    const existing = Array.from(getDismissedNotificationKeys(customerId));
    const set = new Set(existing);
    for (const item of items) {
      for (const k of buildDismissalKeysForItem(item)) {
        set.add(k);
      }
    }
    const trimmed = Array.from(set).slice(-400);
    localStorage.setItem(
      `${DISMISSED_KEYS_PREFIX}${customerId}`,
      JSON.stringify(trimmed)
    );
  } catch {
    // ignore
  }
}

export function isNotificationDismissedOrCleared(
  customerId: number,
  item: AppNotificationItem,
  options?: {isInitialSnapshot?: boolean}
): boolean {
  if (item.kind === 'system') return false;

  const dismissedKeys = getDismissedNotificationKeys(customerId);
  if (dismissedKeys.size > 0) {
    const itemKeys = buildDismissalKeysForItem(item);
    if (itemKeys.some((k) => dismissedKeys.has(k))) {
      return true;
    }
  }

  const clearCutoff = getNotificationClearCutoff(customerId);
  if (clearCutoff > 0) {
    if (options?.isInitialSnapshot && item.hasExplicitTimestamp === false) {
      return true;
    }
    const itemTs = new Date(item.createdAt).getTime();
    if (Number.isFinite(itemTs) && itemTs <= clearCutoff) {
      return true;
    }
  }

  return false;
}

export function getSavedNotificationFeed(
  customerId: number,
  activeCustomerName?: string | null
): AppNotificationItem[] {
  try {
    const raw = localStorage.getItem(`${FEED_PREFIX}${customerId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const filtered = (parsed as AppNotificationItem[]).filter(
      (item) =>
        !isNotificationAddressedToOtherCustomer(item, activeCustomerName) &&
        !isNotificationDismissedOrCleared(customerId, item)
    );
    return deduplicateNotifications(filtered);
  } catch {
    return [];
  }
}

export function saveNotificationFeed(
  customerId: number,
  items: AppNotificationItem[]
): void {
  try {
    localStorage.setItem(
      `${FEED_PREFIX}${customerId}`,
      JSON.stringify(items.slice(0, 30))
    );
  } catch {
    // ignore
  }
}

export function buildTransactionNotification(tx: Transaction): AppNotificationItem {
  const amt = formatINR(tx.total_amount);
  const desc = tx.item_description?.trim();
  let title = `खाते में नई प्रविष्टि (${amt})`;
  let body = desc || 'आपकी खाता बही में नया लेन-देन दर्ज किया गया है।';

  if (tx.type === 'GOODS_PROVIDED') {
    title = `नई खरीदारी दर्ज हुई — ${amt}`;
    body = `${desc || 'नया बिल'} · खाता बही अपडेट हो गई है।`;
  } else if (tx.type === 'PAYMENT_DEPOSIT') {
    title = `भुगतान जमा हुआ — ${amt}`;
    body = `${desc || 'भुगतान प्राप्त हुआ'} · धन्यवाद!`;
  } else if (tx.type === 'GOODS_RETURNED') {
    title = `सामान वापसी दर्ज हुई — ${amt}`;
    body = `${desc || 'वापसी प्रविष्टि'} · खाता अपडेट हो गया है।`;
  }

  const amtNum = Math.round(Math.abs(Number(tx.total_amount) || 0));
  return {
    id: `tx-${tx.id}`,
    kind: 'transaction',
    title,
    body,
    amount: amtNum > 0 ? String(amtNum) : undefined,
    createdAt: new Date().toISOString(),
    read: false,
  };
}

function resolveFirstHttpImage(
  primary?: string | null,
  list?: string | string[] | null
): string | undefined {
  const candidates: string[] = [];
  if (typeof primary === 'string' && primary.trim()) {
    candidates.push(primary.trim());
  }
  if (Array.isArray(list)) {
    for (const u of list) {
      if (typeof u === 'string' && u.trim()) candidates.push(u.trim());
    }
  } else if (typeof list === 'string' && list.trim()) {
    try {
      const parsed = JSON.parse(list);
      if (Array.isArray(parsed)) {
        for (const u of parsed) {
          if (typeof u === 'string' && u.trim()) candidates.push(u.trim());
        }
      } else {
        candidates.push(list.trim());
      }
    } catch {
      for (const part of list.split(/[\n,]+/)) {
        if (part.trim()) candidates.push(part.trim());
      }
    }
  }
  for (const raw of candidates) {
    if (raw.startsWith('https://') || raw.startsWith('http://')) {
      return raw;
    }
  }
  return undefined;
}

export function buildProductNotification(product: Product): AppNotificationItem {
  const {sellingPrice} = getProductPricing(product);
  const imageUrl = resolveFirstHttpImage(product.image_uri, product.image_uris);
  return {
    id: `prod-${product.id}`,
    kind: 'product',
    title: 'नया बर्तन कैटलॉग में जुड़ा!',
    body: `${product.name} — ${formatINR(sellingPrice)}`,
    createdAt: product.created_at || new Date().toISOString(),
    read: false,
    productId: product.id,
    imageUrl,
  };
}

export function buildShopNotification(profile: ShopProfile): AppNotificationItem {
  const announcement =
    profile.announcement || profile.announcement_text || profile.notice;
  const imageUrl = resolveFirstHttpImage(
    profile.promo_banner_url || profile.banner_url
  );
  return {
    id: `shop-${profile.updated_at || Date.now()}`,
    kind: 'shop',
    title: `${profile.shop_name || 'श्री बर्तन भंडार'} — नया अपडेट`,
    body: announcement
      ? announcement
      : 'दुकान का नया ऑफर बैनर या सूचना अपडेट हुई है।',
    createdAt: profile.updated_at || new Date().toISOString(),
    read: false,
    imageUrl,
  };
}

function parseExplicitIsoTimestamp(raw: unknown): string | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return new Date(raw > 1e12 ? raw : raw * 1000).toISOString();
  }
  if (typeof raw === 'string' && raw.trim()) {
    const asNum = Number(raw);
    if (Number.isFinite(asNum) && asNum > 0) {
      return new Date(asNum > 1e12 ? asNum : asNum * 1000).toISOString();
    }
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }
  }
  if (raw && typeof raw === 'object' && 'toMillis' in raw) {
    const fn = (raw as {toMillis?: () => number}).toMillis;
    if (typeof fn === 'function') {
      const ms = fn.call(raw);
      if (Number.isFinite(ms) && ms > 0) {
        return new Date(ms).toISOString();
      }
    }
  }
  if (raw && typeof raw === 'object' && 'seconds' in raw) {
    const secs = Number((raw as {seconds?: unknown}).seconds);
    if (Number.isFinite(secs) && secs > 0) {
      return new Date(secs * 1000).toISOString();
    }
  }
  return null;
}

export function buildFcmDataNotification(params: {
  id: string;
  data?: Record<string, unknown> | null;
  title?: string;
  body?: string;
  createdAt?: unknown;
  read?: boolean;
}): AppNotificationItem {
  const d = params.data || {};
  const typeStr = String(d.type || '').toUpperCase();
  const clickAction = String(d.click_action || d.clickAction || '').toUpperCase();
  const imageUrlRaw = d.imageUrl || d.image_url || d.image || '';
  const imageUrl =
    typeof imageUrlRaw === 'string' &&
    (imageUrlRaw.startsWith('https://') || imageUrlRaw.startsWith('http://'))
      ? imageUrlRaw
      : undefined;

  let kind: AppNotificationItem['kind'] = 'system';
  if (
    typeStr === 'TRANSACTION_ALERT' ||
    clickAction === 'OPEN_TRANSACTION'
  ) {
    kind = 'transaction';
  } else if (
    typeStr === 'PAYMENT_REMINDER' ||
    clickAction === 'OPEN_CUSTOMER_DUES'
  ) {
    kind = 'reminder';
  } else if (
    typeStr === 'PRODUCT_OFFER' ||
    clickAction === 'OPEN_PRODUCT'
  ) {
    kind = 'product';
  } else if (
    typeStr === 'SHOP_ANNOUNCEMENT' ||
    clickAction === 'OPEN_SHOP_NOTICE'
  ) {
    kind = 'shop';
  }

  const rawProdId = Number(d.productId);
  const productId =
    Number.isFinite(rawProdId) && rawProdId > 0 ? rawProdId : undefined;

  let title = (params.title || String(d.title || '')).trim();
  let body = (params.body || String(d.body || '')).trim();

  if (!title) {
    if (kind === 'reminder') {
      const duesNum = Number(d.dues || d.updatedDues || 0);
      title =
        duesNum > 0
          ? `बकाया भुगतान अनुस्मारक — ${formatINR(duesNum)}`
          : 'बकाया भुगतान अनुस्मारक';
    } else if (kind === 'transaction') {
      const amtNum = Number(d.amount || 0);
      title =
        amtNum > 0
          ? `खाते में नई प्रविष्टि — ${formatINR(amtNum)}`
          : 'खाते में नया लेन-देन दर्ज हुआ';
    } else if (kind === 'product') {
      title = String(d.productName || 'नया बर्तन ऑफ़र!');
    } else if (kind === 'shop') {
      title = String(d.storeName || 'श्री बर्तन भंडार — सूचना');
    } else {
      title = 'श्री बर्तन भंडार';
    }
  }

  if (!body) {
    if (kind === 'reminder') {
      body = 'कृपया अपनी सुविधा अनुसार बकाया राशि का भुगतान करें।';
    } else if (kind === 'transaction') {
      body = String(
        d.itemDescription || 'आपकी खाता बही अपडेट हो गई है।'
      );
    } else if (kind === 'product') {
      const priceNum = Number(d.sellingPrice || 0);
      body =
        priceNum > 0
          ? `${String(d.productName || 'बर्तन')} — ${formatINR(priceNum)}`
          : 'नया उत्पाद कैटलॉग में देखें।';
    } else {
      body = 'दुकान से नया संदेश प्राप्त हुआ है।';
    }
  }

  const rawAmountField = d.amount ?? d.dues ?? d.updatedDues;
  const parsedAmountNum =
    rawAmountField !== undefined && rawAmountField !== null
      ? Number(String(rawAmountField).replace(/[^\d.]/g, ''))
      : NaN;
  const canonicalAmount =
    Number.isFinite(parsedAmountNum) && parsedAmountNum > 0
      ? String(Math.round(parsedAmountNum))
      : extractNotificationAmount(title, body) || undefined;

  const explicitIso =
    parseExplicitIsoTimestamp(params.createdAt) ??
    parseExplicitIsoTimestamp(d.createdAt) ??
    parseExplicitIsoTimestamp(d.created_at) ??
    parseExplicitIsoTimestamp(d.sentAt) ??
    parseExplicitIsoTimestamp(d.sent_at) ??
    parseExplicitIsoTimestamp(d.timestamp) ??
    parseExplicitIsoTimestamp(d.updatedAt) ??
    parseExplicitIsoTimestamp(d.updated_at);

  return {
    id: params.id,
    kind,
    title,
    body,
    createdAt: explicitIso ?? new Date().toISOString(),
    hasExplicitTimestamp: Boolean(explicitIso),
    read: Boolean(params.read),
    productId,
    amount: canonicalAmount,
    imageUrl,
    clickAction: clickAction || undefined,
  };
}

export function playNotificationChime(): void {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([120, 60, 120]);
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext})
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(784, ctx.currentTime);
    osc.frequency.setValueAtTime(1046.5, ctx.currentTime + 0.09);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.3);
  } catch {
    // Ignore autoplay restriction errors
  }
}

export async function dispatchSystemNotification(
  title: string,
  body: string,
  tag?: string,
  imageUrl?: string,
  notifData?: {url?: string; fcmData?: Record<string, unknown>}
): Promise<boolean> {
  if (isNativeApp()) {
    return showNativeLocalNotification({
      title,
      body,
      tag,
      imageUrl,
      url: notifData?.url,
      fcmData: notifData?.fcmData,
    });
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  const baseOptions: NotificationOptions & {
    renotify?: boolean;
    vibrate?: number[];
    image?: string;
  } = {
    body,
    icon: '/sbb-icon-192.png',
    badge: '/sbb-icon-192.png',
    tag: tag || `sbb-sys-${Date.now()}`,
    renotify: true,
    vibrate: [200, 100, 200],
    data: {
      url: notifData?.url || '/',
      fcmData: notifData?.fcmData || {},
      createdAt: Date.now(),
    },
  };

  const withImageOptions = imageUrl ? {...baseOptions, image: imageUrl} : baseOptions;

  try {
    if ('serviceWorker' in navigator) {
      let reg: ServiceWorkerRegistration | null | undefined =
        await Promise.race([
          navigator.serviceWorker.ready,
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 3500)),
        ]).catch(() => null);

      if (!reg) {
        reg = await navigator.serviceWorker
          .getRegistration()
          .catch(() => undefined);
      }

      if (reg && 'showNotification' in reg) {
        try {
          await reg.showNotification(title, withImageOptions);
          return true;
        } catch {
          if (imageUrl) {
            await reg.showNotification(title, baseOptions);
            return true;
          }
        }
      }
    }
    new Notification(title, baseOptions);
    return true;
  } catch {
    try {
      new Notification(title, baseOptions);
      return true;
    } catch {
      return false;
    }
  }
}
