import type {Customer} from '../types/database';
import {
  apiFetch,
  clearNativeSessionToken,
  saveNativeSessionToken,
} from './apiClient';

export interface WhatsAppStartConfiguredResponse {
  configured: true;
  sessionId: string;
  pollToken: string;
  code: string;
  expiresAt: number;
  whatsappUrl: string;
}

export interface WhatsAppStartUnconfiguredResponse {
  configured: false;
  missingKeys: string[];
  webhookPath: string;
}

export type WhatsAppStartResponse =
  | WhatsAppStartConfiguredResponse
  | WhatsAppStartUnconfiguredResponse;

export interface WhatsAppStatusResponse {
  status: 'pending' | 'verified' | 'expired';
  expiresAt?: number;
}

export interface WhatsAppConsumeResponse {
  ok: true;
  phone10: string;
  customers: Customer[];
  nativeSessionToken?: string;
}

export function isSafeWhatsAppUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname === 'wa.me';
  } catch {
    return false;
  }
}

export async function startWhatsAppLogin(): Promise<WhatsAppStartResponse> {
  const res = await apiFetch('/api/whatsapp-auth/start', {
    method: 'POST',
    skipNativeAuth: true,
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'sbb-app',
    },
  });

  if (res.status === 429) {
    const errBody = (await res.json().catch(() => ({}))) as {error?: string};
    throw new Error(
      errBody.error ||
        'बहुत अधिक प्रयास किए गए हैं। कृपया 1 मिनट बाद पुनः प्रयास करें।'
    );
  }

  if (!res.ok) {
    throw new Error('WhatsApp लॉगिन सत्र शुरू नहीं हो सका।');
  }

  return (await res.json()) as WhatsAppStartResponse;
}

export async function checkWhatsAppLoginStatus(
  sessionId: string,
  pollToken: string
): Promise<WhatsAppStatusResponse> {
  const res = await apiFetch(
    `/api/whatsapp-auth/status/${encodeURIComponent(sessionId)}`,
    {
      method: 'GET',
      skipNativeAuth: true,
      headers: {
        Authorization: `Bearer ${pollToken}`,
      },
      cache: 'no-store',
    }
  );

  if (!res.ok) {
    return {status: 'expired'};
  }

  return (await res.json()) as WhatsAppStatusResponse;
}

export async function consumeWhatsAppLogin(
  sessionId: string,
  pollToken: string
): Promise<WhatsAppConsumeResponse> {
  const res = await apiFetch('/api/whatsapp-auth/consume', {
    method: 'POST',
    sendNativeSessionAsCustomHeader: true,
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'sbb-app',
      Authorization: `Bearer ${pollToken}`,
    },
    body: JSON.stringify({sessionId}),
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as {error?: string};
    throw new Error(
      errBody.error ||
        'WhatsApp सत्यापन पूरा नहीं हो सका। कृपया पुनः प्रयास करें।'
    );
  }

  const data = (await res.json()) as WhatsAppConsumeResponse;
  if (typeof data.nativeSessionToken === 'string' && data.nativeSessionToken) {
    await saveNativeSessionToken(data.nativeSessionToken);
  }
  return data;
}

export async function logoutCustomerSession(): Promise<void> {
  try {
    await apiFetch('/api/customer/logout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'sbb-app',
      },
    });
  } catch {
    // Non-blocking logout cleanup
  } finally {
    await clearNativeSessionToken();
  }
}

export interface DemoAuthConfigResponse {
  enabled: boolean;
  pinRequired: boolean;
}

export async function fetchDemoAuthConfig(): Promise<DemoAuthConfigResponse> {
  const res = await apiFetch('/api/demo-auth/config', {
    method: 'GET',
    skipNativeAuth: true,
    cache: 'no-store',
  });
  if (!res.ok) {
    return {enabled: false, pinRequired: false};
  }
  return (await res.json()) as DemoAuthConfigResponse;
}

export async function loginAsDemoReviewer(
  pin?: string
): Promise<WhatsAppConsumeResponse> {
  const res = await apiFetch('/api/demo-auth/login', {
    method: 'POST',
    skipNativeAuth: true,
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'sbb-app',
    },
    body: JSON.stringify({pin: pin || ''}),
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as {error?: string};
    throw new Error(
      errBody.error ||
        'डेमो लॉगिन शुरू नहीं हो सका। कृपया पुनः प्रयास करें।'
    );
  }

  const data = (await res.json()) as WhatsAppConsumeResponse;
  if (typeof data.nativeSessionToken === 'string' && data.nativeSessionToken) {
    await saveNativeSessionToken(data.nativeSessionToken);
  }
  return data;
}

