import {getApp, getApps, initializeApp, type FirebaseApp} from 'firebase/app';
import {
  collection,
  doc,
  getDoc,
  getFirestore,
  onSnapshot,
  query,
  setDoc,
  where,
  type Firestore,
  type Query,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  deleteToken,
  getMessaging,
  getToken,
  isSupported as isMessagingSupported,
  onMessage,
  type Messaging,
} from 'firebase/messaging';
import {isNativeApp} from './apiClient';
import {
  clearNativeDeliveredNotifications,
  obtainNativeFcmToken,
  syncNativeFcmTopics,
  unsubscribeNativeCustomerTopic,
} from './nativeNotifications';
import {
  buildFcmDataNotification,
  isNotificationAddressedToOtherCustomer,
  type AppNotificationItem,
} from './notifications';
import {
  getReadableDeviceInfo,
  normalizePhone10,
  resolveDetailedDeviceInfo,
} from './utils';
import type {PushSubscribeResult} from './webPush';

const firebaseConfig = {
  apiKey:
    import.meta.env.VITE_FIREBASE_API_KEY ||
    'AIzaSyAUNtZInQx1LBmlLE9bQpBMMlZGp5t1cFo',
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ||
    'clientfolder-manager.firebaseapp.com',
  projectId:
    import.meta.env.VITE_FIREBASE_PROJECT_ID || 'clientfolder-manager',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ||
    'clientfolder-manager.firebasestorage.app',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '583177365912',
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID ||
    '1:583177365912:web:78b99f51102d2ef74ca3ed',
  measurementId:
    import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-PL5SD756Y7',
};

export const FIREBASE_VAPID_KEY =
  import.meta.env.VITE_FIREBASE_VAPID_KEY ||
  'BGxQRqUpoc2AsdRj9Eyutp8IJXZ-yNyBPen9mfjw3ACzQ7dA-YTC1vY9IKv-K97kvP1xD2duEUGjH5dbs0zoA44';

function getFirebaseAppInstance(): FirebaseApp {
  return getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
}

export const firebaseApp = getFirebaseAppInstance();
export const firestoreDb: Firestore = getFirestore(firebaseApp);

let messagingPromise: Promise<Messaging | null> | null = null;

export async function getFirebaseMessagingInstance(): Promise<Messaging | null> {
  if (typeof window === 'undefined') return null;
  if (!messagingPromise) {
    messagingPromise = isMessagingSupported()
      .then((supported) => (supported ? getMessaging(firebaseApp) : null))
      .catch(() => null);
  }
  return messagingPromise;
}

function base64UrlToBytes(base64Url: string): Uint8Array {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    arr[i] = raw.charCodeAt(i);
  }
  return arr;
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

async function ensureMatchingPushSubscription(
  registration: ServiceWorkerRegistration
): Promise<void> {
  try {
    const existing = await registration.pushManager.getSubscription();
    if (!existing) return;
    const existingKeyBuf = existing.options?.applicationServerKey;
    if (!existingKeyBuf) return;
    const existingBytes = new Uint8Array(existingKeyBuf);
    const expectedBytes = base64UrlToBytes(FIREBASE_VAPID_KEY);
    if (!bytesEqual(existingBytes, expectedBytes)) {
      await existing.unsubscribe();
    }
  } catch {
    // non-fatal — getToken will attempt subscription cleanly
  }
}

export async function saveCustomerFcmTokenToFirestore(params: {
  customerId: number;
  customerName: string;
  phone10: string;
  token: string;
  platform: 'pwa' | 'android';
}): Promise<boolean> {
  const cleanPhone = normalizePhone10(params.phone10);
  const cleanToken = params.token.trim();
  if (cleanPhone.length !== 10 || !cleanToken) return false;

  const now = Date.now();
  const detailedDevice = await resolveDetailedDeviceInfo().catch(() => {
    const fallback = getReadableDeviceInfo();
    return {deviceModel: fallback, deviceInfo: fallback};
  });
  const tokenPayload = {
    fcmToken: cleanToken,
    token: cleanToken,
    phone: cleanPhone,
    customerId: params.customerId,
    customerName: params.customerName,
    deviceModel: detailedDevice.deviceModel,
    deviceInfo: detailedDevice.deviceInfo,
    platform: params.platform,
    updatedAt: now,
  };

  try {
    await Promise.all([
      setDoc(doc(firestoreDb, 'customer_tokens', cleanPhone), tokenPayload, {
        merge: true,
      }),
      setDoc(
        doc(firestoreDb, 'customer_tokens', `+91${cleanPhone}`),
        tokenPayload,
        {merge: true}
      ),
    ]);
  } catch {
    return false;
  }

  // Best-effort fallback collection sync
  void setDoc(doc(firestoreDb, 'users', cleanPhone), tokenPayload, {
    merge: true,
  }).catch(() => undefined);

  return true;
}

export async function registerFirebaseFcmToken(params: {
  customerId: number;
  customerName: string;
  phone10: string;
}): Promise<PushSubscribeResult & {token?: string}> {
  const cleanPhone = normalizePhone10(params.phone10);
  if (cleanPhone.length !== 10) {
    return {
      ok: false,
      status: 'error',
      message: 'मान्य 10 अंकों का मोबाइल नंबर नहीं मिला।',
    };
  }

  if (isNativeApp()) {
    const nativeRes = await obtainNativeFcmToken();
    if (!nativeRes.ok || !nativeRes.token) {
      if (nativeRes.reason === 'denied') {
        return {
          ok: false,
          status: 'denied',
          message: 'पहले नोटिफिकेशन अनुमति (Allow) दें।',
        };
      }
      if (nativeRes.reason === 'disabled') {
        return {
          ok: false,
          status: 'unsupported',
          message:
            'ऐप के अंदर व फोन अलर्ट चालू हैं। बैकग्राउंड पुश सेटअप पूर्ण होने पर ऐप बंद रहने पर भी सूचना मिलेगी।',
        };
      }
      return {
        ok: false,
        status: 'error',
        message:
          'सूचना सेवा से जुड़ने में अस्थायी समस्या आई — ऐप के अंदर लाइव अलर्ट चालू हैं।',
      };
    }

    const saved = await saveCustomerFcmTokenToFirestore({
      customerId: params.customerId,
      customerName: params.customerName,
      phone10: cleanPhone,
      token: nativeRes.token,
      platform: 'android',
    });

    // Subscribe to broadcast ('all_customers') and personal ('customer_<phone10>') FCM topics
    void syncNativeFcmTopics(cleanPhone);

    if (!saved) {
      return {
        ok: false,
        status: 'error',
        message:
          'सूचना सेवा से जुड़ने में अस्थायी समस्या आई — ऐप के अंदर लाइव अलर्ट चालू हैं।',
      };
    }

    return {
      ok: true,
      status: 'subscribed',
      token: nativeRes.token,
      message: 'बैकग्राउंड पुश सक्रिय है — ऐप बंद रहने पर भी नोटिफिकेशन आएगा।',
    };
  }

  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window)
  ) {
    return {
      ok: false,
      status: 'unsupported',
      message: 'इस ब्राउज़र में बैकग्राउंड पुश समर्थित नहीं है।',
    };
  }

  if (Notification.permission !== 'granted') {
    return {
      ok: false,
      status: 'denied',
      message: 'पहले नोटिफिकेशन अनुमति (Allow) दें।',
    };
  }

  try {
    const messaging = await getFirebaseMessagingInstance();
    if (!messaging) {
      return {
        ok: false,
        status: 'unsupported',
        message: 'इस डिवाइस पर बैकग्राउंड नोटिफिकेशन सेवा समर्थित नहीं है।',
      };
    }

    const registration = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 5000)),
    ]);

    if (!registration || !('pushManager' in registration)) {
      return {
        ok: false,
        status: 'unsupported',
        message: 'इस ब्राउज़र में बैकग्राउंड सूचना सेवा उपलब्ध नहीं है।',
      };
    }

    // Wait briefly if a freshly published Service Worker is still activating
    if (!registration.active) {
      const pendingWorker = registration.installing || registration.waiting;
      if (pendingWorker) {
        await new Promise<void>((resolve) => {
          const timeout = window.setTimeout(resolve, 3000);
          pendingWorker.addEventListener('statechange', () => {
            if (
              pendingWorker.state === 'activated' ||
              pendingWorker.state === 'redundant'
            ) {
              window.clearTimeout(timeout);
              resolve();
            }
          });
        });
      }
    }

    // Clear stale Web Push subscription if it used a different VAPID key previously
    await ensureMatchingPushSubscription(registration);

    const requestFcmToken = () =>
      getToken(messaging, {
        vapidKey: FIREBASE_VAPID_KEY,
        serviceWorkerRegistration: registration,
      });

    let token = '';
    try {
      token = await requestFcmToken();
    } catch (firstErr) {
      const firstMsg =
        firstErr instanceof Error ? firstErr.message.toLowerCase() : '';
      const isPushServiceIssue =
        firstMsg.includes('push service') ||
        firstMsg.includes('registration failed') ||
        firstMsg.includes('token-subscribe-failed') ||
        firstMsg.includes('abort');

      if (!isPushServiceIssue) {
        throw firstErr;
      }

      // Self-heal: unsubscribe stale browser PushManager registration & retry once cleanly
      try {
        const existingSub = await registration.pushManager.getSubscription();
        if (existingSub) {
          await existingSub.unsubscribe();
        }
        await deleteToken(messaging).catch(() => undefined);
      } catch {
        // continue to retry
      }

      await new Promise((resolve) => setTimeout(resolve, 1000));
      token = await requestFcmToken();
    }

    if (!token) {
      return {
        ok: false,
        status: 'error',
        message: 'बैकग्राउंड नोटिफिकेशन सक्रिय नहीं हो सका। कृपया "सिंक करें" दबाएं।',
      };
    }

    const saved = await saveCustomerFcmTokenToFirestore({
      customerId: params.customerId,
      customerName: params.customerName,
      phone10: cleanPhone,
      token,
      platform: 'pwa',
    });

    if (!saved) {
      return {
        ok: false,
        status: 'error',
        message:
          'सूचना सेवा से जुड़ने में अस्थायी समस्या आई — ऐप के अंदर लाइव अलर्ट चालू हैं। कृपया थोड़ी देर बाद "सिंक करें" दबाएं।',
      };
    }

    return {
      ok: true,
      status: 'subscribed',
      token,
      message: 'बैकग्राउंड पुश सक्रिय है — ऐप बंद रहने पर भी नोटिफिकेशन आएगा।',
    };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : '';
    const lower = rawMsg.toLowerCase();
    const friendlyMsg =
      lower.includes('push service') ||
      lower.includes('registration failed') ||
      lower.includes('token-subscribe-failed')
        ? 'सूचना सेवा से जुड़ने में अस्थायी समस्या आई — ऐप के अंदर लाइव अलर्ट चालू हैं। "सिंक करें" दबाएं या सामान्य Chrome में खोलें।'
        : 'बैकग्राउंड नोटिफिकेशन सक्रिय करने में अस्थायी समस्या आई — ऐप के अंदर लाइव अलर्ट चालू हैं।';

    return {
      ok: false,
      status: 'error',
      message: friendlyMsg,
    };
  }
}

export async function clearFirebaseFcmToken(phone10?: string): Promise<void> {
  const cleanPhone = normalizePhone10(phone10);
  if (isNativeApp()) {
    await unsubscribeNativeCustomerTopic(cleanPhone);
    await clearNativeDeliveredNotifications();
  } else {
    try {
      const messaging = await getFirebaseMessagingInstance();
      if (messaging) {
        await deleteToken(messaging).catch(() => undefined);
      }
    } catch {
      // ignore
    }
  }

  if (cleanPhone.length === 10) {
    const cleared = {
      fcmToken: '',
      token: '',
      updatedAt: Date.now(),
    };
    await Promise.allSettled([
      setDoc(doc(firestoreDb, 'customer_tokens', cleanPhone), cleared, {
        merge: true,
      }),
      setDoc(doc(firestoreDb, 'customer_tokens', `+91${cleanPhone}`), cleared, {
        merge: true,
      }),
      setDoc(doc(firestoreDb, 'users', cleanPhone), cleared, {merge: true}),
    ]);
  }
}

export async function savePinHashToCloud(
  phone10: string,
  pinHash: string
): Promise<boolean> {
  const cleanPhone = normalizePhone10(phone10);
  if (cleanPhone.length !== 10 || !pinHash.startsWith('h2:')) return false;

  const payload = {
    phone: cleanPhone,
    pinHash,
    pinUpdatedAt: Date.now(),
  };

  try {
    const results = await Promise.allSettled([
      setDoc(doc(firestoreDb, 'customer_tokens', cleanPhone), payload, {
        merge: true,
      }),
      setDoc(doc(firestoreDb, 'users', cleanPhone), payload, {merge: true}),
    ]);
    return results.some((r) => r.status === 'fulfilled');
  } catch {
    return false;
  }
}

export async function fetchPinHashFromCloud(
  phone10: string
): Promise<string | null> {
  const cleanPhone = normalizePhone10(phone10);
  if (cleanPhone.length !== 10) return null;

  const readDocHash = async (colName: 'customer_tokens' | 'users', id: string) => {
    try {
      const snap = await getDoc(doc(firestoreDb, colName, id));
      if (!snap.exists()) return null;
      const data = snap.data() as {pinHash?: unknown; pinUpdatedAt?: unknown};
      if (typeof data?.pinHash === 'string' && data.pinHash.startsWith('h2:')) {
        return {
          pinHash: data.pinHash,
          ts: typeof data.pinUpdatedAt === 'number' ? data.pinUpdatedAt : 0,
        };
      }
      return null;
    } catch {
      return null;
    }
  };

  try {
    const res = await Promise.race([
      Promise.all([
        readDocHash('customer_tokens', cleanPhone),
        readDocHash('users', cleanPhone),
      ]),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
    ]);
    if (!res) return null;
    const valid = res.filter(
      (item): item is {pinHash: string; ts: number} => item !== null
    );
    if (valid.length === 0) return null;
    valid.sort((a, b) => b.ts - a.ts);
    return valid[0].pinHash;
  } catch {
    return null;
  }
}

export interface CustomerNotificationScope {
  phone10: string;
  customerId?: number | null;
  customerName?: string | null;
}

function isPersonalNotificationPayload(
  docData: Record<string, unknown>,
  nestedData: Record<string, unknown>,
  title: string,
  body: string
): boolean {
  const typeStr = String(
    nestedData.type || docData.type || ''
  ).toUpperCase();
  const clickAction = String(
    nestedData.click_action ||
      nestedData.clickAction ||
      docData.click_action ||
      docData.clickAction ||
      ''
  ).toUpperCase();

  if (
    typeStr === 'TRANSACTION_ALERT' ||
    typeStr === 'PAYMENT_REMINDER' ||
    clickAction === 'OPEN_TRANSACTION' ||
    clickAction === 'OPEN_CUSTOMER_DUES'
  ) {
    return true;
  }

  const combined = `${title} ${body}`.toLowerCase();
  return (
    combined.includes('प्रिय ') ||
    combined.includes('आपके खाते में') ||
    combined.includes('कुल बकाया') ||
    combined.includes('लेन-देन अपडेट')
  );
}

function isNotificationAllowedForCustomer(
  docData: Record<string, unknown>,
  scope: CustomerNotificationScope,
  isBroadcastQuery: boolean
): boolean {
  const cleanPhone = normalizePhone10(scope.phone10);
  if (cleanPhone.length !== 10) return false;

  const nestedData =
    docData.data && typeof docData.data === 'object'
      ? (docData.data as Record<string, unknown>)
      : {};

  const phoneCandidates = [
    docData.targetPhone,
    docData.customerPhone,
    docData.phone,
    docData.mobile,
    docData.phoneNumber,
    docData.recipientPhone,
    docData.toPhone,
    docData.to,
    nestedData.targetPhone,
    nestedData.customerPhone,
    nestedData.phone,
    nestedData.mobile,
    nestedData.phoneNumber,
  ];

  let hasMatchingPhone = false;
  for (const candidate of phoneCandidates) {
    if (typeof candidate === 'string' && candidate.trim()) {
      const norm = normalizePhone10(candidate);
      if (norm.length === 10) {
        if (norm !== cleanPhone) {
          return false;
        }
        hasMatchingPhone = true;
      }
    }
  }

  const targetTopicRaw = String(
    docData.targetTopic || nestedData.targetTopic || ''
  ).trim();
  if (targetTopicRaw.startsWith('customer_')) {
    const topicSuffix = targetTopicRaw.slice('customer_'.length).trim();
    const topicDigits = normalizePhone10(topicSuffix);
    const idMatches =
      scope.customerId != null && topicSuffix === String(scope.customerId);
    if (topicDigits !== cleanPhone && !idMatches) {
      return false;
    }
    hasMatchingPhone = hasMatchingPhone || topicDigits === cleanPhone;
  }

  const idCandidates = [
    docData.customerId,
    docData.customer_id,
    docData.targetCustomerId,
    docData.recipientId,
    nestedData.customerId,
    nestedData.customer_id,
    nestedData.targetCustomerId,
  ];

  let hasMatchingCustomerId = false;
  for (const rawId of idCandidates) {
    if (rawId !== undefined && rawId !== null && String(rawId).trim() !== '') {
      const idStr = String(rawId).trim();
      if (scope.customerId != null && idStr === String(scope.customerId)) {
        hasMatchingCustomerId = true;
      } else if (!hasMatchingPhone && scope.customerId != null) {
        return false;
      }
    }
  }

  const docCustomerName = String(
    docData.customerName ||
      docData.customer_name ||
      nestedData.customerName ||
      nestedData.customer_name ||
      ''
  ).trim();
  const title = String(docData.title || nestedData.title || '').trim();
  const body = String(docData.body || nestedData.body || '').trim();

  if (
    !hasMatchingPhone &&
    docCustomerName &&
    scope.customerName &&
    docCustomerName.toLowerCase().replace(/\s+/g, ' ') !==
      scope.customerName.trim().toLowerCase().replace(/\s+/g, ' ')
  ) {
    return false;
  }

  if (
    !hasMatchingPhone &&
    isNotificationAddressedToOtherCustomer({title, body}, scope.customerName)
  ) {
    return false;
  }

  // Broadcast queries (targetTopic == 'all_customers') must NEVER deliver
  // personal transaction/reminder alerts unless explicitly addressed to this user
  if (
    isBroadcastQuery &&
    isPersonalNotificationPayload(docData, nestedData, title, body) &&
    !hasMatchingPhone &&
    !hasMatchingCustomerId
  ) {
    return false;
  }

  return true;
}

export async function subscribeForegroundFcm(
  onItem: (item: AppNotificationItem) => void,
  scope?: CustomerNotificationScope
): Promise<Unsubscribe | null> {
  if (isNativeApp()) return null;
  const messaging = await getFirebaseMessagingInstance();
  if (!messaging) return null;

  return onMessage(messaging, (payload) => {
    const data = (payload.data || {}) as Record<string, unknown>;
    if (
      scope &&
      !isNotificationAllowedForCustomer(
        {
          ...data,
          title: payload.notification?.title ?? data.title,
          body: payload.notification?.body ?? data.body,
        },
        scope,
        false
      )
    ) {
      return;
    }

    const notifId =
      payload.messageId ||
      String(data.id || data.notificationId || `fcm-${Date.now()}`);
    const item = buildFcmDataNotification({
      id: `fcm-${notifId}`,
      data,
      title: payload.notification?.title,
      body: payload.notification?.body,
      createdAt: data.timestamp || Date.now(),
    });
    if (!item.imageUrl && payload.notification?.image) {
      item.imageUrl = payload.notification.image;
    }
    onItem(item);
  });
}

function mapFirestoreDocToItem(
  id: string,
  raw: Record<string, unknown>,
  sourcePrefix: string
): AppNotificationItem {
  const nestedData =
    raw.data && typeof raw.data === 'object'
      ? (raw.data as Record<string, unknown>)
      : {};

  const mergedData: Record<string, unknown> = {
    ...raw,
    ...nestedData,
  };

  return buildFcmDataNotification({
    id: `${sourcePrefix}-${id}`,
    data: mergedData,
    title: typeof raw.title === 'string' ? raw.title : undefined,
    body: typeof raw.body === 'string' ? raw.body : undefined,
    createdAt:
      raw.createdAt ??
      raw.created_at ??
      raw.sentAt ??
      raw.sent_at ??
      raw.timestamp ??
      raw.updatedAt ??
      raw.updated_at,
    read: Boolean(raw.read),
  });
}

export function subscribeFirestoreNotifications(params: {
  phone10: string;
  customerId?: number | null;
  customerName?: string | null;
  onBatch: (items: AppNotificationItem[], isInitialSnapshot: boolean) => void;
}): () => void {
  const cleanPhone = normalizePhone10(params.phone10);
  if (cleanPhone.length !== 10) return () => undefined;

  const scope: CustomerNotificationScope = {
    phone10: cleanPhone,
    customerId: params.customerId,
    customerName: params.customerName,
  };

  const unsubscribers: Unsubscribe[] = [];

  const attachCollectionListener = (
    ref: Query | ReturnType<typeof collection>,
    prefix: string,
    filterBroadcast: boolean
  ) => {
    let serverInitialDone = false;
    const seenDocKeys = new Set<string>();
    const unsub = onSnapshot(
      ref,
      (snap) => {
        const items: AppNotificationItem[] = [];
        const isFirst = !serverInitialDone;

        const entries = !serverInitialDone
          ? snap.docs.map((d) => ({doc: d, type: 'added' as const}))
          : snap
              .docChanges()
              .filter((c) => c.type === 'added' || c.type === 'modified');

        for (const entry of entries) {
          const d = entry.doc;
          const raw = (d.data() || {}) as Record<string, unknown>;
          const modTag = String(
            raw.updatedAt ?? raw.timestamp ?? raw.createdAt ?? '0'
          );
          const docKey =
            entry.type === 'modified' ? `${d.id}#${modTag}` : d.id;

          if (seenDocKeys.has(docKey)) {
            continue;
          }
          seenDocKeys.add(docKey);

          if (!isNotificationAllowedForCustomer(raw, scope, filterBroadcast)) {
            continue;
          }

          const idSuffix =
            entry.type === 'modified' ? `${d.id}-mod-${modTag}` : d.id;
          items.push(mapFirestoreDocToItem(idSuffix, raw, prefix));
        }

        // Only consider initial baseline complete once server confirms snapshot
        if (!snap.metadata.fromCache) {
          serverInitialDone = true;
        }

        if (items.length > 0) {
          params.onBatch(items, isFirst);
        }
      },
      () => {
        // Ignore permission or network snapshot errors without breaking Supabase polling
      }
    );
    unsubscribers.push(unsub);
  };

  // 1. Personal inbox collections
  attachCollectionListener(
    collection(firestoreDb, 'customer_notifications', cleanPhone, 'items'),
    'fs-cn',
    false
  );
  attachCollectionListener(
    collection(firestoreDb, 'customers', cleanPhone, 'notifications'),
    'fs-cust',
    false
  );

  // 2. Broadcast & queue collections (scoped to this customer or true shop broadcasts)
  attachCollectionListener(
    query(
      collection(firestoreDb, 'shree', 'recent_notifications', 'history'),
      where('targetTopic', '==', 'all_customers')
    ),
    'fs-hist',
    true
  );
  attachCollectionListener(
    query(
      collection(firestoreDb, 'notification_queue'),
      where('targetTopic', '==', 'all_customers')
    ),
    'fs-q',
    true
  );
  attachCollectionListener(
    query(
      collection(firestoreDb, 'notification_queue'),
      where('targetTopic', '==', `customer_${cleanPhone}`)
    ),
    'fs-q',
    false
  );
  attachCollectionListener(
    query(
      collection(firestoreDb, 'notification_queue'),
      where('targetPhone', '==', cleanPhone)
    ),
    'fs-q',
    false
  );

  // 3. Customer latest summary doc: shree/customer_by_phone_<phone10>
  let summaryServerDone = false;
  let lastSummarySig = '';
  const summaryUnsub = onSnapshot(
    doc(firestoreDb, 'shree', `customer_by_phone_${cleanPhone}`),
    (snap) => {
      const isFirst = !summaryServerDone;
      if (!snap.metadata.fromCache) {
        summaryServerDone = true;
      }
      if (!snap.exists()) {
        return;
      }
      const raw = (snap.data() || {}) as Record<string, unknown>;
      const lastNotif = raw.lastNotification;

      if (!lastNotif || typeof lastNotif !== 'object') return;
      const ln = lastNotif as Record<string, unknown>;
      if (!isNotificationAllowedForCustomer(ln, scope, false)) {
        return;
      }

      const sig = `${String(ln.id || '')}|${String(ln.title || '')}|${String(
        raw.updatedAt || ln.timestamp || ''
      )}`;
      if (!sig || sig === lastSummarySig) return;
      lastSummarySig = sig;

      const item = mapFirestoreDocToItem(
        String(ln.id || ln.timestamp || raw.updatedAt || 'latest'),
        {
          ...ln,
          updatedAt: ln.updatedAt ?? raw.updatedAt,
        },
        'fs-sum'
      );
      params.onBatch([item], isFirst);
    },
    () => {
      // Ignore permission errors silently
    }
  );
  unsubscribers.push(summaryUnsub);

  return () => {
    for (const unsub of unsubscribers) {
      unsub();
    }
  };
}

