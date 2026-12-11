import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  X,
} from 'lucide-react';
import {useLanguage} from '../context/LanguageContext';
import {hapticTap} from '../lib/haptics';
import {recordCustomerLogin} from '../lib/supabase';
import {
  captureCustomerLocation,
  formatPhoneDisplay,
  getReadableDeviceInfo,
  normalizePhone10,
  resolveDetailedDeviceInfo,
  type CapturedLocation,
} from '../lib/utils';
import {
  checkWhatsAppLoginStatus,
  consumeWhatsAppLogin,
  fetchDemoAuthConfig,
  isSafeWhatsAppUrl,
  loginAsDemoReviewer,
  startWhatsAppLogin,
  type WhatsAppStartConfiguredResponse,
  type WhatsAppStartUnconfiguredResponse,
} from '../lib/whatsappAuth';
import type {Customer, ShopProfile} from '../types/database';
import {PWAInstallButton} from './PWAInstallButton';

interface LoginScreenProps {
  shopProfile: ShopProfile | null;
  onLoginSuccess: (
    customer: Customer,
    allMatches: Customer[],
    phone10: string
  ) => void;
  onEnterGuestMode?: () => void;
}

const BRAND_EMBLEM_IMG = '/sbb-icon-192.png';
const DEFAULT_HEADER_IMG = '/sbb-royal-header.jpg';

const INTERNAL_VENDOR_REGEX =
  /supabase|firebase|firestore|cloudinary|postgres|postgrest|fcm|vapid|service_role|ai studio|meta graph|fetch failed|failed to fetch|networkerror|typeerror|syntaxerror|unexpected token/i;

function toSafeCustomerError(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;
  const msg = err.message.trim();
  if (!msg || INTERNAL_VENDOR_REGEX.test(msg)) {
    return fallback;
  }
  return msg;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  shopProfile,
  onLoginSuccess,
  onEnterGuestMode,
}) => {
  const {lang, setLang, pick} = useLanguage();
  const [loading, setLoading] = useState(false);
  const [locationHint, setLocationHint] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const [pendingMatches, setPendingMatches] = useState<{
    phone10: string;
    customers: Customer[];
  } | null>(null);

  // WhatsApp 1-Tap Login state (pollToken kept strictly in React memory)
  const [waModalOpen, setWaModalOpen] = useState(false);
  const [waStarting, setWaStarting] = useState(false);
  const [waSession, setWaSession] =
    useState<WhatsAppStartConfiguredResponse | null>(null);
  const [waSetupInfo, setWaSetupInfo] =
    useState<WhatsAppStartUnconfiguredResponse | null>(null);
  const [waStatus, setWaStatus] = useState<
    'idle' | 'pending' | 'verifying' | 'expired' | 'error'
  >('idle');
  const [waError, setWaError] = useState('');
  const [waSecondsLeft, setWaSecondsLeft] = useState(0);
  const waConsumingRef = useRef(false);
  const activeWaSessionIdRef = useRef<string | null>(null);
  const isMountedRef = useRef(true);

  // Isolated Demo Account Login (for app preview & store review without OTP)
  const [demoConfig, setDemoConfig] = useState<{
    enabled: boolean;
    pinRequired: boolean;
  }>({enabled: true, pinRequired: false});
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoError, setDemoError] = useState('');
  const [demoPinModalOpen, setDemoPinModalOpen] = useState(false);
  const [demoPinInput, setDemoPinInput] = useState('');

  useEffect(() => {
    isMountedRef.current = true;
    void fetchDemoAuthConfig()
      .then((cfg) => {
        if (isMountedRef.current) {
          setDemoConfig(cfg);
        }
      })
      .catch(() => {
        // Keep default enabled fallback if config fetch fails transiently
      });
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const shopName =
    shopProfile?.shop_name || pick('श्री बर्तन भंडार', 'Shree Bartan Bhandar');
  const shopAddress =
    shopProfile?.address ||
    pick(
      'बड़ा पत्थर, रांझी, JDA मार्केट के पास, जबलपुर (म.प्र.)',
      'Bada Patthar, Ranjhi, Near JDA Market, Jabalpur (M.P.)'
    );
  const shopPhone = shopProfile?.phone || '+91 78799 97777';
  const heroImage =
    !heroImgFailed &&
    shopProfile?.header_image_url &&
    shopProfile.header_image_url.trim()
      ? shopProfile.header_image_url
      : DEFAULT_HEADER_IMG;

  const completeLogin = useCallback(
    async (
      chosenCustomer: Customer,
      allMatches: Customer[],
      phone10: string,
      preStartedLocation?: Promise<CapturedLocation>
    ) => {
      setLoading(true);
      setLocationHint(
        pick(
          'लोकेशन और डिवाइस सत्यापित किया जा रहा है...',
          'Verifying location & device...'
        )
      );
      try {
        const fallbackLocation: CapturedLocation = {
          latitude: null,
          longitude: null,
          accuracy: null,
          address: chosenCustomer.address || '',
          source: 'none',
        };
        const captured = await Promise.race([
          (
            preStartedLocation ??
            captureCustomerLocation({
              maxWaitMs: 3500,
              targetAccuracyMeters: 80,
              allowIpFallback: false,
            })
          ).catch(() => fallbackLocation),
          new Promise<CapturedLocation>((resolve) =>
            window.setTimeout(() => resolve(fallbackLocation), 3800)
          ),
        ]);
        const resolvedAddress =
          captured.address ||
          chosenCustomer.address ||
          pick('स्थान उपलब्ध नहीं', 'Location unavailable');

        const isPreciseGps =
          captured.source === 'gps' &&
          captured.latitude !== null &&
          captured.longitude !== null &&
          (captured.accuracy ?? 9999) <= 100;

        const detailedDevice = await resolveDetailedDeviceInfo().catch(() => {
          const fallback = getReadableDeviceInfo();
          return {deviceModel: fallback, deviceInfo: fallback};
        });

        await Promise.race([
          recordCustomerLogin({
            customer_name: chosenCustomer.name,
            phone: phone10,
            address: resolvedAddress,
            latitude: captured.latitude,
            longitude: captured.longitude,
            device_model: detailedDevice.deviceModel,
            device_info: detailedDevice.deviceInfo,
            logged_in_at: new Date().toISOString(),
            location_source: captured.source,
            accuracy: captured.accuracy ?? null,
          }).catch(() => false),
          new Promise<boolean>((resolve) =>
            window.setTimeout(() => resolve(false), 3500)
          ),
        ]);

        try {
          if (isPreciseGps) {
            sessionStorage.setItem(
              'sbb_login_logged_v1',
              `${chosenCustomer.id}:precise`
            );
          } else {
            // Leave unset so App.tsx silently refines high-precision GPS in the background once ledger opens
            sessionStorage.removeItem('sbb_login_logged_v1');
          }
        } catch {
          // ignore storage errors
        }

        onLoginSuccess(chosenCustomer, allMatches, phone10);
      } finally {
        if (isMountedRef.current) {
          setLoading(false);
          setLocationHint('');
        }
      }
    },
    [onLoginSuccess, pick]
  );

  const closeWhatsAppModal = useCallback(() => {
    activeWaSessionIdRef.current = null;
    setWaModalOpen(false);
    setWaSession(null);
    setWaSetupInfo(null);
    setWaStatus('idle');
    setWaError('');
    setWaSecondsLeft(0);
    waConsumingRef.current = false;
  }, []);

  const handleStartWhatsAppLogin = useCallback(async () => {
    setWaError('');
    setWaStarting(true);
    setWaModalOpen(true);
    setWaSession(null);
    setWaSetupInfo(null);
    setWaStatus('idle');
    waConsumingRef.current = false;
    activeWaSessionIdRef.current = null;

    try {
      const result = await startWhatsAppLogin();
      if (!result.configured) {
        setWaSetupInfo(result);
        setWaStatus('idle');
        return;
      }
      if (!isSafeWhatsAppUrl(result.whatsappUrl)) {
        setWaStatus('error');
        setWaError(
          pick(
            'WhatsApp लिंक मान्य नहीं है। कृपया पुनः प्रयास करें।',
            'Invalid WhatsApp verification link. Please try again.'
          )
        );
        return;
      }
      activeWaSessionIdRef.current = result.sessionId;
      setWaSession(result);
      setWaStatus('pending');
      setWaSecondsLeft(
        Math.max(0, Math.ceil((result.expiresAt - Date.now()) / 1000))
      );
    } catch (err) {
      setWaStatus('error');
      setWaError(
        toSafeCustomerError(
          err,
          pick(
            'WhatsApp लॉगिन शुरू करने में अस्थायी समस्या आई। कृपया पुनः प्रयास करें।',
            'Could not start WhatsApp login. Please try again.'
          )
        )
      );
    } finally {
      setWaStarting(false);
    }
  }, [pick]);

  const executeDemoLogin = useCallback(
    async (submittedPin?: string) => {
      setDemoError('');
      setDemoLoading(true);
      try {
        const res = await loginAsDemoReviewer(submittedPin);
        if (!isMountedRef.current) return;
        const phone10 = normalizePhone10(res.phone10) || '0000000000';
        const customers = Array.isArray(res.customers) ? res.customers : [];
        if (customers.length === 0) {
          throw new Error(
            pick(
              'डेमो खाता उपलब्ध नहीं है। कृपया पुनः प्रयास करें।',
              'Demo account is currently unavailable. Please try again.'
            )
          );
        }
        setDemoPinModalOpen(false);
        setDemoPinInput('');
        onLoginSuccess(customers[0], customers, phone10);
      } catch (err) {
        if (!isMountedRef.current) return;
        setDemoError(
          toSafeCustomerError(
            err,
            pick(
              'डेमो लॉगिन शुरू नहीं हो सका। कृपया पुनः प्रयास करें।',
              'Could not start demo login. Please try again.'
            )
          )
        );
      } finally {
        if (isMountedRef.current) {
          setDemoLoading(false);
        }
      }
    },
    [onLoginSuccess, pick]
  );

  const handleDemoLoginClick = useCallback(() => {
    hapticTap();
    setDemoError('');
    if (demoConfig.pinRequired) {
      setDemoPinInput('');
      setDemoPinModalOpen(true);
      return;
    }
    void executeDemoLogin();
  }, [demoConfig.pinRequired, executeDemoLogin]);

  const finalizeVerifiedWhatsAppSession = useCallback(
    async (session: WhatsAppStartConfiguredResponse) => {
      const stillActive = () =>
        isMountedRef.current &&
        activeWaSessionIdRef.current === session.sessionId;

      try {
        const consumed = await consumeWhatsAppLogin(
          session.sessionId,
          session.pollToken
        );
        if (!stillActive()) return;

        const phone10 = normalizePhone10(consumed.phone10);
        const matches = Array.isArray(consumed.customers)
          ? consumed.customers
          : [];
        if (!stillActive()) return;

        if (matches.length === 0) {
          setWaStatus('error');
          setWaError(
            pick(
              `आपका WhatsApp नंबर (${formatPhoneDisplay(
                phone10
              )}) किसी खाते से जुड़ा नहीं है। कृपया दुकानदार (${shopPhone}) से अपना नंबर दर्ज करवाएं।`,
              `Your WhatsApp number (${formatPhoneDisplay(
                phone10
              )}) is not linked to any account. Please contact the shopkeeper (${shopPhone}) to register your number.`
            )
          );
          return;
        }

        closeWhatsAppModal();
        if (matches.length > 1) {
          setPendingMatches({phone10, customers: matches});
          return;
        }

        await completeLogin(matches[0], matches, phone10);
      } catch (err) {
        if (!stillActive()) return;
        waConsumingRef.current = false;
        setWaStatus('error');
        setWaError(
          toSafeCustomerError(
            err,
            pick(
              'WhatsApp सत्यापन पूरा नहीं हो सका। कृपया पुनः प्रयास करें।',
              'Could not complete WhatsApp verification. Please try again.'
            )
          )
        );
      }
    },
    [closeWhatsAppModal, completeLogin, pick, shopPhone]
  );

  // Countdown timer for active WhatsApp verification session
  useEffect(() => {
    if (!waModalOpen || !waSession || waStatus !== 'pending') return;
    const updateRemaining = () => {
      const secs = Math.max(
        0,
        Math.ceil((waSession.expiresAt - Date.now()) / 1000)
      );
      setWaSecondsLeft(secs);
      if (secs <= 0) {
        setWaStatus('expired');
      }
    };
    updateRemaining();
    const timer = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(timer);
  }, [waModalOpen, waSession, waStatus]);

  // Poll server for Meta webhook verification & auto-login on verified phone10
  useEffect(() => {
    if (!waModalOpen || !waSession || waStatus !== 'pending') return;
    let stopPolling = false;

    const pollOnce = async () => {
      if (stopPolling || waConsumingRef.current) return;
      try {
        const res = await checkWhatsAppLoginStatus(
          waSession.sessionId,
          waSession.pollToken
        );
        if (stopPolling) return;
        if (res.status === 'expired') {
          setWaStatus('expired');
          return;
        }
        if (res.status === 'verified' && !waConsumingRef.current) {
          waConsumingRef.current = true;
          stopPolling = true;
          setWaStatus('verifying');
          void finalizeVerifiedWhatsAppSession(waSession);
        }
      } catch {
        // Ignore transient network blips while user switches back from WhatsApp
      }
    };

    const interval = window.setInterval(() => {
      void pollOnce();
    }, 2000);

    const handleReturnFocus = () => {
      if (document.visibilityState === 'visible') {
        void pollOnce();
      }
    };
    window.addEventListener('focus', handleReturnFocus);
    document.addEventListener('visibilitychange', handleReturnFocus);

    return () => {
      stopPolling = true;
      window.clearInterval(interval);
      window.removeEventListener('focus', handleReturnFocus);
      document.removeEventListener('visibilitychange', handleReturnFocus);
    };
  }, [waModalOpen, waSession, waStatus, finalizeVerifiedWhatsAppSession]);

  const formatCountdown = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen bg-brand-surface lg:grid lg:grid-cols-12">
      {/* Left / Top Brand Hero */}
      <div className="relative bg-brand text-white lg:col-span-6 xl:col-span-7 flex flex-col justify-between overflow-hidden">
        <div className="absolute inset-0">
          <img
            src={heroImage}
            alt={shopName}
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="w-full h-full object-cover opacity-40"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-brand via-brand/80 to-brand/60" />
        </div>

        <div className="relative z-10 p-6 sm:p-10 lg:p-14 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3.5">
            <img
              src={BRAND_EMBLEM_IMG}
              alt={pick('श्री बर्तन भंडार प्रतीक', 'Shree Bartan Bhandar Emblem')}
              className="w-13 h-13 rounded-full object-cover shadow-md shrink-0"
            />
            <div>
              <h1
                className="text-xl sm:text-2xl font-bold text-amber-400 tracking-tight"
                style={{fontFamily: 'var(--font-display)'}}
              >
                {shopName}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300">
                {pick(
                  'रांझी, जबलपुर · डिजिटल खाता बही एवं कैटलॉग',
                  'Ranjhi, Jabalpur · Digital Ledger & Utensils Catalog'
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label={pick('भाषा चुनें', 'Select Language')}
              className="flex items-center gap-0.5 p-1 rounded-xl bg-white/10 border border-white/15"
            >
              <button
                type="button"
                onClick={() => setLang('hi')}
                className={`px-2.5 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  lang === 'hi'
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                हिंदी
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2.5 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  lang === 'en'
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                EN
              </button>
            </div>
            <PWAInstallButton compact />
          </div>
        </div>

        <div className="relative z-10 px-6 pb-8 pt-4 sm:px-10 sm:pb-12 lg:p-14 lg:pt-0">
          <div className="max-w-xl">
            <h2
              className="text-2xl sm:text-4xl font-bold text-white leading-snug text-balance"
              style={{fontFamily: 'var(--font-display)'}}
            >
              {pick(
                'आपकी बही-खाता जानकारी और बर्तन कैटलॉग, अब हर समय आपके साथ',
                'Your Account Ledger & Utensils Catalog, Always With You'
              )}
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
              {pick(
                'अपना उधार व जमा हिसाब देखें, PDF स्टेटमेंट डाउनलोड करें और दुकान के नए बर्तनों का कैटलॉग व कीमतें देखें।',
                'Check your credit and deposit ledger, download PDF statements, and browse our in-store utensils catalog and prices.'
              )}
            </p>
            <div className="mt-6 pt-5 border-t border-white/15 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{shopAddress}</span>
              </span>
              <a
                href={`tel:${shopPhone.replace(/\s+/g, '')}`}
                className="inline-flex items-center gap-1.5 text-amber-300 hover:text-amber-200 font-medium"
              >
                <Phone className="w-4 h-4 shrink-0" />
                <span className="tabular-nums">{shopPhone}</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Right / Bottom Dedicated WhatsApp 1-Tap Login Card */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-center px-4 py-8 sm:px-8 lg:px-12">
        <div className="w-full max-w-md mx-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-bold text-slate-900">
                {pick('ग्राहक लॉगिन', 'Customer Login')}
              </h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>{pick('WhatsApp सुरक्षित', 'WhatsApp Verified')}</span>
              </span>
            </div>

            <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
              {pick(
                'केवल अपने पंजीकृत WhatsApp नंबर से 1-टैप में सुरक्षित लॉगिन करें। किसी PIN या पासवर्ड की आवश्यकता नहीं।',
                'Sign in securely in 1 tap using your registered WhatsApp number. No PIN or password required.'
              )}
            </p>

            {/* Simple 3-step visual guide */}
            <div className="mt-5 rounded-xl bg-amber-50/70 border border-amber-200/80 p-4 space-y-2.5 text-xs text-slate-700">
              <div className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-brand text-amber-300 text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <span>
                  {pick(
                    'नीचे "WhatsApp से 1-टैप लॉगिन करें" बटन पर टैप करें।',
                    'Tap the "1-Tap Login with WhatsApp" button below.'
                  )}
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-brand text-amber-300 text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <span>
                  {pick(
                    'WhatsApp में पहले से लिखा वेरिफिकेशन कोड Send करें।',
                    'Send the pre-filled verification code in WhatsApp.'
                  )}
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-brand text-amber-300 text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  3
                </span>
                <span>
                  {pick(
                    'वापस ऐप पर आएं — आपका खाता अपने-आप खुल जाएगा।',
                    'Return to this app — your ledger opens automatically.'
                  )}
                </span>
              </div>
            </div>

            {locationHint && (
              <div className="mt-4 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-medium text-amber-900 flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-amber-700 shrink-0" />
                <span>{locationHint}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleStartWhatsAppLogin()}
              disabled={loading || waStarting}
              className="mt-5 w-full min-h-[54px] rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white px-4 py-3 flex items-center justify-center gap-2.5 shadow-sm active:scale-[0.99] transition-all cursor-pointer"
            >
              {loading || waStarting ? (
                <Loader2 className="w-5 h-5 animate-spin shrink-0" />
              ) : (
                <MessageCircle className="w-5 h-5 shrink-0" />
              )}
              <span className="text-sm sm:text-base font-bold">
                {loading
                  ? pick('खाता खोला जा रहा है...', 'Opening your ledger...')
                  : pick(
                      'WhatsApp से 1-टैप लॉगिन करें',
                      '1-Tap Login with WhatsApp'
                    )}
              </span>
            </button>

            {onEnterGuestMode && (
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  onEnterGuestMode();
                }}
                disabled={loading || waStarting || demoLoading}
                className="mt-3 w-full min-h-[48px] rounded-xl bg-brand-surface hover:bg-amber-50 border border-amber-300/90 text-brand px-4 py-2.5 flex items-center justify-center gap-2 shadow-2xs active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60"
              >
                <ShoppingBag className="w-4 h-4 text-amber-700 shrink-0" />
                <span className="text-sm font-bold">
                  {pick(
                    'गेस्ट मोड — बर्तन कैटलॉग देखें',
                    'Continue as Guest — Browse Catalog'
                  )}
                </span>
              </button>
            )}

            {demoConfig.enabled && (
              <div className="mt-2.5">
                <button
                  type="button"
                  onClick={handleDemoLoginClick}
                  disabled={loading || waStarting || demoLoading}
                  className="w-full min-h-[44px] rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 px-4 py-2.5 flex items-center justify-center gap-2 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60"
                >
                  {demoLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-brand shrink-0" />
                  ) : (
                    <Eye className="w-4 h-4 text-brand shrink-0" />
                  )}
                  <span className="text-xs sm:text-sm font-semibold">
                    {demoLoading
                      ? pick('डेमो खाता खुल रहा है...', 'Opening demo ledger...')
                      : pick(
                          'डेमो खाता देखें (Demo Login)',
                          'Try Demo Account (No OTP)'
                        )}
                  </span>
                </button>
                {demoError && !demoPinModalOpen && (
                  <p
                    role="alert"
                    className="mt-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700"
                  >
                    {demoError}
                  </p>
                )}
              </div>
            )}

            <div className="mt-5 pt-4 border-t border-slate-100 flex items-start gap-2 text-[11px] text-slate-500 leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                {pick(
                  'यह लॉगिन केवल आपके फोन के असली WhatsApp नंबर से सत्यापित होता है, इसलिए कोई अन्य व्यक्ति आपका खाता नहीं खोल सकता।',
                  'This login verifies directly from your real WhatsApp number, so nobody else can access your account.'
                )}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Multiple Customer Accounts Picker Modal */}
      {pendingMatches && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900">
              {pick('अपना खाता चुनें', 'Select Your Account')}
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              {pick(
                `इस WhatsApp नंबर से ${pendingMatches.customers.length} खाते जुड़े हैं। आप लॉगिन के बाद ऊपर से कभी भी खाता बदल सकते हैं।`,
                `${pendingMatches.customers.length} accounts are linked to this WhatsApp number. You can switch anytime after login.`
              )}
            </p>
            <div className="mt-4 space-y-2.5 max-h-64 overflow-y-auto">
              {pendingMatches.customers.map((cust) => (
                <button
                  key={cust.id}
                  type="button"
                  onClick={() =>
                    void completeLogin(
                      cust,
                      pendingMatches.customers,
                      pendingMatches.phone10
                    )
                  }
                  className="w-full text-left rounded-xl border border-slate-200 hover:border-amber-500 hover:bg-amber-50/50 p-3.5 transition-colors cursor-pointer"
                >
                  <div className="font-semibold text-sm text-slate-900">
                    {cust.name}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {pick('बही नं.:', 'Book No.:')} {cust.book_number || '—'} ·{' '}
                    {pick('पेज नं.:', 'Page No.:')} {cust.page_number || '—'}
                  </div>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setPendingMatches(null)}
              className="mt-4 w-full min-h-[44px] rounded-xl bg-slate-100 text-sm font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
            >
              {pick('वापस जाएं', 'Back')}
            </button>
          </div>
        </div>
      )}

      {/* WhatsApp 1-Tap Login Verification Modal */}
      {waModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <MessageCircle className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {pick('WhatsApp से 1-टैप लॉगिन', '1-Tap WhatsApp Login')}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {pick(
                      'आपका असली नंबर अपने-आप सत्यापित होगा',
                      'Your real mobile number is verified automatically'
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeWhatsAppModal}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label={pick('बंद करें', 'Close')}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {waStarting ? (
              <div className="py-10 flex flex-col items-center justify-center text-center gap-3">
                <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
                <p className="text-xs font-medium text-slate-600">
                  {pick(
                    'सुरक्षित WhatsApp लॉगिन कोड तैयार किया जा रहा है...',
                    'Preparing secure WhatsApp login code...'
                  )}
                </p>
              </div>
            ) : waSetupInfo ? (
              <div className="mt-4 space-y-3.5">
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-950 leading-relaxed space-y-1.5">
                  <p className="font-bold text-amber-900">
                    {pick(
                      'लॉगिन सेवा अभी अस्थायी रूप से अनुपलब्ध है',
                      'Login service is temporarily unavailable'
                    )}
                  </p>
                  <p>
                    {pick(
                      `कृपया थोड़ी देर बाद पुनः प्रयास करें या सहायता के लिए ${shopName} (${shopPhone}) पर संपर्क करें।`,
                      `Please try again shortly or contact ${shopName} (${shopPhone}) for assistance.`
                    )}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeWhatsAppModal}
                  className="w-full min-h-[44px] rounded-xl bg-brand hover:bg-brand-hover text-white text-sm font-semibold cursor-pointer"
                >
                  {pick('बंद करें', 'Close')}
                </button>
              </div>
            ) : waStatus === 'verifying' ? (
              <div className="py-10 flex flex-col items-center justify-center text-center gap-3">
                <CheckCircle2 className="w-10 h-10 text-emerald-600" />
                <p className="text-sm font-bold text-slate-900">
                  {pick(
                    'WhatsApp नंबर सत्यापित हो गया!',
                    'WhatsApp number verified!'
                  )}
                </p>
                <p className="text-xs text-slate-600 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                  <span>
                    {pick('आपका खाता खोला जा रहा है...', 'Opening your ledger...')}
                  </span>
                </p>
              </div>
            ) : waStatus === 'expired' ? (
              <div className="mt-4 space-y-4 text-center">
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900">
                  {pick(
                    'इस लॉगिन कोड की समय-सीमा (5 मिनट) समाप्त हो गई है। कृपया नया कोड बनाएं।',
                    'This login code has expired (5 minutes). Please generate a fresh code.'
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void handleStartWhatsAppLogin()}
                  className="w-full min-h-[46px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>{pick('नया कोड बनाएं', 'Generate New Code')}</span>
                </button>
              </div>
            ) : waStatus === 'error' ? (
              <div className="mt-4 space-y-4">
                <div
                  role="alert"
                  className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs font-medium text-red-800 leading-relaxed"
                >
                  {waError}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handleStartWhatsAppLogin()}
                    className="min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{pick('पुनः प्रयास करें', 'Try Again')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={closeWhatsAppModal}
                    className="min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    {pick('बंद करें', 'Close')}
                  </button>
                </div>
              </div>
            ) : waSession ? (
              <div className="mt-4 space-y-4">
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 space-y-1.5 text-xs text-emerald-950">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-900">
                      {pick('1-टैप सत्यापन कोड', 'One-Time Verification Code')}
                    </span>
                    <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                      {formatCountdown(waSecondsLeft)}
                    </span>
                  </div>
                  <div className="rounded-lg bg-white border border-emerald-200/80 py-2.5 text-center font-mono text-lg font-bold tracking-widest text-brand-deep">
                    {waSession.code}
                  </div>
                  <p className="text-[11px] text-emerald-900/90 leading-relaxed pt-1">
                    {pick(
                      '1) नीचे "WhatsApp खोलें और संदेश भेजें" दबाएं। 2) WhatsApp में पहले से लिखा कोड Send करें और वापस ऐप पर आएं — खाता अपने-आप खुल जाएगा।',
                      '1) Tap "Open WhatsApp & Send" below. 2) Send the pre-filled code in WhatsApp and return here — your account opens automatically.'
                    )}
                  </p>
                </div>

                <a
                  href={waSession.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-all"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>
                    {pick(
                      'WhatsApp खोलें और संदेश भेजें',
                      'Open WhatsApp & Send'
                    )}
                  </span>
                  <ExternalLink className="w-4 h-4 shrink-0 opacity-85" />
                </a>

                <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2.5 text-xs text-slate-600">
                  <div className="flex items-center gap-2 min-w-0">
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-600 shrink-0" />
                    <span className="truncate">
                      {pick(
                        'WhatsApp संदेश की प्रतीक्षा हो रही है...',
                        'Waiting for your WhatsApp message...'
                      )}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      window.dispatchEvent(new Event('focus'));
                    }}
                    className="shrink-0 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-emerald-50 hover:border-emerald-300 text-[11px] font-semibold text-emerald-700 cursor-pointer"
                  >
                    {pick('जांचें', 'Check Now')}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Optional Demo PIN Modal (only shown if DEMO_REVIEW_PIN is configured on server) */}
      {demoPinModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900">
                {pick('डेमो खाता पिन दर्ज करें', 'Enter Demo Review PIN')}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setDemoPinModalOpen(false);
                  setDemoError('');
                }}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label={pick('बंद करें', 'Close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="password"
              inputMode="numeric"
              value={demoPinInput}
              onChange={(e) => setDemoPinInput(e.target.value)}
              placeholder={pick('डेमो पिन', 'Demo PIN')}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand"
            />
            {demoError && (
              <p
                role="alert"
                className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700"
              >
                {demoError}
              </p>
            )}
            <button
              type="button"
              disabled={demoLoading || !demoPinInput.trim()}
              onClick={() => void executeDemoLogin(demoPinInput.trim())}
              className="w-full min-h-[44px] rounded-xl bg-brand hover:bg-brand-hover disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              {demoLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{pick('डेमो खाता खोलें', 'Open Demo Account')}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
