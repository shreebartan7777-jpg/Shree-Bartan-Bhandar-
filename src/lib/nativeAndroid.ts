import {App as CapacitorApp} from '@capacitor/app';
import {Share} from '@capacitor/share';
import {SplashScreen} from '@capacitor/splash-screen';
import {StatusBar, Style} from '@capacitor/status-bar';
import {isNativeApp} from './apiClient';

let chromeInitialized = false;

export async function initNativeAndroidChrome(): Promise<void> {
  if (!isNativeApp() || chromeInitialized) return;
  chromeInitialized = true;

  try {
    await StatusBar.setOverlaysWebView({overlay: false});
    await StatusBar.setBackgroundColor({color: '#6B1426'});
    await StatusBar.setStyle({style: Style.Dark});
  } catch {
    // Non-fatal on devices without status bar API
  }

  try {
    await SplashScreen.hide();
  } catch {
    // Non-fatal
  }
}

export function registerNativeAppLifecycle(callbacks: {
  onBackButton: () => void;
  onResume?: () => void;
}): () => void {
  if (!isNativeApp()) {
    return () => undefined;
  }

  let backHandle: {remove: () => Promise<void>} | null = null;
  let stateHandle: {remove: () => Promise<void>} | null = null;
  let disposed = false;

  void CapacitorApp.addListener('backButton', () => {
    callbacks.onBackButton();
  })
    .then((h) => {
      if (disposed) {
        void h.remove();
      } else {
        backHandle = h;
      }
    })
    .catch(() => undefined);

  void CapacitorApp.addListener('appStateChange', ({isActive}) => {
    if (isActive) {
      window.dispatchEvent(new Event('focus'));
      callbacks.onResume?.();
    }
  })
    .then((h) => {
      if (disposed) {
        void h.remove();
      } else {
        stateHandle = h;
      }
    })
    .catch(() => undefined);

  return () => {
    disposed = true;
    if (backHandle) void backHandle.remove().catch(() => undefined);
    if (stateHandle) void stateHandle.remove().catch(() => undefined);
  };
}

export async function exitNativeApp(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await CapacitorApp.exitApp();
  } catch {
    // ignore
  }
}

export async function shareNativeContent(params: {
  title: string;
  text: string;
  url: string;
}): Promise<boolean> {
  if (!isNativeApp()) return false;
  try {
    await Share.share({
      title: params.title,
      text: params.text,
      url: params.url,
      dialogTitle: params.title,
    });
    return true;
  } catch {
    return false;
  }
}
