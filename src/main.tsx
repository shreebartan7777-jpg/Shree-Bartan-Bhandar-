import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {LanguageProvider} from './context/LanguageContext.tsx';
import './index.css';
import {initNativeAndroidChrome} from './lib/nativeAndroid';

void initNativeAndroidChrome();

// On every newly published build, wipe stale shop/catalog/QR caches before first render
// (preserves customer login session, saved accounts, PIN, biometric lock, and favorites)
try {
  const currentVersion =
    typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '';
  const VERSION_KEY = 'sbb_last_app_version_v1';
  if (currentVersion && localStorage.getItem(VERSION_KEY) !== currentVersion) {
    localStorage.removeItem('sbb_cache_shop_v1');
    localStorage.removeItem('sbb_cache_products_v1');
    localStorage.removeItem('sbb_cache_folders_v1');
    localStorage.setItem(VERSION_KEY, currentVersion);
    if (typeof caches !== 'undefined') {
      void caches.delete('shop-catalog-api-cache').catch(() => false);
    }
  }
} catch {
  // ignore storage restrictions
}

if (typeof document !== 'undefined') {
  document.addEventListener('contextmenu', (event) => {
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable)
    ) {
      return;
    }
    event.preventDefault();
  });

  // Prevent two-finger pinch zoom across mobile browsers (Android Chrome & iOS Safari)
  document.addEventListener(
    'touchmove',
    (event) => {
      if (event.touches.length > 1) {
        event.preventDefault();
      }
    },
    {passive: false}
  );

  document.addEventListener(
    'gesturestart',
    (event) => {
      event.preventDefault();
    },
    {passive: false}
  );

  document.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey) {
        event.preventDefault();
      }
    },
    {passive: false}
  );
}

createRoot(document.getElementById('root')!).render(
  <LanguageProvider>
    <App />
  </LanguageProvider>
);
