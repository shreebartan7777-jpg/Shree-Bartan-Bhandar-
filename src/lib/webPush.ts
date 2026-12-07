import {apiFetch, isNativeApp} from './apiClient';
import {getReadableDeviceInfo} from './utils';

export const VAPID_PUBLIC_KEY =
  import.meta.env.VITE_VAPID_PUBLIC_KEY ||
  'BIBwaw8ucXOZtMHOtJCvKwpbL3IKfo1vVIN_uyiaxpYN8iaQrGaIJcz_jXRdzPC9n4e9ABE1vKfpX6TMPupPibs';

export type PushRegistrationStatus =
  | 'idle'
  | 'subscribed'
  | 'table_missing'
  | 'unsupported'
  | 'denied'
  | 'error';

export interface PushSubscribeResult {
  ok: boolean;
  status: PushRegistrationStatus;
  message?: string;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isWebPushSupported(): boolean {
  if (isNativeApp()) return false;
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export async function subscribeCustomerToWebPush(params: {
  customerId: number;
  customerName: string;
  phone10: string;
}): Promise<PushSubscribeResult> {
  if (!isWebPushSupported()) {
    return {
      ok: false,
      status: 'unsupported',
      message: 'इस ब्राउज़र में बैकग्राउंड नोटिफिकेशन समर्थित नहीं है।',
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

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      });
    }

    const subJson = subscription.toJSON();
    const endpoint = subscription.endpoint;
    const p256dh = subJson.keys?.p256dh || '';
    const auth = subJson.keys?.auth || '';

    if (!endpoint || !p256dh || !auth) {
      return {
        ok: false,
        status: 'error',
        message: 'पुश सब्सक्रिप्शन कुंजी प्राप्त नहीं हो सकी।',
      };
    }

    const res = await apiFetch('/api/customer/push-subscription', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'sbb-app',
      },
      body: JSON.stringify({
        customer_id: params.customerId,
        customer_name: params.customerName,
        endpoint,
        p256dh,
        auth,
        device_info: getReadableDeviceInfo(),
      }),
    });

    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as {error?: string};
      if (res.status === 404 || errBody.error === 'TABLE_MISSING') {
        return {
          ok: false,
          status: 'table_missing',
          message:
            'बैकग्राउंड सूचना सेवा अभी अस्थायी रूप से अनुपलब्ध है — ऐप के अंदर लाइव अलर्ट चालू हैं।',
        };
      }
      return {
        ok: false,
        status: 'error',
        message: 'बैकग्राउंड नोटिफिकेशन सक्रिय नहीं हो सका।',
      };
    }

    return {
      ok: true,
      status: 'subscribed',
      message: 'बैकग्राउंड पुश सक्रिय है — ऐप बंद रहने पर भी नोटिफिकेशन आएगा।',
    };
  } catch {
    return {
      ok: false,
      status: 'error',
      message: 'बैकग्राउंड नोटिफिकेशन सक्रिय करने में अस्थायी समस्या आई।',
    };
  }
}

export async function unsubscribeFromWebPush(): Promise<void> {
  if (!isWebPushSupported()) return;
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) return;
    const endpoint = subscription.endpoint;
    await subscription.unsubscribe();
    await apiFetch('/api/customer/push-subscription', {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'sbb-app',
      },
      body: JSON.stringify({endpoint}),
    });
  } catch {
    // non-blocking cleanup
  }
}
