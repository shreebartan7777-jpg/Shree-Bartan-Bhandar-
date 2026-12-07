import React from 'react';
import {MapPin, MessageCircle, Phone, Store, X} from 'lucide-react';
import {useLanguage} from '../context/LanguageContext';
import type {Customer, ShopProfile} from '../types/database';

interface ShopContactModalProps {
  open: boolean;
  onClose: () => void;
  shopProfile: ShopProfile | null;
  customer: Customer | null;
}

export const ShopContactModal: React.FC<ShopContactModalProps> = ({
  open,
  onClose,
  shopProfile,
  customer,
}) => {
  const {lang, pick} = useLanguage();

  if (!open) return null;

  const shopName =
    shopProfile?.shop_name || pick('श्री बर्तन भंडार', 'Shree Bartan Bhandar');
  const shopPhone = shopProfile?.phone || '+91 78799 97777';
  const shopAddress =
    shopProfile?.address ||
    pick(
      'बड़ा पत्थर, रांझी, JDA मार्केट के पास, जबलपुर (म.प्र.)',
      'Bada Patthar, Ranjhi, Near JDA Market, Jabalpur (M.P.)'
    );

  const cleanDigits = shopPhone.replace(/\D/g, '');
  const whatsappNumber =
    cleanDigits.length === 10
      ? `91${cleanDigits}`
      : cleanDigits || '917879997777';

  const greetingText = customer?.name
    ? lang === 'en'
      ? `Hello ${shopName}, I am ${customer.name}.`
      : `नमस्ते ${shopName}, मैं ${customer.name} बोल रहा हूँ।`
    : lang === 'en'
    ? `Hello ${shopName}, I would like to connect with you.`
    : `नमस्ते ${shopName}, मुझे आपसे संपर्क करना है।`;

  const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
    greetingText
  )}`;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] animate-sbb-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={shopName}
    >
      <div className="max-w-6xl mx-auto px-3 sm:px-4 pt-[72px] flex justify-center sm:justify-start">
        <div
          className="w-full max-w-sm rounded-2xl bg-white border border-amber-400/40 shadow-2xl overflow-hidden animate-sbb-slide-down"
          onClick={(e) => e.stopPropagation()}
        >
        {/* Brand Theme Header */}
        <div className="bg-brand px-4 py-4 text-white flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-400 flex items-center justify-center shrink-0">
              <Store className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] text-slate-300">
                {pick('दुकान संपर्क विवरण', 'Shop Contact Details')}
              </div>
              <h3
                className="text-base sm:text-lg font-extrabold text-amber-400 leading-snug break-words"
                style={{fontFamily: 'var(--font-display)'}}
              >
                {shopName}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
            aria-label={pick('बंद करें', 'Close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Shop Address & Phone */}
        <div className="p-4 space-y-3">
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 flex items-start gap-2.5">
            <Phone className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-[11px] text-slate-500">
                {pick('मोबाइल नंबर', 'Mobile Number')}
              </div>
              <div className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                {shopPhone}
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 flex items-start gap-2.5">
            <MapPin className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-[11px] text-slate-500">
                {pick('दुकान का पता', 'Shop Address')}
              </div>
              <p className="text-xs sm:text-sm font-medium text-slate-800 leading-relaxed mt-0.5">
                {shopAddress}
              </p>
            </div>
          </div>

          {/* Call & WhatsApp Buttons */}
          <div className="pt-1 grid grid-cols-2 gap-3">
            <a
              href={`tel:${shopPhone.replace(/\s+/g, '')}`}
              onClick={onClose}
              className="min-h-[48px] rounded-xl bg-brand hover:bg-brand-hover text-amber-300 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors shadow-sm"
            >
              <Phone className="w-4 h-4" />
              <span>{pick('कॉल करें', 'Call Now')}</span>
            </a>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
              className="min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors shadow-sm"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{pick('WhatsApp', 'WhatsApp')}</span>
            </a>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
};
