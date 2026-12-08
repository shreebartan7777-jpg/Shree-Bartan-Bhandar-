import {App as CapacitorApp} from '@capacitor/app';
import {doc, getDoc} from 'firebase/firestore';
import {isNativeApp} from './apiClient';
import {firestoreDb} from './firebase';

export interface AppStoreUpdateInfo {
  currentVersion: string;
  latestVersion: string;
  storeUrl: string;
  message?: string;
  forceUpdate: boolean;
}

const DISMISSED_VERSION_KEY = 'sbb_native_update_dismissed_v1';

function normalizeDisplayVersion(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return 'v1.0.0';
  if (trimmed.startsWith('v') || trimmed.startsWith('V')) {
    return `v${trimmed.slice(1)}`;
  }
  return `v${trimmed}`;
}

function parseSemverParts(raw: string): number[] {
  const clean = raw
    .trim()
    .replace(/^[vV]/, '')
    .split(/[-+]/)[0];
  return clean
    .split('.')
    .map((seg) => {
      const n = Number(seg.replace(/\D/g, ''));
      return Number.isFinite(n) ? n : 0;
    });
}

/** Returns > 0 if `latest` is strictly newer than `current` */
export function compareVersions(current: string, latest: string): number {
  const a = parseSemverParts(current);
  const b = parseSemverParts(latest);
  const len = Math.max(a.length, b.length, 3);
  for (let i = 0; i < len; i += 1) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    if (bv !== av) return bv - av;
  }
  return 0;
}

function normalizeSafeStoreUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // invalid URL
  }
  return null;
}

export async function getInstalledAppVersionInfo(): Promise<{
  version: string;
  versionCode: number;
}> {
  const fallbackVersion =
    typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'v1.0.0';
  const fallbackCode =
    typeof __APP_VERSION_CODE__ !== 'undefined' ? __APP_VERSION_CODE__ : 0;

  if (!isNativeApp()) {
    return {
      version: normalizeDisplayVersion(fallbackVersion),
      versionCode: fallbackCode,
    };
  }

  try {
    const info = await CapacitorApp.getInfo();
    const version = info?.version
      ? normalizeDisplayVersion(info.version)
      : normalizeDisplayVersion(fallbackVersion);
    const parsedBuild = Number(info?.build || 0);
    const versionCode =
      Number.isFinite(parsedBuild) && parsedBuild > 0
        ? Math.floor(parsedBuild)
        : fallbackCode;
    return {version, versionCode};
  } catch {
    return {
      version: normalizeDisplayVersion(fallbackVersion),
      versionCode: fallbackCode,
    };
  }
}

export function isUpdateDismissedForSession(latestVersion: string): boolean {
  try {
    return sessionStorage.getItem(DISMISSED_VERSION_KEY) === latestVersion;
  } catch {
    return false;
  }
}

export function dismissUpdateForSession(latestVersion: string): void {
  try {
    sessionStorage.setItem(DISMISSED_VERSION_KEY, latestVersion);
  } catch {
    // ignore storage errors
  }
}

export async function checkNativeAppUpdate(): Promise<AppStoreUpdateInfo | null> {
  if (!isNativeApp()) return null;

  try {
    const [installed, snap] = await Promise.all([
      getInstalledAppVersionInfo(),
      Promise.race([
        getDoc(doc(firestoreDb, 'shree', 'app_version')),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 5000)),
      ]),
    ]);

    if (!snap || !snap.exists()) {
      return null;
    }

    const data = (snap.data() || {}) as Record<string, unknown>;
    if (data.enabled === false) {
      return null;
    }

    const rawLatestVersion = String(
      data.latestVersion ?? data.latest_version ?? data.version ?? ''
    ).trim();
    const rawLatestCode = Number(
      data.latestVersionCode ?? data.latest_version_code ?? data.versionCode ?? 0
    );
    const latestCode =
      Number.isFinite(rawLatestCode) && rawLatestCode > 0
        ? Math.floor(rawLatestCode)
        : 0;

    const storeUrl = normalizeSafeStoreUrl(
      data.storeUrl ?? data.store_url ?? data.updateUrl ?? data.update_url
    );
    if (!storeUrl) {
      return null;
    }

    const latestVersion = rawLatestVersion
      ? normalizeDisplayVersion(rawLatestVersion)
      : installed.version;

    const newerBySemver =
      Boolean(rawLatestVersion) &&
      compareVersions(installed.version, latestVersion) > 0;
    const newerByCode =
      latestCode > 0 &&
      installed.versionCode > 0 &&
      latestCode > installed.versionCode;

    if (!newerBySemver && !newerByCode) {
      return null;
    }

    const rawMessage = String(
      data.message ?? data.updateMessage ?? data.notes ?? ''
    ).trim();

    return {
      currentVersion: installed.version,
      latestVersion,
      storeUrl,
      message: rawMessage || undefined,
      forceUpdate: Boolean(data.forceUpdate ?? data.force_update),
    };
  } catch {
    return null;
  }
}
