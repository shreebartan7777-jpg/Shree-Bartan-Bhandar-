import {registerPlugin} from '@capacitor/core';
import {isNativeApp} from './apiClient';
import {normalizePhone10} from './utils';

interface SbbBiometricPluginInterface {
  isAvailable(): Promise<{
    available: boolean;
    hasBiometric?: boolean;
    statusCode?: number;
  }>;
  authenticate(options?: {
    title?: string;
    subtitle?: string;
    description?: string;
  }): Promise<{
    verified: boolean;
    cancelled?: boolean;
    unsupported?: boolean;
    errorCode?: number;
    errorMessage?: string;
  }>;
}

const SbbBiometric = registerPlugin<SbbBiometricPluginInterface>('SbbBiometric');

const BIOMETRIC_STORAGE_KEY = 'sbb_biometric_lock_v1';

interface StoredBiometricEntry {
  credentialId: string;
  rpId: string;
  spkiPublicKey?: string;
  publicKeyAlg?: number;
  enabledAt: string;
  /** Full-app lock on open (defaults to true for legacy records where omitted) */
  appLockEnabled?: boolean;
  /** Catalog-first privacy mode: hides Ledger behind real fingerprint inside menu */
  ledgerHidden?: boolean;
}

type StoredBiometricMap = Record<string, StoredBiometricEntry>;

export interface BiometricActionResult {
  ok: boolean;
  cancelled?: boolean;
  unsupported?: boolean;
  error?: string;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window
    .btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlToBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const arr = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i += 1) {
    arr[i] = raw.charCodeAt(i);
  }
  return arr;
}

function readBiometricMap(): StoredBiometricMap {
  try {
    const raw = localStorage.getItem(BIOMETRIC_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object'
      ? (parsed as StoredBiometricMap)
      : {};
  } catch {
    return {};
  }
}

function writeBiometricMap(map: StoredBiometricMap): void {
  try {
    localStorage.setItem(BIOMETRIC_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function hasBiometricCredential(phone10: string): boolean {
  const clean = normalizePhone10(phone10);
  if (clean.length !== 10) return false;
  const entry = readBiometricMap()[clean];
  return Boolean(entry && entry.credentialId);
}

export function isBiometricLockEnabled(phone10: string): boolean {
  const clean = normalizePhone10(phone10);
  if (clean.length !== 10) return false;
  const entry = readBiometricMap()[clean];
  return Boolean(entry && entry.credentialId && entry.appLockEnabled !== false);
}

export function isLedgerHiddenEnabled(phone10: string): boolean {
  const clean = normalizePhone10(phone10);
  if (clean.length !== 10) return false;
  const entry = readBiometricMap()[clean];
  return Boolean(entry && entry.credentialId && entry.ledgerHidden === true);
}

export function clearBiometricLockRecord(phone10: string): void {
  const clean = normalizePhone10(phone10);
  if (clean.length !== 10) return;
  const map = readBiometricMap();
  if (clean in map) {
    delete map[clean];
    writeBiometricMap(map);
  }
}

export async function checkBiometricAvailability(): Promise<boolean> {
  if (isNativeApp()) {
    try {
      const res = await SbbBiometric.isAvailable();
      return Boolean(res?.available);
    } catch {
      return false;
    }
  }

  if (
    typeof window === 'undefined' ||
    !window.isSecureContext ||
    typeof navigator === 'undefined' ||
    !navigator.credentials ||
    typeof PublicKeyCredential === 'undefined' ||
    typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !==
      'function'
  ) {
    return false;
  }

  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

async function runNativeBiometricPrompt(
  lang: 'hi' | 'en',
  mode: 'setup' | 'unlock'
): Promise<BiometricActionResult> {
  try {
    const title =
      lang === 'en' ? 'Shree Bartan Bhandar' : 'श्री बर्तन भंडार';
    const subtitle =
      mode === 'setup'
        ? lang === 'en'
          ? 'Verify your fingerprint to enable lock'
          : 'लॉक चालू करने के लिए फ़िंगरप्रिंट लगाएं'
        : lang === 'en'
        ? 'Verify your fingerprint to unlock'
        : 'अनलॉक करने के लिए फ़िंगरप्रिंट लगाएं';

    const res = await SbbBiometric.authenticate({title, subtitle});
    if (res?.verified) {
      return {ok: true};
    }
    if (res?.unsupported) {
      return {
        ok: false,
        unsupported: true,
        error:
          lang === 'en'
            ? 'Fingerprint or screen lock is not enabled in phone settings.'
            : 'इस फोन की सेटिंग्स में फ़िंगरप्रिंट या स्क्रीन लॉक चालू नहीं है।',
      };
    }
    if (res?.cancelled) {
      return {
        ok: false,
        cancelled: true,
        error:
          lang === 'en'
            ? 'Fingerprint verification was cancelled. Please try again.'
            : 'फ़िंगरप्रिंट सत्यापन रद्द किया गया। कृपया पुनः प्रयास करें।',
      };
    }
    return {
      ok: false,
      error:
        lang === 'en'
          ? 'Could not verify fingerprint. Please try again.'
          : 'फ़िंगरप्रिंट सत्यापित नहीं हो सका। कृपया पुनः प्रयास करें।',
    };
  } catch {
    return {
      ok: false,
      error:
        lang === 'en'
          ? 'Could not open fingerprint sensor. Please check phone settings.'
          : 'फ़िंगरप्रिंट सेंसर खुल नहीं सका। कृपया फोन सेटिंग्स जांचें।',
    };
  }
}

function classifyWebAuthnError(
  err: unknown,
  lang: 'hi' | 'en'
): BiometricActionResult {
  const name = err instanceof DOMException ? err.name : '';
  const msg = err instanceof Error ? err.message.toLowerCase() : '';

  if (name === 'NotAllowedError' || name === 'AbortError') {
    if (
      msg.includes('publickey-credentials') ||
      msg.includes('iframe') ||
      msg.includes('feature is not enabled')
    ) {
      return {
        ok: false,
        unsupported: true,
        error:
          lang === 'en'
            ? 'Fingerprint lock works on your live website or installed app (not inside a preview frame).'
            : 'फ़िंगरप्रिंट लॉक आपकी लाइव वेबसाइट या इंस्टॉल ऐप में काम करता है (प्रीव्यू विंडो में नहीं)।',
      };
    }
    return {
      ok: false,
      cancelled: true,
      error:
        lang === 'en'
          ? 'Fingerprint verification was cancelled or timed out. Please try again.'
          : 'फ़िंगरप्रिंट सत्यापन रद्द किया गया या समय समाप्त हुआ। कृपया पुनः प्रयास करें।',
    };
  }

  if (name === 'SecurityError' || name === 'NotSupportedError') {
    return {
      ok: false,
      unsupported: true,
      error:
        lang === 'en'
          ? 'This device or browser does not have Fingerprint / Screen Lock enabled.'
          : 'इस फोन या ब्राउज़र में फ़िंगरप्रिंट / स्क्रीन लॉक सक्रिय नहीं है।',
    };
  }

  if (name === 'InvalidStateError') {
    return {
      ok: false,
      error:
        lang === 'en'
          ? 'Fingerprint credential already exists. Please try unlocking again.'
          : 'फ़िंगरप्रिंट पहले से पंजीकृत है। कृपया पुनः प्रयास करें।',
    };
  }

  return {
    ok: false,
    error:
      lang === 'en'
        ? 'Could not verify fingerprint. Make sure screen lock / fingerprint is set up in phone settings.'
        : 'फ़िंगरप्रिंट सत्यापित नहीं हो सका। कृपया फोन की सेटिंग्स में फ़िंगरप्रिंट लॉक चालू होना जांचें।',
  };
}

/** Convert ASN.1 DER ECDSA signature from WebAuthn into raw 64-byte (r || s) for WebCrypto P-256 */
function derEcdsaToRaw64(der: Uint8Array): Uint8Array<ArrayBuffer> | null {
  if (der.length < 8 || der[0] !== 0x30) return null;
  let offset = 2;
  if (der[1] & 0x80) {
    const lenBytes = der[1] & 0x7f;
    offset = 2 + lenBytes;
  }
  if (der[offset] !== 0x02) return null;
  const rLen = der[offset + 1];
  const rStart = offset + 2;
  const rSlice = der.slice(rStart, rStart + rLen);

  const sTagIdx = rStart + rLen;
  if (der[sTagIdx] !== 0x02) return null;
  const sLen = der[sTagIdx + 1];
  const sStart = sTagIdx + 2;
  const sSlice = der.slice(sStart, sStart + sLen);

  const normalize32 = (slice: Uint8Array): Uint8Array | null => {
    let s = slice;
    while (s.length > 32 && s[0] === 0x00) {
      s = s.slice(1);
    }
    if (s.length > 32) return null;
    const out = new Uint8Array(32);
    out.set(s, 32 - s.length);
    return out;
  };

  const r = normalize32(rSlice);
  const s = normalize32(sSlice);
  if (!r || !s) return null;

  const buffer = new ArrayBuffer(64);
  const raw = new Uint8Array(buffer);
  raw.set(r, 0);
  raw.set(s, 32);
  return raw;
}

async function verifyAssertionSignature(
  entry: StoredBiometricEntry,
  authenticatorData: Uint8Array,
  clientDataJSON: ArrayBuffer,
  signatureBytes: Uint8Array
): Promise<boolean> {
  if (
    !entry.spkiPublicKey ||
    !entry.publicKeyAlg ||
    typeof crypto === 'undefined' ||
    !crypto.subtle
  ) {
    // Public key export isn't available on every older WebView; UV/UP + challenge checks still passed
    return true;
  }

  try {
    const clientDataHash = new Uint8Array(
      await crypto.subtle.digest('SHA-256', clientDataJSON)
    );
    const signedBuf = new ArrayBuffer(
      authenticatorData.length + clientDataHash.length
    );
    const signedData = new Uint8Array(signedBuf);
    signedData.set(authenticatorData, 0);
    signedData.set(clientDataHash, authenticatorData.length);

    const spkiBytes = base64UrlToBytes(entry.spkiPublicKey);

    if (entry.publicKeyAlg === -7) {
      // ES256 (ECDSA P-256 + SHA-256)
      const key = await crypto.subtle.importKey(
        'spki',
        spkiBytes,
        {name: 'ECDSA', namedCurve: 'P-256'},
        false,
        ['verify']
      );
      const rawSig = derEcdsaToRaw64(signatureBytes);
      if (!rawSig) return false;
      return await crypto.subtle.verify(
        {name: 'ECDSA', hash: 'SHA-256'},
        key,
        rawSig,
        signedData
      );
    }

    if (entry.publicKeyAlg === -257) {
      // RS256 (RSASSA-PKCS1-v1_5 + SHA-256)
      const key = await crypto.subtle.importKey(
        'spki',
        spkiBytes,
        {name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256'},
        false,
        ['verify']
      );
      const sigCopy = new ArrayBuffer(signatureBytes.length);
      new Uint8Array(sigCopy).set(signatureBytes);
      return await crypto.subtle.verify(
        {name: 'RSASSA-PKCS1-v1_5'},
        key,
        sigCopy,
        signedData
      );
    }

    return true;
  } catch {
    return false;
  }
}

async function registerPlatformCredential(
  cleanPhone10: string,
  customerName: string,
  lang: 'hi' | 'en'
): Promise<
  | {ok: true; entry: Omit<StoredBiometricEntry, 'appLockEnabled' | 'ledgerHidden'>}
  | (BiometricActionResult & {ok: false})
> {
  const available = await checkBiometricAvailability();
  if (!available) {
    return {
      ok: false,
      unsupported: true,
      error: isNativeApp()
        ? lang === 'en'
          ? 'Please enable Fingerprint or Screen Lock in your phone Settings first.'
          : 'कृपया पहले अपने फोन की Settings में फ़िंगरप्रिंट या स्क्रीन लॉक चालू करें।'
        : lang === 'en'
        ? 'Fingerprint / Biometric sensor is not available on this device or browser.'
        : 'इस डिवाइस या ब्राउज़र पर फ़िंगरप्रिंट / बायोमेट्रिक सेंसर उपलब्ध नहीं है।',
    };
  }

  if (isNativeApp()) {
    const authRes = await runNativeBiometricPrompt(lang, 'setup');
    if (!authRes.ok) {
      return {...authRes, ok: false};
    }
    return {
      ok: true,
      entry: {
        credentialId: `android-biometric:${cleanPhone10}`,
        rpId: 'com.shreebartan.ranjhi.app',
        enabledAt: new Date().toISOString(),
      },
    };
  }

  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const userId = new TextEncoder().encode(`sbb:${cleanPhone10}`);
    const rpId = window.location.hostname;

    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: {
          name: 'श्री बर्तन भंडार',
          id: rpId,
        },
        user: {
          id: userId,
          name: cleanPhone10,
          displayName: customerName.trim() || cleanPhone10,
        },
        pubKeyCredParams: [
          {type: 'public-key', alg: -7}, // ES256
          {type: 'public-key', alg: -257}, // RS256
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 60000,
        attestation: 'none',
      },
    })) as PublicKeyCredential | null;

    if (!credential || !credential.rawId) {
      return {
        ok: false,
        cancelled: true,
        error:
          lang === 'en'
            ? 'Fingerprint setup was not completed.'
            : 'फ़िंगरप्रिंट सेटअप पूरा नहीं हो सका।',
      };
    }

    const credentialId = bytesToBase64Url(new Uint8Array(credential.rawId));
    const attResponse = credential.response as AuthenticatorAttestationResponse & {
      getPublicKey?: () => ArrayBuffer | null;
      getPublicKeyAlgorithm?: () => number;
    };

    let spkiPublicKey: string | undefined;
    let publicKeyAlg: number | undefined;
    try {
      const pubKeyBuf = attResponse.getPublicKey?.();
      const alg = attResponse.getPublicKeyAlgorithm?.();
      if (pubKeyBuf && typeof alg === 'number') {
        spkiPublicKey = bytesToBase64Url(new Uint8Array(pubKeyBuf));
        publicKeyAlg = alg;
      }
    } catch {
      // Optional cryptographic public key export
    }

    return {
      ok: true,
      entry: {
        credentialId,
        rpId,
        spkiPublicKey,
        publicKeyAlg,
        enabledAt: new Date().toISOString(),
      },
    };
  } catch (err) {
    return {...classifyWebAuthnError(err, lang), ok: false};
  }
}

export async function enableBiometricLock(
  phone10: string,
  customerName: string,
  lang: 'hi' | 'en' = 'hi'
): Promise<BiometricActionResult> {
  const clean = normalizePhone10(phone10);
  if (clean.length !== 10) {
    return {
      ok: false,
      error:
        lang === 'en'
          ? 'Valid mobile number not found.'
          : 'मान्य मोबाइल नंबर नहीं मिला।',
    };
  }

  const map = readBiometricMap();
  const existing = map[clean];

  if (existing && existing.credentialId) {
    const verification = await verifyBiometricUnlock(clean, lang);
    if (!verification.ok) return verification;
    map[clean] = {
      ...existing,
      appLockEnabled: true,
    };
    writeBiometricMap(map);
    return {ok: true};
  }

  const reg = await registerPlatformCredential(clean, customerName, lang);
  if (!reg.ok) return reg;

  map[clean] = {
    ...reg.entry,
    appLockEnabled: true,
    ledgerHidden: false,
  };
  writeBiometricMap(map);
  return {ok: true};
}

export async function verifyBiometricUnlock(
  phone10: string,
  lang: 'hi' | 'en' = 'hi'
): Promise<BiometricActionResult> {
  const clean = normalizePhone10(phone10);
  const entry = readBiometricMap()[clean];
  if (!entry || !entry.credentialId) {
    return {
      ok: false,
      error:
        lang === 'en'
          ? 'Fingerprint lock is not configured on this device.'
          : 'इस डिवाइस पर फ़िंगरप्रिंट लॉक सेट नहीं है।',
    };
  }

  const available = await checkBiometricAvailability();
  if (!available) {
    return {
      ok: false,
      unsupported: true,
      error: isNativeApp()
        ? lang === 'en'
          ? 'Fingerprint or screen lock is currently unavailable in phone settings.'
          : 'इस फोन की सेटिंग्स में फ़िंगरप्रिंट या स्क्रीन लॉक उपलब्ध नहीं है।'
        : lang === 'en'
        ? 'Fingerprint sensor is currently unavailable on this device.'
        : 'इस डिवाइस पर फ़िंगरप्रिंट सेंसर अभी उपलब्ध नहीं है।',
    };
  }

  if (isNativeApp()) {
    return runNativeBiometricPrompt(lang, 'unlock');
  }

  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const expectedChallengeB64 = bytesToBase64Url(challenge);
    const credentialIdBytes = base64UrlToBytes(entry.credentialId);

    const assertion = (await navigator.credentials.get({
      publicKey: {
        challenge,
        rpId: entry.rpId || window.location.hostname,
        allowCredentials: [
          {
            id: credentialIdBytes,
            type: 'public-key',
            transports: ['internal'],
          },
        ],
        userVerification: 'required',
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (!assertion) {
      return {
        ok: false,
        cancelled: true,
        error:
          lang === 'en'
            ? 'Fingerprint verification cancelled.'
            : 'फ़िंगरप्रिंट सत्यापन रद्द कर दिया गया।',
      };
    }

    const returnedId = bytesToBase64Url(new Uint8Array(assertion.rawId));
    if (returnedId !== entry.credentialId) {
      return {
        ok: false,
        error:
          lang === 'en'
            ? 'Fingerprint credential mismatch.'
            : 'फ़िंगरप्रिंट मेल नहीं खाया।',
      };
    }

    const resp = assertion.response as AuthenticatorAssertionResponse;
    const clientDataText = new TextDecoder().decode(resp.clientDataJSON);
    const clientData = JSON.parse(clientDataText) as {
      type?: string;
      challenge?: string;
      origin?: string;
    };

    if (
      clientData.type !== 'webauthn.get' ||
      clientData.challenge !== expectedChallengeB64 ||
      clientData.origin !== window.location.origin
    ) {
      return {
        ok: false,
        error:
          lang === 'en'
            ? 'Biometric security challenge failed.'
            : 'फ़िंगरप्रिंट सुरक्षा जांच विफल रही।',
      };
    }

    const authData = new Uint8Array(resp.authenticatorData);
    if (authData.length < 37) {
      return {
        ok: false,
        error:
          lang === 'en'
            ? 'Invalid biometric authenticator response.'
            : 'अमान्य बायोमेट्रिक प्रतिक्रिया।',
      };
    }

    // Verify User Present (bit 0 = 0x01) AND User Verified (bit 2 = 0x04) hardware flags
    const flags = authData[32];
    const userPresent = (flags & 0x01) !== 0;
    const userVerified = (flags & 0x04) !== 0;
    if (!userPresent || !userVerified) {
      return {
        ok: false,
        error:
          lang === 'en'
            ? 'Device biometric verification was not completed.'
            : 'डिवाइस फ़िंगरप्रिंट सत्यापन पूरा नहीं हुआ।',
      };
    }

    const sigValid = await verifyAssertionSignature(
      entry,
      authData,
      resp.clientDataJSON,
      new Uint8Array(resp.signature)
    );
    if (!sigValid) {
      return {
        ok: false,
        error:
          lang === 'en'
            ? 'Biometric signature verification failed.'
            : 'फ़िंगरप्रिंट हस्ताक्षर सत्यापन विफल रहा।',
      };
    }

    return {ok: true};
  } catch (err) {
    return classifyWebAuthnError(err, lang);
  }
}

export async function disableBiometricLock(
  phone10: string,
  lang: 'hi' | 'en' = 'hi'
): Promise<BiometricActionResult> {
  const clean = normalizePhone10(phone10);
  if (!isBiometricLockEnabled(clean)) {
    return {ok: true};
  }

  // Require real fingerprint confirmation before turning off the lock
  const verification = await verifyBiometricUnlock(clean, lang);
  if (!verification.ok) {
    return verification;
  }

  const map = readBiometricMap();
  const entry = map[clean];
  if (entry && entry.ledgerHidden === true) {
    // Keep WebAuthn credential so Hidden Ledger continues to be protected by real fingerprint
    map[clean] = {
      ...entry,
      appLockEnabled: false,
    };
    writeBiometricMap(map);
  } else {
    clearBiometricLockRecord(clean);
  }
  return {ok: true};
}

export async function enableLedgerHidden(
  phone10: string,
  customerName: string,
  lang: 'hi' | 'en' = 'hi'
): Promise<BiometricActionResult> {
  const clean = normalizePhone10(phone10);
  if (clean.length !== 10) {
    return {
      ok: false,
      error:
        lang === 'en'
          ? 'Valid mobile number not found.'
          : 'मान्य मोबाइल नंबर नहीं मिला।',
    };
  }

  if (isLedgerHiddenEnabled(clean)) {
    return {ok: true};
  }

  const map = readBiometricMap();
  const existing = map[clean];

  if (existing && existing.credentialId) {
    const verification = await verifyBiometricUnlock(clean, lang);
    if (!verification.ok) return verification;
    map[clean] = {
      ...existing,
      ledgerHidden: true,
    };
    writeBiometricMap(map);
    return {ok: true};
  }

  // Register real platform fingerprint credential (without forcing full-app lock)
  const reg = await registerPlatformCredential(clean, customerName, lang);
  if (!reg.ok) return reg;

  map[clean] = {
    ...reg.entry,
    appLockEnabled: false,
    ledgerHidden: true,
  };
  writeBiometricMap(map);
  return {ok: true};
}

export async function disableLedgerHidden(
  phone10: string,
  lang: 'hi' | 'en' = 'hi'
): Promise<BiometricActionResult> {
  const clean = normalizePhone10(phone10);
  if (!isLedgerHiddenEnabled(clean)) {
    return {ok: true};
  }

  // Require real fingerprint confirmation before making the hidden ledger visible again
  const verification = await verifyBiometricUnlock(clean, lang);
  if (!verification.ok) {
    return verification;
  }

  const map = readBiometricMap();
  const entry = map[clean];
  if (entry && entry.appLockEnabled !== false) {
    map[clean] = {
      ...entry,
      ledgerHidden: false,
    };
    writeBiometricMap(map);
  } else {
    clearBiometricLockRecord(clean);
  }
  return {ok: true};
}
