import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertTriangle,
  Bell,
  BookText,
  EyeOff,
  Loader2,
  LogIn,
  Menu,
  Phone,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  UserCircle2,
  X,
} from 'lucide-react';
import {AboutModal} from './components/AboutModal';
import {AccountModal} from './components/AccountModal';
import {BiometricLockScreen} from './components/BiometricLockScreen';
import {
  CATALOG_ALL_CATEGORY_KEY,
  CATALOG_ALL_METAL_KEY,
  CatalogTab,
  type CatalogSortOption,
} from './components/CatalogTab';
import {FloatingContactButton} from './components/FloatingContactButton';
import {GuestMenuModal} from './components/GuestMenuModal';
import {LedgerTab} from './components/LedgerTab';
import {LoginScreen} from './components/LoginScreen';
import {NativeAppUpdateModal} from './components/NativeAppUpdateModal';
import {NotificationsModal} from './components/NotificationsModal';
import {OfflineIndicator} from './components/OfflineIndicator';
import {
  isPermissionsPromptDismissed,
  PermissionsPromptModal,
} from './components/PermissionsPromptModal';
import {ProductDetailView} from './components/ProductDetailView';
import {PullToRefresh} from './components/PullToRefresh';
import {PWAInstallButton} from './components/PWAInstallButton';
import {ShopContactModal} from './components/ShopContactModal';
import {SplashIntro} from './components/SplashIntro';
import {useLanguage} from './context/LanguageContext';
import {useLiveNotifications} from './hooks/useLiveNotifications';
import {useServiceWorkerRegistration} from './hooks/usePWA';
import {
  checkNativeAppUpdate,
  dismissUpdateForSession,
  isUpdateDismissedForSession,
  type AppStoreUpdateInfo,
} from './lib/appUpdate';
import {
  clearBiometricLockRecord,
  isBiometricLockEnabled,
  isLedgerHiddenEnabled,
} from './lib/biometricLock';
import {hydrateNativeSessionToken, isNativeApp} from './lib/apiClient';
import {clearFirebaseFcmToken} from './lib/firebase';
import {hapticMedium, hapticTap} from './lib/haptics';
import {exitNativeApp, registerNativeAppLifecycle} from './lib/nativeAndroid';
import {
  consumePendingNativeNotificationAction,
  hydrateInitialNativeNotificationAction,
  NATIVE_NOTIFICATION_ACTION_EVENT,
  type NativeNotificationActionDetail,
} from './lib/nativeNotifications';
import type {AppNotificationItem} from './lib/notifications';
import {unsubscribeFromWebPush} from './lib/webPush';
import {
  clearCachedCustomerData,
  clearRecentlyViewedProductIds,
  getActiveSession,
  getCachedCustomer,
  getCachedFolders,
  getCachedLedgerMeta,
  getCachedProducts,
  getCachedShopProfile,
  getCachedTransactions,
  getFavoriteProductIds,
  getRecentlyViewedProductIds,
  recordRecentlyViewedProductId,
  saveCachedCustomer,
  saveCachedFolders,
  saveCachedLedgerMeta,
  saveCachedProducts,
  saveCachedShopProfile,
  saveCachedTransactions,
  setActiveSession,
  toggleFavoriteProductId,
} from './lib/storage';
import {
  fetchCustomerLedger,
  fetchFolders,
  fetchInStockProducts,
  fetchProductById,
  fetchShopProfile,
  recordCustomerLogin,
  recordCustomerLogout,
  sendCustomerSessionHeartbeat,
} from './lib/supabase';
import {logoutCustomerSession} from './lib/whatsappAuth';
import {
  bilingualProductMatch,
  captureCustomerLocation,
  extractPaymentQrConfig,
  formatPhoneDisplay,
  getReadableDeviceInfo,
  getReadableDeviceModel,
  isPaymentQrProduct,
  normalizePhone10,
  resolveDetailedDeviceInfo,
} from './lib/utils';
import type {
  Customer,
  Folder,
  LedgerWindowMeta,
  Product,
  ShopProfile,
  Transaction,
} from './types/database';

type ActiveTab = 'ledger' | 'catalog';
type ActiveModal =
  | 'account'
  | 'guestMenu'
  | 'notifications'
  | 'shopContact'
  | 'about'
  | null;

const GUEST_MODE_STORAGE_KEY = 'sbb_guest_mode_v1';

interface NavHistoryState {
  sbbNav: true;
  sbbExitGuard?: boolean;
  depth: number;
  tab: ActiveTab;
  productId: number | null;
  modal: ActiveModal;
  category?: string | null;
  sbbZoom?: boolean;
}

function makeNavState(
  depth: number,
  tab: ActiveTab,
  productId: number | null,
  modal: ActiveModal,
  category: string | null = null
): NavHistoryState {
  return {
    sbbNav: true,
    depth,
    tab,
    productId,
    modal,
    category,
  };
}

function makeExitGuardState(tab: ActiveTab = 'ledger'): NavHistoryState {
  return {
    sbbNav: true,
    sbbExitGuard: true,
    depth: -1,
    tab,
    productId: null,
    modal: null,
  };
}

function makeNavHash(
  tab: ActiveTab,
  productId: number | null,
  modal: ActiveModal
): string {
  const base = productId != null ? `#product-${productId}` : `#${tab}`;
  return modal ? `${base}-${modal}` : base;
}

function isNavHistoryState(state: unknown): state is NavHistoryState {
  return (
    typeof state === 'object' &&
    state !== null &&
    (state as Partial<NavHistoryState>).sbbNav === true
  );
}

function isExitGuardState(state: unknown): boolean {
  return (
    isNavHistoryState(state) && state.sbbExitGuard === true
  );
}

function hasUserActivation(): boolean {
  if (typeof navigator === 'undefined') return true;
  const ua = (
    navigator as Navigator & {
      userActivation?: {hasBeenActive?: boolean; isActive?: boolean};
    }
  ).userActivation;
  if (!ua) return true;
  return Boolean(ua.hasBeenActive || ua.isActive);
}

interface DeepLinkTarget {
  tab: ActiveTab;
  productId: string | null;
  productName: string | null;
}

function parseDeepLinkFromLocation(
  searchStr: string,
  hashStr: string
): DeepLinkTarget {
  const params = new URLSearchParams(searchStr || '');
  const openParam = (params.get('open') || '').toLowerCase();
  const qProdId = (params.get('productId') || params.get('product_id') || '').trim();
  const qProdName = (params.get('productName') || params.get('product_name') || '').trim();

  if (qProdId) {
    return {
      tab: 'catalog',
      productId: qProdId,
      productName: qProdName || null,
    };
  }
  if (openParam === 'product' && qProdName) {
    return {tab: 'catalog', productId: null, productName: qProdName};
  }
  if (openParam === 'catalog' || openParam === 'product') {
    return {tab: 'catalog', productId: null, productName: qProdName || null};
  }

  const hash = hashStr || '';
  const prodMatch = hash.match(/^#product-([^?&/#]+)/);
  if (prodMatch && prodMatch[1]) {
    try {
      return {
        tab: 'catalog',
        productId: decodeURIComponent(prodMatch[1]),
        productName: qProdName || null,
      };
    } catch {
      return {
        tab: 'catalog',
        productId: prodMatch[1],
        productName: qProdName || null,
      };
    }
  }
  if (hash.startsWith('#catalog')) {
    return {tab: 'catalog', productId: null, productName: qProdName || null};
  }
  return {tab: 'ledger', productId: null, productName: null};
}

function parseInitialDeepLink(): DeepLinkTarget {
  if (typeof window === 'undefined') {
    return {tab: 'ledger', productId: null, productName: null};
  }
  return parseDeepLinkFromLocation(window.location.search, window.location.hash);
}

function isDirectProductDeepLink(deep: DeepLinkTarget): boolean {
  return Boolean(
    (deep.productId && /^[A-Za-z0-9_-]{1,64}$/.test(deep.productId)) ||
      deep.productName
  );
}

export default function App() {
  const {updateAvailable, applyUpdate, dismissUpdate} =
    useServiceWorkerRegistration();
  const {pick} = useLanguage();

  const [shopProfile, setShopProfile] = useState<ShopProfile | null>(() =>
    getCachedShopProfile()
  );
  const [folders, setFolders] = useState<Folder[]>(() => getCachedFolders());
  const [products, setProducts] = useState<Product[]>(() => getCachedProducts());

  const [activeCustomer, setActiveCustomer] = useState<Customer | null>(() => {
    const sess = getActiveSession();
    return sess ? getCachedCustomer(sess.customerId) : null;
  });
  const [activePhone10, setActivePhone10] = useState<string>(() => {
    const sess = getActiveSession();
    return sess?.phone10 || '';
  });
  const [samePhoneAccounts, setSamePhoneAccounts] = useState<Customer[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    const sess = getActiveSession();
    return sess ? getCachedTransactions(sess.customerId) : [];
  });
  const [ledgerMeta, setLedgerMeta] = useState<LedgerWindowMeta | null>(() => {
    const sess = getActiveSession();
    return sess ? getCachedLedgerMeta(sess.customerId) : null;
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    const sess = getActiveSession();
    const cachedShop = getCachedShopProfile();
    const catalogOn = cachedShop?.show_catalog !== false;
    const deep = parseInitialDeepLink();
    if (!sess && catalogOn && (isNativeApp() || isDirectProductDeepLink(deep))) {
      return 'catalog';
    }
    if (sess?.phone10 && catalogOn && isLedgerHiddenEnabled(sess.phone10)) {
      return 'catalog';
    }
    return 'ledger';
  });
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(() => {
    const deep = parseInitialDeepLink();
    if (!deep.productId) return null;
    const cachedMatch = getCachedProducts().find(
      (p) => String(p.id) === deep.productId && !isPaymentQrProduct(p)
    );
    return cachedMatch || null;
  });
  const [deepLinkProductLoading, setDeepLinkProductLoading] = useState<boolean>(
    () => {
      const deep = parseInitialDeepLink();
      if (!isDirectProductDeepLink(deep)) return false;
      if (deep.productId) {
        const cachedMatch = getCachedProducts().find(
          (p) => String(p.id) === deep.productId && !isPaymentQrProduct(p)
        );
        if (cachedMatch) return false;
      }
      return true;
    }
  );
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogCategory, setCatalogCategory] = useState<string>(
    CATALOG_ALL_CATEGORY_KEY
  );
  const [catalogMetal, setCatalogMetal] = useState<string>(
    CATALOG_ALL_METAL_KEY
  );
  const [catalogSeed, setCatalogSeed] = useState<number>(() => {
    const now = new Date();
    const daily =
      now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
    return daily * 31 + Math.floor(Math.random() * 997);
  });
  const [favoriteIds, setFavoriteIds] = useState<number[]>(() =>
    getFavoriteProductIds()
  );
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<number[]>(() =>
    getRecentlyViewedProductIds()
  );

  useEffect(() => {
    if (selectedProduct && typeof selectedProduct.id === 'number') {
      setRecentlyViewedIds(recordRecentlyViewedProductId(selectedProduct.id));
    }
  }, [selectedProduct?.id]);
  const [catalogSort, setCatalogSort] =
    useState<CatalogSortOption>('featured');
  const [catalogFavoritesOnly, setCatalogFavoritesOnly] = useState(false);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [guestMode, setGuestMode] = useState<boolean>(() => {
    try {
      if (sessionStorage.getItem(GUEST_MODE_STORAGE_KEY) === '1') {
        return true;
      }
      if (!getActiveSession() && isNativeApp()) {
        return true;
      }
      const deep = parseInitialDeepLink();
      if (!getActiveSession() && isDirectProductDeepLink(deep)) {
        return true;
      }
      return false;
    } catch {
      return false;
    }
  });
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [guestMenuModalOpen, setGuestMenuModalOpen] = useState(false);
  const [notificationsModalOpen, setNotificationsModalOpen] = useState(false);
  const [shopContactModalOpen, setShopContactModalOpen] = useState(false);
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const [accountUnlinkedInfo, setAccountUnlinkedInfo] = useState<{
    phone10: string;
    reason: 'deleted' | 'phone_changed';
  } | null>(null);
  const [sessionVerified, setSessionVerified] = useState<boolean>(() => {
    const sess = getActiveSession();
    if (!sess) return true;
    return typeof navigator !== 'undefined' && navigator.onLine === false;
  });
  const [biometricEnabled, setBiometricEnabled] = useState<boolean>(() => {
    const sess = getActiveSession();
    return Boolean(sess?.phone10 && isBiometricLockEnabled(sess.phone10));
  });
  const [biometricLocked, setBiometricLocked] = useState<boolean>(() => {
    const sess = getActiveSession();
    return Boolean(
      sess?.customerId &&
        sess.phone10 &&
        isBiometricLockEnabled(sess.phone10)
    );
  });
  const [ledgerHidden, setLedgerHidden] = useState<boolean>(() => {
    const sess = getActiveSession();
    return Boolean(sess?.phone10 && isLedgerHiddenEnabled(sess.phone10));
  });
  const [ledgerSessionUnlocked, setLedgerSessionUnlocked] = useState(false);
  const [ledgerUnlockPromptOpen, setLedgerUnlockPromptOpen] = useState(false);
  const appHiddenAtRef = useRef<number | null>(null);
  const [exitToastVisible, setExitToastVisible] = useState(false);
  const [splashDone, setSplashDone] = useState<boolean>(() =>
    isDirectProductDeepLink(parseInitialDeepLink())
  );
  const [permissionsPromptOpen, setPermissionsPromptOpen] = useState<boolean>(
    () => !isPermissionsPromptDismissed()
  );
  const exitToastVisibleRef = useRef(false);
  const exitToastTimerRef = useRef<number | null>(null);
  const exitGuardInstalledRef = useRef(false);

  const historyDepthRef = useRef(0);
  const catalogScrollYRef = useRef(0);
  const shouldRestoreCatalogScrollRef = useRef(false);
  const toastSwipeStartXRef = useRef<number | null>(null);
  const toastSwipeStartYRef = useRef<number | null>(null);
  const [toastSwipeState, setToastSwipeState] = useState<
    'idle' | 'nudge-left' | 'nudge-right' | 'dismiss-left' | 'dismiss-right'
  >('idle');
  const pendingDeepLinkRef = useRef(parseInitialDeepLink());
  const activeTabRef = useRef<ActiveTab>(activeTab);
  const selectedProductRef = useRef<Product | null>(selectedProduct);
  const catalogCategoryRef = useRef<string>(catalogCategory);
  const productsRef = useRef<Product[]>(products);
  const productCacheRef = useRef<Map<number, Product>>(new Map());
  const isLoggedIn = Boolean(activeCustomer);
  const isLoggedInRef = useRef<boolean>(isLoggedIn);
  const isGuestMode = !activeCustomer && guestMode;
  const isGuestModeRef = useRef<boolean>(isGuestMode);
  const anyModalOpen =
    accountModalOpen ||
    guestMenuModalOpen ||
    notificationsModalOpen ||
    shopContactModalOpen ||
    aboutModalOpen;
  const anyModalOpenRef = useRef<boolean>(anyModalOpen);
  const isCatalogEnabled = shopProfile?.show_catalog !== false;
  const isCatalogEnabledRef = useRef<boolean>(isCatalogEnabled);
  const effectiveLedgerHidden = ledgerHidden && isCatalogEnabled;
  const isLedgerConcealed = effectiveLedgerHidden && !ledgerSessionUnlocked;
  const homeTab: ActiveTab =
    isGuestMode || effectiveLedgerHidden ? 'catalog' : 'ledger';
  const effectiveLedgerHiddenRef = useRef<boolean>(effectiveLedgerHidden);
  const ledgerSessionUnlockedRef = useRef<boolean>(ledgerSessionUnlocked);
  const homeTabRef = useRef<ActiveTab>(homeTab);

  isLoggedInRef.current = isLoggedIn;
  isGuestModeRef.current = isGuestMode;
  anyModalOpenRef.current = anyModalOpen;
  effectiveLedgerHiddenRef.current = effectiveLedgerHidden;
  ledgerSessionUnlockedRef.current = ledgerSessionUnlocked;
  homeTabRef.current = homeTab;
  catalogCategoryRef.current = catalogCategory;

  useEffect(() => {
    isCatalogEnabledRef.current = isCatalogEnabled;
  }, [isCatalogEnabled]);

  useEffect(() => {
    setBiometricEnabled(
      Boolean(activePhone10 && isBiometricLockEnabled(activePhone10))
    );
    setLedgerHidden(
      Boolean(activePhone10 && isLedgerHiddenEnabled(activePhone10))
    );
  }, [activePhone10]);

  // Auto-lock full app & auto-re-hide unlocked hidden ledger after >= 5 seconds in background
  useEffect(() => {
    if (!isLoggedIn || (!biometricEnabled && !effectiveLedgerHidden)) {
      appHiddenAtRef.current = null;
      return;
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        appHiddenAtRef.current = Date.now();
      } else if (document.visibilityState === 'visible') {
        const hiddenAt = appHiddenAtRef.current;
        appHiddenAtRef.current = null;
        if (hiddenAt && Date.now() - hiddenAt >= 5000) {
          if (biometricEnabled) {
            setBiometricLocked(true);
          }
          if (effectiveLedgerHiddenRef.current && ledgerSessionUnlockedRef.current) {
            ledgerSessionUnlockedRef.current = false;
            setLedgerSessionUnlocked(false);
            setLedgerUnlockPromptOpen(false);
            if (activeTabRef.current === 'ledger') {
              if (historyDepthRef.current > 0) {
                window.history.go(-historyDepthRef.current);
              } else {
                setSelectedProduct(null);
                setActiveTab('catalog');
              }
            }
          }
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isLoggedIn, biometricEnabled, effectiveLedgerHidden]);

  const [nativeAppUpdate, setNativeAppUpdate] =
    useState<AppStoreUpdateInfo | null>(null);
  const [nativeUpdateDismissed, setNativeUpdateDismissed] = useState(false);

  // Check Firestore (shree/app_version) once on native APK launch for newer App Store version
  useEffect(() => {
    if (!isNativeApp()) return;
    let cancelled = false;
    void checkNativeAppUpdate().then((info) => {
      if (cancelled || !info) return;
      setNativeAppUpdate(info);
      if (!info.forceUpdate && isUpdateDismissedForSession(info.latestVersion)) {
        setNativeUpdateDismissed(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    selectedProductRef.current = selectedProduct;
    if (selectedProduct) {
      productCacheRef.current.set(selectedProduct.id, selectedProduct);
    }
  }, [selectedProduct]);

  useEffect(() => {
    if (
      activeTab === 'catalog' &&
      !selectedProduct &&
      shouldRestoreCatalogScrollRef.current
    ) {
      shouldRestoreCatalogScrollRef.current = false;
      const targetY = catalogScrollYRef.current;
      window.requestAnimationFrame(() => {
        window.scrollTo({top: targetY, behavior: 'auto'});
      });
    }
  }, [activeTab, selectedProduct]);

  useEffect(() => {
    productsRef.current = products;
    for (const p of products) {
      productCacheRef.current.set(p.id, p);
    }
  }, [products]);

  const applyNavStateToReact = useCallback((state: NavHistoryState) => {
    const wasViewingProduct = selectedProductRef.current !== null;
    historyDepthRef.current = state.depth;
    if (!isCatalogEnabledRef.current && !isGuestModeRef.current) {
      setActiveTab('ledger');
      setSelectedProduct(null);
    } else {
      let targetTab: ActiveTab = isGuestModeRef.current ? 'catalog' : state.tab;
      if (!isGuestModeRef.current && effectiveLedgerHiddenRef.current) {
        if (targetTab === 'ledger' && !ledgerSessionUnlockedRef.current) {
          targetTab = 'catalog';
        } else if (
          targetTab === 'catalog' &&
          !state.modal &&
          ledgerSessionUnlockedRef.current
        ) {
          // Returning to Catalog automatically re-locks the hidden ledger
          ledgerSessionUnlockedRef.current = false;
          setLedgerSessionUnlocked(false);
        }
      }
      setActiveTab(targetTab);
      if (targetTab === 'catalog') {
        const nextCat = state.category || CATALOG_ALL_CATEGORY_KEY;
        if (nextCat !== catalogCategoryRef.current) {
          catalogCategoryRef.current = nextCat;
          setCatalogCategory(nextCat);
          setCatalogMetal(CATALOG_ALL_METAL_KEY);
        }
      } else if (catalogCategoryRef.current !== CATALOG_ALL_CATEGORY_KEY) {
        catalogCategoryRef.current = CATALOG_ALL_CATEGORY_KEY;
        setCatalogCategory(CATALOG_ALL_CATEGORY_KEY);
        setCatalogMetal(CATALOG_ALL_METAL_KEY);
      }
      if (state.productId != null && targetTab === 'catalog') {
        const resolved =
          productCacheRef.current.get(state.productId) ||
          productsRef.current.find((p) => String(p.id) === String(state.productId)) ||
          null;
        setSelectedProduct(resolved);
      } else {
        if (wasViewingProduct && targetTab === 'catalog') {
          shouldRestoreCatalogScrollRef.current = true;
        }
        setSelectedProduct(null);
      }
    }
    setAccountModalOpen(state.modal === 'account');
    setGuestMenuModalOpen(state.modal === 'guestMenu');
    setNotificationsModalOpen(state.modal === 'notifications');
    setShopContactModalOpen(state.modal === 'shopContact');
    setAboutModalOpen(state.modal === 'about');
  }, []);

  const findAndOpenProductTarget = useCallback(
    async (target: {productId?: string | number | null; productName?: string | null}) => {
      if (!isCatalogEnabledRef.current) return;

      const idStr =
        target.productId !== undefined && target.productId !== null
          ? String(target.productId).trim()
          : '';
      const nameStr = (target.productName || '').trim();

      let matched: Product | null = null;

      if (idStr) {
        const numId = Number(idStr);
        matched =
          productsRef.current.find((p) => String(p.id) === idStr) ||
          (Number.isFinite(numId) ? productCacheRef.current.get(numId) : undefined) ||
          (await fetchProductById(idStr).catch(() => null));
      }

      if (!matched && nameStr) {
        let pool = productsRef.current;
        if (pool.length === 0) {
          pool = await fetchInStockProducts().catch(() => []);
          if (pool.length > 0) {
            setProducts(pool);
            saveCachedProducts(pool);
          }
        }
        const lowerName = nameStr.toLowerCase();
        const catalogPool = pool.filter((p) => !isPaymentQrProduct(p));
        matched =
          catalogPool.find((p) => p.name.trim().toLowerCase() === lowerName) ||
          catalogPool.find((p) =>
            p.name.trim().toLowerCase().includes(lowerName)
          ) ||
          catalogPool.find((p) => bilingualProductMatch(p, nameStr)) ||
          null;
      }

      if (matched && isPaymentQrProduct(matched)) {
        matched = null;
      }

      if (matched) {
        productCacheRef.current.set(matched.id, matched);
        const curState = isNavHistoryState(window.history.state)
          ? window.history.state
          : null;
        if (
          !curState ||
          (curState.depth === 0 && homeTabRef.current === 'ledger') ||
          curState.tab === 'ledger'
        ) {
          if (homeTabRef.current === 'catalog') {
            const prodState = makeNavState(1, 'catalog', matched.id, null);
            window.history.pushState(
              prodState,
              '',
              makeNavHash('catalog', matched.id, null)
            );
            applyNavStateToReact(prodState);
          } else {
            const catalogState = makeNavState(1, 'catalog', null, null);
            window.history.pushState(
              catalogState,
              '',
              makeNavHash('catalog', null, null)
            );
            const prodState = makeNavState(2, 'catalog', matched.id, null);
            window.history.pushState(
              prodState,
              '',
              makeNavHash('catalog', matched.id, null)
            );
            applyNavStateToReact(prodState);
          }
        } else {
          const prodState = makeNavState(
            curState.productId != null ? curState.depth : curState.depth + 1,
            'catalog',
            matched.id,
            null
          );
          if (curState.productId != null) {
            window.history.replaceState(
              prodState,
              '',
              makeNavHash('catalog', matched.id, null)
            );
          } else {
            window.history.pushState(
              prodState,
              '',
              makeNavHash('catalog', matched.id, null)
            );
          }
          applyNavStateToReact(prodState);
        }
        window.scrollTo({top: 0, behavior: 'smooth'});
        return;
      }

      // Fallback to Catalog tab
      const curState = isNavHistoryState(window.history.state)
        ? window.history.state
        : null;
      if (!curState || curState.tab !== 'catalog' || curState.productId != null) {
        const catalogState = makeNavState(1, 'catalog', null, null);
        window.history.pushState(
          catalogState,
          '',
          makeNavHash('catalog', null, null)
        );
        applyNavStateToReact(catalogState);
      }
    },
    [applyNavStateToReact]
  );

  const clearExitWarning = useCallback(() => {
    if (exitToastTimerRef.current !== null) {
      window.clearTimeout(exitToastTimerRef.current);
      exitToastTimerRef.current = null;
    }
    exitToastVisibleRef.current = false;
    setExitToastVisible(false);
  }, []);

  const ensureBaseLedgerOnTop = useCallback(
    (force = false) => {
      clearExitWarning();
      if (isExitGuardState(window.history.state) && (force || hasUserActivation())) {
        const baseTab = homeTabRef.current;
        const baseState = makeNavState(0, baseTab, null, null);
        window.history.pushState(
          baseState,
          '',
          makeNavHash(baseTab, null, null)
        );
        historyDepthRef.current = 0;
      }
    },
    [clearExitWarning]
  );

  const installExitGuardStack = useCallback((hash: string, forcePush = false) => {
    const baseTab = homeTabRef.current;
    const guardState = makeExitGuardState(baseTab);
    window.history.replaceState(guardState, '', hash);
    // Only push baseState above guardState once the page has real user activation
    // (or when forced for deep links), otherwise Chrome's History Manipulation
    // Intervention marks guardState skippable and exits on the first Back press.
    if (forcePush || hasUserActivation()) {
      const baseState = makeNavState(0, baseTab, null, null);
      window.history.pushState(baseState, '', hash);
    }
    historyDepthRef.current = 0;
    exitGuardInstalledRef.current = true;
  }, []);

  const handleStayInApp = useCallback(() => {
    clearExitWarning();
    if (isExitGuardState(window.history.state)) {
      const baseTab = homeTabRef.current;
      window.history.pushState(
        makeNavState(0, baseTab, null, null),
        '',
        makeNavHash(baseTab, null, null)
      );
      historyDepthRef.current = 0;
    }
  }, [clearExitWarning]);

  // Install initial Exit Guard entry on app mount (covers LoginScreen, Ledger & Catalog-first mode)
  useEffect(() => {
    if (exitGuardInstalledRef.current) return;
    if (!isNavHistoryState(window.history.state)) {
      const initialHash =
        window.location.hash || makeNavHash(homeTabRef.current, null, null);
      installExitGuardStack(initialHash, false);
    } else if (isExitGuardState(window.history.state)) {
      ensureBaseLedgerOnTop(false);
      exitGuardInstalledRef.current = true;
    } else {
      exitGuardInstalledRef.current = true;
    }
  }, [installExitGuardStack, ensureBaseLedgerOnTop]);

  // Arm the exit guard on the very first real user interaction so Entry 0 (guardState)
  // receives user activation and Chrome/Android never skips it on Back press.
  useEffect(() => {
    const armExitGuardOnGesture = () => {
      if (exitToastVisibleRef.current) return;
      if (isExitGuardState(window.history.state) && hasUserActivation()) {
        const baseTab = homeTabRef.current;
        window.history.pushState(
          makeNavState(0, baseTab, null, null),
          '',
          makeNavHash(baseTab, null, null)
        );
        historyDepthRef.current = 0;
      }
    };
    window.addEventListener('pointerup', armExitGuardOnGesture, {
      capture: true,
      passive: true,
    });
    window.addEventListener('touchend', armExitGuardOnGesture, {
      capture: true,
      passive: true,
    });
    window.addEventListener('click', armExitGuardOnGesture, {
      capture: true,
      passive: true,
    });
    window.addEventListener('keydown', armExitGuardOnGesture, {
      capture: true,
      passive: true,
    });
    return () => {
      window.removeEventListener('pointerup', armExitGuardOnGesture, true);
      window.removeEventListener('touchend', armExitGuardOnGesture, true);
      window.removeEventListener('click', armExitGuardOnGesture, true);
      window.removeEventListener('keydown', armExitGuardOnGesture, true);
    };
  }, []);

  // Initialize base history entry & restore shared/notification deep links
  useEffect(() => {
    if (!isLoggedIn && !isGuestMode) return;
    const deep = pendingDeepLinkRef.current;
    const hasPendingCatalogLink =
      deep.tab === 'catalog' || deep.productId != null || deep.productName != null;
    const baseTab = homeTabRef.current;

    if (!isNavHistoryState(window.history.state) || hasPendingCatalogLink) {
      if (!exitGuardInstalledRef.current || !isNavHistoryState(window.history.state)) {
        installExitGuardStack(
          makeNavHash(baseTab, null, null),
          hasPendingCatalogLink
        );
      } else {
        ensureBaseLedgerOnTop(hasPendingCatalogLink);
      }

      if (hasPendingCatalogLink && isCatalogEnabledRef.current) {
        pendingDeepLinkRef.current = {
          tab: baseTab,
          productId: null,
          productName: null,
        };
        if (baseTab === 'ledger') {
          const catalogState = makeNavState(1, 'catalog', null, null);
          window.history.pushState(
            catalogState,
            '',
            makeNavHash('catalog', null, null)
          );
          applyNavStateToReact(catalogState);
        } else {
          applyNavStateToReact(makeNavState(0, 'catalog', null, null));
        }

        if (deep.productId != null || deep.productName != null) {
          void findAndOpenProductTarget({
            productId: deep.productId,
            productName: deep.productName,
          }).finally(() => {
            setDeepLinkProductLoading(false);
          });
        } else {
          setDeepLinkProductLoading(false);
        }
      } else {
        setDeepLinkProductLoading(false);
      }
    } else if (isExitGuardState(window.history.state)) {
      ensureBaseLedgerOnTop(false);
      applyNavStateToReact(makeNavState(0, baseTab, null, null));
    } else {
      const st = window.history.state;
      if (st.depth === 0 && st.tab !== baseTab) {
        const normalized = makeNavState(0, baseTab, null, null);
        window.history.replaceState(
          normalized,
          '',
          makeNavHash(baseTab, null, null)
        );
        applyNavStateToReact(normalized);
      } else {
        applyNavStateToReact(st);
      }
    }
  }, [
    isLoggedIn,
    isGuestMode,
    applyNavStateToReact,
    findAndOpenProductTarget,
    installExitGuardStack,
    ensureBaseLedgerOnTop,
  ]);

  // Listen to browser / Android hardware Back button (popstate) with double-back-to-exit toast
  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      if (isExitGuardState(event.state)) {
        const baseTab = homeTabRef.current;
        // First Back press on home screen: rest on Entry 0 (guardState) for 2.2s
        // and show a compact "Press back again to exit" toast. Pressing Back again
        // within 2.2s exits immediately; otherwise re-arm the guard silently.
        applyNavStateToReact(makeNavState(0, baseTab, null, null));
        if (exitToastTimerRef.current !== null) {
          window.clearTimeout(exitToastTimerRef.current);
        }
        exitToastVisibleRef.current = true;
        setExitToastVisible(true);
        exitToastTimerRef.current = window.setTimeout(() => {
          exitToastTimerRef.current = null;
          handleStayInApp();
        }, 2200);
        return;
      }

      clearExitWarning();
      if (isNavHistoryState(event.state)) {
        if (event.state.depth === 0 && event.state.tab !== homeTabRef.current) {
          const normalized = makeNavState(0, homeTabRef.current, null, null);
          window.history.replaceState(
            normalized,
            '',
            makeNavHash(homeTabRef.current, null, null)
          );
          applyNavStateToReact(normalized);
        } else {
          applyNavStateToReact(event.state);
        }
      } else {
        applyNavStateToReact(makeNavState(0, homeTabRef.current, null, null));
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      if (exitToastTimerRef.current !== null) {
        window.clearTimeout(exitToastTimerRef.current);
        exitToastTimerRef.current = null;
      }
    };
  }, [applyNavStateToReact, clearExitWarning, handleStayInApp]);

  // Native Android hardware Back button & app resume integration (Capacitor APK only)
  useEffect(() => {
    if (!isNativeApp()) return;
    return registerNativeAppLifecycle({
      onBackButton: () => {
        const curState = window.history.state as {sbbZoom?: boolean} | null;
        if (
          curState?.sbbZoom ||
          anyModalOpenRef.current ||
          selectedProductRef.current !== null ||
          historyDepthRef.current > 0
        ) {
          window.history.back();
          return;
        }
        if (
          !isLoggedInRef.current &&
          !isGuestModeRef.current &&
          isCatalogEnabledRef.current
        ) {
          try {
            sessionStorage.setItem(GUEST_MODE_STORAGE_KEY, '1');
          } catch {
            // ignore
          }
          isGuestModeRef.current = true;
          homeTabRef.current = 'catalog';
          setGuestMode(true);
          setActiveTab('catalog');
          return;
        }
        if (exitToastVisibleRef.current) {
          clearExitWarning();
          void exitNativeApp();
          return;
        }
        if (exitToastTimerRef.current !== null) {
          window.clearTimeout(exitToastTimerRef.current);
        }
        exitToastVisibleRef.current = true;
        setExitToastVisible(true);
        exitToastTimerRef.current = window.setTimeout(() => {
          exitToastTimerRef.current = null;
          clearExitWarning();
        }, 2200);
      },
    });
  }, [clearExitWarning]);

  const handleRequestOpenHiddenLedger = useCallback(() => {
    if (!effectiveLedgerHiddenRef.current) {
      ensureBaseLedgerOnTop();
      setSelectedProduct(null);
      setActiveTab('ledger');
      return;
    }
    if (ledgerSessionUnlockedRef.current) {
      ensureBaseLedgerOnTop();
      const nextDepth = historyDepthRef.current + 1;
      const nextState = makeNavState(nextDepth, 'ledger', null, null);
      window.history.pushState(nextState, '', makeNavHash('ledger', null, null));
      applyNavStateToReact(nextState);
      window.scrollTo({top: 0, behavior: 'smooth'});
      return;
    }
    setLedgerUnlockPromptOpen(true);
  }, [applyNavStateToReact, ensureBaseLedgerOnTop]);

  const handleHiddenLedgerUnlocked = useCallback(() => {
    ledgerSessionUnlockedRef.current = true;
    setLedgerSessionUnlocked(true);
    setLedgerUnlockPromptOpen(false);
    ensureBaseLedgerOnTop();

    const currentState = isNavHistoryState(window.history.state)
      ? window.history.state
      : null;

    if (currentState?.modal) {
      const nextState = makeNavState(currentState.depth, 'ledger', null, null);
      window.history.replaceState(
        nextState,
        '',
        makeNavHash('ledger', null, null)
      );
      applyNavStateToReact(nextState);
    } else if (activeTabRef.current !== 'ledger') {
      const nextDepth = historyDepthRef.current + 1;
      const nextState = makeNavState(nextDepth, 'ledger', null, null);
      window.history.pushState(nextState, '', makeNavHash('ledger', null, null));
      applyNavStateToReact(nextState);
    } else {
      setSelectedProduct(null);
      setActiveTab('ledger');
    }
    window.scrollTo({top: 0, behavior: 'smooth'});
  }, [applyNavStateToReact, ensureBaseLedgerOnTop]);

  const handleLockHiddenLedgerNow = useCallback(() => {
    ledgerSessionUnlockedRef.current = false;
    setLedgerSessionUnlocked(false);
    setLedgerUnlockPromptOpen(false);
    if (historyDepthRef.current > 0) {
      window.history.go(-historyDepthRef.current);
      return;
    }
    setSelectedProduct(null);
    setActiveTab('catalog');
    window.scrollTo({top: 0, behavior: 'smooth'});
  }, []);

  const handleLedgerHiddenSettingChange = useCallback(
    (nextHidden: boolean) => {
      const nextEffectiveHidden = nextHidden && isCatalogEnabledRef.current;
      effectiveLedgerHiddenRef.current = nextEffectiveHidden;
      homeTabRef.current = nextEffectiveHidden ? 'catalog' : 'ledger';
      ledgerSessionUnlockedRef.current = false;
      setLedgerHidden(nextHidden);
      setLedgerSessionUnlocked(false);
      setLedgerUnlockPromptOpen(false);
      setBiometricEnabled(
        Boolean(activePhone10 && isBiometricLockEnabled(activePhone10))
      );

      const nextBaseTab: ActiveTab = nextEffectiveHidden ? 'catalog' : 'ledger';
      setSelectedProduct(null);
      setActiveTab(nextBaseTab);

      const currentState = isNavHistoryState(window.history.state)
        ? window.history.state
        : null;
      if (currentState) {
        const updated = makeNavState(
          currentState.depth,
          nextBaseTab,
          null,
          currentState.modal
        );
        window.history.replaceState(
          updated,
          '',
          makeNavHash(nextBaseTab, null, currentState.modal)
        );
      }
    },
    [activePhone10]
  );

  const navigateToLedger = useCallback(() => {
    hapticTap();
    if (effectiveLedgerHiddenRef.current) {
      handleRequestOpenHiddenLedger();
      return;
    }
    ensureBaseLedgerOnTop();
    if (historyDepthRef.current > 0) {
      window.history.go(-historyDepthRef.current);
      return;
    }
    setSelectedProduct(null);
    setActiveTab('ledger');
    setAccountModalOpen(false);
    setNotificationsModalOpen(false);
    setShopContactModalOpen(false);
    window.scrollTo({top: 0, behavior: 'smooth'});
  }, [ensureBaseLedgerOnTop, handleRequestOpenHiddenLedger]);

  const navigateToCatalog = useCallback(() => {
    if (!isCatalogEnabledRef.current) return;
    hapticTap();
    ensureBaseLedgerOnTop();

    // When Hide Ledger mode is active, Catalog is depth 0 and returning to it re-locks the Ledger
    if (effectiveLedgerHiddenRef.current) {
      ledgerSessionUnlockedRef.current = false;
      setLedgerSessionUnlocked(false);
      if (historyDepthRef.current > 0) {
        window.history.go(-historyDepthRef.current);
        return;
      }
      setSelectedProduct(null);
      setActiveTab('catalog');
      setAccountModalOpen(false);
      setNotificationsModalOpen(false);
      setShopContactModalOpen(false);
      window.scrollTo({top: 0, behavior: 'smooth'});
      return;
    }

    const currentState = isNavHistoryState(window.history.state)
      ? window.history.state
      : null;

    if (currentState?.modal) {
      if (currentState.tab === 'catalog' && currentState.productId == null) {
        window.history.back();
        return;
      }
      const nextDepth = currentState.depth;
      const nextState = makeNavState(nextDepth, 'catalog', null, null);
      window.history.replaceState(
        nextState,
        '',
        makeNavHash('catalog', null, null)
      );
      applyNavStateToReact(nextState);
      window.scrollTo({top: 0, behavior: 'smooth'});
      return;
    }

    if (selectedProductRef.current && historyDepthRef.current >= 2) {
      window.history.back();
      return;
    }

    if (activeTabRef.current === 'catalog' && !selectedProductRef.current) {
      window.scrollTo({top: 0, behavior: 'smooth'});
      return;
    }

    const nextDepth = historyDepthRef.current + 1;
    const nextState = makeNavState(
      nextDepth,
      'catalog',
      null,
      null,
      CATALOG_ALL_CATEGORY_KEY
    );
    window.history.pushState(nextState, '', makeNavHash('catalog', null, null));
    historyDepthRef.current = nextDepth;
    catalogCategoryRef.current = CATALOG_ALL_CATEGORY_KEY;
    setCatalogCategory(CATALOG_ALL_CATEGORY_KEY);
    setCatalogMetal(CATALOG_ALL_METAL_KEY);
    setSelectedProduct(null);
    setActiveTab('catalog');
    window.scrollTo({top: 0, behavior: 'smooth'});
  }, [applyNavStateToReact, ensureBaseLedgerOnTop]);

  const handleSelectCatalogCategory = useCallback(
    (nextCategory: string) => {
      const normalized = nextCategory || CATALOG_ALL_CATEGORY_KEY;
      const prevCategory = catalogCategoryRef.current;
      if (normalized === prevCategory) return;

      ensureBaseLedgerOnTop();

      const curState = isNavHistoryState(window.history.state)
        ? window.history.state
        : null;

      // Returning to "All Categories" (सभी) from a specific category
      if (normalized === CATALOG_ALL_CATEGORY_KEY) {
        if (
          curState &&
          curState.tab === 'catalog' &&
          curState.productId == null &&
          !curState.modal &&
          curState.category &&
          curState.category !== CATALOG_ALL_CATEGORY_KEY &&
          curState.depth > 0
        ) {
          window.history.back();
          return;
        }
        catalogCategoryRef.current = CATALOG_ALL_CATEGORY_KEY;
        setCatalogCategory(CATALOG_ALL_CATEGORY_KEY);
        setCatalogMetal(CATALOG_ALL_METAL_KEY);
        return;
      }

      // Entering a specific category from "All Categories" pushes a history entry
      // so Back goes Category -> All Categories -> Ledger.
      // Switching directly from Category A to Category B replaces the current entry.
      const isAlreadyInCategory =
        curState?.tab === 'catalog' &&
        curState.productId == null &&
        !curState.modal &&
        Boolean(curState.category) &&
        curState.category !== CATALOG_ALL_CATEGORY_KEY;

      const targetDepth = isAlreadyInCategory
        ? curState!.depth
        : historyDepthRef.current + 1;
      const nextState = makeNavState(
        targetDepth,
        'catalog',
        null,
        null,
        normalized
      );

      if (isAlreadyInCategory) {
        window.history.replaceState(
          nextState,
          '',
          makeNavHash('catalog', null, null)
        );
      } else {
        window.history.pushState(
          nextState,
          '',
          makeNavHash('catalog', null, null)
        );
      }

      historyDepthRef.current = targetDepth;
      catalogCategoryRef.current = normalized;
      setCatalogCategory(normalized);
      setCatalogMetal(CATALOG_ALL_METAL_KEY);
    },
    [ensureBaseLedgerOnTop]
  );

  const navigateToProduct = useCallback(
    (product: Product) => {
      if (!isCatalogEnabledRef.current) return;
      hapticTap();
      ensureBaseLedgerOnTop();
      if (activeTabRef.current === 'catalog' && !selectedProductRef.current) {
        catalogScrollYRef.current = window.scrollY;
      }
      productCacheRef.current.set(product.id, product);
      const currentState = isNavHistoryState(window.history.state)
        ? window.history.state
        : makeNavState(historyDepthRef.current, activeTabRef.current, selectedProductRef.current?.id ?? null, null);

      if (currentState.modal) {
        // Opening product from inside a modal (e.g., NotificationsModal):
        // Ensure Catalog sits right underneath Product Detail so Back goes Product -> Catalog -> Ledger
        if (currentState.tab === 'ledger') {
          const catalogState = makeNavState(
            currentState.depth,
            'catalog',
            null,
            null
          );
          window.history.replaceState(
            catalogState,
            '',
            makeNavHash('catalog', null, null)
          );
          const productDepth = currentState.depth + 1;
          const productState = makeNavState(
            productDepth,
            'catalog',
            product.id,
            null
          );
          window.history.pushState(
            productState,
            '',
            makeNavHash('catalog', product.id, null)
          );
          applyNavStateToReact(productState);
        } else {
          const productState = makeNavState(
            currentState.depth,
            'catalog',
            product.id,
            null
          );
          window.history.replaceState(
            productState,
            '',
            makeNavHash('catalog', product.id, null)
          );
          applyNavStateToReact(productState);
        }
        window.scrollTo({top: 0, behavior: 'smooth'});
        return;
      }

      if (activeTabRef.current === 'ledger' && historyDepthRef.current === 0) {
        // Came directly from Main Ledger (e.g., Promo Banner / Toast):
        // Insert Catalog at depth 1 and Product Detail at depth 2 so 1st Back -> Catalog, 2nd Back -> Ledger
        const catalogState = makeNavState(1, 'catalog', null, null);
        window.history.pushState(
          catalogState,
          '',
          makeNavHash('catalog', null, null)
        );
        const productState = makeNavState(2, 'catalog', product.id, null);
        window.history.pushState(
          productState,
          '',
          makeNavHash('catalog', product.id, null)
        );
        historyDepthRef.current = 2;
        setActiveTab('catalog');
        setSelectedProduct(product);
        window.scrollTo({top: 0, behavior: 'smooth'});
        return;
      }

      const nextDepth = historyDepthRef.current + 1;
      const productState = makeNavState(
        nextDepth,
        'catalog',
        product.id,
        null,
        catalogCategoryRef.current
      );
      window.history.pushState(
        productState,
        '',
        makeNavHash('catalog', product.id, null)
      );
      historyDepthRef.current = nextDepth;
      setActiveTab('catalog');
      setSelectedProduct(product);
      window.scrollTo({top: 0, behavior: 'smooth'});
    },
    [applyNavStateToReact, ensureBaseLedgerOnTop]
  );

  const navigateBackFromProduct = useCallback(() => {
    shouldRestoreCatalogScrollRef.current = true;
    if (historyDepthRef.current >= 1 && selectedProductRef.current) {
      window.history.back();
      return;
    }
    setSelectedProduct(null);
    setActiveTab('catalog');
  }, []);

  const openModal = useCallback(
    (modal: Exclude<ActiveModal, null>) => {
      ensureBaseLedgerOnTop();
      const currentState = isNavHistoryState(window.history.state)
        ? window.history.state
        : null;

      if (currentState?.modal === modal) return;

      if (currentState?.modal) {
        const replaced = makeNavState(
          currentState.depth,
          currentState.tab,
          currentState.productId,
          modal,
          currentState.category ?? null
        );
        window.history.replaceState(
          replaced,
          '',
          makeNavHash(replaced.tab, replaced.productId, modal)
        );
        applyNavStateToReact(replaced);
        return;
      }

      const nextDepth = historyDepthRef.current + 1;
      const tab = activeTabRef.current;
      const productId = selectedProductRef.current?.id ?? null;
      const category = tab === 'catalog' ? catalogCategoryRef.current : null;
      const nextState = makeNavState(nextDepth, tab, productId, modal, category);
      window.history.pushState(
        nextState,
        '',
        makeNavHash(tab, productId, modal)
      );
      applyNavStateToReact(nextState);
    },
    [applyNavStateToReact, ensureBaseLedgerOnTop]
  );

  const closeActiveModal = useCallback(() => {
    const currentState = isNavHistoryState(window.history.state)
      ? window.history.state
      : null;
    if (currentState?.modal && historyDepthRef.current > 0) {
      window.history.back();
      return;
    }
    setAccountModalOpen(false);
    setGuestMenuModalOpen(false);
    setNotificationsModalOpen(false);
    setShopContactModalOpen(false);
    setAboutModalOpen(false);
  }, []);

  const handleTransactionsSync = useCallback(
    (txList: Transaction[], meta?: LedgerWindowMeta | null) => {
      setTransactions(txList);
      if (meta !== undefined) {
        setLedgerMeta(meta);
      }
      if (activeCustomer?.id) {
        saveCachedTransactions(activeCustomer.id, txList);
        if (meta !== undefined) {
          saveCachedLedgerMeta(activeCustomer.id, meta);
        }
      }
    },
    [activeCustomer?.id]
  );

  const handleProductsSync = useCallback((productList: Product[]) => {
    setProducts(productList);
    saveCachedProducts(productList);
  }, []);

  const handleShopProfileSync = useCallback((profile: ShopProfile) => {
    setShopProfile(profile);
    saveCachedShopProfile(profile);
  }, []);

  const handleSessionExpired = useCallback(() => {
    try {
      sessionStorage.removeItem('sbb_login_logged_v1');
    } catch {
      // ignore
    }
    setActiveSession(null);
    setActiveCustomer(null);
    setActivePhone10('');
    setSamePhoneAccounts([]);
    setTransactions([]);
    setLedgerMeta(null);
    setAccountModalOpen(false);
    setNotificationsModalOpen(false);
    setShopContactModalOpen(false);
    setSelectedProduct(null);
    setActiveTab('ledger');
    setSessionVerified(true);
    setBiometricLocked(false);
    setLedgerSessionUnlocked(false);
    setLedgerUnlockPromptOpen(false);
    if (historyDepthRef.current > 0) {
      window.history.go(-historyDepthRef.current);
    }
  }, []);

  const revokeUnlinkedAccount = useCallback(
    (
      customerId: number,
      phone10: string,
      reason: 'deleted' | 'phone_changed'
    ) => {
      void unsubscribeFromWebPush();
      void clearFirebaseFcmToken(phone10);
      void logoutCustomerSession();
      clearBiometricLockRecord(phone10);
      try {
        sessionStorage.removeItem('sbb_login_logged_v1');
      } catch {
        // ignore
      }
      setActiveSession(null);
      clearCachedCustomerData(customerId);
      setActiveCustomer(null);
      setActivePhone10('');
      setSamePhoneAccounts([]);
      setTransactions([]);
      setLedgerMeta(null);
      setAccountModalOpen(false);
      setNotificationsModalOpen(false);
      setShopContactModalOpen(false);
      setSelectedProduct(null);
      setActiveTab('ledger');
      setSessionVerified(true);
      setBiometricEnabled(false);
      setBiometricLocked(false);
      setLedgerHidden(false);
      setLedgerSessionUnlocked(false);
      setLedgerUnlockPromptOpen(false);
      setAccountUnlinkedInfo({phone10: normalizePhone10(phone10), reason});
      if (historyDepthRef.current > 0) {
        window.history.go(-historyDepthRef.current);
      }
    },
    []
  );

  // Automatically return to Ledger if shopkeeper turns off catalog live
  useEffect(() => {
    if (!isCatalogEnabled && (activeTab === 'catalog' || selectedProduct)) {
      setSelectedProduct(null);
      setActiveTab('ledger');
    }
  }, [isCatalogEnabled, activeTab, selectedProduct]);

  const {
    supported: notifSupported,
    permission: notifPermission,
    pushStatus,
    pushMessage,
    notifications,
    unreadCount,
    latestToast,
    requestPermission: requestNotifPermission,
    syncWebPush,
    sendTestNotification,
    markAllRead,
    clearNotifications,
    removeNotification,
    dismissToast,
    checkForNewEntries,
  } = useLiveNotifications({
    activeCustomer,
    activePhone10,
    catalogEnabled: isCatalogEnabled,
    onTransactionsSync: handleTransactionsSync,
    onProductsSync: handleProductsSync,
    onShopProfileSync: handleShopProfileSync,
    onCustomerPhoneMismatch: revokeUnlinkedAccount,
    onSessionExpired: handleSessionExpired,
  });

  useEffect(() => {
    setToastSwipeState('idle');
    toastSwipeStartXRef.current = null;
    toastSwipeStartYRef.current = null;
  }, [latestToast?.id]);

  const handleToggleFavorite = useCallback((productId: number) => {
    hapticMedium();
    setFavoriteIds(toggleFavoriteProductId(productId));
  }, []);

  const handleNotificationNavigate = useCallback(
    async (item: AppNotificationItem) => {
      dismissToast();
      if (item.kind === 'product' && isCatalogEnabledRef.current) {
        await findAndOpenProductTarget({
          productId: item.productId,
          productName: item.title,
        });
        return;
      }
      if (effectiveLedgerHiddenRef.current && !ledgerSessionUnlockedRef.current) {
        handleRequestOpenHiddenLedger();
        return;
      }
      navigateToLedger();
    },
    [
      dismissToast,
      findAndOpenProductTarget,
      handleRequestOpenHiddenLedger,
      navigateToLedger,
    ]
  );

  const visibleNotifications = useMemo(() => {
    if (!isLedgerConcealed) return notifications;
    return notifications.filter(
      (n) => n.kind === 'product' || n.kind === 'shop'
    );
  }, [notifications, isLedgerConcealed]);

  const visibleUnreadCount = useMemo(() => {
    if (!isLedgerConcealed) return unreadCount;
    return visibleNotifications.filter((n) => !n.read).length;
  }, [isLedgerConcealed, unreadCount, visibleNotifications]);

  const visibleToast = useMemo(() => {
    if (!latestToast) return null;
    if (
      isLedgerConcealed &&
      latestToast.kind !== 'product' &&
      latestToast.kind !== 'shop'
    ) {
      return null;
    }
    return latestToast;
  }, [latestToast, isLedgerConcealed]);

  // Route notification clicks delivered while the app window is already open (plus hash changes)
  useEffect(() => {
    if (!isLoggedIn) return;

    const handleDeepUrl = (rawUrl: string, fcmData?: Record<string, unknown>) => {
      const data = fcmData || {};
      const typeStr = String(data.type || '').toUpperCase();
      const clickAction = String(
        data.click_action || data.clickAction || ''
      ).toUpperCase();
      const dataProdId = data.productId ?? data.product_id ?? data.itemId;
      const dataProdName = String(
        data.productName ?? data.product_name ?? ''
      ).trim();

      if (
        (typeStr === 'PRODUCT_OFFER' ||
          typeStr === 'NEW_PRODUCT' ||
          typeStr === 'OFFER' ||
          clickAction === 'OPEN_PRODUCT' ||
          Boolean(dataProdId && String(dataProdId) !== '0')) &&
        isCatalogEnabledRef.current
      ) {
        void findAndOpenProductTarget({
          productId:
            dataProdId !== undefined && dataProdId !== null
              ? String(dataProdId)
              : null,
          productName: dataProdName || null,
        });
        return;
      }

      if (rawUrl) {
        try {
          const parsed = new URL(rawUrl, window.location.origin);
          const parsedLink = parseDeepLinkFromLocation(parsed.search, parsed.hash);
          if (parsedLink.tab === 'catalog' && isCatalogEnabledRef.current) {
            if (parsedLink.productId || parsedLink.productName) {
              void findAndOpenProductTarget({
                productId: parsedLink.productId,
                productName: parsedLink.productName,
              });
            } else {
              navigateToCatalog();
            }
            return;
          }
        } catch {
          // ignore
        }
      }

      navigateToLedger();
    };

    const onSwMessage = (event: MessageEvent) => {
      const msg = event.data as {
        type?: string;
        url?: string;
        fcmData?: Record<string, unknown>;
      } | null;
      if (msg?.type === 'SBB_NAVIGATE') {
        handleDeepUrl(msg.url || '/', msg.fcmData);
      }
    };

    const onHashChange = () => {
      const link = parseDeepLinkFromLocation(
        window.location.search,
        window.location.hash
      );
      if (link.tab === 'catalog' && isCatalogEnabledRef.current) {
        if (link.productId || link.productName) {
          void findAndOpenProductTarget({
            productId: link.productId,
            productName: link.productName,
          });
        } else {
          navigateToCatalog();
        }
      }
    };

    const onNativeNotifAction = (event: Event) => {
      const detail = (event as CustomEvent<NativeNotificationActionDetail>)
        .detail;
      if (detail) {
        consumePendingNativeNotificationAction();
        handleDeepUrl(detail.url || '/', detail.fcmData);
      }
    };

    const pendingNativeAction = consumePendingNativeNotificationAction();
    if (pendingNativeAction) {
      handleDeepUrl(
        pendingNativeAction.url || '/',
        pendingNativeAction.fcmData
      );
    } else if (isNativeApp()) {
      void hydrateInitialNativeNotificationAction().then((initialAction) => {
        if (initialAction) {
          handleDeepUrl(initialAction.url || '/', initialAction.fcmData);
        }
      });
    }

    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', onSwMessage);
    }
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener(
      NATIVE_NOTIFICATION_ACTION_EVENT,
      onNativeNotifAction
    );
    return () => {
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', onSwMessage);
      }
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener(
        NATIVE_NOTIFICATION_ACTION_EVENT,
        onNativeNotifAction
      );
    };
  }, [isLoggedIn, findAndOpenProductTarget, navigateToCatalog, navigateToLedger]);

  const loadShopAndCatalog = useCallback(async () => {
    setCatalogLoading(true);
    try {
      const [profile, folderList, productList] = await Promise.all([
        fetchShopProfile().catch(() => null),
        fetchFolders().catch(() => []),
        fetchInStockProducts().catch(() => []),
      ]);
      if (profile) {
        setShopProfile(profile);
        saveCachedShopProfile(profile);
      }
      if (folderList.length > 0) {
        setFolders(folderList);
        saveCachedFolders(folderList);
      }
      if (productList.length > 0) {
        setProducts(productList);
        saveCachedProducts(productList);
      }
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  const loadCustomerLedger = useCallback(
    async (
      customerId: number,
      phone10: string
    ): Promise<'valid' | 'network_error' | 'mismatch' | 'unauthorized'> => {
      setLedgerLoading(true);
      try {
        const result = await fetchCustomerLedger(customerId, phone10);

        if (result.status === 'unauthorized') {
          handleSessionExpired();
          return 'unauthorized';
        }

        if (result.status === 'mismatch') {
          revokeUnlinkedAccount(customerId, phone10, result.reason);
          return 'mismatch';
        }

        if (result.status === 'valid') {
          const freshCustomer = result.customer;
          setActiveCustomer(freshCustomer);
          saveCachedCustomer(freshCustomer);

          setTransactions(result.transactions);
          saveCachedTransactions(customerId, result.transactions);
          setLedgerMeta(result.ledgerMeta);
          saveCachedLedgerMeta(customerId, result.ledgerMeta);

          if (result.samePhoneAccounts.length > 0) {
            setSamePhoneAccounts(result.samePhoneAccounts);
          }
        }

        return result.status;
      } finally {
        setLedgerLoading(false);
        setSessionVerified(true);
      }
    },
    [handleSessionExpired, revokeUnlinkedAccount]
  );

  const lastHeartbeatAtRef = useRef<number>(0);

  const logCustomerSessionLocation = useCallback(
    async (
      customerInfo: {id: number; name: string; address?: string | null},
      phone10: string,
      force = false
    ) => {
      if (!customerInfo?.id || !phone10) return;
      if (phone10 === '0000000000' || customerInfo.id === 999999999) {
        return;
      }
      const storageKey = 'sbb_login_logged_v1';
      const preciseMarker = `${customerInfo.id}:precise`;
      const coarseMarker = `${customerInfo.id}:coarse`;
      try {
        const existingMarker = sessionStorage.getItem(storageKey);
        if (
          !force &&
          (existingMarker === preciseMarker || existingMarker === coarseMarker)
        ) {
          return;
        }
        sessionStorage.setItem(storageKey, coarseMarker);
      } catch {
        // ignore storage restrictions
      }

      const [captured, detailedDevice] = await Promise.all([
        captureCustomerLocation({
          skipPromptIfDenied: true,
          maxWaitMs: 18000,
          targetAccuracyMeters: 50,
          allowIpFallback: true,
        }),
        resolveDetailedDeviceInfo().catch(() => ({
          deviceModel: getReadableDeviceModel(),
          deviceInfo: getReadableDeviceInfo(),
        })),
      ]);

      const isPreciseGps =
        captured.source === 'gps' &&
        captured.latitude !== null &&
        captured.longitude !== null &&
        (captured.accuracy ?? 9999) <= 150;

      if (isPreciseGps) {
        try {
          sessionStorage.setItem(storageKey, preciseMarker);
        } catch {
          // ignore storage restrictions
        }
      }

      await recordCustomerLogin({
        customer_name: customerInfo.name,
        phone: phone10,
        address:
          captured.address ||
          customerInfo.address ||
          'Location unavailable',
        latitude: captured.latitude,
        longitude: captured.longitude,
        device_model: detailedDevice.deviceModel,
        device_info: detailedDevice.deviceInfo,
        logged_in_at: new Date().toISOString(),
        location_source: captured.source,
        accuracy: captured.accuracy ?? null,
      });
    },
    []
  );

  // Silent App Open / Resume Heartbeat so owner app always sees accurate last_seen_at & device_model
  useEffect(() => {
    if (!sessionVerified || !activeCustomer || !activePhone10) return;
    if (activePhone10 === '0000000000' || activeCustomer.id === 999999999) {
      return;
    }

    let cancelled = false;
    const MIN_HEARTBEAT_GAP_MS = 2 * 60 * 1000;

    const pingHeartbeat = (force = false) => {
      if (cancelled) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return;
      }
      const now = Date.now();
      if (!force && now - lastHeartbeatAtRef.current < MIN_HEARTBEAT_GAP_MS) {
        return;
      }
      lastHeartbeatAtRef.current = now;
      void resolveDetailedDeviceInfo()
        .catch(() => ({
          deviceModel: getReadableDeviceModel(),
          deviceInfo: getReadableDeviceInfo(),
        }))
        .then((device) => {
          if (cancelled) return;
          return sendCustomerSessionHeartbeat({
            customer_name: activeCustomer.name,
            phone: activePhone10,
            device_model: device.deviceModel,
            device_info: device.deviceInfo,
          });
        })
        .catch(() => undefined);
    };

    // Fire once on app open / session ready
    pingHeartbeat(true);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        pingHeartbeat(false);
      }
    };
    const onFocus = () => {
      pingHeartbeat(false);
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', onFocus);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', onFocus);
    };
  }, [sessionVerified, activeCustomer, activePhone10]);

  useEffect(() => {
    void loadShopAndCatalog();
  }, [loadShopAndCatalog]);

  useEffect(() => {
    const sess = getActiveSession();
    if (sess && sess.customerId) {
      void hydrateNativeSessionToken().then(() =>
        loadCustomerLedger(sess.customerId, sess.phone10)
      );
    } else {
      setSessionVerified(true);
    }
  }, [loadCustomerLedger]);

  // Log location once per browser visit for returning customers with a verified restored session
  useEffect(() => {
    if (!sessionVerified || !activeCustomer || !activePhone10) return;
    void logCustomerSessionLocation(activeCustomer, activePhone10, false);
  }, [sessionVerified, activeCustomer, activePhone10, logCustomerSessionLocation]);

  const handleEnterGuestMode = useCallback(() => {
    try {
      sessionStorage.setItem(GUEST_MODE_STORAGE_KEY, '1');
    } catch {
      // ignore
    }
    setAccountUnlinkedInfo(null);
    isGuestModeRef.current = true;
    homeTabRef.current = 'catalog';
    setGuestMode(true);
    setGuestMenuModalOpen(false);
    setShopContactModalOpen(false);
    setAboutModalOpen(false);
    setSelectedProduct(null);
    setActiveTab('catalog');
    if (productsRef.current.length === 0) {
      void loadShopAndCatalog();
    }
    window.scrollTo({top: 0, behavior: 'auto'});
  }, [loadShopAndCatalog]);

  const handleExitGuestToLogin = useCallback(() => {
    try {
      sessionStorage.removeItem(GUEST_MODE_STORAGE_KEY);
    } catch {
      // ignore
    }
    isGuestModeRef.current = false;
    homeTabRef.current = 'ledger';
    setGuestMode(false);
    setGuestMenuModalOpen(false);
    setShopContactModalOpen(false);
    setAboutModalOpen(false);
    setSelectedProduct(null);
    setActiveTab('ledger');
    if (historyDepthRef.current > 0) {
      window.history.go(-historyDepthRef.current);
    }
    window.scrollTo({top: 0, behavior: 'auto'});
  }, []);

  const handleLoginSuccess = (
    customer: Customer,
    allMatches: Customer[],
    phone10: string
  ) => {
    try {
      sessionStorage.removeItem(GUEST_MODE_STORAGE_KEY);
    } catch {
      // ignore
    }
    isGuestModeRef.current = false;
    setGuestMode(false);
    setGuestMenuModalOpen(false);
    setAccountUnlinkedInfo(null);
    setSessionVerified(true);
    setBiometricLocked(false);
    setBiometricEnabled(isBiometricLockEnabled(phone10));
    const nextHidden = isLedgerHiddenEnabled(phone10);
    const nextEffectiveHidden = nextHidden && isCatalogEnabledRef.current;
    setLedgerHidden(nextHidden);
    setLedgerSessionUnlocked(false);
    setLedgerUnlockPromptOpen(false);
    effectiveLedgerHiddenRef.current = nextEffectiveHidden;
    ledgerSessionUnlockedRef.current = false;
    homeTabRef.current = nextEffectiveHidden ? 'catalog' : 'ledger';
    setActiveCustomer(customer);
    setActivePhone10(phone10);
    setSamePhoneAccounts(allMatches);
    setActiveSession({customerId: customer.id, phone10});
    saveCachedCustomer(customer);
    setTransactions(getCachedTransactions(customer.id));
    setLedgerMeta(getCachedLedgerMeta(customer.id));

    setAccountModalOpen(false);
    setNotificationsModalOpen(false);
    setSelectedProduct(null);
    setActiveTab(nextEffectiveHidden ? 'catalog' : 'ledger');
    if (historyDepthRef.current > 0) {
      window.history.go(-historyDepthRef.current);
    } else {
      ensureBaseLedgerOnTop();
    }
    void loadCustomerLedger(customer.id, phone10);
  };

  const handleSwitchSamePhoneCustomer = (customer: Customer) => {
    const phone10 = normalizePhone10(customer.phone) || activePhone10;
    setAccountUnlinkedInfo(null);
    setSessionVerified(false);
    setAccountModalOpen(false);
    setSelectedProduct(null);
    setActiveTab('ledger');
    setCatalogCategory(CATALOG_ALL_CATEGORY_KEY);
    setCatalogMetal(CATALOG_ALL_METAL_KEY);
    setCatalogSort('featured');
    setCatalogFavoritesOnly(false);
    catalogScrollYRef.current = 0;
    if (historyDepthRef.current > 0) {
      window.history.go(-historyDepthRef.current);
    }
    void (async () => {
      const status = await loadCustomerLedger(customer.id, phone10);
      if (status !== 'mismatch' && status !== 'unauthorized') {
        if (status === 'network_error') {
          setActiveCustomer(customer);
          setTransactions(getCachedTransactions(customer.id));
          setLedgerMeta(getCachedLedgerMeta(customer.id));
        }
        setActivePhone10(phone10);
        setActiveSession({customerId: customer.id, phone10});
        saveCachedCustomer(customer);
        void logCustomerSessionLocation(customer, phone10, true);
      }
    })();
  };

  const handleLogout = () => {
    const logoutCustomer = activeCustomer;
    const logoutPhone10 = activePhone10;
    const fallbackModel = getReadableDeviceModel();
    const fallbackInfo = getReadableDeviceInfo();
    lastHeartbeatAtRef.current = 0;

    void unsubscribeFromWebPush();
    void clearFirebaseFcmToken(logoutPhone10);

    // Record LOGGED_OUT in Supabase BEFORE clearing the HttpOnly session cookie (safe offline try-catch)
    if (
      logoutPhone10 &&
      logoutPhone10 !== '0000000000' &&
      logoutCustomer?.id !== 999999999
    ) {
      void (async () => {
        try {
          const device = await resolveDetailedDeviceInfo().catch(() => ({
            deviceModel: fallbackModel,
            deviceInfo: fallbackInfo,
          }));
          await recordCustomerLogout({
            customer_name: logoutCustomer?.name || 'Customer',
            phone: logoutPhone10,
            device_model: device.deviceModel,
            device_info: device.deviceInfo,
          });
        } catch {
          // Offline or network error — never block or crash logout
        } finally {
          await logoutCustomerSession().catch(() => undefined);
        }
      })();
    } else {
      void logoutCustomerSession();
    }

    if (logoutPhone10) {
      clearBiometricLockRecord(logoutPhone10);
    }
    try {
      sessionStorage.removeItem('sbb_login_logged_v1');
      sessionStorage.removeItem(GUEST_MODE_STORAGE_KEY);
    } catch {
      // ignore
    }
    isGuestModeRef.current = false;
    setGuestMode(false);
    setGuestMenuModalOpen(false);
    setActiveSession(null);
    setActiveCustomer(null);
    setActivePhone10('');
    setSamePhoneAccounts([]);
    setTransactions([]);
    setLedgerMeta(null);
    setBiometricEnabled(false);
    setBiometricLocked(false);
    setLedgerHidden(false);
    setLedgerSessionUnlocked(false);
    setLedgerUnlockPromptOpen(false);
    effectiveLedgerHiddenRef.current = false;
    ledgerSessionUnlockedRef.current = false;
    homeTabRef.current = 'ledger';
    setAccountModalOpen(false);
    setNotificationsModalOpen(false);
    setShopContactModalOpen(false);
    setAboutModalOpen(false);
    setSelectedProduct(null);
    setActiveTab('ledger');
    setCatalogCategory(CATALOG_ALL_CATEGORY_KEY);
    setCatalogMetal(CATALOG_ALL_METAL_KEY);
    setCatalogSort('featured');
    setCatalogFavoritesOnly(false);
    catalogScrollYRef.current = 0;
    if (historyDepthRef.current > 0) {
      window.history.go(-historyDepthRef.current);
    }
  };

  const handleRefreshAll = useCallback(async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      const tasks: Promise<unknown>[] = [loadShopAndCatalog()];
      if (activeCustomer) {
        tasks.push(loadCustomerLedger(activeCustomer.id, activePhone10));
      }
      await Promise.all(tasks);
    } finally {
      setRefreshing(false);
    }
  }, [
    refreshing,
    loadShopAndCatalog,
    activeCustomer,
    loadCustomerLedger,
    activePhone10,
  ]);

  const handlePromoClick = async (
    linkedProductId: number | string | null,
    targetSearch: string | null
  ) => {
    if (!isCatalogEnabledRef.current) return;
    if (linkedProductId) {
      const localMatch = productsRef.current.find(
        (p) => String(p.id) === String(linkedProductId) && !isPaymentQrProduct(p)
      );
      if (localMatch) {
        navigateToProduct(localMatch);
        return;
      }
      const remoteProduct = await fetchProductById(linkedProductId).catch(
        () => null
      );
      if (remoteProduct && !isPaymentQrProduct(remoteProduct)) {
        navigateToProduct(remoteProduct);
        return;
      }
    }

    if (targetSearch && targetSearch.trim()) {
      const q = targetSearch.trim();
      setCatalogSearch(q);
      const matchedProduct = productsRef.current.find(
        (p) => !isPaymentQrProduct(p) && bilingualProductMatch(p, q)
      );
      if (matchedProduct) {
        navigateToProduct(matchedProduct);
      } else {
        navigateToCatalog();
      }
    }
  };

  const catalogProducts = useMemo(
    () => products.filter((p) => !isPaymentQrProduct(p)),
    [products]
  );

  const paymentQr = useMemo(
    () => extractPaymentQrConfig(products, shopProfile),
    [products, shopProfile]
  );

  const activeFolder = useMemo(() => {
    if (!activeCustomer?.folder_id) return null;
    return folders.find((f) => f.id === activeCustomer.folder_id) || null;
  }, [folders, activeCustomer]);

  const shopName =
    shopProfile?.shop_name || pick('श्री बर्तन भंडार', 'Shree Bartan Bhandar');
  const shopPhone = shopProfile?.phone || '+91 78799 97777';

  let screenContent: React.ReactNode;

  // Dedicated Error Screen when customer's phone was changed or unlinked in the main app
  if (!activeCustomer && accountUnlinkedInfo) {
    screenContent = (
      <div className="min-h-screen bg-brand-surface flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl bg-white border border-red-200 shadow-lg overflow-hidden">
          <div className="bg-brand px-5 py-4 text-center border-b border-brand-border">
            <div
              className="text-xl font-extrabold text-amber-400 leading-[1.45] pt-0.5"
              style={{fontFamily: 'var(--font-display)'}}
            >
              {shopName}
            </div>
            <div className="mt-0.5 text-xs text-slate-200 tabular-nums">
              {shopPhone}
            </div>
          </div>

          <div className="p-6 text-center">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-red-50 border border-red-200 text-red-700 flex items-center justify-center">
              <AlertTriangle className="w-7 h-7" />
            </div>

            <h2 className="mt-4 text-lg font-bold text-slate-900">
              {pick(
                'मोबाइल नंबर खाते से जुड़ा नहीं है',
                'Mobile Number Unlinked'
              )}
            </h2>

            <p className="mt-2.5 text-sm text-slate-700 leading-relaxed">
              {accountUnlinkedInfo.reason === 'phone_changed'
                ? pick(
                    `आपका मोबाइल नंबर${
                      accountUnlinkedInfo.phone10
                        ? ` (${formatPhoneDisplay(accountUnlinkedInfo.phone10)})`
                        : ''
                    } अब मुख्य खाते से अलग कर दिया गया है या बदल गया है। कृपया अपने दुकानदार (${shopName}) से संपर्क करें और अपना सही मोबाइल नंबर दोबारा दर्ज करवाएं।`,
                    `Your mobile number${
                      accountUnlinkedInfo.phone10
                        ? ` (${formatPhoneDisplay(accountUnlinkedInfo.phone10)})`
                        : ''
                    } is no longer linked to this account or has been changed. Please contact the shopkeeper (${shopName}) to register your number again.`
                  )
                : pick(
                    `यह खाता अब मुख्य रिकॉर्ड में उपलब्ध नहीं है या मोबाइल नंबर अलग कर दिया गया है। कृपया अपने दुकानदार (${shopName}) से संपर्क करें और अपना मोबाइल नंबर दोबारा दर्ज करवाएं।`,
                    `This account is no longer available or has been unlinked. Please contact the shopkeeper (${shopName}) to register your mobile number again.`
                  )}
            </p>

            <div className="mt-6 space-y-2.5">
              <a
                href={`tel:${shopPhone.replace(/\s+/g, '')}`}
                className="w-full min-h-[46px] rounded-xl bg-brand hover:bg-brand-hover text-amber-300 text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <Phone className="w-4 h-4" />
                <span>
                  {pick('दुकानदार को कॉल करें', 'Call Shopkeeper')} ({shopPhone})
                </span>
              </a>

              <button
                type="button"
                onClick={() => setAccountUnlinkedInfo(null)}
                className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4 text-brand" />
                <span>
                  {pick('नए नंबर से लॉगिन करें', 'Login With New Number')}
                </span>
              </button>
            </div>
          </div>
        </div>
        <OfflineIndicator />
      </div>
    );
  } else if (!sessionVerified && activeCustomer) {
    // Brief verification gate on initial launch / account switch so an unlinked account never flashes cached data
    screenContent = (
      <div className="min-h-screen bg-brand-surface flex items-center justify-center p-4">
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm px-6 py-7 flex flex-col items-center gap-3 text-center max-w-xs w-full">
          <Loader2 className="w-7 h-7 animate-spin text-brand" />
          <div className="text-sm font-semibold text-slate-800">
            {pick('खाता सत्यापित किया जा रहा है...', 'Verifying account...')}
          </div>
        </div>
        <OfflineIndicator />
      </div>
    );
  } else if (!activeCustomer && !isGuestMode) {
    screenContent = (
      <>
        <LoginScreen
          shopProfile={shopProfile}
          onLoginSuccess={handleLoginSuccess}
          onEnterGuestMode={isCatalogEnabled ? handleEnterGuestMode : undefined}
        />
        <OfflineIndicator />
      </>
    );
  } else {
    screenContent = (
    <div className="min-h-screen bg-brand-surface flex flex-col">
      {/* Top Bar (3-zone clean contract) */}
      <header className="sticky top-0 z-30 bg-brand text-white border-b border-brand-border shadow-sm">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 min-h-[66px] py-2 flex items-center justify-between gap-2 sm:gap-4">
          {/* Zone 1: Prominent Brand Title + Contact Number (Tap opens Shop Info + Call/WhatsApp popup) */}
          <button
            type="button"
            onClick={() => openModal('shopContact')}
            className="min-w-0 text-left cursor-pointer group focus-visible:outline-none"
            aria-label={pick(
              'दुकान का पता, कॉल और WhatsApp देखें',
              'View shop address, Call and WhatsApp options'
            )}
          >
            <div
              className="text-xl sm:text-2xl font-extrabold text-amber-400 group-hover:text-amber-300 leading-[1.45] pt-1 truncate tracking-wide"
              style={{fontFamily: 'var(--font-display)'}}
            >
              {shopName}
            </div>
            <div className="-mt-0.5 inline-flex items-center gap-1 text-[11px] sm:text-xs font-medium text-slate-200 group-hover:text-white tabular-nums">
              <Phone className="w-3 h-3 text-amber-400 shrink-0" />
              <span className="truncate">{shopPhone}</span>
            </div>
          </button>

          {/* Zone 2: Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {!isGuestMode && !isLedgerConcealed && (
              <button
                type="button"
                onClick={navigateToLedger}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeTab === 'ledger' && !selectedProduct
                    ? 'text-amber-400 underline underline-offset-8 decoration-2'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {pick('खाता बही', 'Ledger')}
              </button>
            )}
            {isCatalogEnabled && (
              <button
                type="button"
                onClick={navigateToCatalog}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeTab === 'catalog' || selectedProduct
                    ? 'text-amber-400 underline underline-offset-8 decoration-2'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {pick('बर्तन कैटलॉग', 'Utensils Catalog')}
              </button>
            )}
          </nav>

          {/* Zone 3: Single Primary Action Cluster (Notifications for logged-in + Account / Menu) */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton compact />
            </div>
            {!isGuestMode && (
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  openModal('notifications');
                  markAllRead();
                }}
                className="relative min-h-[40px] min-w-[40px] rounded-xl bg-white/10 hover:bg-white/15 active:scale-95 transition-transform flex items-center justify-center text-slate-200 cursor-pointer"
                aria-label={pick('नोटिफिकेशन देखें', 'View Notifications')}
                title={pick('नोटिफिकेशन', 'Notifications')}
              >
                <Bell className="w-4 h-4" />
                {visibleUnreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-[10px] font-bold text-slate-950 flex items-center justify-center tabular-nums">
                    {visibleUnreadCount > 9 ? '9+' : visibleUnreadCount}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                hapticTap();
                openModal(isGuestMode ? 'guestMenu' : 'account');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 active:scale-[0.97] transition-transform px-3 py-2 min-h-[40px] text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
              aria-label={
                isGuestMode || isLedgerConcealed
                  ? pick('मेनू व सेटिंग्स खोलें', 'Open Menu & Settings')
                  : pick('खाता व सेटिंग्स खोलें', 'Open Account & Settings')
              }
            >
              {isGuestMode || isLedgerConcealed ? (
                <>
                  <Menu className="w-4 h-4 shrink-0" />
                  <span>{pick('मेनू', 'Menu')}</span>
                </>
              ) : (
                <>
                  <UserCircle2 className="w-4 h-4 shrink-0" />
                  <span className="max-w-[96px] truncate">
                    {activeCustomer ? activeCustomer.name.split(' ')[0] : ''}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
        {refreshing && (
          <div
            aria-hidden="true"
            className="h-[2.5px] w-full bg-amber-400/20 overflow-hidden"
          >
            <div className="h-full w-1/2 bg-gradient-to-r from-transparent via-amber-400 to-transparent sbb-shimmer" />
          </div>
        )}
      </header>

      {/* Live Entry Notification Toast (only for logged-in customers) */}
      {!isGuestMode && visibleToast && (
        <div
          role="status"
          aria-live="polite"
          onTouchStart={(e) => {
            const touch = e.touches[0];
            if (!touch) return;
            toastSwipeStartXRef.current = touch.clientX;
            toastSwipeStartYRef.current = touch.clientY;
          }}
          onTouchMove={(e) => {
            if (
              toastSwipeStartXRef.current === null ||
              toastSwipeStartYRef.current === null
            ) {
              return;
            }
            const touch = e.touches[0];
            if (!touch) return;
            const dx = touch.clientX - toastSwipeStartXRef.current;
            const dy = touch.clientY - toastSwipeStartYRef.current;
            if (Math.abs(dx) > 16 && Math.abs(dx) > Math.abs(dy)) {
              setToastSwipeState(dx < 0 ? 'nudge-left' : 'nudge-right');
            }
          }}
          onTouchEnd={(e) => {
            if (toastSwipeStartXRef.current === null) return;
            const touch = e.changedTouches[0];
            const dx = touch ? touch.clientX - toastSwipeStartXRef.current : 0;
            const dy =
              touch && toastSwipeStartYRef.current !== null
                ? touch.clientY - toastSwipeStartYRef.current
                : 0;
            toastSwipeStartXRef.current = null;
            toastSwipeStartYRef.current = null;
            if (Math.abs(dx) >= 65 && Math.abs(dx) > Math.abs(dy)) {
              setToastSwipeState(dx < 0 ? 'dismiss-left' : 'dismiss-right');
              window.setTimeout(() => {
                dismissToast();
              }, 140);
              return;
            }
            setToastSwipeState('idle');
          }}
          className={`fixed top-16 right-4 left-4 sm:left-auto sm:w-96 z-50 rounded-2xl bg-white/95 backdrop-blur-md text-slate-900 border border-amber-300/90 border-l-4 border-l-amber-600 shadow-xl ring-1 ring-slate-900/5 p-3.5 flex items-start gap-3 touch-pan-y transition-all duration-150 ${
            toastSwipeState === 'dismiss-left'
              ? '-translate-x-full opacity-0'
              : toastSwipeState === 'dismiss-right'
              ? 'translate-x-full opacity-0'
              : toastSwipeState === 'nudge-left'
              ? '-translate-x-8 opacity-80'
              : toastSwipeState === 'nudge-right'
              ? 'translate-x-8 opacity-80'
              : 'translate-x-0 opacity-100'
          }`}
        >
          <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 border border-amber-200/80 flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4" />
          </div>
          <button
            type="button"
            onClick={() => handleNotificationNavigate(visibleToast)}
            className="flex-1 min-w-0 text-left cursor-pointer"
          >
            <div className="text-xs font-bold text-amber-950 leading-snug">
              {visibleToast.title}
            </div>
            <div className="mt-0.5 text-xs text-slate-600 line-clamp-2 leading-relaxed">
              {visibleToast.body}
            </div>
          </button>
          <button
            type="button"
            onClick={dismissToast}
            className="min-h-[32px] min-w-[32px] rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-amber-100/70 shrink-0 cursor-pointer"
            aria-label="बंद करें"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* App Update Available Banner */}
      {updateAvailable && (
        <div
          role="status"
          className="bg-amber-50 border-b border-amber-300 px-3 sm:px-4 py-2.5"
        >
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs sm:text-sm font-semibold text-amber-950">
              {pick(
                'ऐप का नया अपडेट उपलब्ध है — नए सुधार पाने के लिए ताज़ा करें।',
                'A new app update is available — refresh to get the latest improvements.'
              )}
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void applyUpdate()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand hover:bg-brand-hover px-3 py-1.5 min-h-[34px] text-xs font-semibold text-amber-300 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{pick('अपडेट करें', 'Update Now')}</span>
              </button>
              <button
                type="button"
                onClick={dismissUpdate}
                className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-amber-800 hover:bg-amber-200/60 cursor-pointer"
                aria-label={pick('बंद करें', 'Dismiss')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <main
        className={`flex-1 w-full max-w-6xl mx-auto px-4 pt-5 md:pb-10 ${
          !isGuestMode && isCatalogEnabled && !isLedgerConcealed
            ? 'pb-20'
            : 'pb-8'
        }`}
      >
        {isCatalogEnabled && !selectedProduct && deepLinkProductLoading ? (
          <div className="max-w-3xl mx-auto py-4 space-y-4 animate-pulse">
            <div className="aspect-[4/3] w-full rounded-2xl bg-slate-200/80" />
            <div className="space-y-2.5 px-1">
              <div className="h-6 w-3/4 rounded-lg bg-slate-200/90" />
              <div className="h-5 w-1/3 rounded-lg bg-amber-200/70" />
              <div className="h-4 w-full rounded-lg bg-slate-200/70" />
              <div className="h-4 w-5/6 rounded-lg bg-slate-200/70" />
            </div>
          </div>
        ) : isCatalogEnabled && selectedProduct ? (
          <div key={`pdp-${selectedProduct.id}`} className="animate-sbb-view-enter">
            <ProductDetailView
              product={selectedProduct}
              allProducts={catalogProducts}
              customer={activeCustomer}
              shopProfile={shopProfile}
              isFavorite={favoriteIds.includes(selectedProduct.id)}
              favoriteIds={favoriteIds}
              onToggleFavorite={handleToggleFavorite}
              onSelectProduct={navigateToProduct}
              onBack={navigateBackFromProduct}
            />
          </div>
        ) : !isGuestMode &&
          activeCustomer &&
          (!isCatalogEnabled ||
            (activeTab === 'ledger' && !isLedgerConcealed)) ? (
          <div key={`ledger-${activeCustomer.id}`} className="animate-sbb-view-enter">
            {effectiveLedgerHidden && ledgerSessionUnlocked && (
              <div className="mb-4 rounded-2xl bg-brand text-white border border-amber-400/40 shadow-sm px-3.5 py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="text-xs font-semibold text-amber-200 truncate">
                    {pick(
                      'बही खाता फ़िंगरप्रिंट से अनलॉक है',
                      'Ledger unlocked via Fingerprint'
                    )}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleLockHiddenLedgerNow}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-95 transition-transform text-brand-deep px-3 py-1.5 min-h-[34px] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>{pick('खाता छुपाएं', 'Hide Ledger')}</span>
                </button>
              </div>
            )}
            <LedgerTab
              key={activeCustomer.id}
              shopProfile={shopProfile}
              customer={activeCustomer}
              folder={activeFolder}
              transactions={transactions}
              ledgerMeta={ledgerMeta}
              loading={ledgerLoading}
              catalogEnabled={isCatalogEnabled}
              paymentQrImages={paymentQr.images}
              paymentQrUpiId={paymentQr.upiId}
              onPromoClick={(id, search) => void handlePromoClick(id, search)}
            />
          </div>
        ) : (
          <div key="catalog-view" className="animate-sbb-view-enter">
            <CatalogTab
              products={catalogProducts}
              loading={catalogLoading}
              searchQuery={catalogSearch}
              onSearchChange={setCatalogSearch}
              onSelectProduct={navigateToProduct}
              selectedCategory={catalogCategory}
              onSelectedCategoryChange={handleSelectCatalogCategory}
              selectedMetal={catalogMetal}
              onSelectedMetalChange={setCatalogMetal}
              catalogSeed={catalogSeed}
              onShuffleSeed={() =>
                setCatalogSeed(
                  (prev) => prev + 137 + Math.floor(Math.random() * 500)
                )
              }
              favoriteIds={favoriteIds}
              onToggleFavorite={handleToggleFavorite}
              recentlyViewedIds={recentlyViewedIds}
              onClearRecentlyViewed={() =>
                setRecentlyViewedIds(clearRecentlyViewedProductIds())
              }
              sortBy={catalogSort}
              onSortChange={setCatalogSort}
              favoritesOnly={catalogFavoritesOnly}
              onFavoritesOnlyChange={setCatalogFavoritesOnly}
              ledgerHidden={!isGuestMode && effectiveLedgerHidden}
              ledgerUnlocked={!isGuestMode && ledgerSessionUnlocked}
              onOpenHiddenLedger={handleRequestOpenHiddenLedger}
              onOpenSettings={() =>
                openModal(isGuestMode ? 'guestMenu' : 'account')
              }
              onOpenShopContact={() => openModal('shopContact')}
              onOpenAbout={() => openModal('about')}
            />
          </div>
        )}
      </main>

      {/* Mobile Bottom Thumb Navigation (hidden in Guest Mode, when PDP sticky CTA is open, Catalog is disabled, or Ledger is concealed) */}
      {!isGuestMode && isCatalogEnabled && !selectedProduct && !isLedgerConcealed && (
        <nav
          aria-label={pick('मुख्य नेविगेशन', 'Main Navigation')}
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
        >
          <div className="grid grid-cols-2 h-16 max-w-md mx-auto">
            <button
              type="button"
              onClick={navigateToLedger}
              className={`flex flex-col items-center justify-center gap-1 cursor-pointer active:scale-95 transition-all duration-150 ${
                activeTab === 'ledger'
                  ? 'text-brand font-bold'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <BookText
                className={`w-5 h-5 transition-transform duration-150 ${
                  activeTab === 'ledger' ? 'text-amber-600 scale-105' : ''
                }`}
              />
              <span className="text-[11px]">{pick('खाता बही', 'Ledger')}</span>
            </button>

            <button
              type="button"
              onClick={navigateToCatalog}
              className={`flex flex-col items-center justify-center gap-1 cursor-pointer active:scale-95 transition-all duration-150 ${
                activeTab === 'catalog'
                  ? 'text-brand font-bold'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <ShoppingBag
                className={`w-5 h-5 transition-transform duration-150 ${
                  activeTab === 'catalog' ? 'text-amber-600 scale-105' : ''
                }`}
              />
              <span className="text-[11px]">
                {pick('बर्तन कैटलॉग', 'Catalog')}
              </span>
            </button>
          </div>
        </nav>
      )}

      {!isGuestMode && activeCustomer && (
        <>
          <NotificationsModal
            open={notificationsModalOpen}
            onClose={closeActiveModal}
            supported={notifSupported}
            permission={notifPermission}
            pushStatus={pushStatus}
            pushMessage={pushMessage}
            notifications={visibleNotifications}
            onRequestPermission={requestNotifPermission}
            onSyncPush={syncWebPush}
            onSendTest={sendTestNotification}
            onCheckNow={checkForNewEntries}
            onMarkAllRead={markAllRead}
            onClearAll={clearNotifications}
            onRemoveNotification={removeNotification}
            onNotificationClick={handleNotificationNavigate}
          />

          <AccountModal
            open={accountModalOpen}
            onClose={closeActiveModal}
            activeCustomer={activeCustomer}
            activePhone10={activePhone10}
            samePhoneAccounts={samePhoneAccounts}
            notifSupported={notifSupported}
            notifPermission={notifPermission}
            pushStatus={pushStatus}
            isCatalogEnabled={isCatalogEnabled}
            biometricEnabled={biometricEnabled}
            onBiometricEnabledChange={setBiometricEnabled}
            ledgerHidden={ledgerHidden}
            ledgerConcealed={isLedgerConcealed}
            onLedgerHiddenChange={handleLedgerHiddenSettingChange}
            onOpenHiddenLedger={handleRequestOpenHiddenLedger}
            onLockNow={() => setBiometricLocked(true)}
            onRequestNotifPermission={requestNotifPermission}
            onSyncPush={syncWebPush}
            onSwitchSamePhoneCustomer={handleSwitchSamePhoneCustomer}
            onOpenAbout={() => openModal('about')}
            onLogout={handleLogout}
          />
        </>
      )}

      {isGuestMode && (
        <GuestMenuModal
          open={guestMenuModalOpen}
          onClose={closeActiveModal}
          shopProfile={shopProfile}
          onOpenShopContact={() => openModal('shopContact')}
          onOpenAbout={() => openModal('about')}
          onGoToLogin={handleExitGuestToLogin}
        />
      )}

      <ShopContactModal
        open={shopContactModalOpen}
        onClose={closeActiveModal}
        shopProfile={shopProfile}
        customer={activeCustomer}
      />

      <AboutModal
        open={aboutModalOpen}
        onClose={closeActiveModal}
        shopProfile={shopProfile}
        nativeUpdate={nativeAppUpdate}
      />

      <PullToRefresh
        enabled={Boolean(
          ((activeCustomer &&
            sessionVerified &&
            !biometricLocked &&
            !ledgerUnlockPromptOpen) ||
            isGuestMode) &&
            !accountModalOpen &&
            !guestMenuModalOpen &&
            !notificationsModalOpen &&
            !shopContactModalOpen &&
            !aboutModalOpen
        )}
        refreshing={refreshing}
        onRefresh={handleRefreshAll}
      />

      <FloatingContactButton
        shopProfile={shopProfile}
        customer={activeCustomer}
      />

      <OfflineIndicator />
    </div>
    );
  }

  return (
    <>
      {!splashDone && <SplashIntro onFinish={() => setSplashDone(true)} />}
      {activeCustomer && biometricLocked ? (
        <BiometricLockScreen
          shopName={shopName}
          customerName={activeCustomer.name}
          phone10={activePhone10}
          mode="app-lock"
          onUnlocked={() => setBiometricLocked(false)}
          onFallbackLogout={handleLogout}
        />
      ) : (
        screenContent
      )}
      <PermissionsPromptModal
        open={
          splashDone &&
          permissionsPromptOpen &&
          !isGuestMode &&
          !(activeCustomer && biometricLocked)
        }
        notifSupported={notifSupported}
        notifPermission={notifPermission}
        onRequestNotification={requestNotifPermission}
        onLocationGranted={() => {
          if (activeCustomer && activePhone10) {
            void (async () => {
              const captured = await captureCustomerLocation({
                skipPromptIfDenied: true,
                maxWaitMs: 18000,
                targetAccuracyMeters: 50,
                allowIpFallback: false,
              });
              if (captured.latitude === null || captured.longitude === null) {
                return;
              }
              try {
                if ((captured.accuracy ?? 9999) <= 150) {
                  sessionStorage.setItem(
                    'sbb_login_logged_v1',
                    `${activeCustomer.id}:precise`
                  );
                }
              } catch {
                // ignore
              }
              const detailedDevice = await resolveDetailedDeviceInfo().catch(
                () => ({
                  deviceModel: getReadableDeviceModel(),
                  deviceInfo: getReadableDeviceInfo(),
                })
              );
              await recordCustomerLogin({
                customer_name: activeCustomer.name,
                phone: activePhone10,
                address:
                  captured.address ||
                  activeCustomer.address ||
                  'Location unavailable',
                latitude: captured.latitude,
                longitude: captured.longitude,
                device_model: detailedDevice.deviceModel,
                device_info: detailedDevice.deviceInfo,
                logged_in_at: new Date().toISOString(),
                location_source: captured.source,
                accuracy: captured.accuracy ?? null,
              });
            })();
          }
        }}
        onComplete={() => setPermissionsPromptOpen(false)}
      />
      {activeCustomer && !biometricLocked && ledgerUnlockPromptOpen && (
        <BiometricLockScreen
          shopName={shopName}
          customerName={activeCustomer.name}
          phone10={activePhone10}
          mode="ledger-unlock"
          onUnlocked={handleHiddenLedgerUnlocked}
          onCancel={() => setLedgerUnlockPromptOpen(false)}
          onFallbackLogout={handleLogout}
        />
      )}
      <NativeAppUpdateModal
        update={
          splashDone &&
          nativeAppUpdate &&
          !(activeCustomer && biometricLocked) &&
          (nativeAppUpdate.forceUpdate || !nativeUpdateDismissed)
            ? nativeAppUpdate
            : null
        }
        onDismiss={() => {
          if (nativeAppUpdate && !nativeAppUpdate.forceUpdate) {
            dismissUpdateForSession(nativeAppUpdate.latestVersion);
            setNativeUpdateDismissed(true);
          }
        }}
      />
      {updateAvailable && !activeCustomer && !isGuestMode && (
        <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:w-96 z-50 rounded-2xl bg-brand text-white border border-amber-400/50 shadow-2xl p-3.5 flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-amber-200">
            {pick('नया ऐप अपडेट उपलब्ध है!', 'New app update available!')}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void applyUpdate()}
              className="rounded-lg bg-amber-600 hover:bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              {pick('अपडेट करें', 'Update')}
            </button>
            <button
              type="button"
              onClick={dismissUpdate}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white cursor-pointer"
              aria-label={pick('बंद करें', 'Dismiss')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
      {exitToastVisible && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 sm:bottom-8 inset-x-0 z-[100] flex justify-center px-4 pointer-events-none"
        >
          <div className="rounded-xl bg-slate-900/95 text-white border border-white/10 shadow-xl px-4 py-2.5 text-xs sm:text-sm font-medium tracking-tight text-center backdrop-blur-xs">
            {pick(
              'बाहर निकलने के लिए बैक बटन फिर दबाएं',
              'Press back again to exit'
            )}
          </div>
        </div>
      )}
    </>
  );
}
