import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Fingerprint,
  Loader2,
  Lock,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import {useLanguage} from '../context/LanguageContext';
import {verifyBiometricUnlock} from '../lib/biometricLock';

interface BiometricLockScreenProps {
  shopName: string;
  customerName: string;
  phone10: string;
  mode?: 'app-lock' | 'ledger-unlock';
  onUnlocked: () => void;
  onCancel?: () => void;
  onFallbackLogout: () => void;
}

const BRAND_EMBLEM_IMG = '/sbb-icon-192.png';

export const BiometricLockScreen: React.FC<BiometricLockScreenProps> = ({
  shopName,
  customerName,
  phone10,
  mode = 'app-lock',
  onUnlocked,
  onCancel,
  onFallbackLogout,
}) => {
  const {lang, pick} = useLanguage();
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const autoTriedRef = useRef(false);
  const inFlightRef = useRef(false);
  const isLedgerMode = mode === 'ledger-unlock';

  const handleUnlock = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setVerifying(true);
    setErrorMsg('');

    try {
      const result = await verifyBiometricUnlock(phone10, lang);
      if (result.ok) {
        onUnlocked();
        return;
      }
      setErrorMsg(
        result.error ||
          pick(
            'फ़िंगरप्रिंट सत्यापित नहीं हुआ। कृपया पुनः प्रयास करें।',
            'Fingerprint verification failed. Please try again.'
          )
      );
    } finally {
      inFlightRef.current = false;
      setVerifying(false);
    }
  }, [lang, onUnlocked, phone10, pick]);

  // Automatically trigger the OS fingerprint prompt once when lock screen opens
  useEffect(() => {
    if (autoTriedRef.current) return;
    autoTriedRef.current = true;
    const timer = window.setTimeout(() => {
      void handleUnlock();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [handleUnlock]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        isLedgerMode
          ? pick('बही खाता फ़िंगरप्रिंट सत्यापन', 'Ledger Fingerprint Verification')
          : pick('फ़िंगरप्रिंट लॉक', 'Fingerprint Lock')
      }
      className="fixed inset-0 z-[90] bg-gradient-to-b from-brand via-brand-deep to-slate-950 text-white flex flex-col items-center justify-between px-6 py-10 select-none"
    >
      {/* Top Brand Header */}
      <div className="flex flex-col items-center text-center pt-4">
        <div className="relative">
          <img
            src={BRAND_EMBLEM_IMG}
            alt={shopName}
            className="w-16 h-16 rounded-full object-cover shadow-lg border-2 border-amber-400/60"
          />
          <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-amber-500 text-brand-deep flex items-center justify-center shadow-md border-2 border-brand-deep">
            <Lock className="w-3.5 h-3.5" />
          </span>
        </div>
        <h1
          className="mt-3 text-xl font-extrabold text-amber-300 tracking-tight"
          style={{fontFamily: 'var(--font-display)'}}
        >
          {shopName}
        </h1>
        <p className="mt-1 text-xs text-amber-100/80 flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>
            {isLedgerMode
              ? pick(
                  'बही खाता फ़िंगरप्रिंट से सुरक्षित है',
                  'Ledger Protected by Fingerprint'
                )
              : pick('फ़िंगरप्रिंट लॉक सक्रिय है', 'Fingerprint Lock Active')}
          </span>
        </p>
      </div>

      {/* Center Unlock Card */}
      <div className="w-full max-w-sm rounded-3xl bg-white/10 border border-white/15 backdrop-blur-md p-6 text-center shadow-2xl">
        <div className="text-xs font-medium text-amber-200/90">
          {isLedgerMode
            ? pick('निजी बही खाता', 'Private Ledger')
            : pick('खाता धारक', 'Account Holder')}
        </div>
        <div className="mt-0.5 text-lg font-bold text-white truncate">
          {isLedgerMode
            ? pick('बही खाता अनलॉक करें', 'Unlock Ledger')
            : customerName}
        </div>

        <button
          type="button"
          onClick={() => void handleUnlock()}
          disabled={verifying}
          className="mt-6 mx-auto w-24 h-24 rounded-full bg-amber-500/20 hover:bg-amber-500/30 active:scale-95 border-2 border-amber-400/80 flex items-center justify-center transition-all shadow-lg cursor-pointer disabled:opacity-70"
          aria-label={pick('फ़िंगरप्रिंट से अनलॉक करें', 'Unlock with Fingerprint')}
        >
          {verifying ? (
            <Loader2 className="w-11 h-11 text-amber-300 animate-spin" />
          ) : (
            <Fingerprint className="w-12 h-12 text-amber-300" />
          )}
        </button>

        <p className="mt-4 text-sm font-semibold text-white">
          {verifying
            ? pick('फ़िंगरप्रिंट की प्रतीक्षा हो रही है...', 'Waiting for fingerprint...')
            : isLedgerMode
            ? pick(
                'बही खाता खोलने के लिए फ़िंगरप्रिंट लगाएं',
                'Touch fingerprint sensor to open Ledger'
              )
            : pick(
                'खाता खोलने के लिए फ़िंगरप्रिंट लगाएं',
                'Touch fingerprint sensor to unlock'
              )}
        </p>

        {errorMsg && (
          <div
            role="alert"
            className="mt-3 rounded-xl bg-red-950/70 border border-red-400/40 px-3 py-2 text-xs text-red-100 leading-relaxed"
          >
            {errorMsg}
          </div>
        )}

        <button
          type="button"
          onClick={() => void handleUnlock()}
          disabled={verifying}
          className="mt-5 w-full min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 text-brand-deep font-bold text-sm flex items-center justify-center gap-2 shadow-md active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60"
        >
          {verifying ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Fingerprint className="w-5 h-5" />
          )}
          <span>
            {verifying
              ? pick('सत्यापन जारी है...', 'Verifying...')
              : isLedgerMode
              ? pick('फ़िंगरप्रिंट से बही खाता खोलें', 'Open Ledger with Fingerprint')
              : pick('फ़िंगरप्रिंट से खोलें', 'Unlock with Fingerprint')}
          </span>
        </button>

        {isLedgerMode && onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="mt-2.5 w-full min-h-[42px] rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-amber-100 font-semibold text-xs flex items-center justify-center transition-colors cursor-pointer"
          >
            {pick('कैटलॉग पर लौटें', 'Back to Catalog')}
          </button>
        )}
      </div>

      {/* Bottom Recovery Option */}
      <div className="text-center pb-2">
        <button
          type="button"
          onClick={onFallbackLogout}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium text-amber-100/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>
            {pick(
              'फ़िंगरप्रिंट काम नहीं कर रहा? WhatsApp से दोबारा लॉग-इन करें',
              'Fingerprint not working? Sign in again via WhatsApp'
            )}
          </span>
        </button>
      </div>
    </div>
  );
};
