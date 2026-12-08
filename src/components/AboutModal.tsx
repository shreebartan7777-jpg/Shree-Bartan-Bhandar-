import React from 'react';
import {
  ArrowUpCircle,
  ExternalLink,
  Headphones,
  Info,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Smartphone,
  Store,
  X,
} from 'lucide-react';
import {useLanguage} from '../context/LanguageContext';
import type {AppStoreUpdateInfo} from '../lib/appUpdate';
import type {ShopProfile} from '../types/database';

export const APP_SUPPORT_EMAIL = 'shreebartan7777@gmail.com';
export const APP_VERSION_DISPLAY =
  typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'v1.0.0';
export const APP_BUILD_DATE_DISPLAY =
  typeof __APP_BUILD_DATE__ !== 'undefined' ? __APP_BUILD_DATE__ : '';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
  shopProfile: ShopProfile | null;
  nativeUpdate?: AppStoreUpdateInfo | null;
}

export const AboutModal: React.FC<AboutModalProps> = ({
  open,
  onClose,
  shopProfile,
  nativeUpdate = null,
}) => {
  const {lang, pick} = useLanguage();

  if (!open) return null;

  const shopName =
    shopProfile?.shop_name?.trim() ||
    pick('श्री बर्तन भंडार', 'Shree Bartan Bhandar');
  const shopAddress =
    shopProfile?.address?.trim() ||
    pick(
      'बड़ा पत्थर, रांझी, JDA मार्केट के पास, जबलपुर (म.प्र.)',
      'Bada Patthar, Ranjhi, Near JDA Market, Jabalpur (M.P.)'
    );
  const shopPhone = shopProfile?.phone?.trim() || '+91 78799 97777';
  const cleanDigits = shopPhone.replace(/\D/g, '');
  const whatsappNumber =
    cleanDigits.length === 10
      ? `91${cleanDigits}`
      : cleanDigits || '917879997777';
  const telHref = `tel:${shopPhone.replace(/\s+/g, '')}`;
  const whatsappText =
    lang === 'en'
      ? `Hello ${shopName}, I would like more details.`
      : `नमस्ते ${shopName}, मुझे अधिक जानकारी चाहिए।`;
  const whatsappHref = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
    whatsappText
  )}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={pick('ऐप के बारे में', 'About App')}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl max-h-[90vh] flex flex-col overflow-hidden pb-safe"
      >
        {/* Brand Header */}
        <div className="bg-brand px-5 py-4 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0">
              <Info className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-bold text-amber-300 leading-snug">
                {pick('ऐप के बारे में', 'About App')}
              </h3>
              <p className="text-[11px] text-slate-300 truncate">
                {pick(
                  'दुकान एवं ऐप की आधिकारिक जानकारी',
                  'Official Shop & Application Details'
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={pick('बंद करें', 'Close')}
            className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Details List */}
        <div className="p-4 sm:p-5 space-y-2.5 overflow-y-auto">
          {/* 1. Shop Name */}
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 flex items-start gap-3">
            <Store className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-[11px] text-slate-500">
                {pick('शॉप का नाम', 'Shop Name')}
              </div>
              <div className="text-sm font-bold text-slate-900 mt-0.5 break-words">
                {shopName}
              </div>
            </div>
          </div>

          {/* 2. Address */}
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 flex items-start gap-3">
            <MapPin className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-[11px] text-slate-500">
                {pick('एड्रेस', 'Address')}
              </div>
              <div className="text-xs sm:text-sm font-medium text-slate-800 leading-relaxed mt-0.5 break-words">
                {shopAddress}
              </div>
            </div>
          </div>

          {/* 3. App Version (Auto-updated on every Publish/Build) */}
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <Smartphone className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-[11px] text-slate-500">
                  {pick('ऐप वर्जन', 'App Version')}
                </div>
                <div className="text-sm font-bold font-mono text-slate-900 tabular-nums mt-0.5">
                  {APP_VERSION_DISPLAY}
                </div>
              </div>
            </div>
            {APP_BUILD_DATE_DISPLAY && (
              <span className="text-[11px] font-medium text-slate-500 shrink-0 mt-0.5 tabular-nums">
                {pick('अपडेट', 'Updated')}: {APP_BUILD_DATE_DISPLAY}
              </span>
            )}
          </div>

          {nativeUpdate && (
            <a
              href={nativeUpdate.storeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl bg-emerald-50 border border-emerald-200 hover:bg-emerald-100/70 transition-colors p-3.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <ArrowUpCircle className="w-5 h-5 text-emerald-700 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-emerald-900">
                    {pick(
                      `नया अपडेट उपलब्ध (${nativeUpdate.latestVersion})`,
                      `New Update Available (${nativeUpdate.latestVersion})`
                    )}
                  </div>
                  <div className="text-[11px] text-emerald-700">
                    {pick(
                      'बेहतर अनुभव के लिए ऐप अपडेट करें',
                      'Tap to update to the latest version'
                    )}
                  </div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 text-white px-2.5 py-1.5 text-[11px] font-bold shrink-0">
                <span>{pick('अपडेट करें', 'Update')}</span>
                <ExternalLink className="w-3 h-3" />
              </span>
            </a>
          )}

          {/* 4. Email ID */}
          <a
            href={`mailto:${APP_SUPPORT_EMAIL}`}
            className="rounded-xl bg-slate-50 border border-slate-200/80 hover:border-amber-400/70 hover:bg-amber-50/40 transition-colors p-3.5 flex items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3 min-w-0">
              <Mail className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-[11px] text-slate-500">
                  {pick('ईमेल आईडी', 'Email ID')}
                </div>
                <div className="text-xs sm:text-sm font-bold text-slate-900 mt-0.5 break-all">
                  {APP_SUPPORT_EMAIL}
                </div>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-brand shrink-0">
              {pick('मेल करें', 'Email')}
            </span>
          </a>

          {/* 5. Connect Us / Customer Care & Phone Section */}
          <div className="rounded-2xl bg-amber-50/70 border border-amber-200/90 p-4 space-y-3 mt-1">
            <div className="flex items-start gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-white border border-amber-200 text-amber-600 flex items-center justify-center shrink-0 mt-0.5">
                <Headphones className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                  {pick(
                    'अधिक जानकारी एवं सहायता के लिए संपर्क करें',
                    'For More Details, Contact Us'
                  )}
                </div>
                <div className="text-[11px] text-slate-600 mt-0.5">
                  {pick(
                    'कस्टमर केयर / फोन नंबर:',
                    'Customer Care / Phone Number:'
                  )}{' '}
                  <span className="font-bold text-slate-900 tabular-nums">
                    {shopPhone}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={telHref}
                className="min-h-[42px] rounded-xl bg-brand hover:bg-brand-hover text-amber-300 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 shadow-xs transition-colors"
              >
                <Phone className="w-4 h-4" />
                <span>{pick('कॉल करें', 'Call Now')}</span>
              </a>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 shadow-xs transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
