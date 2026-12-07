import {useCallback, useEffect, useRef, useState} from 'react';
import {isNativeApp} from '../lib/apiClient';
import {
  registerFirebaseFcmToken,
  saveCustomerFcmTokenToFirestore,
  subscribeFirestoreNotifications,
  subscribeForegroundFcm,
} from '../lib/firebase';
import {
  checkNativeNotificationPermission,
  ensureNativeNotificationChannel,
  ensureNativeNotificationListeners,
  requestNativeNotificationPermission,
  subscribeNativeFcmTokenUpdates,
  subscribeNativeForegroundPush,
} from '../lib/nativeNotifications';
import {
  addDismissedNotificationItems,
  buildFcmDataNotification,
  buildProductNotification,
  buildShopNotification,
  buildShopSignature,
  dispatchSystemNotification,
  getSavedNotificationFeed,
  getSeenProductIds,
  getSeenShopSignature,
  isNotificationAddressedToOtherCustomer,
  isNotificationDismissedOrCleared,
  isSameNotificationEvent,
  playNotificationChime,
  saveNotificationClearCutoff,
  saveNotificationFeed,
  saveSeenProductIds,
  saveSeenShopSignature,
  saveSeenTxIds,
  type AppNotificationItem,
} from '../lib/notifications';
import {
  fetchCustomerLedger,
  fetchInStockProducts,
  fetchShopProfile,
} from '../lib/supabase';
import {isPaymentQrProduct} from '../lib/utils';
import type {PushRegistrationStatus} from '../lib/webPush';
import type {
  Customer,
  LedgerWindowMeta,
  Product,
  ShopProfile,
  Transaction,
} from '../types/database';

interface UseLiveNotificationsParams {
  activeCustomer: Customer | null;
  activePhone10: string;
  catalogEnabled?: boolean;
  onTransactionsSync: (
    txs: Transaction[],
    ledgerMeta?: LedgerWindowMeta | null
  ) => void;
  onProductsSync: (products: Product[]) => void;
  onShopProfileSync: (profile: ShopProfile) => void;
  onCustomerPhoneMismatch: (
    customerId: number,
    phone10: string,
    reason: 'deleted' | 'phone_changed'
  ) => void;
  onSessionExpired?: () => void;
}

const POLL_INTERVAL_MS = 12000;
const FRESH_ALERT_WINDOW_MS = 3 * 60 * 1000;
const SESSION_SCOPE_CACHE = 'sbb-session-scope-v1';
const SESSION_SCOPE_URL = '/sbb-active-session.json';

async function syncSwSessionScope(
  scope: {phone10: string; customerId: number | null; customerName: string} | null
): Promise<void> {
  if (typeof caches === 'undefined') return;
  try {
    const cache = await caches.open(SESSION_SCOPE_CACHE);
    if (!scope || !scope.phone10 || scope.customerId == null) {
      await cache.delete(SESSION_SCOPE_URL);
      return;
    }
    await cache.put(
      SESSION_SCOPE_URL,
      new Response(JSON.stringify(scope), {
        headers: {'Content-Type': 'application/json'},
      })
    );
  } catch {
    // ignore cache errors
  }
}

export function useLiveNotifications({
  activeCustomer,
  activePhone10,
  catalogEnabled = true,
  onTransactionsSync,
  onProductsSync,
  onShopProfileSync,
  onCustomerPhoneMismatch,
  onSessionExpired,
}: UseLiveNotificationsParams) {
  const nativeApp = isNativeApp();
  const supported =
    nativeApp || (typeof window !== 'undefined' && 'Notification' in window);
  const [permission, setPermission] = useState<NotificationPermission>(() => {
    if (nativeApp) return 'default';
    return supported ? Notification.permission : 'denied';
  });
  const [pushStatus, setPushStatus] = useState<PushRegistrationStatus>('idle');
  const [pushMessage, setPushMessage] = useState<string>('');
  const [notifications, setNotifications] = useState<AppNotificationItem[]>([]);
  const [latestToast, setLatestToast] = useState<AppNotificationItem | null>(
    null
  );

  const toastTimerRef = useRef<number | null>(null);
  const recentAlertItemsRef = useRef<Array<{item: AppNotificationItem; ts: number}>>([]);
  const recentSwEventsRef = useRef<Array<{item: AppNotificationItem; ts: number}>>([]);
  const recentOsDispatchesRef = useRef<Array<{item: AppNotificationItem; ts: number}>>([]);
  const pendingOsTimersRef = useRef<Set<number>>(new Set());
  const pushStatusRef = useRef<PushRegistrationStatus>('idle');
  const notificationsRef = useRef<AppNotificationItem[]>([]);
  const observedItemsRef = useRef<AppNotificationItem[]>([]);
  const lastFcmSyncRef = useRef<number>(0);
  const customerId = activeCustomer?.id ?? null;
  const customerName = activeCustomer?.name ?? '';

  useEffect(() => {
    pushStatusRef.current = pushStatus;
  }, [pushStatus]);

  useEffect(() => {
    const timers = pendingOsTimersRef.current;
    return () => {
      for (const id of timers) {
        window.clearTimeout(id);
      }
      timers.clear();
    };
  }, [customerId]);

  const syncWebPush = useCallback(async () => {
    if (!customerId) return;
    lastFcmSyncRef.current = Date.now();
    const res = await registerFirebaseFcmToken({
      customerId,
      customerName,
      phone10: activePhone10,
    });
    setPushStatus(res.status);
    setPushMessage(res.message || '');
  }, [activePhone10, customerId, customerName]);

  // Sync real Android notification permission state on native APK mount & auto-prompt once after login
  useEffect(() => {
    if (!nativeApp) return;
    ensureNativeNotificationListeners();
    void ensureNativeNotificationChannel();

    let cancelled = false;
    void checkNativeNotificationPermission().then(async (perm) => {
      if (cancelled) return;
      setPermission(perm);

      if (perm === 'default' && customerId) {
        const promptedKey = 'sbb_native_notif_prompted_v1';
        let alreadyPrompted = false;
        try {
          alreadyPrompted = localStorage.getItem(promptedKey) === '1';
        } catch {
          alreadyPrompted = false;
        }
        if (!alreadyPrompted) {
          try {
            localStorage.setItem(promptedKey, '1');
          } catch {
            // ignore
          }
          const askedPerm = await requestNativeNotificationPermission();
          if (!cancelled) {
            setPermission(askedPerm);
          }
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [nativeApp, customerId]);

  // Auto-subscribe to Background FCM Push whenever customer is logged in & permission is granted
  useEffect(() => {
    if (!customerId) {
      setPushStatus('idle');
      setPushMessage('');
      return;
    }
    if (permission === 'granted') {
      void syncWebPush();
    }
  }, [customerId, permission, syncWebPush]);

  // Self-heal transient push service errors automatically after 5s or on reconnect
  useEffect(() => {
    if (!customerId || permission !== 'granted' || pushStatus !== 'error') {
      return;
    }
    let retried = false;
    const retryOnce = () => {
      if (retried) return;
      retried = true;
      void syncWebPush();
    };
    const timer = window.setTimeout(retryOnce, 5000);
    window.addEventListener('online', retryOnce);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('online', retryOnce);
    };
  }, [customerId, permission, pushStatus, syncWebPush]);

  // Sync active customer scope to CacheStorage so Service Worker blocks other-customer pushes
  useEffect(() => {
    if (!customerId || !activePhone10) {
      void syncSwSessionScope(null);
      return;
    }
    void syncSwSessionScope({
      phone10: activePhone10,
      customerId,
      customerName,
    });
  }, [customerId, activePhone10, customerName]);

  // Load saved notification feed when customer switches
  useEffect(() => {
    if (!customerId) {
      notificationsRef.current = [];
      observedItemsRef.current = [];
      setNotifications([]);
      setLatestToast(null);
      return;
    }
    const saved = getSavedNotificationFeed(customerId, customerName);
    notificationsRef.current = saved;
    observedItemsRef.current = [...saved];
    setNotifications(saved);
  }, [customerId, customerName]);

  const pushNotification = useCallback(
    (
      item: AppNotificationItem,
      options?: {
        silent?: boolean;
        skipSystemDispatch?: boolean;
        isInitialSnapshot?: boolean;
      }
    ) => {
      if (!customerId) return;
      if (isNotificationAddressedToOtherCustomer(item, customerName)) {
        return;
      }
      if (
        isNotificationDismissedOrCleared(customerId, item, {
          isInitialSnapshot: options?.isInitialSnapshot,
        })
      ) {
        return;
      }

      if (!observedItemsRef.current.some((n) => n.id === item.id)) {
        observedItemsRef.current = [item, ...observedItemsRef.current].slice(
          0,
          200
        );
      }

      const current = notificationsRef.current;
      if (current.some((n) => isSameNotificationEvent(n, item))) {
        return;
      }
      if (
        options?.silent &&
        current.some(
          (n) =>
            n.kind === item.kind &&
            n.title.trim() === item.title.trim() &&
            n.body.trim() === item.body.trim()
        )
      ) {
        return;
      }

      const next = [item, ...current]
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )
        .slice(0, 30);

      notificationsRef.current = next;
      setNotifications(next);
      saveNotificationFeed(customerId, next);

      const itemTs = new Date(item.createdAt).getTime();
      const isStaleHistory =
        item.kind !== 'system' &&
        Number.isFinite(itemTs) &&
        Date.now() - itemTs > FRESH_ALERT_WINDOW_MS;

      if (options?.silent || isStaleHistory) return;

      const nowMs = Date.now();
      recentAlertItemsRef.current = recentAlertItemsRef.current.filter(
        (entry) => nowMs - entry.ts < 60000
      );
      if (
        recentAlertItemsRef.current.some((entry) =>
          isSameNotificationEvent(entry.item, item)
        )
      ) {
        return;
      }
      recentAlertItemsRef.current.push({item, ts: nowMs});

      setLatestToast(item);
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setLatestToast(null);
      }, 6500);

      playNotificationChime();
      if (!options?.skipSystemDispatch) {
        const fireOsNotificationOnce = () => {
          const ts = Date.now();
          recentSwEventsRef.current = recentSwEventsRef.current.filter(
            (e) => ts - e.ts < 45000
          );
          recentOsDispatchesRef.current = recentOsDispatchesRef.current.filter(
            (e) => ts - e.ts < 60000
          );

          if (
            recentSwEventsRef.current.some((e) =>
              isSameNotificationEvent(e.item, item)
            ) ||
            recentOsDispatchesRef.current.some((e) =>
              isSameNotificationEvent(e.item, item)
            )
          ) {
            return;
          }

          const burstCount = recentOsDispatchesRef.current.filter(
            (e) => ts - e.ts < 15000 && e.item.kind !== 'system'
          ).length;
          if (item.kind !== 'system' && burstCount >= 3) {
            return;
          }

          recentOsDispatchesRef.current.push({item, ts});

          const targetUrl =
            item.kind === 'product'
              ? item.productId
                ? `/?open=product&productId=${encodeURIComponent(String(item.productId))}#product-${encodeURIComponent(String(item.productId))}`
                : `/?open=product&productName=${encodeURIComponent(item.title)}#catalog`
              : '/#ledger';

          void dispatchSystemNotification(
            item.title,
            item.body,
            item.id,
            item.imageUrl,
            {
              url: targetUrl,
              fcmData: {
                type:
                  item.kind === 'product'
                    ? 'PRODUCT_OFFER'
                    : item.kind === 'reminder'
                    ? 'PAYMENT_REMINDER'
                    : item.kind === 'transaction'
                    ? 'TRANSACTION_ALERT'
                    : item.kind === 'shop'
                    ? 'SHOP_ANNOUNCEMENT'
                    : '',
                click_action: item.clickAction || '',
                productId: item.productId ? String(item.productId) : '',
                productName: item.kind === 'product' ? item.title : '',
              },
            }
          );
        };

        if (
          !nativeApp &&
          pushStatusRef.current === 'subscribed' &&
          item.kind !== 'system'
        ) {
          const timerId = window.setTimeout(() => {
            pendingOsTimersRef.current.delete(timerId);
            fireOsNotificationOnce();
          }, 2200);
          pendingOsTimersRef.current.add(timerId);
        } else {
          fireOsNotificationOnce();
        }
      }
    },
    [customerId, customerName, nativeApp]
  );

  const checkForNewEntries = useCallback(async () => {
    if (!customerId) return;

    try {
      const [ledgerRes, productList, shopProfile] = await Promise.all([
        fetchCustomerLedger(customerId, activePhone10),
        fetchInStockProducts().catch(() => null),
        fetchShopProfile().catch(() => null),
      ]);

      // 0a. If signed HttpOnly session cookie expired or is missing, return to WhatsApp login
      if (ledgerRes.status === 'unauthorized') {
        onSessionExpired?.();
        return;
      }

      // 0b. If shopkeeper changed/removed this customer's mobile number, immediately revoke access
      if (ledgerRes.status === 'mismatch') {
        onCustomerPhoneMismatch(customerId, activePhone10, ledgerRes.reason);
        return;
      }

      // 1. Sync Transactions & 7-month summary metadata quietly
      if (ledgerRes.status === 'valid') {
        const txList = ledgerRes.transactions;
        onTransactionsSync(txList, ledgerRes.ledgerMeta);
        saveSeenTxIds(
          customerId,
          txList.map((t) => t.id)
        );
      }

      // 2. Check Products
      if (productList) {
        onProductsSync(productList);
        const currentProdIds = productList.map((p) => p.id);
        const seenProdIds = getSeenProductIds();
        if (seenProdIds === null) {
          saveSeenProductIds(currentProdIds);
        } else {
          const seenSet = new Set(seenProdIds);
          const newProds = productList.filter((p) => !seenSet.has(p.id));
          if (newProds.length > 0) {
            saveSeenProductIds([...seenProdIds, ...currentProdIds]);
            if (catalogEnabled) {
              const visibleNewProds = newProds.filter(
                (p) => !isPaymentQrProduct(p)
              );
              for (const prod of visibleNewProds.slice(0, 2).reverse()) {
                pushNotification(buildProductNotification(prod));
              }
            }
          }
        }
      }

      // 3. Check Shop Profile / Banner / Announcement updates
      if (shopProfile) {
        onShopProfileSync(shopProfile);
        const sig = buildShopSignature(shopProfile);
        const prevSig = getSeenShopSignature();
        if (prevSig === null) {
          saveSeenShopSignature(sig);
        } else if (prevSig !== sig) {
          saveSeenShopSignature(sig);
          pushNotification(buildShopNotification(shopProfile));
        }
      }
    } catch {
      // Offline or transient network error — ignore silently
    }
  }, [
    activePhone10,
    catalogEnabled,
    customerId,
    onCustomerPhoneMismatch,
    onProductsSync,
    onSessionExpired,
    onShopProfileSync,
    onTransactionsSync,
    pushNotification,
  ]);

  // Dual-Layer Watcher: Authenticated 12s Server Polling + Visibility/Focus Sync
  // (Instant transaction/offer alerts also trigger immediate sync via Layer 3 Firebase FCM/Firestore)
  useEffect(() => {
    if (!customerId) return;

    // Initial baseline sync
    void checkForNewEntries();

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void checkForNewEntries();
      }
    }, POLL_INTERVAL_MS);

    const syncPermissionState = () => {
      if (nativeApp) {
        void checkNativeNotificationPermission().then((perm) => {
          setPermission((prev) => (prev !== perm ? perm : prev));
        });
        return;
      }
      if (supported && Notification.permission !== permission) {
        setPermission(Notification.permission);
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncPermissionState();
        void checkForNewEntries();
        if (nativeApp) {
          if (
            permission === 'granted' &&
            Date.now() - lastFcmSyncRef.current > 5 * 60 * 1000
          ) {
            void syncWebPush();
          }
        } else if (
          supported &&
          Notification.permission === 'granted' &&
          Date.now() - lastFcmSyncRef.current > 5 * 60 * 1000
        ) {
          void syncWebPush();
        }
      }
    };
    const handleFocus = () => {
      syncPermissionState();
      void checkForNewEntries();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
    };
  }, [
    customerId,
    checkForNewEntries,
    nativeApp,
    permission,
    supported,
    syncWebPush,
  ]);

  // Layer 3: Firebase Firestore real-time inbox + Foreground FCM + SW push relay
  useEffect(() => {
    if (!customerId || !activePhone10) return;

    const unsubFirestore = subscribeFirestoreNotifications({
      phone10: activePhone10,
      customerId,
      customerName,
      onBatch: (items, isInitialSnapshot) => {
        const sorted = [...items].sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        const now = Date.now();
        let liveEmitted = 0;

        for (const item of sorted) {
          if (item.kind === 'product' && !catalogEnabled) continue;
          if (isNotificationAddressedToOtherCustomer(item, customerName)) {
            continue;
          }
          if (
            isNotificationDismissedOrCleared(customerId, item, {
              isInitialSnapshot,
            })
          ) {
            continue;
          }
          if (!observedItemsRef.current.some((n) => n.id === item.id)) {
            observedItemsRef.current = [item, ...observedItemsRef.current].slice(
              0,
              200
            );
          }
          const itemTs = new Date(item.createdAt).getTime();
          const isFresh =
            !Number.isFinite(itemTs) || now - itemTs <= FRESH_ALERT_WINDOW_MS;
          const allowLiveAlert =
            !isInitialSnapshot &&
            isFresh &&
            sorted.length <= 5 &&
            liveEmitted < 2;

          if (allowLiveAlert) {
            liveEmitted += 1;
            pushNotification(item, {isInitialSnapshot});
          } else {
            pushNotification(item, {silent: true, isInitialSnapshot});
          }
        }
        if (!isInitialSnapshot) {
          void checkForNewEntries();
        }
      },
    });

    let active = true;
    let unsubFcm: (() => void) | null = null;
    void subscribeForegroundFcm(
      (item) => {
        if (!active) return;
        if (item.kind === 'product' && !catalogEnabled) return;
        if (isNotificationAddressedToOtherCustomer(item, customerName)) return;
        pushNotification(item);
        void checkForNewEntries();
      },
      {phone10: activePhone10, customerId, customerName}
    ).then((unsub) => {
      if (!active) {
        unsub?.();
      } else {
        unsubFcm = unsub;
      }
    });

    const handleSwMessage = (event: MessageEvent) => {
      const msg = event.data as {
        type?: string;
        payload?: {
          title?: string;
          body?: string;
          tag?: string;
          image?: string;
          data?: Record<string, unknown>;
        };
      } | null;
      if (msg?.type === 'SBB_PUSH_RECEIVED' && msg.payload) {
        const item = buildFcmDataNotification({
          id: msg.payload.tag || `sw-${Date.now()}`,
          data: msg.payload.data,
          title: msg.payload.title,
          body: msg.payload.body,
        });
        if (!item.imageUrl && msg.payload.image) {
          item.imageUrl = msg.payload.image;
        }
        if (item.kind === 'product' && !catalogEnabled) return;
        if (isNotificationAddressedToOtherCustomer(item, customerName)) return;
        const ts = Date.now();
        recentSwEventsRef.current = recentSwEventsRef.current.filter(
          (e) => ts - e.ts < 45000
        );
        recentSwEventsRef.current.push({item, ts});
        pushNotification(item, {skipSystemDispatch: true});
        void checkForNewEntries();
      }
    };

    let unsubNativePush: (() => void) | null = null;
    let unsubNativeToken: (() => void) | null = null;
    if (nativeApp) {
      unsubNativePush = subscribeNativeForegroundPush((payload) => {
        if (!active) return;
        const item = buildFcmDataNotification({
          id: `nfcm-${payload.id}`,
          data: payload.data,
          title: payload.title,
          body: payload.body,
          createdAt: payload.data.timestamp || Date.now(),
        });
        if (item.kind === 'product' && !catalogEnabled) return;
        if (isNotificationAddressedToOtherCustomer(item, customerName)) return;
        pushNotification(item);
        void checkForNewEntries();
      });

      unsubNativeToken = subscribeNativeFcmTokenUpdates((freshToken) => {
        if (!active || !customerId || !activePhone10) return;
        void saveCustomerFcmTokenToFirestore({
          customerId,
          customerName,
          phone10: activePhone10,
          token: freshToken,
          platform: 'android',
        }).then((ok) => {
          if (ok && active) {
            setPushStatus('subscribed');
            setPushMessage(
              'बैकग्राउंड पुश सक्रिय है — ऐप बंद रहने पर भी नोटिफिकेशन आएगा।'
            );
          }
        });
      });
    }

    if (
      !nativeApp &&
      typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator
    ) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
    }

    return () => {
      active = false;
      unsubFirestore();
      unsubFcm?.();
      unsubNativePush?.();
      unsubNativeToken?.();
      if (
        !nativeApp &&
        typeof navigator !== 'undefined' &&
        'serviceWorker' in navigator
      ) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      }
    };
  }, [
    activePhone10,
    catalogEnabled,
    checkForNewEntries,
    customerId,
    customerName,
    nativeApp,
    pushNotification,
  ]);

  const requestPermission = useCallback(async (): Promise<boolean> => {
    if (!supported) return false;
    try {
      const result = nativeApp
        ? await requestNativeNotificationPermission()
        : await Notification.requestPermission();
      setPermission(result);
      if (result === 'granted') {
        playNotificationChime();
        await syncWebPush();
        await dispatchSystemNotification(
          'श्री बर्तन भंडार — सूचनाएं सक्रिय',
          'अब नया लेन-देन, नया बर्तन या ऑफर जुड़ते ही आपको तुरंत सूचना मिलेगी।',
          'sbb-permission-granted'
        );
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, [nativeApp, supported, syncWebPush]);

  const sendTestNotification = useCallback(async () => {
    const testItem: AppNotificationItem = {
      id: `test-${Date.now()}`,
      kind: 'system',
      title: 'टेस्ट नोटिफिकेशन — श्री बर्तन भंडार',
      body: 'सूचना सेवा सही काम कर रही है! नई एंट्री आते ही आपको इसी तरह अलर्ट मिलेगा।',
      createdAt: new Date().toISOString(),
      read: false,
    };
    pushNotification(testItem);
  }, [pushNotification]);

  const markAllRead = useCallback(() => {
    if (!customerId) return;
    const updated = notificationsRef.current.map((n) => ({...n, read: true}));
    notificationsRef.current = updated;
    setNotifications(updated);
    saveNotificationFeed(customerId, updated);
  }, [customerId]);

  const clearNotifications = useCallback(() => {
    if (!customerId) return;
    const allToDismiss = [
      ...notificationsRef.current,
      ...observedItemsRef.current,
    ];
    let cutoffMs = Date.now();
    for (const item of allToDismiss) {
      const ts = new Date(item.createdAt).getTime();
      if (Number.isFinite(ts) && ts > cutoffMs) {
        cutoffMs = ts;
      }
    }
    saveNotificationClearCutoff(customerId, cutoffMs);
    addDismissedNotificationItems(customerId, allToDismiss);
    notificationsRef.current = [];
    observedItemsRef.current = [];
    setNotifications([]);
    setLatestToast(null);
    saveNotificationFeed(customerId, []);
  }, [customerId]);

  const removeNotification = useCallback(
    (id: string) => {
      if (!customerId) return;
      const target = notificationsRef.current.find((n) => n.id === id);
      if (target) {
        addDismissedNotificationItems(customerId, [target]);
      }
      const updated = notificationsRef.current.filter((n) => n.id !== id);
      notificationsRef.current = updated;
      setNotifications(updated);
      saveNotificationFeed(customerId, updated);
    },
    [customerId]
  );

  const dismissToast = useCallback(() => {
    setLatestToast(null);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return {
    supported,
    permission,
    pushStatus,
    pushMessage,
    notifications,
    unreadCount,
    latestToast,
    requestPermission,
    syncWebPush,
    sendTestNotification,
    markAllRead,
    clearNotifications,
    removeNotification,
    dismissToast,
    checkForNewEntries,
  };
}
