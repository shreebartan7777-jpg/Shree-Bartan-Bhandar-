import React, {useEffect, useState} from 'react';
import {
  Bell,
  BellRing,
  BookText,
  Check,
  Eye,
  EyeOff,
  Fingerprint,
  Info,
  Languages,
  Loader2,
  Lock,
  LogOut,
  Users,
  X,
} from 'lucide-react';
import {APP_VERSION_DISPLAY} from './AboutModal';
import {useLanguage} from '../context/LanguageContext';
import {isNativeApp} from '../lib/apiClient';
import {
  checkBiometricAvailability,
  disableBiometricLock,
  disableLedgerHidden,
  enableBiometricLock,
  enableLedgerHidden,
} from '../lib/biometricLock';
import type {PushRegistrationStatus} from '../lib/webPush';
import {formatPhoneDisplay} from '../lib/utils';
import type {Customer} from '../types/database';
import {PWAInstallButton} from './PWAInstallButton';

interface AccountModalProps {
  open: boolean;
  onClose: () => void;
  activeCustomer: Customer;
  activePhone10: string;
  samePhoneAccounts: Customer[];
  notifSupported: boolean;
  notifPermission: NotificationPermission;
  pushStatus: PushRegistrationStatus;
  isCatalogEnabled: boolean;
  biometricEnabled: boolean;
  onBiometricEnabledChange: (enabled: boolean) => void;
  ledgerHidden: boolean;
  ledgerConcealed: boolean;
  onLedgerHiddenChange: (hidden: boolean) => void;
  onOpenHiddenLedger: () => void;
  onLockNow: () => void;
  onRequestNotifPermission: () => Promise<boolean>;
  onSyncPush: () => Promise<void>;
  onSwitchSamePhoneCustomer: (customer: Customer) => void;
  onOpenAbout?: () => void;
  onLogout: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  open,
  onClose,
  activeCustomer,
  activePhone10,
  samePhoneAccounts,
  notifSupported,
  notifPermission,
  pushStatus,
  isCatalogEnabled,
  biometricEnabled,
  onBiometricEnabledChange,
  ledgerHidden,
  ledgerConcealed,
  onLedgerHiddenChange,
  onOpenHiddenLedger,
  onLockNow,
  onRequestNotifPermission,
  onSyncPush,
  onSwitchSamePhoneCustomer,
  onOpenAbout,
  onLogout,
}) => {
  const {lang, setLang, pick} = useLanguage();
  const [biometricSupported, setBiometricSupported] = useState<boolean | null>(
    null
  );
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [biometricMsg, setBiometricMsg] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [hideLedgerBusy, setHideLedgerBusy] = useState(false);
  const [hideLedgerMsg, setHideLedgerMsg] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setBiometricMsg(null);
    setHideLedgerMsg(null);
    void checkBiometricAvailability().then((available) => {
      if (active) setBiometricSupported(available);
    });
    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  const handleToggleBiometric = async () => {
    if (biometricBusy || hideLedgerBusy) return;
    setBiometricBusy(true);
    setBiometricMsg(null);

    try {
      if (!biometricEnabled) {
        const res = await enableBiometricLock(
          activePhone10,
          activeCustomer.name,
          lang
        );
        if (res.ok) {
          onBiometricEnabledChange(true);
          setBiometricMsg({
            type: 'ok',
            text: pick(
              'फ़िंगरप्रिंट लॉक चालू हो गया है! अब ऐप खोलने पर आपका असली फ़िंगरप्रिंट मांगा जाएगा।',
              'Fingerprint Lock is now ON! Your real fingerprint will be required to open the app.'
            ),
          });
        } else {
          setBiometricMsg({
            type: 'err',
            text:
              res.error ||
              pick(
                'फ़िंगरप्रिंट लॉक चालू नहीं हो सका।',
                'Could not enable Fingerprint Lock.'
              ),
          });
        }
      } else {
        const res = await disableBiometricLock(activePhone10, lang);
        if (res.ok) {
          onBiometricEnabledChange(false);
          setBiometricMsg({
            type: 'ok',
            text: pick(
              'फ़िंगरप्रिंट लॉक सफलतापूर्वक बंद कर दिया गया है।',
              'Fingerprint Lock has been turned OFF.'
            ),
          });
        } else {
          setBiometricMsg({
            type: 'err',
            text:
              res.error ||
              pick(
                'लॉक बंद करने के लिए पहले फ़िंगरप्रिंट सत्यापित करें।',
                'Please verify your fingerprint to turn off the lock.'
              ),
          });
        }
      }
    } finally {
      setBiometricBusy(false);
    }
  };

  const handleToggleHideLedger = async () => {
    if (hideLedgerBusy || biometricBusy) return;
    setHideLedgerBusy(true);
    setHideLedgerMsg(null);

    try {
      if (!ledgerHidden) {
        const res = await enableLedgerHidden(
          activePhone10,
          activeCustomer.name,
          lang
        );
        if (res.ok) {
          onLedgerHiddenChange(true);
          setHideLedgerMsg({
            type: 'ok',
            text: pick(
              'खाता बही छुपा दिया गया है! अब ऐप खोलते ही सिर्फ कैटलॉग दिखेगा और बही खाता मेनू से फ़िंगरप्रिंट लगाकर ही खुलेगा।',
              'Ledger is now hidden! The app will open directly to the Catalog, and Ledger will only open from the menu with your fingerprint.'
            ),
          });
        } else {
          setHideLedgerMsg({
            type: 'err',
            text:
              res.error ||
              pick(
                'खाता बही हाइड मोड चालू नहीं हो सका।',
                'Could not enable Hide Ledger mode.'
              ),
          });
        }
      } else {
        const res = await disableLedgerHidden(activePhone10, lang);
        if (res.ok) {
          onLedgerHiddenChange(false);
          setHideLedgerMsg({
            type: 'ok',
            text: pick(
              'खाता बही अब फिर से होम स्क्रीन पर सामान्य रूप से दिखाई देगा।',
              'Ledger is now visible normally on the home screen again.'
            ),
          });
        } else {
          setHideLedgerMsg({
            type: 'err',
            text:
              res.error ||
              pick(
                'खाता बही दोबारा दिखाने के लिए पहले फ़िंगरप्रिंट सत्यापित करें।',
                'Please verify your fingerprint to show the Ledger again.'
              ),
          });
        }
      }
    } finally {
      setHideLedgerBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {ledgerConcealed
                ? pick('मेनू व सेटिंग्स', 'Menu & Settings')
                : pick('खाता व सेटिंग्स', 'Account & Settings')}
            </h3>
            <p className="text-xs text-slate-500">
              {ledgerConcealed
                ? pick('बर्तन कैटलॉग मोड सक्रिय', 'Utensils Catalog Mode Active')
                : `${activeCustomer.name} · ${formatPhoneDisplay(activePhone10)}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
            aria-label={pick('बंद करें', 'Close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          {/* Quick Fingerprint Access to Hidden Ledger */}
          {ledgerConcealed && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenHiddenLedger();
              }}
              className="w-full rounded-2xl bg-brand hover:bg-brand-hover text-white p-4 flex items-center justify-between gap-3 shadow-md transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0 text-left">
                <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/40 text-amber-300 flex items-center justify-center shrink-0">
                  <BookText className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-amber-300">
                    {pick('बही खाता खोलें', 'Open Ledger')}
                  </div>
                  <div className="text-[11px] text-slate-200 leading-snug">
                    {pick(
                      'लेन-देन का हिसाब देखने के लिए फ़िंगरप्रिंट लगाएं',
                      'Verify fingerprint to view your ledger & balance'
                    )}
                  </div>
                </div>
              </div>
              <div className="w-9 h-9 rounded-xl bg-white/10 text-amber-300 flex items-center justify-center shrink-0">
                <Fingerprint className="w-5 h-5" />
              </div>
            </button>
          )}

          {/* Language Switcher (Hindi / English) */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Languages className="w-4 h-4 text-amber-600 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900">
                  {pick('भाषा चुनें', 'App Language')}
                </div>
                <div className="text-[11px] text-slate-500">
                  {pick('हिंदी / English', 'Hindi / English')}
                </div>
              </div>
            </div>
            <div
              role="group"
              aria-label={pick('भाषा चुनें', 'Select Language')}
              className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/80 shrink-0"
            >
              <button
                type="button"
                onClick={() => setLang('hi')}
                className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  lang === 'hi'
                    ? 'bg-brand text-amber-300 shadow-sm'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                हिंदी
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  lang === 'en'
                    ? 'bg-brand text-amber-300 shadow-sm'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                English
              </button>
            </div>
          </div>

          {/* Hide Ledger / Catalog-Only Privacy Mode */}
          {isCatalogEnabled && (
            <div className="rounded-xl border border-brand/20 bg-brand-surface/70 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      ledgerHidden
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-brand/10 text-brand'
                    }`}
                  >
                    {hideLedgerBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : ledgerHidden ? (
                      <EyeOff className="w-5 h-5" />
                    ) : (
                      <Eye className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900">
                      {pick('खाता बही छुपाएं', 'Hide Ledger')}
                    </div>
                    <div className="text-[11px] text-slate-600 leading-snug">
                      {ledgerHidden
                        ? pick(
                            'सक्रिय — सामने सिर्फ कैटलॉग दिखेगा, बही खाता मेनू से फ़िंगरप्रिंट लगाकर खुलेगा',
                            'Active — only Catalog is shown up front; Ledger opens via Fingerprint from Menu'
                          )
                        : pick(
                            'चालू करने पर सामने सिर्फ बर्तन कैटलॉग दिखेगा और बही खाता फ़िंगरप्रिंट से छुपा रहेगा',
                            'Show only Utensils Catalog up front and keep Ledger hidden behind Fingerprint'
                          )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={ledgerHidden}
                  aria-label={pick(
                    'खाता बही छुपाएं या दिखाएं',
                    'Toggle Hide Ledger'
                  )}
                  disabled={
                    hideLedgerBusy ||
                    biometricBusy ||
                    biometricSupported === false
                  }
                  onClick={() => void handleToggleHideLedger()}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    ledgerHidden ? 'bg-emerald-600' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                      ledgerHidden ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {hideLedgerMsg && (
                <p
                  className={`text-xs font-medium leading-relaxed ${
                    hideLedgerMsg.type === 'ok'
                      ? 'text-emerald-700'
                      : 'text-red-700'
                  }`}
                >
                  {hideLedgerMsg.text}
                </p>
              )}
            </div>
          )}

          {/* Real Hardware Fingerprint / Biometric App Lock */}
          <div className="rounded-xl border border-amber-200/90 bg-amber-50/50 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    biometricEnabled
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-brand/10 text-brand'
                  }`}
                >
                  {biometricBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Fingerprint className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900">
                    {pick('फ़िंगरप्रिंट ऐप लॉक', 'App Fingerprint Lock')}
                  </div>
                  <div className="text-[11px] text-slate-600 leading-snug">
                    {biometricEnabled
                      ? pick(
                          'सक्रिय — पूरा ऐप खोलने पर फ़िंगरप्रिंट मांगा जाएगा',
                          'Active — fingerprint required whenever opening the app'
                        )
                      : pick(
                          'पूरा ऐप सुरक्षित रखने के लिए फ़िंगरप्रिंट लॉक चालू करें',
                          'Turn on Fingerprint Lock to protect the entire app'
                        )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={biometricEnabled}
                aria-label={pick(
                  'फ़िंगरप्रिंट लॉक चालू या बंद करें',
                  'Toggle Fingerprint Lock'
                )}
                disabled={
                  biometricBusy ||
                  hideLedgerBusy ||
                  biometricSupported === false
                }
                onClick={() => void handleToggleBiometric()}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  biometricEnabled ? 'bg-emerald-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                    biometricEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {biometricSupported === false && (
              <p className="text-[11px] text-amber-900/90 leading-relaxed">
                {isNativeApp()
                  ? pick(
                      'इस फोन में फ़िंगरप्रिंट या स्क्रीन लॉक सेट नहीं है — कृपया फोन की Settings में फ़िंगरप्रिंट चालू करें।',
                      'Fingerprint or screen lock is not set up on this phone — please enable it in phone Settings.'
                    )
                  : pick(
                      'इस डिवाइस/ब्राउज़र पर फ़िंगरप्रिंट सेंसर उपलब्ध नहीं है (कृपया फोन सेटिंग्स में फ़िंगरप्रिंट चालू करें और Chrome या इंस्टॉल ऐप में खोलें)।',
                      'Fingerprint sensor is not available on this device/browser (enable fingerprint in phone settings and open in Chrome or installed app).'
                    )}
              </p>
            )}

            {biometricMsg && (
              <p
                className={`text-xs font-medium leading-relaxed ${
                  biometricMsg.type === 'ok'
                    ? 'text-emerald-700'
                    : 'text-red-700'
                }`}
              >
                {biometricMsg.text}
              </p>
            )}

            {biometricEnabled && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLockNow();
                }}
                className="w-full min-h-[38px] rounded-lg bg-white border border-amber-300 hover:bg-amber-50 text-brand-deep text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{pick('अभी लॉक करें', 'Lock App Now')}</span>
              </button>
            )}
          </div>

          {/* Same-Phone Family/Firm Accounts (Hidden while Ledger is concealed) */}
          {!ledgerConcealed && samePhoneAccounts.length > 1 && (
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-2">
                <Users className="w-4 h-4 text-amber-600" />
                <span>
                  {pick(
                    'इस नंबर से जुड़े खाते (तुरंत बदलें)',
                    'Linked Accounts on This Number'
                  )}
                </span>
              </div>
              <div className="space-y-2">
                {samePhoneAccounts.map((cust) => {
                  const isActive = cust.id === activeCustomer.id;
                  return (
                    <button
                      key={cust.id}
                      type="button"
                      onClick={() => {
                        if (!isActive) {
                          onSwitchSamePhoneCustomer(cust);
                        }
                      }}
                      className={`w-full text-left rounded-xl border p-3 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        isActive
                          ? 'border-amber-500 bg-amber-50/70'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {cust.name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {pick('बही', 'Book')} {cust.book_number || '—'} ·{' '}
                          {pick('पेज', 'Page')} {cust.page_number || '—'}
                        </div>
                      </div>
                      {isActive && (
                        <Check className="w-4 h-4 text-amber-700 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Notifications & PWA Install */}
          <div className="border-t border-slate-100 pt-4 space-y-2.5">
            {notifSupported && (
              <button
                type="button"
                onClick={() => {
                  if (notifPermission === 'granted' && pushStatus !== 'subscribed') {
                    void onSyncPush();
                  } else {
                    void onRequestNotifPermission();
                  }
                }}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2.5 flex items-center justify-between text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  {notifPermission === 'granted' ? (
                    <BellRing className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <Bell className="w-4 h-4 text-amber-600" />
                  )}
                  <span>
                    {pick('नोटिफिकेशन अनुमति', 'Notification Permission')}
                  </span>
                </span>
                <span
                  className={`text-xs font-semibold ${
                    notifPermission === 'granted' && pushStatus === 'subscribed'
                      ? 'text-emerald-700'
                      : notifPermission === 'granted'
                      ? 'text-amber-700'
                      : notifPermission === 'denied'
                      ? 'text-red-600'
                      : 'text-amber-700'
                  }`}
                >
                  {notifPermission === 'granted' && pushStatus === 'subscribed'
                    ? pick('सक्रिय', 'Active')
                    : notifPermission === 'granted'
                    ? pick('सिंक करें', 'Sync Push')
                    : notifPermission === 'denied'
                    ? pick('अवरुद्ध', 'Blocked')
                    : pick('चालू करें', 'Enable')}
                </span>
              </button>
            )}

            <PWAInstallButton className="w-full" />

            {onOpenAbout && (
              <button
                type="button"
                onClick={onOpenAbout}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Info className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>{pick('ऐप के बारे में', 'About App')}</span>
                </span>
                <span className="text-[11px] font-mono font-semibold text-slate-500 tabular-nums">
                  {APP_VERSION_DISPLAY}
                </span>
              </button>
            )}
          </div>
        </div>

        {!ledgerConcealed && (
          <div className="p-4 border-t border-slate-100 bg-slate-50">
            <button
              type="button"
              onClick={() => {
                onLogout();
              }}
              className="w-full min-h-[44px] rounded-xl border border-red-200 bg-white hover:bg-red-50 text-red-700 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>{pick('लॉगआउट करें', 'Logout')}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
