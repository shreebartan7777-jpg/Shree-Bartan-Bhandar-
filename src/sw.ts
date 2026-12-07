import {CacheableResponsePlugin} from 'workbox-cacheable-response';
import {clientsClaim} from 'workbox-core';
import {ExpirationPlugin} from 'workbox-expiration';
import {cleanupOutdatedCaches, precacheAndRoute} from 'workbox-precaching';
import {registerRoute} from 'workbox-routing';
import {CacheFirst, NetworkFirst} from 'workbox-strategies';

interface PrecacheEntryLike {
  url: string;
  revision?: string | null;
}

interface SWWindowClientLike {
  url: string;
  focused?: boolean;
  focus: () => Promise<SWWindowClientLike>;
  navigate?: (url: string) => Promise<SWWindowClientLike | null>;
  postMessage?: (message: unknown) => void;
}

interface SWPushEventLike extends Event {
  data?: {
    json: () => unknown;
    text: () => string;
  } | null;
  waitUntil: (promise: Promise<unknown>) => void;
}

interface SWNotificationEventLike extends Event {
  notification: {
    data?: {url?: string; fcmData?: Record<string, unknown>};
    close: () => void;
  };
  waitUntil: (promise: Promise<unknown>) => void;
}

interface SWGlobalScopeLike {
  __WB_MANIFEST: Array<PrecacheEntryLike | string>;
  location: Location;
  skipWaiting: () => Promise<void>;
  registration: {
    showNotification: (
      title: string,
      options?: NotificationOptions & {
        vibrate?: number[];
        renotify?: boolean;
        silent?: boolean;
        image?: string;
      }
    ) => Promise<void>;
    getNotifications?: (filter?: {tag?: string}) => Promise<
      Array<{
        tag?: string;
        title?: string;
        body?: string;
        data?: {createdAt?: number; dedupeKey?: string};
      }>
    >;
  };
  clients: {
    matchAll: (options?: {
      type?: string;
      includeUncontrolled?: boolean;
    }) => Promise<SWWindowClientLike[]>;
    openWindow: (url: string) => Promise<SWWindowClientLike | null>;
  };
  addEventListener: (
    type: string,
    listener: (event: Event) => void
  ) => void;
}

const sw = self as unknown as SWGlobalScopeLike;

void sw.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();
precacheAndRoute((self as unknown as SWGlobalScopeLike).__WB_MANIFEST);

const SHOP_CATALOG_API_CACHE = 'shop-catalog-api-cache';

sw.addEventListener('activate', (rawEvent) => {
  const event = rawEvent as Event & {waitUntil?: (p: Promise<unknown>) => void};
  if (typeof caches !== 'undefined' && typeof event.waitUntil === 'function') {
    event.waitUntil(
      caches.delete(SHOP_CATALOG_API_CACHE).catch(() => false)
    );
  }
});

// Runtime Caching: Public read-only Shop & Catalog API only
// (Private /api/customer/* and /api/whatsapp-auth/* routes are NEVER cached)
registerRoute(
  ({url, sameOrigin, request}) =>
    sameOrigin &&
    request.method === 'GET' &&
    url.pathname.startsWith('/api/shop/'),
  new NetworkFirst({
    cacheName: SHOP_CATALOG_API_CACHE,
    networkTimeoutSeconds: 5,
    plugins: [
      new ExpirationPlugin({
        maxEntries: 60,
        maxAgeSeconds: 60 * 60 * 24,
      }),
      new CacheableResponsePlugin({
        statuses: [0, 200],
      }),
    ],
  })
);

// Runtime Caching: Cloudinary product & banner images
registerRoute(
  ({url}) => url.origin === 'https://res.cloudinary.com',
  new CacheFirst({
    cacheName: 'cloudinary-media-cache',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 150,
        maxAgeSeconds: 60 * 60 * 24 * 30,
      }),
      new CacheableResponsePlugin({
        statuses: [0, 200],
      }),
    ],
  })
);

// Runtime Caching: Google Fonts stylesheets & font files
registerRoute(
  ({url}) =>
    url.origin === 'https://fonts.googleapis.com' ||
    url.origin === 'https://fonts.gstatic.com',
  new CacheFirst({
    cacheName: 'google-fonts-cache',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 20,
        maxAgeSeconds: 60 * 60 * 24 * 365,
      }),
      new CacheableResponsePlugin({
        statuses: [0, 200],
      }),
    ],
  })
);

interface RawPushPayload {
  title?: string;
  body?: string;
  url?: string;
  tag?: string;
  image?: string;
  fcmMessageId?: string;
  notification?: {
    title?: string;
    body?: string;
    image?: string;
    tag?: string;
  };
  data?: Record<string, unknown>;
  fcmOptions?: {
    link?: string;
  };
}

function resolvePushTargetUrl(
  payload: RawPushPayload,
  data: Record<string, unknown>
): string {
  const typeStr = String(data.type || '').toUpperCase();
  const clickAction = String(
    data.click_action || data.clickAction || ''
  ).toUpperCase();
  const rawProdId = data.productId ?? data.product_id ?? data.itemId;
  const prodIdStr =
    rawProdId !== undefined && rawProdId !== null
      ? String(rawProdId).trim()
      : '';
  const prodName = String(
    data.productName ?? data.product_name ?? ''
  ).trim();

  if (
    typeStr === 'PRODUCT_OFFER' ||
    typeStr === 'NEW_PRODUCT' ||
    typeStr === 'OFFER' ||
    clickAction === 'OPEN_PRODUCT' ||
    Boolean(prodIdStr && prodIdStr !== '0')
  ) {
    if (prodIdStr && prodIdStr !== '0') {
      const encoded = encodeURIComponent(prodIdStr);
      return `/?open=product&productId=${encoded}#product-${encoded}`;
    }
    if (prodName) {
      return `/?open=product&productName=${encodeURIComponent(prodName)}#catalog`;
    }
    return '/?open=catalog#catalog';
  }

  if (
    typeStr === 'PAYMENT_REMINDER' ||
    clickAction === 'OPEN_CUSTOMER_DUES' ||
    typeStr === 'TRANSACTION_ALERT' ||
    clickAction === 'OPEN_TRANSACTION'
  ) {
    return '/#ledger';
  }
  if (payload.url && typeof payload.url === 'string') {
    if (payload.url.startsWith('/#product-')) {
      const pid = payload.url.slice('/#product-'.length);
      if (pid) {
        return `/?open=product&productId=${encodeURIComponent(pid)}#product-${encodeURIComponent(pid)}`;
      }
    }
    return payload.url;
  }
  if (payload.fcmOptions?.link) {
    try {
      const parsed = new URL(payload.fcmOptions.link, sw.location.origin);
      if (parsed.origin === sw.location.origin) {
        return `${parsed.pathname}${parsed.search}${parsed.hash}` || '/';
      }
    } catch {
      // ignore invalid link
    }
  }
  return '/';
}

// Track recently displayed pushes in SW memory so duplicate multi-token deliveries coalesce silently
const recentSwPushes = new Map<
  string,
  {tag: string; ts: number; typeStr: string; amt: string; prodId: string; normTitle: string; normBody: string}
>();

function normalizePushAmount(text: string, data: Record<string, unknown>): string {
  const rawAmt = data.amount ?? data.dues ?? data.updatedDues ?? data.sellingPrice;
  if (rawAmt !== undefined && rawAmt !== null && String(rawAmt).trim() !== '') {
    const num = Number(String(rawAmt).replace(/[^\d.]/g, ''));
    if (Number.isFinite(num) && num > 0) return String(Math.round(num));
  }
  const match = text.match(/(?:₹|Rs\.?|INR)\s*([\d,]+(?:\.\d+)?)/i);
  if (match) {
    const num = Number(match[1].replace(/,/g, ''));
    if (Number.isFinite(num) && num > 0) return String(Math.round(num));
  }
  return '';
}

function buildSwPushMeta(
  title: string,
  body: string,
  data: Record<string, unknown>
) {
  const docId = String(data.id || data.notificationId || '').trim();
  const typeStr = String(data.type || '').toUpperCase();
  const prodIdRaw = String(data.productId ?? data.product_id ?? '').trim();
  const prodId = prodIdRaw && prodIdRaw !== '0' ? prodIdRaw : '';
  const amt = normalizePushAmount(`${title} ${body}`, data);
  const normTitle = title.trim().toLowerCase().replace(/\s+/g, ' ');
  const normBody = body.trim().toLowerCase().replace(/\s+/g, ' ');
  const key = docId
    ? `doc:${docId}`
    : prodId
    ? `prod:${prodId}`
    : `${typeStr}|${amt}|${normTitle}|${normBody}`;
  return {key, typeStr, amt, prodId, normTitle, normBody};
}

const SESSION_SCOPE_CACHE = 'sbb-session-scope-v1';
const SESSION_SCOPE_URL = '/sbb-active-session.json';

interface SwSessionScope {
  phone10?: string;
  customerId?: number | null;
  customerName?: string;
}

function normalizeSwPhone10(raw: unknown): string {
  if (typeof raw !== 'string' && typeof raw !== 'number') return '';
  const digits = String(raw).replace(/\D/g, '');
  if (digits.length >= 10) return digits.slice(-10);
  return '';
}

async function readActiveSwSession(): Promise<SwSessionScope | null> {
  try {
    const cache = await caches.open(SESSION_SCOPE_CACHE);
    const resp = await cache.match(SESSION_SCOPE_URL);
    if (!resp) return null;
    return (await resp.json()) as SwSessionScope;
  } catch {
    return null;
  }
}

function isSwPushAllowedForSession(
  title: string,
  body: string,
  data: Record<string, unknown>,
  session: SwSessionScope | null
): boolean {
  if (!session || !session.phone10) return true;

  const phoneFields = [
    data.targetPhone,
    data.customerPhone,
    data.phone,
    data.mobile,
    data.phoneNumber,
    data.recipientPhone,
    data.toPhone,
    data.to,
  ];
  let hasMatchingPhone = false;
  for (const raw of phoneFields) {
    const norm = normalizeSwPhone10(raw);
    if (norm.length === 10) {
      if (norm !== session.phone10) {
        return false;
      }
      hasMatchingPhone = true;
    }
  }

  const rawTopic = String(data.targetTopic || '').trim();
  if (rawTopic.startsWith('customer_')) {
    const topicSuffix = rawTopic.slice('customer_'.length).trim();
    const topicDigits = normalizeSwPhone10(topicSuffix);
    const idMatches =
      session.customerId != null && topicSuffix === String(session.customerId);
    if (topicDigits !== session.phone10 && !idMatches) {
      return false;
    }
    hasMatchingPhone = hasMatchingPhone || topicDigits === session.phone10;
  }

  const rawCustId = data.customerId ?? data.customer_id ?? data.targetCustomerId;
  if (
    !hasMatchingPhone &&
    rawCustId !== undefined &&
    rawCustId !== null &&
    String(rawCustId).trim() !== '' &&
    session.customerId != null
  ) {
    if (String(rawCustId).trim() !== String(session.customerId)) {
      return false;
    }
  }

  if (!hasMatchingPhone && session.customerName) {
    const combined = `${title}\n${body}`;
    const hiMatch = combined.match(/प्रिय\s+([^\n,।!]+?)\s+जी(?:\s*[,।!]|$)/i);
    if (hiMatch && hiMatch[1]) {
      const rec = hiMatch[1].trim().toLowerCase().replace(/\s+/g, ' ');
      const exp = session.customerName.trim().toLowerCase().replace(/\s+/g, ' ');
      if (rec && rec !== 'ग्राहक' && rec !== exp && !exp.includes(rec) && !rec.includes(exp)) {
        return false;
      }
    }
  }

  return true;
}

const recentGlobalSwPushTimestamps: number[] = [];

// Background Web Push + FCM Listener (works even when app / APK / Chrome is closed)
sw.addEventListener('push', (rawEvent) => {
  const event = rawEvent as SWPushEventLike;
  let title = 'श्री बर्तन भंडार';
  let body = 'आपके खाते में नया अपडेट आया है।';
  let url = '/';
  let tag = `sbb-push-${Date.now()}`;
  let image: string | undefined;
  let fcmData: Record<string, unknown> = {};

  if (event.data) {
    try {
      const payload = event.data.json() as RawPushPayload;
      fcmData = (payload.data || {}) as Record<string, unknown>;

      const notifTitle =
        payload.notification?.title ||
        (typeof fcmData.title === 'string' ? fcmData.title : '') ||
        payload.title;
      const notifBody =
        payload.notification?.body ||
        (typeof fcmData.body === 'string' ? fcmData.body : '') ||
        payload.body;

      if (notifTitle) title = notifTitle;
      if (notifBody) body = notifBody;

      const rawImg =
        payload.notification?.image ||
        payload.image ||
        fcmData.imageUrl ||
        fcmData.image_url ||
        fcmData.image;
      if (
        typeof rawImg === 'string' &&
        (rawImg.startsWith('https://') || rawImg.startsWith('http://'))
      ) {
        image = rawImg;
      }

      const candidateTag =
        payload.fcmMessageId ||
        payload.notification?.tag ||
        payload.tag ||
        (typeof fcmData.tag === 'string' ? fcmData.tag : '');
      if (candidateTag) {
        tag = `${candidateTag}-${Date.now()}`;
      }

      url = resolvePushTargetUrl(payload, fcmData);
    } catch {
      const text = event.data.text();
      if (text) body = text;
    }
  }

  const handlePush = async () => {
    const now = Date.now();
    const activeSession = await readActiveSwSession();
    if (!isSwPushAllowedForSession(title, body, fcmData, activeSession)) {
      return;
    }

    while (
      recentGlobalSwPushTimestamps.length > 0 &&
      now - recentGlobalSwPushTimestamps[0] > 15000
    ) {
      recentGlobalSwPushTimestamps.shift();
    }
    if (recentGlobalSwPushTimestamps.length >= 4) {
      return;
    }
    recentGlobalSwPushTimestamps.push(now);

    const meta = buildSwPushMeta(title, body, fcmData);
    let matchedTag: string | null = null;

    const exactPrev = recentSwPushes.get(meta.key);
    if (exactPrev && now - exactPrev.ts < 30000) {
      matchedTag = exactPrev.tag;
    }

    if (!matchedTag) {
      for (const v of recentSwPushes.values()) {
        if (now - v.ts > 30000) continue;
        if (meta.prodId && v.prodId && meta.prodId === v.prodId) {
          matchedTag = v.tag;
          break;
        }
        if (meta.normTitle === v.normTitle && meta.normBody === v.normBody) {
          matchedTag = v.tag;
          break;
        }
        if (
          meta.amt &&
          v.amt &&
          meta.amt === v.amt &&
          meta.typeStr &&
          meta.typeStr === v.typeStr
        ) {
          matchedTag = v.tag;
          break;
        }
      }
    }

    if (!matchedTag && sw.registration.getNotifications) {
      try {
        const activeNotifs = await sw.registration.getNotifications();
        for (const n of activeNotifs) {
          const createdTs = Number(n.data?.createdAt || 0);
          if (createdTs && now - createdTs > 45000) continue;
          const nTitle = String(n.title || '').trim().toLowerCase().replace(/\s+/g, ' ');
          const nBody = String(n.body || '').trim().toLowerCase().replace(/\s+/g, ' ');
          const nAmt = normalizePushAmount(`${nTitle} ${nBody}`, {});
          if (
            (nTitle === meta.normTitle && nBody === meta.normBody) ||
            (meta.amt && nAmt && meta.amt === nAmt)
          ) {
            if (n.tag) {
              matchedTag = n.tag;
              break;
            }
          }
        }
      } catch {
        // ignore getNotifications failures
      }
    }

    const isDuplicate = Boolean(matchedTag);
    if (matchedTag) {
      tag = matchedTag;
    } else {
      recentSwPushes.set(meta.key, {
        tag,
        ts: now,
        typeStr: meta.typeStr,
        amt: meta.amt,
        prodId: meta.prodId,
        normTitle: meta.normTitle,
        normBody: meta.normBody,
      });
      for (const [k, v] of recentSwPushes.entries()) {
        if (now - v.ts > 60000) recentSwPushes.delete(k);
      }
    }

    const baseNotifOptions: NotificationOptions & {
      vibrate?: number[];
      renotify?: boolean;
      silent?: boolean;
      image?: string;
    } = {
      body,
      icon: '/sbb-icon-192.png',
      badge: '/sbb-icon-192.png',
      tag,
      renotify: !isDuplicate,
      silent: isDuplicate,
      vibrate: isDuplicate ? undefined : [200, 100, 200],
      data: {url, fcmData, createdAt: now, dedupeKey: meta.key},
    };
    const richNotifOptions = image
      ? {...baseNotifOptions, image}
      : baseNotifOptions;

    const showNotifWithFallback = async () => {
      try {
        await sw.registration.showNotification(title, richNotifOptions);
      } catch {
        await sw.registration.showNotification(title, baseNotifOptions);
      }
    };

    await showNotifWithFallback();

    if (!isDuplicate) {
      await sw.clients
        .matchAll({type: 'window', includeUncontrolled: true})
        .then((clientList) => {
          for (const client of clientList) {
            client.postMessage?.({
              type: 'SBB_PUSH_RECEIVED',
              payload: {title, body, url, tag, image, data: fcmData},
            });
          }
        })
        .catch(() => undefined);
    }
  };

  event.waitUntil(handlePush());
});

// Notification Click Listener: focus open app window & route or launch PWA
sw.addEventListener('notificationclick', (rawEvent) => {
  const event = rawEvent as SWNotificationEventLike;
  event.notification.close();

  const parsedTarget = new URL(
    event.notification.data?.url || '/',
    sw.location.origin
  );
  const targetUrl = parsedTarget.href;

  event.waitUntil(
    sw.clients
      .matchAll({type: 'window', includeUncontrolled: true})
      .then(async (clientList) => {
        for (const client of clientList) {
          if (client.url.startsWith(sw.location.origin)) {
            let clientPath = '/';
            try {
              clientPath = new URL(client.url).pathname;
            } catch {
              // ignore
            }
            if (clientPath !== parsedTarget.pathname && client.navigate) {
              await client.navigate(targetUrl).catch(() => null);
            }
            const focused = await client.focus().catch(() => client);
            (focused || client).postMessage?.({
              type: 'SBB_NAVIGATE',
              url: targetUrl,
              fcmData: event.notification.data?.fcmData,
            });
            return focused || client;
          }
        }
        return sw.clients.openWindow(targetUrl);
      })
  );
});
