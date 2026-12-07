import React, {useCallback, useEffect, useState} from 'react';
import {
  Bell,
  CheckCircle2,
  Loader2,
  MapPin,
  ShieldCheck,
  X,
} from 'lucide-react';
import {useLanguage} from '../context/LanguageContext';

export const PERMISSIONS_ONBOARDED_KEY = 'sbb_permissions_onboarded_v1';

type LocationPermState = 'checking' | 'prompt' | 'granted' | 'denied' | 'unsupported';

interface PermissionsPromptModalProps {
  open: boolean;
  notifSupported: boolean;
  notifPermission: NotificationPermission;
  onRequestNotification: () => Promise<boolean>;
  onLocationGranted?: (coords: {latitude: number; longitude: number}) => void;
  onComplete: () => void;
}

export function isPermissionsPromptDismissed(): boolean {
  try {
    return localStorage.getItem(PERMISSIONS_ONBOARDED_KEY) === '1';
  } catch {
    return false;
  }
}

export function markPermissionsPromptDismissed(): void {
  try {
    localStorage.setItem(PERMISSIONS_ONBOARDED_KEY, '1');
  } catch {
    // ignore storage restrictions
  }
}

export const PermissionsPromptModal: React.FC<PermissionsPromptModalProps> = ({
  open,
  notifSupported,
  notifPermission,
  onRequestNotification,
  onLocationGranted,
  onComplete,
}) => {
  const {pick} = useLanguage();
  const [locState, setLocState] = useState<LocationPermState>('checking');
  const [locBusy, setLocBusy] = useState(false);
  const [notifBusy, setNotifBusy] = useState(false);
  const [allBusy, setAllBusy] = useState(false);

  // Inspect current geolocation permission state whenever modal opens
  useEffect(() => {
    if (!open) return;
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setLocState('unsupported');
      return;
    }

    let cancelled = false;
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions
        .query({name: 'geolocation' as PermissionName})
        .then((status) => {
          if (cancelled) return;
          if (status.state === 'granted') setLocState('granted');
          else if (status.state === 'denied') setLocState('denied');
          else setLocState('prompt');
        })
        .catch(() => {
          if (!cancelled) setLocState('prompt');
        });
    } else {
      setLocState('prompt');
    }

    return () => {
      cancelled = true;
    };
  }, [open]);

  // If both permissions are already granted, silently finish without showing modal
  useEffect(() => {
    if (!open || locState === 'checking') return;
    const locDone = locState === 'granted' || locState === 'unsupported';
    const notifDone = !notifSupported || notifPermission === 'granted';
    if (locDone && notifDone) {
      markPermissionsPromptDismissed();
      onComplete();
    }
  }, [open, locState, notifSupported, notifPermission, onComplete]);

  const requestLocationNow = useCallback((): Promise<boolean> => {
    return new Promise((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setLocState('unsupported');
        resolve(false);
        return;
      }
      setLocBusy(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLocBusy(false);
          setLocState('granted');
          onLocationGranted?.({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          });
          resolve(true);
        },
        (err) => {
          setLocBusy(false);
          if (err.code === err.PERMISSION_DENIED) {
            setLocState('denied');
          } else {
            setLocState('prompt');
          }
          resolve(false);
        },
        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0,
        }
      );
    });
  }, [onLocationGranted]);

  const requestNotificationNow = useCallback(async (): Promise<boolean> => {
    if (!notifSupported) return false;
    setNotifBusy(true);
    try {
      const ok = await onRequestNotification();
      return ok;
    } finally {
      setNotifBusy(false);
    }
  }, [notifSupported, onRequestNotification]);

  const handleDismiss = useCallback(() => {
    markPermissionsPromptDismissed();
    onComplete();
  }, [onComplete]);

  const handleAllowAllAndContinue = useCallback(async () => {
    if (allBusy) return;
    setAllBusy(true);
    try {
      // Request Notification first so it executes directly inside the click user-gesture
      if (notifSupported && notifPermission === 'default') {
        await requestNotificationNow();
      }
      if (locState === 'prompt') {
        await requestLocationNow();
      }
    } finally {
      setAllBusy(false);
      markPermissionsPromptDismissed();
      onComplete();
    }
  }, [
    allBusy,
    notifSupported,
    notifPermission,
    locState,
    requestNotificationNow,
    requestLocationNow,
    onComplete,
  ]);

  if (!open || locState === 'checking') return null;

  const locCanAsk = locState === 'prompt';
  const notifCanAsk = notifSupported && notifPermission === 'default';
  const anyPending = locCanAsk || notifCanAsk;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={pick('ऐप अनुमतियाँ', 'App Permissions')}
      className="fixed inset-0 z-[80] bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden pb-safe">
        {/* Royal Brand Header */}
        <div className="bg-brand text-white px-5 pt-5 pb-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-amber-400/15 border border-amber-300/40 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-white leading-snug">
                {pick('ऐप की अनुमतियाँ चालू करें', 'Allow App Permissions')}
              </h2>
              <p className="mt-0.5 text-xs text-amber-100/90 leading-relaxed">
                {pick(
                  'ऐप का पूरा लाभ लेने के लिए लोकेशन और नोटिफिकेशन की अनुमति दें।',
                  'Enable location and notifications for the best experience.'
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            aria-label={pick('बंद करें', 'Close')}
            className="min-h-[36px] min-w-[36px] rounded-xl bg-white/10 hover:bg-white/20 text-amber-100 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Permission Rows */}
        <div className="p-4 sm:p-5 space-y-3">
          {/* Location Row */}
          {locState !== 'unsupported' && (
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-white border border-amber-200/80 text-amber-600 flex items-center justify-center shrink-0 shadow-2xs">
                  <MapPin className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900">
                    {pick('लोकेशन (Location)', 'Location Access')}
                  </div>
                  <p className="text-xs text-slate-600 leading-snug mt-0.5">
                    {pick(
                      'सही पते और सुरक्षित लॉगिन के लिए "Precise / सटीक" लोकेशन की अनुमति दें।',
                      'Allow "Precise" location while using the app for accurate login & service.'
                    )}
                  </p>
                </div>
              </div>

              <div className="shrink-0">
                {locState === 'granted' ? (
                  <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 text-xs font-bold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{pick('चालू', 'Allowed')}</span>
                  </span>
                ) : locState === 'denied' ? (
                  <span className="inline-flex items-center rounded-xl bg-slate-200/80 px-2.5 py-1.5 text-xs font-semibold text-slate-600">
                    {pick('बंद है', 'Blocked')}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={locBusy || allBusy}
                    onClick={() => void requestLocationNow()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white px-3 py-2 min-h-[38px] text-xs font-bold shadow-2xs cursor-pointer"
                  >
                    {locBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <span>{pick('अनुमति दें', 'Allow')}</span>
                    )}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Notification Row */}
          {notifSupported && (
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-white border border-amber-200/80 text-amber-600 flex items-center justify-center shrink-0 shadow-2xs">
                  <Bell className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900">
                    {pick('नोटिफिकेशन (Alerts)', 'Notifications')}
                  </div>
                  <p className="text-xs text-slate-600 leading-snug mt-0.5">
                    {pick(
                      'नए लेन-देन, बकाया और ऑफर की तुरंत जानकारी पाने के लिए।',
                      'Instant alerts for new entries, dues & shop offers.'
                    )}
                  </p>
                </div>
              </div>

              <div className="shrink-0">
                {notifPermission === 'granted' ? (
                  <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 text-xs font-bold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{pick('चालू', 'Allowed')}</span>
                  </span>
                ) : notifPermission === 'denied' ? (
                  <span className="inline-flex items-center rounded-xl bg-slate-200/80 px-2.5 py-1.5 text-xs font-semibold text-slate-600">
                    {pick('बंद है', 'Blocked')}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={notifBusy || allBusy}
                    onClick={() => void requestNotificationNow()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white px-3 py-2 min-h-[38px] text-xs font-bold shadow-2xs cursor-pointer"
                  >
                    {notifBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <span>{pick('चालू करें', 'Allow')}</span>
                    )}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Primary + Secondary Action Buttons */}
          <div className="pt-2 space-y-2">
            {anyPending ? (
              <button
                type="button"
                disabled={allBusy || locBusy || notifBusy}
                onClick={() => void handleAllowAllAndContinue()}
                className="w-full min-h-[46px] rounded-xl bg-brand hover:bg-brand-hover disabled:opacity-70 text-amber-300 font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
              >
                {allBusy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{pick('अनुमति ली जा रही है...', 'Requesting...')}</span>
                  </>
                ) : (
                  <span>
                    {pick('अनुमति दें और आगे बढ़ें', 'Allow & Continue')}
                  </span>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleDismiss}
                className="w-full min-h-[46px] rounded-xl bg-brand hover:bg-brand-hover text-amber-300 font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
              >
                {pick('ऐप जारी रखें', 'Continue to App')}
              </button>
            )}

            {anyPending && (
              <button
                type="button"
                disabled={allBusy}
                onClick={handleDismiss}
                className="w-full min-h-[40px] rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                {pick('अभी छोड़ें (बाद में सेटिंग्स से चालू करें)', 'Skip for now')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
