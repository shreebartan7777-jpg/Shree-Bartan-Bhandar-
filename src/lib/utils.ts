import type {
  LedgerSummary,
  LedgerWindowMeta,
  Product,
  ShopProfile,
  Transaction,
} from '../types/database';

export function normalizePhone10(input: string | null | undefined): string {
  if (!input) return '';
  const digits = input.replace(/\D/g, '');
  if (digits.length >= 10) {
    return digits.slice(-10);
  }
  return digits;
}

export function formatPhoneDisplay(phone10: string): string {
  if (phone10.length !== 10) return phone10;
  return `+91 ${phone10.slice(0, 5)} ${phone10.slice(5)}`;
}

export function formatINR(amount: number | null | undefined): string {
  const num = Number(amount || 0);
  const absFormatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 2,
  }).format(Math.abs(num));
  return `${num < 0 ? '-' : ''}₹ ${absFormatted}`;
}

export function formatHindiDate(
  dateStr: string | null | undefined,
  lang: 'hi' | 'en' = 'hi'
): string {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-IN' : 'hi-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function formatHindiDateTime(
  dateStr: string | null | undefined,
  lang: 'hi' | 'en' = 'hi'
): string {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-IN' : 'hi-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}

export function getMonthKey(dateStr: string | null | undefined): string {
  if (!dateStr) return '';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return '';
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function formatMonthLabel(
  monthKey: string,
  lang: 'hi' | 'en' = 'hi'
): string {
  const parts = monthKey.split('-');
  if (parts.length !== 2) return monthKey;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  if (!Number.isFinite(year) || !Number.isFinite(month)) return monthKey;
  const date = new Date(year, month - 1, 1);
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-IN' : 'hi-IN', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function isAccountRestricted(status: string | null | undefined): boolean {
  if (!status) return false;
  const s = status.trim().toLowerCase();
  return (
    s === 'blocked' ||
    s === 'inactive' ||
    s === 'suspended' ||
    s === 'disabled' ||
    s === 'अवरुद्ध' ||
    s === 'निष्क्रिय'
  );
}

export function getStatusLabelHindi(
  status: string | null | undefined,
  lang: 'hi' | 'en' = 'hi'
): string {
  if (!status || !status.trim()) {
    return lang === 'en' ? 'Active' : 'सक्रिय (Active)';
  }
  const s = status.trim().toLowerCase();
  if (s === 'active') return lang === 'en' ? 'Active' : 'सक्रिय (Active)';
  if (s === 'blocked') return lang === 'en' ? 'Blocked' : 'अवरुद्ध (Blocked)';
  if (s === 'inactive') return lang === 'en' ? 'Inactive' : 'निष्क्रिय (Inactive)';
  if (s === 'suspended') return lang === 'en' ? 'Suspended' : 'निलंबित (Suspended)';
  return status;
}

export function computeLedgerSummary(transactions: Transaction[]): LedgerSummary {
  let totalGoods = 0;
  let totalDeposit = 0;
  let totalReturned = 0;

  for (const tx of transactions) {
    const amt = Number(tx.total_amount || 0);
    if (tx.type === 'GOODS_PROVIDED') {
      totalGoods += amt;
    } else if (tx.type === 'PAYMENT_DEPOSIT') {
      totalDeposit += amt;
    } else if (tx.type === 'GOODS_RETURNED') {
      totalReturned += amt;
    }
  }

  return {
    totalGoods,
    totalDeposit,
    totalReturned,
    netBalance: totalGoods - totalDeposit - totalReturned,
  };
}

export interface LedgerBillGroup {
  id: string;
  type: Transaction['type'];
  customer_id: number;
  date: string;
  totalAmount: number;
  items: Transaction[];
  isMultiItem: boolean;
}

const MULTI_ITEM_GROUP_WINDOW_MS = 3000;

function parsePreciseTimestampMs(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  const trimmed = dateStr.trim();
  // Only group timestamps that actually include time precision (HH:MM), never date-only strings
  if (!/\d{1,2}:\d{2}/.test(trimmed)) return null;
  const ms = new Date(trimmed).getTime();
  return Number.isNaN(ms) ? null : ms;
}

function isGroupableBillType(type: Transaction['type']): boolean {
  return type === 'GOODS_PROVIDED' || type === 'GOODS_RETURNED';
}

export function groupLedgerTransactions(
  transactions: Transaction[]
): LedgerBillGroup[] {
  if (transactions.length === 0) return [];

  const groups: LedgerBillGroup[] = [];
  let currentItems: Transaction[] = [];
  let currentLastMs: number | null = null;

  const flushCurrent = () => {
    if (currentItems.length === 0) return;
    const isMulti = currentItems.length > 1;
    // Inside a multi-item bill, order items in the natural order they were added (oldest/lowest id first)
    const orderedItems = isMulti
      ? [...currentItems].sort((a, b) => {
          const aMs = parsePreciseTimestampMs(a.date) ?? 0;
          const bMs = parsePreciseTimestampMs(b.date) ?? 0;
          if (aMs !== bMs) return aMs - bMs;
          return a.id - b.id;
        })
      : currentItems;

    const head = currentItems[0];
    const totalAmount = orderedItems.reduce(
      (sum, item) => sum + Number(item.total_amount || 0),
      0
    );

    groups.push({
      id: isMulti
        ? `bill-${orderedItems[0].id}-${orderedItems[orderedItems.length - 1].id}`
        : `tx-${head.id}`,
      type: head.type,
      customer_id: head.customer_id,
      date: head.date,
      totalAmount,
      items: orderedItems,
      isMultiItem: isMulti,
    });

    currentItems = [];
    currentLastMs = null;
  };

  for (const tx of transactions) {
    const txMs = parsePreciseTimestampMs(tx.date);
    const canGroupWithCurrent =
      currentItems.length > 0 &&
      isGroupableBillType(tx.type) &&
      tx.type === currentItems[0].type &&
      tx.customer_id === currentItems[0].customer_id &&
      currentLastMs !== null &&
      txMs !== null &&
      Math.abs(currentLastMs - txMs) <= MULTI_ITEM_GROUP_WINDOW_MS;

    if (canGroupWithCurrent) {
      currentItems.push(tx);
      currentLastMs = txMs;
    } else {
      flushCurrent();
      currentItems = [tx];
      currentLastMs = isGroupableBillType(tx.type) ? txMs : null;
    }
  }

  flushCurrent();
  return groups;
}

export interface BlockReminderStatus {
  stage: 'early' | 'urgent';
  daysSincePayment: number;
  daysRemaining: number;
  lastReferenceDate: string;
  hasPreviousPayment: boolean;
}

const BLOCK_CYCLE_DAYS = 90;
const EARLY_REMINDER_START_DAY = 60; // 30 days left
const EARLY_REMINDER_END_DAY = 61; // shown for 2 days (days 60 & 61), then hides
const URGENT_REMINDER_START_DAY = 75; // 15 days left -> continuous until paid or blocked

function parseLocalDayStartMs(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  const trimmed = dateStr.trim();
  const isoDateMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (isoDateMatch) {
    const y = Number(isoDateMatch[1]);
    const m = Number(isoDateMatch[2]);
    const d = Number(isoDateMatch[3]);
    if (y >= 2000 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return new Date(y, m - 1, d).getTime();
    }
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate()
  ).getTime();
}

export function computeBlockReminderStatus(
  transactions: Transaction[],
  netBalance: number,
  customerStatus: string | null | undefined,
  now: Date = new Date(),
  ledgerMeta?: LedgerWindowMeta | null
): BlockReminderStatus | null {
  if (isAccountRestricted(customerStatus)) return null;
  if (netBalance <= 0) return null;
  if (
    transactions.length === 0 &&
    !ledgerMeta?.latestPaymentDate &&
    !ledgerMeta?.oldestGoodsDate
  ) {
    return null;
  }

  let latestPaymentMs: number | null = null;
  let latestPaymentDate = '';
  let oldestGoodsMs: number | null = null;
  let oldestGoodsDate = '';

  if (ledgerMeta?.latestPaymentDate) {
    const metaPayMs = parseLocalDayStartMs(ledgerMeta.latestPaymentDate);
    if (metaPayMs !== null) {
      latestPaymentMs = metaPayMs;
      latestPaymentDate = ledgerMeta.latestPaymentDate;
    }
  }
  if (ledgerMeta?.oldestGoodsDate) {
    const metaGoodsMs = parseLocalDayStartMs(ledgerMeta.oldestGoodsDate);
    if (metaGoodsMs !== null) {
      oldestGoodsMs = metaGoodsMs;
      oldestGoodsDate = ledgerMeta.oldestGoodsDate;
    }
  }

  for (const tx of transactions) {
    const dayMs = parseLocalDayStartMs(tx.date);
    if (dayMs === null) continue;

    if (tx.type === 'PAYMENT_DEPOSIT' && Number(tx.total_amount || 0) > 0) {
      if (latestPaymentMs === null || dayMs > latestPaymentMs) {
        latestPaymentMs = dayMs;
        latestPaymentDate = tx.date;
      }
    } else if (tx.type === 'GOODS_PROVIDED' && Number(tx.total_amount || 0) > 0) {
      if (oldestGoodsMs === null || dayMs < oldestGoodsMs) {
        oldestGoodsMs = dayMs;
        oldestGoodsDate = tx.date;
      }
    }
  }

  const hasPreviousPayment = latestPaymentMs !== null;
  const refMs = hasPreviousPayment ? latestPaymentMs : oldestGoodsMs;
  const refDate = hasPreviousPayment ? latestPaymentDate : oldestGoodsDate;
  if (refMs === null) return null;

  const todayMs = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();
  const daysSincePayment = Math.max(
    0,
    Math.round((todayMs - refMs) / 86_400_000)
  );
  const daysRemaining = Math.max(0, BLOCK_CYCLE_DAYS - daysSincePayment);

  if (daysSincePayment >= URGENT_REMINDER_START_DAY) {
    return {
      stage: 'urgent',
      daysSincePayment,
      daysRemaining,
      lastReferenceDate: refDate,
      hasPreviousPayment,
    };
  }

  if (
    daysSincePayment >= EARLY_REMINDER_START_DAY &&
    daysSincePayment <= EARLY_REMINDER_END_DAY
  ) {
    return {
      stage: 'early',
      daysSincePayment,
      daysRemaining,
      lastReferenceDate: refDate,
      hasPreviousPayment,
    };
  }

  return null;
}

export function getTransactionTypeHindi(
  type: string,
  lang: 'hi' | 'en' = 'hi'
): string {
  switch (type) {
    case 'GOODS_PROVIDED':
      return lang === 'en' ? 'Purchase (Credit/Bill)' : 'खरीदारी (उधार/बिल)';
    case 'PAYMENT_DEPOSIT':
      return lang === 'en' ? 'Payment Deposit' : 'जमा भुगतान';
    case 'GOODS_RETURNED':
      return lang === 'en' ? 'Goods Returned' : 'सामान वापसी';
    default:
      return type;
  }
}

export function parseImageUris(
  imageUris: string | string[] | null | undefined,
  fallbackUri?: string | null
): string[] {
  const urls: string[] = [];

  const pushUrl = (raw: string) => {
    const cleaned = raw.trim().replace(/^["']|["']$/g, '');
    if (
      cleaned &&
      (cleaned.startsWith('http://') ||
        cleaned.startsWith('https://') ||
        cleaned.startsWith('/'))
    ) {
      if (!urls.includes(cleaned)) {
        urls.push(cleaned);
      }
    }
  };

  if (Array.isArray(imageUris)) {
    for (const item of imageUris) {
      if (typeof item === 'string') pushUrl(item);
    }
  } else if (typeof imageUris === 'string' && imageUris.trim()) {
    const trimmed = imageUris.trim();
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (typeof item === 'string') pushUrl(item);
          }
        }
      } catch {
        for (const part of trimmed.split(/[\n,|]+/)) {
          pushUrl(part);
        }
      }
    } else {
      for (const part of trimmed.split(/[\n,|]+/)) {
        pushUrl(part);
      }
    }
  }

  if (fallbackUri) {
    pushUrl(fallbackUri);
  }

  return urls;
}

export function getProductPricing(product: Product): {
  sellingPrice: number;
  mrp: number;
  hasDiscount: boolean;
  savingsAmount: number;
  savingsPercent: number;
} {
  const sellingPrice = Number(product.selling_price || product.price || 0);
  const mrp = Number(product.mrp || 0);
  const hasDiscount = mrp > sellingPrice && sellingPrice > 0;
  const savingsAmount = hasDiscount ? mrp - sellingPrice : 0;
  const savingsPercent = hasDiscount ? Math.round((savingsAmount / mrp) * 100) : 0;

  return {
    sellingPrice,
    mrp,
    hasDiscount,
    savingsAmount,
    savingsPercent,
  };
}

const CASH_ONLY_PATTERNS: RegExp[] = [
  /\[\s*(?:only\s*cash|cash\s*only|only\s*cash\s*available|no\s*credit|no\s*udhar(?:i)?)\s*\]/i,
  /#\s*(?:onlycash|cashonly|nocredit|noudhar(?:i)?|केवलनकद|सिर्फनकद|सिर्फ़नकद|केवलकैश|केवलनगद)/i,
  /\[\s*(?:केवल\s*नकद|सिर्फ़?\s*नकद|केवल\s*नगद|सिर्फ़?\s*नगद|केवल\s*कैश|सिर्फ़?\s*कैश|उधारी\s*नहीं|उधार\s*नहीं)\s*\]/i,
  /\b(?:only\s+cash(?:\s+available)?|cash\s+only|strictly\s+cash|no\s+credit|no\s+udhar(?:i)?|not\s+(?:available\s+)?on\s+credit)\b/i,
  /(?:केवल|सिर्फ़?|मात्र)\s*(?:नकद|नगद|कैश)/i,
  /उधार(?:ी)?\s*(?:में\s*)?(?:उपलब्ध\s*)?नहीं/i,
];

const RAW_CASH_ONLY_TAG_STRIP_PATTERN =
  /\s*(?:\[\s*(?:only\s*cash(?:\s*available)?|cash\s*only|no\s*credit|no\s*udhar(?:i)?|केवल\s*नकद|सिर्फ़?\s*नकद|केवल\s*नगद|सिर्फ़?\s*नगद|केवल\s*कैश|सिर्फ़?\s*कैश|उधारी\s*नहीं|उधार\s*नहीं)\s*\]|#\s*(?:onlycash|cashonly|nocredit|noudhar(?:i)?|केवलनकद|सिर्फनकद|सिर्फ़नकद|केवलकैश|केवलनगद))\s*/gi;

export function isProductCashOnly(product: Product): boolean {
  if (product.cash_only === true || product.only_cash === true) {
    return true;
  }
  const combined = `${product.description ?? ''}\n${product.name ?? ''}`;
  if (!combined.trim()) return false;
  return CASH_ONLY_PATTERNS.some((pattern) => pattern.test(combined));
}

const WARRANTY_DESCRIPTION_LINE_PATTERN =
  /^\s*(?:वारंटी|warranty)\s*[:：\-–—]\s*(.+?)\s*$/im;

const WARRANTY_DESCRIPTION_STRIP_PATTERN =
  /^\s*(?:वारंटी|warranty)\s*[:：\-–—]\s*.+$/gim;

export function getProductWarranty(product: Product): string | null {
  const direct =
    product.warranty?.trim() ||
    product.warranty_period?.trim() ||
    product.warranty_info?.trim() ||
    '';
  if (direct) return direct;

  if (product.description) {
    const match = product.description.match(WARRANTY_DESCRIPTION_LINE_PATTERN);
    if (match && match[1]?.trim()) {
      return match[1].trim();
    }
  }
  return null;
}

export function getCleanProductDescription(
  description: string | null | undefined
): string {
  if (!description) return '';
  return description
    .replace(RAW_CASH_ONLY_TAG_STRIP_PATTERN, ' ')
    .replace(WARRANTY_DESCRIPTION_STRIP_PATTERN, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const PAYMENT_QR_NAME_OR_CATEGORY_PATTERNS: RegExp[] = [
  /^\s*qr\s*$/i,
  /\bqr\s*code\b/i,
  /\bupi\s*qr\b/i,
  /\bpayment\s*qr\b/i,
  /\bpaytm\s*qr\b/i,
  /\bphone\s*pe\s*qr\b/i,
  /\bg\s*pay\s*qr\b/i,
  /\bgoogle\s*pay\s*qr\b/i,
  /\bbharat\s*pe\s*qr\b/i,
  /\bscan\s*(?:and|&|to)\s*pay\b/i,
  /क्यू\s*आर\s*कोड/i,
  /क्यु\s*आर\s*कोड/i,
  /क्यूआर\s*(?:कोड|पेमेंट|भुगतान)?/i,
  /यूपीआई\s*(?:क्यूआर|क्यू\s*आर|कोड)/i,
  /(?:पेमेंट|भुगतान)\s*(?:क्यूआर|क्यू\s*आर)/i,
];

const PAYMENT_QR_DESCRIPTION_TAG_PATTERNS: RegExp[] = [
  /\[\s*(?:payment\s*qr|upi\s*qr|qr\s*code|qr|क्यूआर\s*कोड|यूपीआई\s*क्यूआर)\s*\]/i,
  /#\s*(?:paymentqr|upiqr|qrcode|क्यूआरकोड)/i,
];

export function isPaymentQrProduct(product: Product): boolean {
  const name = (product.name ?? '').trim();
  const category = (product.category ?? '').trim();
  const description = (product.description ?? '').trim();

  if (
    PAYMENT_QR_NAME_OR_CATEGORY_PATTERNS.some(
      (pattern) => pattern.test(name) || pattern.test(category)
    )
  ) {
    return true;
  }

  if (
    description &&
    PAYMENT_QR_DESCRIPTION_TAG_PATTERNS.some((pattern) =>
      pattern.test(description)
    )
  ) {
    return true;
  }

  return false;
}

export interface PaymentQrConfig {
  images: string[];
  upiId: string | null;
}

const UPI_ID_REGEX = /\b[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}\b/;

export function extractPaymentQrConfig(
  products: Product[],
  shopProfile: ShopProfile | null
): PaymentQrConfig {
  const images: string[] = [];
  const pushUnique = (url: string | null | undefined) => {
    const cleaned = (url ?? '').trim();
    if (!cleaned) return;
    if (
      (cleaned.startsWith('http://') ||
        cleaned.startsWith('https://') ||
        cleaned.startsWith('/')) &&
      !images.includes(cleaned)
    ) {
      images.push(cleaned);
    }
  };

  let extractedUpiId: string | null = null;
  const qrProducts = products
    .filter(isPaymentQrProduct)
    .slice()
    .sort((a, b) => {
      const ta = a.created_at ? Date.parse(a.created_at) : 0;
      const tb = b.created_at ? Date.parse(b.created_at) : 0;
      const safeA = Number.isFinite(ta) ? ta : 0;
      const safeB = Number.isFinite(tb) ? tb : 0;
      if (safeB !== safeA) return safeB - safeA;
      return (b.id || 0) - (a.id || 0);
    });

  for (const prod of qrProducts) {
    if (!extractedUpiId) {
      const text = `${prod.description ?? ''} ${prod.name ?? ''}`;
      const match = text.match(UPI_ID_REGEX);
      if (match && match[0]) {
        extractedUpiId = match[0].trim();
      }
    }
  }

  const profileQrUrl = shopProfile?.qr_code_url?.trim() || null;
  const latestQrProduct = qrProducts[0] || null;
  const latestProductImgs = latestQrProduct
    ? parseImageUris(latestQrProduct.image_uris, latestQrProduct.image_uri)
    : [];

  const profileUpdatedMs = shopProfile?.updated_at
    ? Date.parse(shopProfile.updated_at)
    : 0;
  const productCreatedMs = latestQrProduct?.created_at
    ? Date.parse(latestQrProduct.created_at)
    : 0;

  const productIsStrictlyNewer =
    latestProductImgs.length > 0 &&
    Number.isFinite(productCreatedMs) &&
    productCreatedMs > 0 &&
    (!profileQrUrl ||
      (Number.isFinite(profileUpdatedMs) &&
        profileUpdatedMs > 0 &&
        productCreatedMs > profileUpdatedMs));

  if (productIsStrictlyNewer) {
    // Latest uploaded QR product takes primary slot; keep shopProfile QR only as silent error fallback
    for (const img of latestProductImgs) {
      pushUnique(img);
    }
    pushUnique(profileQrUrl);
  } else {
    // Official shop_profile.qr_code_url takes primary slot; keep latest QR product only as silent error fallback
    pushUnique(profileQrUrl);
    for (const img of latestProductImgs) {
      pushUnique(img);
    }
  }

  const profileUpi = shopProfile?.upi_id?.trim() || null;

  return {
    images,
    upiId: profileUpi || extractedUpiId,
  };
}

export {
  bilingualProductMatch,
  getSimilarProducts,
  localizeCatalogText,
} from './bilingualCatalog';

interface NavigatorUADataLike {
  platform?: string;
  mobile?: boolean;
  getHighEntropyValues?: (
    hints: string[]
  ) => Promise<{
    model?: string;
    platform?: string;
    platformVersion?: string;
  }>;
}

let cachedResolvedDeviceModel: string | null = null;
let cachedResolvedDeviceInfo: string | null = null;
let deviceModelResolvePromise: Promise<{
  deviceModel: string;
  deviceInfo: string;
}> | null = null;

function parseDeviceFromUserAgent(): {
  model: string | null;
  os: string;
  browser: string;
} {
  if (typeof navigator === 'undefined') {
    return {model: null, os: 'Unknown Device', browser: ''};
  }
  const ua = navigator.userAgent || '';
  let os = 'Web Browser';
  let model: string | null = null;

  if (/Android/i.test(ua)) {
    const verMatch = ua.match(/Android\s([\d.]+)/i);
    os = `Android ${verMatch ? verMatch[1] : ''}`.trim();
    // Extract Android device model token when not frozen to generic "K"
    const modelMatch = ua.match(/Android\s[\d.]+;\s*([^;)]+?)(?:\s+Build\/|[;)])/i);
    const rawModel = modelMatch?.[1]?.trim() || '';
    if (
      rawModel &&
      rawModel !== 'K' &&
      rawModel !== 'wv' &&
      !/^(?:en|hi|Mobile|Linux|U)$/i.test(rawModel)
    ) {
      model = rawModel;
    }
  } else if (/iPhone/i.test(ua)) {
    const verMatch = ua.match(/OS\s([\d_]+)/i);
    const ver = verMatch ? verMatch[1].replace(/_/g, '.') : '';
    os = ver ? `iOS ${ver}` : 'iOS';
    model = 'Apple iPhone';
  } else if (/iPad/i.test(ua)) {
    const verMatch = ua.match(/OS\s([\d_]+)/i);
    const ver = verMatch ? verMatch[1].replace(/_/g, '.') : '';
    os = ver ? `iPadOS ${ver}` : 'iPadOS';
    model = 'Apple iPad';
  } else if (/Windows/i.test(ua)) {
    os = 'Windows';
    model = 'Windows PC';
  } else if (/Mac OS X/i.test(ua)) {
    os = 'macOS';
    model = 'Apple Mac';
  } else if (/Linux/i.test(ua)) {
    os = 'Linux';
  }

  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = 'Safari';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';

  return {model, os, browser};
}

export async function resolveDetailedDeviceInfo(): Promise<{
  deviceModel: string;
  deviceInfo: string;
}> {
  if (cachedResolvedDeviceModel && cachedResolvedDeviceInfo) {
    return {
      deviceModel: cachedResolvedDeviceModel,
      deviceInfo: cachedResolvedDeviceInfo,
    };
  }
  if (deviceModelResolvePromise) {
    return deviceModelResolvePromise;
  }

  deviceModelResolvePromise = (async () => {
    const uaParsed = parseDeviceFromUserAgent();
    let model = uaParsed.model;
    let os = uaParsed.os;

    try {
      const nav = navigator as Navigator & {
        userAgentData?: NavigatorUADataLike;
      };
      if (nav.userAgentData?.getHighEntropyValues) {
        const hints = await Promise.race([
          nav.userAgentData.getHighEntropyValues([
            'model',
            'platform',
            'platformVersion',
          ]),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 1200)),
        ]);
        if (hints) {
          const hintModel = (hints.model || '').trim();
          const hintPlatform = (hints.platform || '').trim();
          const hintVer = (hints.platformVersion || '').trim();

          if (hintModel && hintModel !== 'K') {
            model = hintModel;
          }
          if (hintPlatform) {
            const majorVer = hintVer.split('.')[0];
            if (
              hintPlatform.toLowerCase() === 'android' &&
              majorVer &&
              majorVer !== '0'
            ) {
              os = `Android ${majorVer}`;
            } else if (!os || os === 'Web Browser') {
              os = hintPlatform;
            }
          }
        }
      }
    } catch {
      // fall back cleanly to parsed User-Agent
    }

    const cleanModel = model
      ? `${model} (${os})`
      : `${os}${uaParsed.browser ? ` (${uaParsed.browser})` : ''}`;
    const cleanInfo = model
      ? `${model} (${os}${uaParsed.browser ? ` · ${uaParsed.browser}` : ''})`
      : cleanModel;

    cachedResolvedDeviceModel = cleanModel;
    cachedResolvedDeviceInfo = cleanInfo;
    return {deviceModel: cleanModel, deviceInfo: cleanInfo};
  })();

  return deviceModelResolvePromise;
}

export function getReadableDeviceInfo(): string {
  if (cachedResolvedDeviceInfo) return cachedResolvedDeviceInfo;
  const parsed = parseDeviceFromUserAgent();
  if (parsed.model) {
    return `${parsed.model} (${parsed.os}${
      parsed.browser ? ` · ${parsed.browser}` : ''
    })`;
  }
  return `${parsed.os}${parsed.browser ? ` (${parsed.browser})` : ''}`;
}

export function getReadableDeviceModel(): string {
  if (cachedResolvedDeviceModel) return cachedResolvedDeviceModel;
  const parsed = parseDeviceFromUserAgent();
  if (parsed.model) {
    return `${parsed.model} (${parsed.os})`;
  }
  return `${parsed.os}${parsed.browser ? ` (${parsed.browser})` : ''}`;
}

export async function reverseGeocode(lat: number, lon: number): Promise<string> {
  // 1) Primary: OpenStreetMap Nominatim (street/colony-level accuracy)
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
          lat
        )}&lon=${encodeURIComponent(lon)}&zoom=18&addressdetails=1&accept-language=hi`,
        {
          signal: controller.signal,
          headers: {
            Accept: 'application/json',
          },
        }
      );
      if (res.ok) {
        const data = await res.json();
        if (
          data &&
          typeof data.display_name === 'string' &&
          data.display_name.trim()
        ) {
          return data.display_name.trim();
        }
      }
    } finally {
      clearTimeout(timeoutId);
    }
  } catch {
    // fall through to backup reverse geocoder
  }

  // 2) Backup: Photon (Komoot OSM reverse geocoder, fast & CORS-friendly)
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(
        `https://photon.komoot.io/reverse?lat=${encodeURIComponent(
          lat
        )}&lon=${encodeURIComponent(lon)}`,
        {
          signal: controller.signal,
          headers: {Accept: 'application/json'},
        }
      );
      if (res.ok) {
        const data = await res.json();
        const props = data?.features?.[0]?.properties;
        if (props && typeof props === 'object') {
          const parts = [
            props.name,
            props.street,
            props.district,
            props.locality,
            props.city,
            props.county,
            props.state,
            props.postcode,
          ]
            .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
            .filter((v, idx, arr) => arr.indexOf(v) === idx);
          if (parts.length > 0) {
            return parts.join(', ');
          }
        }
      }
    } finally {
      clearTimeout(timeoutId);
    }
  } catch {
    // fall through to BigDataCloud client reverse geocoder
  }

  // 3) Backup: BigDataCloud browser-only client reverse geocoder
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(
          lat
        )}&longitude=${encodeURIComponent(lon)}&localityLanguage=hi`,
        {
          signal: controller.signal,
          headers: {Accept: 'application/json'},
        }
      );
      if (res.ok) {
        const data = await res.json();
        const parts = [
          data?.locality,
          data?.city,
          data?.principalSubdivision,
          data?.postcode,
        ]
          .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
          .filter((v, idx, arr) => arr.indexOf(v) === idx);
        if (parts.length > 0) {
          return parts.join(', ');
        }
      }
    } finally {
      clearTimeout(timeoutId);
    }
  } catch {
    // fall through to raw coordinates
  }

  return `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
}

function requestPositionOnce(
  options: PositionOptions
): Promise<{
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  denied: boolean;
}> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve({latitude: null, longitude: null, accuracy: null, denied: false});
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const acc =
          typeof pos.coords.accuracy === 'number' &&
          Number.isFinite(pos.coords.accuracy)
            ? pos.coords.accuracy
            : null;
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: acc,
          denied: false,
        });
      },
      (err) => {
        resolve({
          latitude: null,
          longitude: null,
          accuracy: null,
          denied: err?.code === 1,
        });
      },
      options
    );
  });
}

function watchAccurateBrowserLocation(options?: {
  maxWaitMs?: number;
  targetAccuracyMeters?: number;
}): Promise<{
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  denied: boolean;
}> {
  const maxWaitMs = options?.maxWaitMs ?? 18000;
  const targetAccuracy = options?.targetAccuracyMeters ?? 60;

  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve({latitude: null, longitude: null, accuracy: null, denied: false});
      return;
    }

    let settled = false;
    let watchId: number | null = null;
    let best: {
      latitude: number;
      longitude: number;
      accuracy: number;
    } | null = null;

    const finish = (result: {
      latitude: number | null;
      longitude: number | null;
      accuracy: number | null;
      denied: boolean;
    }) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (watchId !== null) {
        try {
          navigator.geolocation.clearWatch(watchId);
        } catch {
          // ignore
        }
        watchId = null;
      }
      resolve(result);
    };

    const timer = window.setTimeout(() => {
      if (best) {
        finish({
          latitude: best.latitude,
          longitude: best.longitude,
          accuracy: best.accuracy,
          denied: false,
        });
      } else {
        finish({latitude: null, longitude: null, accuracy: null, denied: false});
      }
    }, maxWaitMs);

    try {
      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          const acc =
            typeof pos.coords.accuracy === 'number' &&
            Number.isFinite(pos.coords.accuracy)
              ? pos.coords.accuracy
              : 9999;

          if (!best || acc < best.accuracy) {
            best = {
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              accuracy: acc,
            };
          }

          if (acc <= targetAccuracy) {
            finish({
              latitude: best.latitude,
              longitude: best.longitude,
              accuracy: best.accuracy,
              denied: false,
            });
          }
        },
        (err) => {
          if (err?.code === 1) {
            finish({
              latitude: null,
              longitude: null,
              accuracy: null,
              denied: true,
            });
          }
          // Ignore transient POSITION_UNAVAILABLE / TIMEOUT errors while watchPosition keeps trying until maxWaitMs
        },
        {
          enableHighAccuracy: true,
          timeout: maxWaitMs,
          maximumAge: 0,
        }
      );
    } catch {
      finish({latitude: null, longitude: null, accuracy: null, denied: false});
    }
  });
}

export async function getBrowserLocation(options?: {
  maxWaitMs?: number;
  targetAccuracyMeters?: number;
}): Promise<{
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  denied: boolean;
}> {
  // Step 1: Actively refine GPS with watchPosition so Android doesn't stop at the first coarse cell-tower reading
  const precise = await watchAccurateBrowserLocation(options);
  if (precise.latitude !== null && precise.longitude !== null) {
    return precise;
  }
  if (precise.denied) {
    return precise;
  }

  // Step 2: Single fresh network/Wi-Fi fallback if GPS satellite lock timed out completely indoors
  const coarse = await requestPositionOnce({
    enableHighAccuracy: false,
    timeout: 6000,
    maximumAge: 0,
  });
  return coarse;
}

export interface CapturedLocation {
  latitude: number | null;
  longitude: number | null;
  accuracy?: number | null;
  address: string | null;
  source: 'gps' | 'ip' | 'none';
}

async function getIpFallbackLocation(): Promise<CapturedLocation> {
  // 1) ipwho.is (HTTPS, CORS *, no API key required)
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch('https://ipwho.is/', {
        signal: controller.signal,
        headers: {Accept: 'application/json'},
      });
      if (res.ok) {
        const data = await res.json();
        if (
          data?.success !== false &&
          typeof data?.latitude === 'number' &&
          typeof data?.longitude === 'number'
        ) {
          const parts = [data.city, data.region, data.postal, data.country]
            .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
            .filter((v, idx, arr) => arr.indexOf(v) === idx);
          return {
            latitude: data.latitude,
            longitude: data.longitude,
            address:
              parts.length > 0
                ? `${parts.join(', ')} (Approx Network Location)`
                : `${data.latitude.toFixed(5)}, ${data.longitude.toFixed(5)}`,
            source: 'ip',
          };
        }
      }
    } finally {
      clearTimeout(timeoutId);
    }
  } catch {
    // try secondary IP provider
  }

  // 2) ipapi.co fallback
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch('https://ipapi.co/json/', {
        signal: controller.signal,
        headers: {Accept: 'application/json'},
      });
      if (res.ok) {
        const data = await res.json();
        if (
          typeof data?.latitude === 'number' &&
          typeof data?.longitude === 'number'
        ) {
          const parts = [
            data.city,
            data.region,
            data.postal,
            data.country_name,
          ]
            .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
            .filter((v, idx, arr) => arr.indexOf(v) === idx);
          return {
            latitude: data.latitude,
            longitude: data.longitude,
            address:
              parts.length > 0
                ? `${parts.join(', ')} (Approx Network Location)`
                : `${data.latitude.toFixed(5)}, ${data.longitude.toFixed(5)}`,
            source: 'ip',
          };
        }
      }
    } finally {
      clearTimeout(timeoutId);
    }
  } catch {
    // ignore
  }

  return {latitude: null, longitude: null, address: null, source: 'none'};
}

export async function captureCustomerLocation(options?: {
  skipPromptIfDenied?: boolean;
  maxWaitMs?: number;
  targetAccuracyMeters?: number;
  allowIpFallback?: boolean;
}): Promise<CapturedLocation> {
  let permissionDenied = false;
  if (
    options?.skipPromptIfDenied &&
    typeof navigator !== 'undefined' &&
    'permissions' in navigator &&
    navigator.permissions?.query
  ) {
    try {
      const status = await navigator.permissions.query({
        name: 'geolocation' as PermissionName,
      });
      if (status.state === 'denied') {
        permissionDenied = true;
      }
    } catch {
      // ignore unsupported permissions query
    }
  }

  if (!permissionDenied) {
    const coords = await getBrowserLocation({
      maxWaitMs: options?.maxWaitMs,
      targetAccuracyMeters: options?.targetAccuracyMeters,
    });
    if (coords.latitude !== null && coords.longitude !== null) {
      const address = await reverseGeocode(coords.latitude, coords.longitude);
      return {
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracy: coords.accuracy,
        address,
        source: 'gps',
      };
    }
  }

  if (options?.allowIpFallback === false) {
    return {latitude: null, longitude: null, accuracy: null, address: null, source: 'none'};
  }

  // Fallback to approximate network/IP location when GPS is denied, blocked in iframe, or unavailable
  return getIpFallbackLocation();
}
