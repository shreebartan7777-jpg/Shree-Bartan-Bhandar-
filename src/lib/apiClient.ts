import {Capacitor} from '@capacitor/core';
import {Preferences} from '@capacitor/preferences';

const NATIVE_SESSION_PREF_KEY = 'sbb_native_session_v1';
const DEFAULT_CLOUD_RUN_ORIGIN =
  'https://ais-pre-zl4ez4sf3erdnec3dvzuqr-103401372495.asia-southeast1.run.app';

let nativeSessionTokenMemory: string | null = null;
let nativeHydrationPromise: Promise<void> | null = null;
let nativeHydrated = false;

export function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

function normalizeSafeHttpsOrigin(raw: string | undefined): string {
  const trimmed = (raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return '';
    return parsed.origin;
  } catch {
    return '';
  }
}

export function getApiBaseUrl(): string {
  if (!isNativeApp()) {
    // Web / PWA / existing PWABuilder builds always use same-origin relative /api/*
    return '';
  }
  const configured = normalizeSafeHttpsOrigin(
    import.meta.env.VITE_API_BASE_URL as string | undefined
  );
  return configured || DEFAULT_CLOUD_RUN_ORIGIN;
}

export function getPublicWebOrigin(): string {
  if (isNativeApp()) {
    return getApiBaseUrl();
  }
  if (typeof window !== 'undefined' && window.location.origin) {
    return window.location.origin;
  }
  return DEFAULT_CLOUD_RUN_ORIGIN;
}

export async function hydrateNativeSessionToken(): Promise<void> {
  if (!isNativeApp() || nativeHydrated) return;
  if (!nativeHydrationPromise) {
    nativeHydrationPromise = Preferences.get({key: NATIVE_SESSION_PREF_KEY})
      .then(({value}) => {
        nativeSessionTokenMemory =
          typeof value === 'string' && value.includes('.') ? value.trim() : null;
        nativeHydrated = true;
      })
      .catch(() => {
        nativeHydrated = true;
      });
  }
  await nativeHydrationPromise;
}

export async function saveNativeSessionToken(token: string): Promise<void> {
  if (!isNativeApp()) return;
  const clean = token.trim();
  if (!clean || !clean.includes('.')) return;
  nativeSessionTokenMemory = clean;
  nativeHydrated = true;
  try {
    await Preferences.set({key: NATIVE_SESSION_PREF_KEY, value: clean});
  } catch {
    // Token remains held in memory for current session
  }
}

export async function clearNativeSessionToken(): Promise<void> {
  nativeSessionTokenMemory = null;
  nativeHydrated = true;
  if (!isNativeApp()) return;
  try {
    await Preferences.remove({key: NATIVE_SESSION_PREF_KEY});
  } catch {
    // Non-blocking cleanup
  }
}

export interface ApiFetchOptions extends RequestInit {
  skipNativeAuth?: boolean;
  sendNativeSessionAsCustomHeader?: boolean;
}

export async function apiFetch(
  path: string,
  options: ApiFetchOptions = {}
): Promise<Response> {
  const {
    skipNativeAuth = false,
    sendNativeSessionAsCustomHeader = false,
    headers: rawHeaders,
    ...rest
  } = options;

  const native = isNativeApp();
  const baseUrl = getApiBaseUrl();
  const targetUrl =
    baseUrl && path.startsWith('/') ? `${baseUrl}${path}` : path;

  const headers = new Headers(rawHeaders);

  if (native) {
    await hydrateNativeSessionToken();
    headers.set('X-SBB-Platform', 'capacitor-android');
    if (nativeSessionTokenMemory && !skipNativeAuth) {
      if (sendNativeSessionAsCustomHeader) {
        headers.set('X-SBB-Session', nativeSessionTokenMemory);
      } else if (!headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${nativeSessionTokenMemory}`);
      }
    }
  }

  return fetch(targetUrl, {
    ...rest,
    credentials: native ? 'include' : 'same-origin',
    headers,
  });
}
