import {registerPlugin, type PluginListenerHandle} from '@capacitor/core';
import {
  LocalNotifications,
  type ActionPerformed as LocalActionPerformed,
} from '@capacitor/local-notifications';
import {
  PushNotifications,
  type ActionPerformed as PushActionPerformed,
  type PushNotificationSchema,
  type Token as PushToken,
} from '@capacitor/push-notifications';
import {isNativeApp} from './apiClient';

export const ANDROID_NOTIF_CHANNEL_ID = 'shree_bartan_alerts';
export const NATIVE_NOTIFICATION_ACTION_EVENT = 'sbb-native-notification-action';

export interface NativeNotificationActionDetail {
  url: string;
  fcmData: Record<string, unknown>;
}

export interface NativeForegroundPushPayload {
  id: string;
  title?: string;
  body?: string;
  data: Record<string, unknown>;
}

interface SbbPushHelperPluginInterface {
  showRichNotification(options: {
    title: string;
    body: string;
    imageUrl?: string;
    tag?: string;
    url?: string;
    fcmData?: Record<string, string>;
  }): Promise<{shown: boolean}>;
  subscribeTopic(options: {topic: string}): Promise<{ok: boolean}>;
  unsubscribeTopic(options: {topic: string}): Promise<{ok: boolean}>;
  getInitialNotificationAction(): Promise<{
    hasAction: boolean;
    url?: string;
    fcmData?: Record<string, unknown>;
  }>;
  addListener(
    eventName: 'sbbNotificationTapped',
    listenerFunc: (payload: {
      url?: string;
      fcmData?: Record<string, unknown>;
    }) => void
  ): Promise<PluginListenerHandle>;
}

const SbbPushHelper = registerPlugin<SbbPushHelperPluginInterface>('SbbPushHelper');

const NATIVE_FCM_ENABLED =
  String(import.meta.env.VITE_NATIVE_FCM_ENABLED || '').toLowerCase() === 'true';

let channelCreated = false;
let nativeListenersBound = false;
let localNotifCounter = 100;
let cachedNativeFcmToken: string | null = null;
let lastSubscribedCustomerTopic: string | null = null;
let subscribedBroadcastTopic = false;
let pendingTokenResolvers: Array<{
  resolve: (token: string | null) => void;
  timer: number;
}> = [];
let tokenUpdateCallbacks = new Set<(token: string) => void>();
let foregroundPushCallbacks = new Set<
  (payload: NativeForegroundPushPayload) => void
>();
let pendingActionDetail: NativeNotificationActionDetail | null = null;
let lastActionEmitTs = 0;
let lastActionEmitSig = '';

function mapCapacitorPermission(
  state?: string | null
): NotificationPermission {
  if (state === 'granted') return 'granted';
  if (state === 'denied') return 'denied';
  return 'default';
}

function hashTagToIntId(tag?: string): number {
  if (!tag) {
    localNotifCounter = (localNotifCounter % 1_900_000_000) + 1;
    return localNotifCounter;
  }
  let hash = 0;
  for (let i = 0; i < tag.length; i += 1) {
    hash = (hash * 31 + tag.charCodeAt(i)) | 0;
  }
  const positive = Math.abs(hash) % 1_900_000_000;
  return positive > 0 ? positive : 1;
}

function normalizeStringRecord(
  input?: Record<string, unknown>
): Record<string, string> {
  const out: Record<string, string> = {};
  if (!input) return out;
  for (const [k, v] of Object.entries(input)) {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      out[k] = String(v);
    }
  }
  return out;
}

function emitNativeNotificationAction(detail: NativeNotificationActionDetail): void {
  const sig = `${detail.url}|${String(detail.fcmData?.productId || '')}|${String(detail.fcmData?.type || '')}`;
  const now = Date.now();
  if (sig === lastActionEmitSig && now - lastActionEmitTs < 1500) {
    return;
  }
  lastActionEmitSig = sig;
  lastActionEmitTs = now;
  pendingActionDetail = detail;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<NativeNotificationActionDetail>(
        NATIVE_NOTIFICATION_ACTION_EVENT,
        {detail}
      )
    );
  }
}

export function consumePendingNativeNotificationAction(): NativeNotificationActionDetail | null {
  const next = pendingActionDetail;
  pendingActionDetail = null;
  return next;
}

export async function hydrateInitialNativeNotificationAction(): Promise<NativeNotificationActionDetail | null> {
  if (!isNativeApp()) return null;
  try {
    const res = await SbbPushHelper.getInitialNotificationAction();
    if (res?.hasAction) {
      const detail: NativeNotificationActionDetail = {
        url: typeof res.url === 'string' && res.url ? res.url : '/#ledger',
        fcmData:
          res.fcmData && typeof res.fcmData === 'object' ? res.fcmData : {},
      };
      return detail;
    }
  } catch {
    // Plugin unavailable or no initial tap
  }
  return null;
}

export function isNativeFcmBuildEnabled(): boolean {
  return isNativeApp() && NATIVE_FCM_ENABLED;
}

export async function syncNativeFcmTopics(phone10?: string | null): Promise<void> {
  if (!isNativeFcmBuildEnabled()) return;

  if (!subscribedBroadcastTopic) {
    try {
      const res = await SbbPushHelper.subscribeTopic({topic: 'all_customers'});
      if (res?.ok) {
        subscribedBroadcastTopic = true;
      }
    } catch {
      // non-fatal
    }
  }

  const digits = String(phone10 || '').replace(/\D/g, '').slice(-10);
  if (digits.length === 10) {
    const nextTopic = `customer_${digits}`;
    if (
      lastSubscribedCustomerTopic &&
      lastSubscribedCustomerTopic !== nextTopic
    ) {
      await SbbPushHelper.unsubscribeTopic({
        topic: lastSubscribedCustomerTopic,
      }).catch(() => undefined);
    }
    if (lastSubscribedCustomerTopic !== nextTopic) {
      try {
        const res = await SbbPushHelper.subscribeTopic({topic: nextTopic});
        if (res?.ok) {
          lastSubscribedCustomerTopic = nextTopic;
        }
      } catch {
        // non-fatal
      }
    }
  }
}

export async function unsubscribeNativeCustomerTopic(
  phone10?: string | null
): Promise<void> {
  if (!isNativeFcmBuildEnabled()) return;
  const digits = String(phone10 || '').replace(/\D/g, '').slice(-10);
  const topics = new Set<string>();
  if (digits.length === 10) topics.add(`customer_${digits}`);
  if (lastSubscribedCustomerTopic) topics.add(lastSubscribedCustomerTopic);

  for (const topic of topics) {
    await SbbPushHelper.unsubscribeTopic({topic}).catch(() => undefined);
  }
  lastSubscribedCustomerTopic = null;
}

export async function ensureNativeNotificationChannel(): Promise<void> {
  if (!isNativeApp() || channelCreated) return;
  channelCreated = true;

  const channelSpec = {
    id: ANDROID_NOTIF_CHANNEL_ID,
    name: 'श्री बर्तन भंडार अलर्ट',
    description: 'खाता बही एंट्री, बकाया अनुस्मारक और नए बर्तन ऑफर',
    importance: 5 as const,
    visibility: 1 as const,
    vibration: true,
    lights: true,
    lightColor: '#6B1426',
  };

  try {
    await LocalNotifications.createChannel(channelSpec);
  } catch {
    // non-fatal on platforms without notification channels
  }

  if (NATIVE_FCM_ENABLED) {
    try {
      await PushNotifications.createChannel(channelSpec);
    } catch {
      // non-fatal
    }
  }
}

export function ensureNativeNotificationListeners(): void {
  if (!isNativeApp() || nativeListenersBound) return;
  nativeListenersBound = true;

  void SbbPushHelper.addListener('sbbNotificationTapped', (payload) => {
    const fcmData =
      payload?.fcmData && typeof payload.fcmData === 'object'
        ? payload.fcmData
        : {};
    emitNativeNotificationAction({
      url: typeof payload?.url === 'string' && payload.url ? payload.url : '/#ledger',
      fcmData,
    });
  }).catch(() => undefined);

  void LocalNotifications.addListener(
    'localNotificationActionPerformed',
    (event: LocalActionPerformed) => {
      const extra =
        (event.notification?.extra as
          | {url?: string; fcmData?: Record<string, unknown>}
          | undefined) || {};
      emitNativeNotificationAction({
        url: typeof extra.url === 'string' && extra.url ? extra.url : '/#ledger',
        fcmData:
          extra.fcmData && typeof extra.fcmData === 'object'
            ? extra.fcmData
            : {},
      });
    }
  ).catch(() => undefined);

  if (!NATIVE_FCM_ENABLED) {
    return;
  }

  void PushNotifications.addListener('registration', (token: PushToken) => {
    const val = String(token?.value || '').trim();
    if (!val) return;
    cachedNativeFcmToken = val;
    const resolvers = pendingTokenResolvers;
    pendingTokenResolvers = [];
    for (const r of resolvers) {
      window.clearTimeout(r.timer);
      r.resolve(val);
    }
    for (const cb of tokenUpdateCallbacks) {
      try {
        cb(val);
      } catch {
        // ignore listener errors
      }
    }
  }).catch(() => undefined);

  void PushNotifications.addListener('registrationError', () => {
    const resolvers = pendingTokenResolvers;
    pendingTokenResolvers = [];
    for (const r of resolvers) {
      window.clearTimeout(r.timer);
      r.resolve(null);
    }
  }).catch(() => undefined);

  void PushNotifications.addListener(
    'pushNotificationReceived',
    (notification: PushNotificationSchema) => {
      const data =
        notification.data && typeof notification.data === 'object'
          ? (notification.data as Record<string, unknown>)
          : {};
      const payload: NativeForegroundPushPayload = {
        id:
          notification.id ||
          String(data.id || data.notificationId || `nfcm-${Date.now()}`),
        title: notification.title,
        body: notification.body,
        data,
      };
      for (const cb of foregroundPushCallbacks) {
        try {
          cb(payload);
        } catch {
          // ignore
        }
      }
    }
  ).catch(() => undefined);

  void PushNotifications.addListener(
    'pushNotificationActionPerformed',
    (event: PushActionPerformed) => {
      const data =
        event.notification?.data && typeof event.notification.data === 'object'
          ? (event.notification.data as Record<string, unknown>)
          : {};
      const rawUrl = typeof data.url === 'string' ? data.url : '';
      emitNativeNotificationAction({
        url: rawUrl || '/#ledger',
        fcmData: data,
      });
    }
  ).catch(() => undefined);
}

export function subscribeNativeForegroundPush(
  onPush: (payload: NativeForegroundPushPayload) => void
): () => void {
  if (!isNativeApp()) return () => undefined;
  ensureNativeNotificationListeners();
  foregroundPushCallbacks.add(onPush);
  return () => {
    foregroundPushCallbacks.delete(onPush);
  };
}

export function subscribeNativeFcmTokenUpdates(
  onToken: (token: string) => void
): () => void {
  if (!isNativeApp()) return () => undefined;
  ensureNativeNotificationListeners();
  tokenUpdateCallbacks.add(onToken);
  return () => {
    tokenUpdateCallbacks.delete(onToken);
  };
}

export async function checkNativeNotificationPermission(): Promise<NotificationPermission> {
  if (!isNativeApp()) return 'denied';
  try {
    const localPerm = await LocalNotifications.checkPermissions();
    const mappedLocal = mapCapacitorPermission(localPerm.display);
    if (mappedLocal === 'granted') {
      await ensureNativeNotificationChannel();
      return 'granted';
    }
    if (NATIVE_FCM_ENABLED) {
      const pushPerm = await PushNotifications.checkPermissions().catch(
        () => null
      );
      if (pushPerm?.receive === 'granted') {
        await ensureNativeNotificationChannel();
        return 'granted';
      }
    }
    return mappedLocal;
  } catch {
    return 'default';
  }
}

export async function requestNativeNotificationPermission(): Promise<NotificationPermission> {
  if (!isNativeApp()) return 'denied';
  ensureNativeNotificationListeners();
  try {
    const localResult = await LocalNotifications.requestPermissions();
    let finalPerm = mapCapacitorPermission(localResult.display);
    if (NATIVE_FCM_ENABLED) {
      const pushResult = await PushNotifications.requestPermissions().catch(
        () => null
      );
      if (pushResult?.receive === 'granted') {
        finalPerm = 'granted';
      }
    }
    if (finalPerm === 'granted') {
      await ensureNativeNotificationChannel();
    }
    return finalPerm;
  } catch {
    return 'default';
  }
}

export async function obtainNativeFcmToken(
  timeoutMs = 8000
): Promise<{
  ok: boolean;
  token?: string;
  reason?: 'disabled' | 'denied' | 'timeout_or_error';
}> {
  if (!isNativeApp()) {
    return {ok: false, reason: 'disabled'};
  }
  ensureNativeNotificationListeners();
  await ensureNativeNotificationChannel();

  if (!NATIVE_FCM_ENABLED) {
    return {ok: false, reason: 'disabled'};
  }

  const perm = await checkNativeNotificationPermission();
  if (perm !== 'granted') {
    return {ok: false, reason: 'denied'};
  }

  if (cachedNativeFcmToken) {
    return {ok: true, token: cachedNativeFcmToken};
  }

  try {
    const tokenPromise = new Promise<string | null>((resolve) => {
      const timer = window.setTimeout(() => {
        pendingTokenResolvers = pendingTokenResolvers.filter(
          (r) => r.resolve !== resolve
        );
        resolve(cachedNativeFcmToken);
      }, timeoutMs);
      pendingTokenResolvers.push({resolve, timer});
    });

    await PushNotifications.register();
    const token = await tokenPromise;
    if (token) {
      return {ok: true, token};
    }
    return {ok: false, reason: 'timeout_or_error'};
  } catch {
    return {ok: false, reason: 'timeout_or_error'};
  }
}

export async function showNativeLocalNotification(params: {
  title: string;
  body: string;
  tag?: string;
  imageUrl?: string;
  url?: string;
  fcmData?: Record<string, unknown>;
}): Promise<boolean> {
  if (!isNativeApp()) return false;
  try {
    ensureNativeNotificationListeners();
    const perm = await checkNativeNotificationPermission();
    if (perm !== 'granted') {
      return false;
    }
    await ensureNativeNotificationChannel();

    // Primary path: native Android SbbPushHelper renders BigPictureStyle with product photo
    try {
      const richRes = await SbbPushHelper.showRichNotification({
        title: params.title,
        body: params.body,
        imageUrl: params.imageUrl,
        tag: params.tag,
        url: params.url || '/#ledger',
        fcmData: normalizeStringRecord(params.fcmData),
      });
      if (richRes?.shown) {
        return true;
      }
    } catch {
      // Fall back to Capacitor LocalNotifications if custom plugin unavailable
    }

    const notifId = hashTagToIntId(params.tag);
    await LocalNotifications.schedule({
      notifications: [
        {
          id: notifId,
          title: params.title,
          body: params.body,
          channelId: ANDROID_NOTIF_CHANNEL_ID,
          autoCancel: true,
          smallIcon: 'ic_stat_sbb',
          iconColor: '#6B1426',
          schedule: {
            at: new Date(Date.now() + 80),
            allowWhileIdle: true,
          },
          extra: {
            url: params.url || '/#ledger',
            fcmData: params.fcmData || {},
          },
        },
      ],
    });
    return true;
  } catch {
    return false;
  }
}

export async function clearNativeDeliveredNotifications(): Promise<void> {
  if (!isNativeApp()) return;
  cachedNativeFcmToken = null;
  try {
    await LocalNotifications.removeAllDeliveredNotifications();
  } catch {
    // ignore
  }
  if (NATIVE_FCM_ENABLED) {
    try {
      await PushNotifications.removeAllDeliveredNotifications();
    } catch {
      // ignore
    }
  }
}
