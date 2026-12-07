import React, {useRef, useState} from 'react';
import {
  AlertCircle,
  Bell,
  BellRing,
  CheckCheck,
  Package,
  ReceiptIndianRupee,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import {useLanguage} from '../context/LanguageContext';
import type {AppNotificationItem} from '../lib/notifications';
import type {PushRegistrationStatus} from '../lib/webPush';
import {formatHindiDateTime} from '../lib/utils';
import {SBB_WATERMARK_DATA_URI} from './ShopWatermarkPlaceholder';

interface NotificationsModalProps {
  open: boolean;
  onClose: () => void;
  supported: boolean;
  permission: NotificationPermission;
  pushStatus: PushRegistrationStatus;
  pushMessage: string;
  notifications: AppNotificationItem[];
  onRequestPermission: () => Promise<boolean>;
  onSyncPush: () => Promise<void>;
  onSendTest: () => Promise<void>;
  onCheckNow: () => Promise<void>;
  onMarkAllRead: () => void;
  onClearAll: () => void;
  onRemoveNotification?: (id: string) => void;
  onNotificationClick: (item: AppNotificationItem) => void;
}

interface SwipeableNotificationRowProps {
  item: AppNotificationItem;
  lang: 'hi' | 'en';
  onOpen: (item: AppNotificationItem) => void;
  onRemove?: (id: string) => void;
}

const SwipeableNotificationRow: React.FC<SwipeableNotificationRowProps> = ({
  item,
  lang,
  onOpen,
  onRemove,
}) => {
  const startXRef = useRef<number | null>(null);
  const startYRef = useRef<number | null>(null);
  const swipedRef = useRef(false);
  const [swipeState, setSwipeState] = useState<
    'idle' | 'nudge-left' | 'nudge-right' | 'dismiss-left' | 'dismiss-right'
  >('idle');

  const Icon =
    item.kind === 'transaction'
      ? ReceiptIndianRupee
      : item.kind === 'reminder'
      ? AlertCircle
      : item.kind === 'product'
      ? Package
      : item.kind === 'shop'
      ? Store
      : BellRing;

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;
    startXRef.current = touch.clientX;
    startYRef.current = touch.clientY;
    swipedRef.current = false;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (startXRef.current === null || startYRef.current === null) return;
    const touch = e.touches[0];
    if (!touch) return;
    const dx = touch.clientX - startXRef.current;
    const dy = touch.clientY - startYRef.current;
    if (Math.abs(dx) > 18 && Math.abs(dx) > Math.abs(dy)) {
      swipedRef.current = true;
      setSwipeState(dx < 0 ? 'nudge-left' : 'nudge-right');
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (startXRef.current === null) return;
    const touch = e.changedTouches[0];
    const dx = touch ? touch.clientX - startXRef.current : 0;
    const dy =
      touch && startYRef.current !== null ? touch.clientY - startYRef.current : 0;
    startXRef.current = null;
    startYRef.current = null;

    if (onRemove && Math.abs(dx) >= 68 && Math.abs(dx) > Math.abs(dy)) {
      setSwipeState(dx < 0 ? 'dismiss-left' : 'dismiss-right');
      window.setTimeout(() => {
        onRemove(item.id);
      }, 140);
      return;
    }
    setSwipeState('idle');
  };

  const translateClass =
    swipeState === 'dismiss-left'
      ? '-translate-x-full opacity-0'
      : swipeState === 'dismiss-right'
      ? 'translate-x-full opacity-0'
      : swipeState === 'nudge-left'
      ? '-translate-x-6 opacity-80'
      : swipeState === 'nudge-right'
      ? 'translate-x-6 opacity-80'
      : 'translate-x-0 opacity-100';

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className={`touch-pan-y transition-all duration-150 ${translateClass} ${
        item.read
          ? 'bg-white'
          : 'bg-amber-50/60 border-l-4 border-l-amber-500'
      } flex items-start gap-2 pr-2`}
    >
      <button
        type="button"
        onClick={() => {
          if (swipedRef.current) {
            swipedRef.current = false;
            return;
          }
          onOpen(item);
        }}
        className="flex-1 min-w-0 text-left p-4 flex items-start gap-3 hover:bg-slate-50/80 transition-colors cursor-pointer"
      >
        <div
          className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
            item.kind === 'transaction'
              ? 'bg-amber-100/90 text-amber-900 border-amber-200/80'
              : item.kind === 'reminder'
              ? 'bg-rose-50 text-rose-700 border-rose-200/80'
              : item.kind === 'product'
              ? 'bg-teal-50 text-teal-800 border-teal-200/80'
              : 'bg-slate-100 text-slate-700 border-slate-200/80'
          }`}
        >
          <Icon className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-bold text-slate-900 leading-snug">
            {item.title}
          </div>
          <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
            {item.body}
          </p>
          <div className="mt-1 text-[11px] text-slate-400">
            {formatHindiDateTime(item.createdAt, lang)}
          </div>
        </div>
        {item.imageUrl && (
          <img
            src={item.imageUrl}
            alt=""
            referrerPolicy="no-referrer"
            onError={(e) => {
              const img = e.currentTarget;
              if (img.dataset.fallbackApplied) return;
              img.dataset.fallbackApplied = '1';
              img.src = SBB_WATERMARK_DATA_URI;
            }}
            className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
            loading="lazy"
          />
        )}
      </button>
      {onRemove && (
        <button
          type="button"
          onClick={() => onRemove(item.id)}
          aria-label={lang === 'en' ? 'Remove alert' : 'सूचना हटाएं'}
          className="mt-3.5 min-h-[32px] min-w-[32px] rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  open,
  onClose,
  supported,
  permission,
  notifications,
  onRequestPermission,
  onMarkAllRead,
  onClearAll,
  onRemoveNotification,
  onNotificationClick,
}) => {
  const {lang, pick} = useLanguage();

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl max-h-[88vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {pick('लाइव नोटिफिकेशन केंद्र', 'Live Notifications')}
            </h3>
            <p className="text-xs text-slate-500">
              {pick(
                'नई खाता एंट्री, नए बर्तन और दुकान के अपडेट',
                'New ledger entries, utensils & shop updates'
              )}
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

        {/* One-tap Allow prompt shown only when customer has not yet granted notification permission */}
        {supported && permission === 'default' && (
          <div className="p-4 bg-slate-50 border-b border-slate-200 space-y-2.5">
            <p className="text-xs text-slate-700 leading-relaxed">
              {pick(
                'नई खरीदारी, जमा राशि या नया बर्तन जुड़ते ही मोबाइल पर तुरंत अलर्ट पाने के लिए नोटिफिकेशन अनुमति चालू करें।',
                'Enable notifications to receive instant alerts for new purchases, deposits, and catalog updates.'
              )}
            </p>
            <button
              type="button"
              onClick={() => void onRequestPermission()}
              className="w-full min-h-[44px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              <span>
                {pick(
                  'नोटिफिकेशन चालू करें (Allow)',
                  'Enable Notifications (Allow)'
                )}
              </span>
            </button>
          </div>
        )}

        {/* Feed Toolbar */}
        {notifications.length > 0 && (
          <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-600 tabular-nums">
              {pick(
                `हाल की सूचनाएं (${notifications.length}) · स्लाइड कर हटाएं`,
                `Recent Alerts (${notifications.length}) · Swipe to dismiss`
              )}
            </span>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 font-semibold text-amber-700 hover:text-amber-800 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>{pick('पढ़ा हुआ मानें', 'Mark read')}</span>
              </button>
              <button
                type="button"
                onClick={onClearAll}
                className="inline-flex items-center gap-1 font-semibold text-slate-500 hover:text-red-600 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{pick('साफ करें', 'Clear')}</span>
              </button>
            </div>
          </div>
        )}

        {/* Notifications List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {notifications.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Bell className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-slate-700">
                {pick('अभी कोई नई सूचना नहीं है', 'No new alerts yet')}
              </p>
              <p className="text-xs text-slate-500 leading-relaxed max-w-xs mx-auto">
                {pick(
                  'जैसे ही आपके खाते में कोई नया लेन-देन, जमा राशि या नया बर्तन दर्ज होगा, यहाँ अपने आप अलर्ट आ जाएगा।',
                  'Whenever a new transaction, deposit, or utensil is added, alerts will appear here automatically.'
                )}
              </p>
            </div>
          ) : (
            notifications.map((item) => (
              <SwipeableNotificationRow
                key={item.id}
                item={item}
                lang={lang}
                onOpen={onNotificationClick}
                onRemove={onRemoveNotification}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
};
