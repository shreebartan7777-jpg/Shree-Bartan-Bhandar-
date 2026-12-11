import React, {useEffect, useState} from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Globe,
  Info,
  LogIn,
  MapPin,
  MessageCircle,
  Phone,
  Store,
  X,
} from 'lucide-react';
import {useLanguage} from '../context/LanguageContext';
import {hapticTap} from '../lib/haptics';
import type {ShopProfile} from '../types/database';

interface GuestMenuModalProps {
  open: boolean;
  onClose: () => void;
  shopProfile: ShopProfile | null;
  onOpenShopContact: () => void;
  onOpenAbout: () => void;
  onGoToLogin: () => void;
}

export const GuestMenuModal: React.FC<GuestMenuModalProps> = ({
  open,
  onClose,
  shopProfile,
  onOpenShopContact,
  onOpenAbout,
  onGoToLogin,
}) => {
  const {lang, setLang, pick} = useLanguage();
  const [view, setView] = useState<'menu' | 'contactLogin'>('menu');

  useEffect(() => {
    if (open) {
      setView('menu');
    }
  }, [open]);

  if (!open) return null;

  const shopName =
    shopProfile?.shop_name || pick('श्री बर्तन भंडार', 'Shree Bartan Bhandar');
  const shopPhone = shopProfile?.phone || '+91 78799 97777';
  const shopAddress =
    shopProfile?.address ||
    pick(
      'बड़ा पत्थर, रांझी, जेडीए मार्केट के पास, जबलपुर (म.प्र.)',
      'Bada Patthar, Ranjhi, Near JDA Market, Jabalpur (M.P.)'
    );

  const cleanDigits = shopPhone.replace(/\D/g, '');
  const waDigits =
    cleanDigits.length === 10
      ? `91${cleanDigits}`
      : cleanDigits || '917879997777';

  const waLoginMsg = pick(
    `नमस्ते ${shopName}, मैं ऐप के गेस्ट मोड से संपर्क कर रहा/रही हूँ। मुझे अपनी डिजिटल खाता बही देखने के लिए लॉगिन करवाना है — कृपया मेरा मोबाइल नंबर खाते से जोड़ दें।`,
    `Hello ${shopName}, I am contacting from Guest Mode in the app. I would like to access my digital ledger — please link my mobile number to my account.`
  );
  const waHref = `https://wa.me/${waDigits}?text=${encodeURIComponent(
    waLoginMsg
  )}`;
  const telHref = `tel:${shopPhone.replace(/\s+/g, '')}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={pick('गेस्ट मेनू', 'Guest Menu')}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col animate-sbb-view-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="bg-brand px-5 py-4 flex items-center justify-between gap-3 border-b border-brand-border shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {view === 'contactLogin' && (
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setView('menu');
                }}
                className="min-h-[38px] min-w-[38px] -ml-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer shrink-0"
                aria-label={pick('वापस मेनू पर जाएं', 'Back to menu')}
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <div
                className="text-lg font-extrabold text-amber-400 leading-[1.35] truncate"
                style={{fontFamily: 'var(--font-display)'}}
              >
                {view === 'contactLogin'
                  ? pick('लॉगिन के लिए संपर्क करें', 'Contact Shopkeeper to Login')
                  : shopName}
              </div>
              <div className="text-[11px] font-medium text-amber-100/90 truncate">
                {view === 'contactLogin'
                  ? shopName
                  : pick('गेस्ट मोड · बर्तन कैटलॉग', 'Guest Mode · Utensils Catalog')}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              hapticTap();
              onClose();
            }}
            className="min-h-[38px] min-w-[38px] rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer shrink-0"
            aria-label={pick('बंद करें', 'Close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {view === 'menu' ? (
            <>
              {/* Primary Login Option -> Opens Login & Demo Account Screen */}
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  onGoToLogin();
                }}
                className="w-full rounded-2xl bg-gradient-to-br from-brand to-brand-deep hover:brightness-110 active:scale-[0.99] transition-all text-left p-4 shadow-sm border border-amber-400/30 flex items-center gap-3.5 cursor-pointer"
              >
                <div className="w-11 h-11 rounded-xl bg-amber-400/20 border border-amber-300/40 text-amber-300 flex items-center justify-center shrink-0">
                  <LogIn className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm sm:text-base font-bold text-white leading-snug">
                    {pick(
                      'ग्राहक लॉगिन / डेमो खाता',
                      'Customer Login / Demo Account'
                    )}
                  </div>
                  <div className="mt-0.5 text-xs text-amber-100/90 leading-snug">
                    {pick(
                      'WhatsApp लॉगिन करें या 1-टैप डेमो खाता बही देखें',
                      'Sign in via WhatsApp or preview 1-tap Demo Ledger'
                    )}
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-amber-300 shrink-0" />
              </button>

              {/* Link new account via Shopkeeper */}
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setView('contactLogin');
                }}
                className="w-full rounded-xl bg-amber-50/80 hover:bg-amber-50 border border-amber-200/80 px-3.5 py-2.5 text-left flex items-center justify-between gap-2.5 cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Store className="w-4 h-4 text-brand shrink-0" />
                  <span className="text-xs font-semibold text-slate-800 truncate">
                    {pick(
                      'नया खाता जुड़वाने के लिए दुकानदार से संपर्क करें',
                      'New customer? Contact shopkeeper to link account'
                    )}
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              {/* Language Switcher */}
              <div className="rounded-2xl bg-brand-surface border border-amber-200/70 p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-white border border-amber-200 text-brand flex items-center justify-center shrink-0">
                    <Globe className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900">
                      {pick('भाषा चुनें', 'App Language')}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {lang === 'hi' ? 'हिंदी' : 'English'}
                    </div>
                  </div>
                </div>
                <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      hapticTap();
                      setLang('hi');
                    }}
                    className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      lang === 'hi'
                        ? 'bg-brand text-amber-300 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    हिंदी
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      hapticTap();
                      setLang('en');
                    }}
                    className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      lang === 'en'
                        ? 'bg-brand text-amber-300 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    EN
                  </button>
                </div>
              </div>

              {/* Shop Links */}
              <div className="rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden bg-white">
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    onOpenShopContact();
                  }}
                  className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 active:bg-slate-100 transition-colors text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <MapPin className="w-4 h-4 text-brand shrink-0" />
                    <span className="text-sm font-semibold text-slate-800 truncate">
                      {pick('दुकान का पता व संपर्क', 'Shop Address & Contact')}
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    onOpenAbout();
                  }}
                  className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 active:bg-slate-100 transition-colors text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Info className="w-4 h-4 text-brand shrink-0" />
                    <span className="text-sm font-semibold text-slate-800 truncate">
                      {pick('ऐप के बारे में', 'About App')}
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              </div>
            </>
          ) : (
            /* Contact Shopkeeper for Login View */
            <div className="space-y-4 animate-sbb-view-enter">
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-brand text-amber-300 flex items-center justify-center shrink-0">
                  <Store className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900">
                    {pick(
                      'खाता लॉगिन के लिए दुकानदार से संपर्क करें',
                      'Contact the Shopkeeper to Login'
                    )}
                  </h3>
                  <p className="mt-1 text-xs text-slate-700 leading-relaxed">
                    {pick(
                      'डिजिटल खाता बही केवल दुकान के पंजीकृत ग्राहकों के लिए है। अपना मोबाइल नंबर खाते से जुड़वाने या नया खाता खुलवाने के लिए नीचे कॉल या WhatsApp करें।',
                      'Digital ledger access is for registered shop customers. Call or message on WhatsApp below to link your mobile number or open an account.'
                    )}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-start gap-2 text-xs text-slate-600">
                <MapPin className="w-3.5 h-3.5 text-brand shrink-0 mt-0.5" />
                <span className="leading-snug">{shopAddress}</span>
              </div>

              <div className="space-y-2.5">
                <a
                  href={telHref}
                  onClick={() => hapticTap()}
                  className="w-full min-h-[48px] rounded-xl bg-brand hover:bg-brand-hover active:scale-[0.99] transition-all text-amber-300 px-4 py-3 text-sm font-bold flex items-center justify-center gap-2 shadow-sm"
                >
                  <Phone className="w-4 h-4 shrink-0" />
                  <span>
                    {pick('दुकानदार को कॉल करें', 'Call Shopkeeper')} ({shopPhone})
                  </span>
                </a>

                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => hapticTap()}
                  className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] transition-all text-white px-4 py-3 text-sm font-bold flex items-center justify-center gap-2 shadow-sm"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>
                    {pick('WhatsApp पर संपर्क करें', 'Contact on WhatsApp')}
                  </span>
                </a>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    onGoToLogin();
                  }}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-[0.99] transition-all px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogIn className="w-4 h-4 text-brand shrink-0" />
                  <span>
                    {pick(
                      'नंबर पहले से जुड़ा है? WhatsApp लॉगिन पर जाएं',
                      'Number already linked? Go to WhatsApp Login'
                    )}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
