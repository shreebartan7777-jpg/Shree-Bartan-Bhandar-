import {useCallback, useEffect, useRef, useState} from 'react';
import {registerSW} from 'virtual:pwa-register';
import {isNativeApp} from '../lib/apiClient';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{outcome: 'accepted' | 'dismissed'; platform: string}>;
}

const AUTO_RELOAD_THROTTLE_KEY = 'sbb_sw_auto_reload_at_v1';
const AUTO_RELOAD_COOLDOWN_MS = 20_000;

async function clearStaleShopCaches(): Promise<void> {
  try {
    localStorage.removeItem('sbb_cache_shop_v1');
    localStorage.removeItem('sbb_cache_products_v1');
    localStorage.removeItem('sbb_cache_folders_v1');
  } catch {
    // ignore storage errors
  }
  try {
    if (typeof caches !== 'undefined') {
      await caches.delete('shop-catalog-api-cache');
    }
  } catch {
    // ignore cache API errors
  }
}

function canAutoReloadNow(): boolean {
  try {
    const raw = sessionStorage.getItem(AUTO_RELOAD_THROTTLE_KEY);
    const last = raw ? Number(raw) : 0;
    if (Number.isFinite(last) && Date.now() - last < AUTO_RELOAD_COOLDOWN_MS) {
      return false;
    }
    sessionStorage.setItem(AUTO_RELOAD_THROTTLE_KEY, String(Date.now()));
    return true;
  } catch {
    return false;
  }
}

export function useServiceWorkerRegistration() {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const updateFnRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(
    null
  );
  const reloadingRef = useRef(false);

  const performAutoUpdate = useCallback(async (activateWaiting: boolean) => {
    if (reloadingRef.current) return;
    await clearStaleShopCaches();

    if (!canAutoReloadNow()) {
      setUpdateAvailable(true);
      return;
    }

    reloadingRef.current = true;
    try {
      if (activateWaiting && updateFnRef.current) {
        await updateFnRef.current(true);
      }
    } catch {
      // fallback to reload below
    }
    window.location.reload();
  }, []);

  useEffect(() => {
    if (isNativeApp()) return;
    let registrationRef: ServiceWorkerRegistration | undefined;
    const hadControllerAtBoot =
      typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator &&
      Boolean(navigator.serviceWorker.controller);

    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        void performAutoUpdate(true);
      },
      onRegisteredSW(_swUrl, reg) {
        registrationRef = reg;
        if (reg && navigator.onLine) {
          void reg.update().catch(() => undefined);
        }
      },
      onOfflineReady() {
        // Offline cache ready
      },
    });
    updateFnRef.current = updateSW;

    const triggerCheck = () => {
      if (registrationRef && navigator.onLine) {
        void registrationRef.update().catch(() => undefined);
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        triggerCheck();
      }
    };

    const onOnline = () => {
      triggerCheck();
    };

    const onControllerChange = () => {
      if (hadControllerAtBoot) {
        void performAutoUpdate(false);
      }
    };

    const intervalId = window.setInterval(triggerCheck, 2 * 60 * 1000);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('online', onOnline);
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener(
        'controllerchange',
        onControllerChange
      );
    }

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('online', onOnline);
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener(
          'controllerchange',
          onControllerChange
        );
      }
    };
  }, [performAutoUpdate]);

  const applyUpdate = useCallback(async () => {
    await clearStaleShopCaches();
    try {
      if (updateFnRef.current) {
        await updateFnRef.current(true);
      }
    } catch {
      // fallback to standard reload below
    }
    window.location.reload();
  }, []);

  const dismissUpdate = useCallback(() => {
    setUpdateAvailable(false);
  }, []);

  return {updateAvailable, applyUpdate, dismissUpdate};
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(() => isNativeApp());
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    if (isNativeApp()) {
      setIsInstalled(true);
      return;
    }
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as {standalone?: boolean}).standalone ===
        true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener(
        'beforeinstallprompt',
        handleBeforeInstallPrompt
      );
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = useCallback(async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const {outcome} = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  }, [deferredPrompt]);

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    install,
  };
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return isOnline;
}

export function useNotifications() {
  const supported =
    typeof window !== 'undefined' && 'Notification' in window;
  const [permission, setPermission] = useState<NotificationPermission>(
    supported ? Notification.permission : 'denied'
  );

  const requestPermission = useCallback(async (): Promise<boolean> => {
    if (!supported) return false;
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result === 'granted') {
        const title = 'श्री बर्तन भंडार — सूचनाएं सक्रिय';
        const options: NotificationOptions = {
          body: 'अब आपको खाता अपडेट व नए ऑफर की सूचनाएं मिलेंगी।',
          icon: '/sbb-icon-192.png',
          badge: '/sbb-icon-192.png',
        };
        if ('serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.ready;
          await reg.showNotification(title, options);
        } else {
          new Notification(title, options);
        }
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, [supported]);

  return {
    supported,
    permission,
    requestPermission,
  };
}
