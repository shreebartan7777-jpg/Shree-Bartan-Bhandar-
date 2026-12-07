import React, {useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  FileDown,
  Info,
  Loader2,
  MapPin,
  Megaphone,
  MessageCircle,
  Phone,
  QrCode,
  RotateCcw,
  Search,
  User,
  Wallet,
  X,
} from 'lucide-react';
import {useLanguage} from '../context/LanguageContext';
import {downloadLedgerStatementPdf} from '../lib/pdfStatement';
import {
  computeBlockReminderStatus,
  computeLedgerSummary,
  formatHindiDate,
  formatHindiDateTime,
  formatINR,
  formatMonthLabel,
  formatPhoneDisplay,
  getMonthKey,
  getStatusLabelHindi,
  getTransactionTypeHindi,
  groupLedgerTransactions,
  isAccountRestricted,
  normalizePhone10,
  type LedgerBillGroup,
} from '../lib/utils';
import type {
  Customer,
  Folder,
  LedgerWindowMeta,
  ShopProfile,
  Transaction,
} from '../types/database';

interface LedgerTabProps {
  shopProfile: ShopProfile | null;
  customer: Customer;
  folder: Folder | null;
  transactions: Transaction[];
  ledgerMeta?: LedgerWindowMeta | null;
  loading: boolean;
  catalogEnabled?: boolean;
  paymentQrImages?: string[];
  paymentQrUpiId?: string | null;
  onPromoClick: (
    linkedProductId: number | string | null,
    targetSearch: string | null
  ) => void;
}

type FilterType =
  | 'ALL'
  | 'GOODS_PROVIDED'
  | 'PAYMENT_DEPOSIT'
  | 'GOODS_RETURNED';

function normalizeItemDescForMatch(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw
    .toLowerCase()
    .replace(
      /(?:^|\b)(?:return(?:ed)?|wapsi|vapsi|वापसी|रिटर्न)(?:\b|$)/gi,
      ' '
    )
    .replace(/[:：\-–—/\\|()[\]]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function findOriginalPurchaseForReturn(
  returnTx: Transaction,
  purchaseTxs: Transaction[]
): Transaction | null {
  const normReturn = normalizeItemDescForMatch(returnTx.item_description);
  if (!normReturn || purchaseTxs.length === 0) return null;

  const returnMs = new Date(returnTx.date).getTime();
  const hasValidReturnMs = !Number.isNaN(returnMs);

  // Allow up to 1 day tolerance for date-only entries recorded on the same day
  const maxAllowedMs = hasValidReturnMs ? returnMs + 86_400_000 : Infinity;

  let bestExact: {tx: Transaction; ms: number; priceDiff: number} | null = null;
  let bestPartial: {tx: Transaction; ms: number; priceDiff: number} | null =
    null;

  for (const pTx of purchaseTxs) {
    const normPurchase = normalizeItemDescForMatch(pTx.item_description);
    if (!normPurchase) continue;

    const pMs = new Date(pTx.date).getTime();
    const validPMs = !Number.isNaN(pMs);
    if (hasValidReturnMs && validPMs && pMs > maxAllowedMs) continue;

    const priceDiff = Math.abs(
      Number(pTx.unit_price || pTx.total_amount || 0) -
        Number(returnTx.unit_price || returnTx.total_amount || 0)
    );
    const sortMs = validPMs ? pMs : 0;

    if (normPurchase === normReturn) {
      if (
        !bestExact ||
        sortMs > bestExact.ms ||
        (sortMs === bestExact.ms && priceDiff < bestExact.priceDiff)
      ) {
        bestExact = {tx: pTx, ms: sortMs, priceDiff};
      }
    } else if (
      normReturn.length >= 4 &&
      normPurchase.length >= 4 &&
      (normPurchase.includes(normReturn) || normReturn.includes(normPurchase))
    ) {
      if (
        !bestPartial ||
        priceDiff < bestPartial.priceDiff ||
        (priceDiff === bestPartial.priceDiff && sortMs > bestPartial.ms)
      ) {
        bestPartial = {tx: pTx, ms: sortMs, priceDiff};
      }
    }
  }

  return bestExact?.tx || bestPartial?.tx || null;
}

export const LedgerTab: React.FC<LedgerTabProps> = ({
  shopProfile,
  customer,
  folder,
  transactions,
  ledgerMeta = null,
  loading,
  catalogEnabled = true,
  paymentQrImages = [],
  paymentQrUpiId = null,
  onPromoClick,
}) => {
  const {lang, pick} = useLanguage();
  const [filterType, setFilterType] = useState<FilterType>('ALL');
  const [selectedMonth, setSelectedMonth] = useState<string>('ALL');
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [showMoreTransactions, setShowMoreTransactions] = useState(false);
  const [expandedBillIds, setExpandedBillIds] = useState<
    Record<string, boolean>
  >({});
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [headerImgError, setHeaderImgError] = useState(false);
  const [promoImgError, setPromoImgError] = useState(false);
  const [failedQrUrls, setFailedQrUrls] = useState<Record<string, boolean>>({});
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [customerDetailsOpen, setCustomerDetailsOpen] = useState(false);
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const monthSelectRef = useRef<HTMLSelectElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const restricted = isAccountRestricted(customer.status);
  const summary = useMemo(
    () => ledgerMeta?.allTimeSummary ?? computeLedgerSummary(transactions),
    [ledgerMeta?.allTimeSummary, transactions]
  );
  const blockReminder = useMemo(
    () =>
      computeBlockReminderStatus(
        transactions,
        summary.netBalance,
        customer.status,
        new Date(),
        ledgerMeta
      ),
    [transactions, summary.netBalance, customer.status, ledgerMeta]
  );
  const ledgerWindowMonths = ledgerMeta?.windowMonths || 7;
  const hasOpeningBalanceSection = Boolean(
    ledgerMeta &&
      (ledgerMeta.olderTransactionsCount > 0 || ledgerMeta.openingBalance !== 0)
  );

  const allGroupedBills = useMemo(
    () => groupLedgerTransactions(transactions),
    [transactions]
  );

  const purchaseTransactions = useMemo(
    () => transactions.filter((tx) => tx.type === 'GOODS_PROVIDED'),
    [transactions]
  );

  const availableMonths = useMemo(() => {
    const counts = new Map<string, number>();

    // Always include every calendar month in the active rolling window (newest -> oldest)
    const nowIst = new Date(Date.now() + 330 * 60 * 1000);
    const curYear = nowIst.getUTCFullYear();
    const curMonth = nowIst.getUTCMonth();
    for (let offset = 0; offset < ledgerWindowMonths; offset++) {
      const d = new Date(Date.UTC(curYear, curMonth - offset, 1));
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(
        2,
        '0'
      )}`;
      counts.set(key, 0);
    }

    for (const bill of allGroupedBills) {
      const key = getMonthKey(bill.date);
      if (!key) continue;
      counts.set(key, (counts.get(key) || 0) + 1);
    }

    return Array.from(counts.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([key, count]) => ({
        key,
        label: formatMonthLabel(key, lang),
        count,
      }));
  }, [allGroupedBills, ledgerWindowMonths, lang]);

  useEffect(() => {
    setShowMoreTransactions(false);
  }, [filterType, selectedMonth, ledgerSearch]);

  const searchNormalized = ledgerSearch.trim().toLowerCase();
  const isSearchActive = searchNormalized.length > 0;

  const filteredBills = useMemo(() => {
    return allGroupedBills.filter((bill) => {
      if (filterType !== 'ALL' && bill.type !== filterType) {
        return false;
      }
      if (
        selectedMonth !== 'ALL' &&
        getMonthKey(bill.date) !== selectedMonth
      ) {
        return false;
      }
      if (searchNormalized) {
        const billHaystack = [
          getTransactionTypeHindi(bill.type, 'hi'),
          getTransactionTypeHindi(bill.type, 'en'),
          formatHindiDate(bill.date, lang),
          String(bill.totalAmount),
          formatINR(bill.totalAmount),
          ...bill.items.flatMap((tx) => [
            tx.item_description || '',
            tx.notes || '',
            String(tx.total_amount),
            formatINR(tx.total_amount),
          ]),
        ]
          .join(' ')
          .toLowerCase();
        if (!billHaystack.includes(searchNormalized)) {
          return false;
        }
      }
      return true;
    });
  }, [allGroupedBills, filterType, selectedMonth, searchNormalized, lang]);

  const filteredTransactions = useMemo(
    () => filteredBills.flatMap((bill) => bill.items),
    [filteredBills]
  );

  const isMonthFilterActive = selectedMonth !== 'ALL';
  const showAllFiltered = isMonthFilterActive || isSearchActive;
  const primaryBills = useMemo(
    () => (showAllFiltered ? filteredBills : filteredBills.slice(0, 10)),
    [filteredBills, showAllFiltered]
  );
  const dropdownBills = useMemo(
    () => (showAllFiltered ? [] : filteredBills.slice(10, 20)),
    [filteredBills, showAllFiltered]
  );
  const hiddenOlderCount = showAllFiltered
    ? 0
    : Math.max(0, filteredBills.length - 20);

  const toggleBillExpanded = (billId: string) => {
    setExpandedBillIds((prev) => ({
      ...prev,
      [billId]: !prev[billId],
    }));
  };

  const oldestAvailableMonthKey =
    availableMonths.length > 0
      ? availableMonths[availableMonths.length - 1].key
      : '';
  const isOldestAvailableMonth =
    Boolean(oldestAvailableMonthKey) &&
    selectedMonth === oldestAvailableMonthKey;

  const showEndScrollNotice =
    !isSearchActive &&
    (selectedMonth === 'ALL' || isOldestAvailableMonth) &&
    (filteredBills.length > 0 || hasOpeningBalanceSection);

  const shopName =
    shopProfile?.shop_name || pick('श्री बर्तन भंडार', 'Shree Bartan Bhandar');
  const shopPhone = shopProfile?.phone || '+91 78799 97777';

  const liveHeaderMediaUrl = useMemo(() => {
    if (shopProfile?.show_header_image === false) return '';
    const candidates = [
      shopProfile?.header_image_url,
      shopProfile?.header_animation_url,
      shopProfile?.show_logo === false ? '' : shopProfile?.logo_url,
    ];
    for (const url of candidates) {
      if (url && url.trim()) return url.trim();
    }
    return '';
  }, [
    shopProfile?.show_header_image,
    shopProfile?.header_image_url,
    shopProfile?.header_animation_url,
    shopProfile?.show_logo,
    shopProfile?.logo_url,
  ]);

  useEffect(() => {
    setHeaderImgError(false);
  }, [liveHeaderMediaUrl]);

  const hasActiveHeaderMedia = Boolean(liveHeaderMediaUrl) && !headerImgError;
  const isHeaderVideo = /\.(mp4|webm|mov)(\?.*)?$/i.test(liveHeaderMediaUrl);

  const liveAnnouncement = (
    shopProfile?.announcement ||
    shopProfile?.announcement_text ||
    shopProfile?.notice ||
    ''
  ).trim();

  const promoBannerSource =
    (shopProfile?.promo_banner_url && shopProfile.promo_banner_url.trim()) ||
    (shopProfile?.banner_url && shopProfile.banner_url.trim()) ||
    '';
  const showPromoBanner =
    shopProfile?.show_promo_banner !== false &&
    Boolean(promoBannerSource) &&
    !promoImgError;

  const promoClickable =
    catalogEnabled &&
    (Boolean(shopProfile?.promo_linked_product_id) ||
      Boolean(
        shopProfile?.promo_target_search &&
          shopProfile.promo_target_search.trim()
      ));

  const filterLabels: Record<FilterType, string> = {
    ALL: pick('सभी लेन-देन', 'All Entries'),
    GOODS_PROVIDED: pick('खरीदारी', 'Purchases'),
    PAYMENT_DEPOSIT: pick('जमा', 'Deposits'),
    GOODS_RETURNED: pick('वापसी', 'Returns'),
  };

  const validQrImages = useMemo(() => {
    const merged: string[] = [];
    for (const url of paymentQrImages) {
      const cleaned = url.trim();
      if (cleaned && !merged.includes(cleaned)) {
        merged.push(cleaned);
      }
    }
    const profileQr = shopProfile?.qr_code_url?.trim();
    if (profileQr && !merged.includes(profileQr)) {
      merged.push(profileQr);
    }
    return merged.filter((url) => !failedQrUrls[url]);
  }, [paymentQrImages, shopProfile?.qr_code_url, failedQrUrls]);

  const VERIFIED_MERCHANT_UPI_ID = 'paytm.s3lv4nh@pty';

  const effectiveUpiId = useMemo(() => {
    return (
      VERIFIED_MERCHANT_UPI_ID ||
      (shopProfile?.upi_id && shopProfile.upi_id.trim()) ||
      (paymentQrUpiId && paymentQrUpiId.trim()) ||
      ''
    );
  }, [shopProfile?.upi_id, paymentQrUpiId]);

  useEffect(() => {
    if (!qrModalOpen && !customerDetailsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setQrModalOpen(false);
        setCustomerDetailsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [qrModalOpen, customerDetailsOpen]);

  const activeQrUrl = validQrImages[0] || '';

  const handleCopyUpi = async () => {
    if (!effectiveUpiId) return;
    try {
      await navigator.clipboard.writeText(effectiveUpiId);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadPdf = async () => {
    if (pdfLoading) return;
    setPdfError('');
    setPdfLoading(true);
    try {
      const monthLabel =
        selectedMonth === 'ALL'
          ? pick('सभी महीने', 'All Months')
          : formatMonthLabel(selectedMonth, lang);
      const searchSuffix = ledgerSearch.trim()
        ? ` · "${ledgerSearch.trim()}"`
        : '';
      const filterLabel = `${filterLabels[filterType]} · ${monthLabel}${searchSuffix}`;
      await downloadLedgerStatementPdf({
        shopProfile,
        customer,
        folderName: folder?.name ?? null,
        summary,
        transactions: filteredTransactions,
        ledgerMeta:
          selectedMonth === 'ALL' && filterType === 'ALL' && !isSearchActive
            ? ledgerMeta
            : null,
        filterLabel,
        lang,
      });
    } catch {
      setPdfError(
        pick(
          'PDF स्टेटमेंट बनाने में समस्या आई। कृपया पुनः प्रयास करें।',
          'Could not generate PDF statement. Please try again.'
        )
      );
    } finally {
      setPdfLoading(false);
    }
  };

  const olderLedgerWhatsAppUrl = useMemo(() => {
    const shopPhone10 = normalizePhone10(shopPhone) || '7879997777';
    const customerPhone10 = normalizePhone10(customer.phone);
    const message =
      lang === 'en'
        ? [
            `Hello ${shopName},`,
            `Please send my older ledger statement records.`,
            `Name: ${customer.name}`,
            customerPhone10 ? `Mobile: ${formatPhoneDisplay(customerPhone10)}` : '',
            customer.book_number || customer.page_number
              ? `Book No.: ${customer.book_number || '—'} · Page No.: ${customer.page_number || '—'}`
              : '',
          ]
            .filter(Boolean)
            .join('\n')
        : [
            `नमस्ते ${shopName},`,
            `कृपया मुझे मेरे खाते का इससे अधिक पुराना लेन-देन विवरण (लेजर स्टेटमेंट) भेजने की कृपा करें।`,
            `नाम: ${customer.name}`,
            customerPhone10 ? `मोबाइल: ${formatPhoneDisplay(customerPhone10)}` : '',
            customer.book_number || customer.page_number
              ? `बही नं.: ${customer.book_number || '—'} · पेज नं.: ${customer.page_number || '—'}`
              : '',
          ]
            .filter(Boolean)
            .join('\n');
    return `https://wa.me/91${shopPhone10}?text=${encodeURIComponent(message)}`;
  }, [
    shopPhone,
    shopName,
    customer.name,
    customer.phone,
    customer.book_number,
    customer.page_number,
    lang,
  ]);

  return (
    <div className="space-y-5 pb-6">
      {/* Live Header Animation / Logo Box: Shown ONLY when enabled in main app; completely hidden when removed */}
      {(hasActiveHeaderMedia || liveAnnouncement) && (
        <section
          className={`relative overflow-hidden rounded-2xl shadow-sm ${
            hasActiveHeaderMedia
              ? 'bg-transparent border border-slate-200/70'
              : 'bg-brand text-white border border-brand-border'
          }`}
        >
          {hasActiveHeaderMedia && (
            <div className="w-full aspect-[1080/422] overflow-hidden">
              {isHeaderVideo ? (
                <video
                  src={liveHeaderMediaUrl}
                  autoPlay
                  loop
                  muted
                  playsInline
                  onError={() => setHeaderImgError(true)}
                  className="w-full h-full object-cover block"
                />
              ) : (
                <img
                  src={liveHeaderMediaUrl}
                  alt={shopName}
                  referrerPolicy="no-referrer"
                  onError={() => setHeaderImgError(true)}
                  className="w-full h-full object-cover block"
                />
              )}
            </div>
          )}

          {/* Live Announcement Strip (only shown when explicitly set in Supabase) */}
          {liveAnnouncement && (
            <div className="bg-brand border-t border-amber-400/25 px-4 py-2.5 sm:px-5 flex items-start gap-2">
              <Megaphone className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-xs text-amber-100 leading-relaxed">
                  {liveAnnouncement}
                </p>
                {shopProfile?.updated_at && (
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    {pick('अपडेट:', 'Updated:')}{' '}
                    {formatHindiDateTime(shopProfile.updated_at, lang)}
                  </p>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Blocked / Inactive Red Warning Card */}
      {restricted && (
        <section
          role="alert"
          className="rounded-2xl bg-red-50 border border-red-300 p-4 sm:p-5 text-red-950"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-100 text-red-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-red-900">
                {pick(
                  `खाता स्थिति: ${getStatusLabelHindi(customer.status, lang)} — WhatsApp ऑर्डर लॉक है`,
                  `Account Status: ${getStatusLabelHindi(customer.status, lang)} — WhatsApp Orders Locked`
                )}
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-red-800 leading-relaxed">
                {pick(
                  'आपका खाता वर्तमान में अवरुद्ध या निष्क्रिय है। इस कारण कैटलॉग से नया WhatsApp ऑर्डर भेजने की सुविधा अस्थायी रूप से बंद कर दी गई है। खाता पुनः सक्रिय कराने हेतु कृपया बकाया भुगतान करें या दुकान से संपर्क करें।',
                  'Your account is currently blocked or inactive. WhatsApp ordering from the catalog is temporarily disabled. Please settle your due balance or contact the shop to reactivate.'
                )}
              </p>
              <div className="mt-3">
                <a
                  href={`tel:${shopPhone.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-red-700 hover:bg-red-800 px-4 py-2 min-h-[40px] text-xs font-semibold text-white transition-colors"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>
                    {pick('दुकान पर कॉल करें', 'Call Shop')} ({shopPhone})
                  </span>
                </a>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Pre-Block Payment Reminder Banner (2-day notice at 30 days left; continuous urgent alert from 15 days left) */}
      {!restricted && blockReminder && (
        <section
          role="alert"
          className={`rounded-2xl border p-4 sm:p-5 shadow-xs ${
            blockReminder.stage === 'urgent'
              ? 'bg-red-50 border-red-300 text-red-950'
              : 'bg-amber-50 border-amber-300 text-amber-950'
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                blockReminder.stage === 'urgent'
                  ? 'bg-red-100 text-red-700'
                  : 'bg-amber-100 text-amber-700'
              }`}
            >
              {blockReminder.stage === 'urgent' ? (
                <AlertTriangle className="w-5 h-5" />
              ) : (
                <Clock className="w-5 h-5" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3
                  className={`text-sm sm:text-base font-bold ${
                    blockReminder.stage === 'urgent'
                      ? 'text-red-900'
                      : 'text-amber-900'
                  }`}
                >
                  {blockReminder.daysRemaining > 0
                    ? blockReminder.stage === 'urgent'
                      ? pick(
                          `चेतावनी: खाता ${blockReminder.daysRemaining} दिनों में ब्लॉक होने वाला है`,
                          `Warning: Account Will Be Blocked in ${blockReminder.daysRemaining} Days`
                        )
                      : pick(
                          `भुगतान रिमाइंडर: ${blockReminder.daysRemaining} दिन शेष`,
                          `Payment Reminder: ${blockReminder.daysRemaining} Days Left`
                        )
                    : pick(
                        'अति आवश्यक: खाता कभी भी ब्लॉक हो सकता है',
                        'Urgent: Account May Be Blocked Anytime'
                      )}
                </h3>
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-lg border tabular-nums ${
                    blockReminder.stage === 'urgent'
                      ? 'bg-red-100 text-red-800 border-red-200'
                      : 'bg-amber-100 text-amber-900 border-amber-200'
                  }`}
                >
                  {pick(
                    `${blockReminder.daysSincePayment} दिन से भुगतान शेष`,
                    `${blockReminder.daysSincePayment} days overdue`
                  )}
                </span>
              </div>

              <p
                className={`mt-1.5 text-xs sm:text-sm leading-relaxed ${
                  blockReminder.stage === 'urgent'
                    ? 'text-red-900/90'
                    : 'text-amber-900/90'
                }`}
              >
                {blockReminder.daysRemaining > 0
                  ? pick(
                      `आपकी पेमेंट पिछले ${blockReminder.daysSincePayment} दिनों से अभी तक प्राप्त नहीं हुई है। आपका खाता ${blockReminder.daysRemaining} दिनों के अंदर ब्लॉक होने वाला है। कृपया जल्द से जल्द पेमेंट जमा करें, वरना आपका खाता ब्लॉक हो जाएगा और आप कोई भी बर्तन या सामान उधार नहीं खरीद पाएंगे।`,
                      `Your payment has not been received for the last ${blockReminder.daysSincePayment} days. Your account is due to be blocked within ${blockReminder.daysRemaining} days. Please deposit your payment soon, otherwise your account will be blocked and you will not be able to buy items on credit.`
                    )
                  : pick(
                      `आपकी पेमेंट पिछले ${blockReminder.daysSincePayment} दिनों से अभी तक प्राप्त नहीं हुई है। 3 महीने (90 दिन) पूरे हो चुके हैं और आपका खाता कभी भी ब्लॉक हो सकता है। कृपया तुरंत पेमेंट जमा करें, वरना आपका खाता ब्लॉक हो जाएगा और आप कोई भी बर्तन या सामान उधार नहीं खरीद पाएंगे।`,
                      `Your payment has not been received for ${blockReminder.daysSincePayment} days. The 3-month (90-day) limit is complete and your account may be blocked anytime. Please pay immediately, otherwise you will not be able to purchase items on credit.`
                    )}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {(activeQrUrl || effectiveUpiId) && (
                  <button
                    type="button"
                    onClick={() => setQrModalOpen(true)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 min-h-[38px] text-xs font-semibold text-white transition-colors cursor-pointer ${
                      blockReminder.stage === 'urgent'
                        ? 'bg-red-700 hover:bg-red-800'
                        : 'bg-amber-700 hover:bg-amber-800'
                    }`}
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>{pick('QR से भुगतान करें', 'Pay via QR')}</span>
                  </button>
                )}
                <a
                  href={`tel:${shopPhone.replace(/\s+/g, '')}`}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 min-h-[38px] text-xs font-semibold border transition-colors ${
                    blockReminder.stage === 'urgent'
                      ? 'bg-white border-red-200 text-red-800 hover:bg-red-100/60'
                      : 'bg-white border-amber-300 text-amber-900 hover:bg-amber-100/60'
                  }`}
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>{pick('दुकान पर कॉल करें', 'Call Shop')}</span>
                </a>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Compact Customer Identity Box (Tap to open anchored details popup in place) */}
      <section className="relative">
        <button
          type="button"
          onClick={() => setCustomerDetailsOpen((prev) => !prev)}
          aria-expanded={customerDetailsOpen}
          aria-haspopup="dialog"
          className="w-full text-left rounded-2xl overflow-hidden bg-gradient-to-r from-amber-100 via-amber-50/95 to-orange-50/80 border border-amber-200/90 hover:border-amber-300 shadow-xs px-4 py-3 sm:px-5 sm:py-3.5 flex items-center justify-between gap-3 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
        >
          <div className="min-w-0">
            <div className="text-xs font-medium text-brand/80 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>{pick('खाता धारक', 'Account Holder')}</span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  restricted
                    ? 'font-semibold text-red-700'
                    : 'font-semibold text-emerald-800'
                }
              >
                {getStatusLabelHindi(customer.status, lang)}
              </span>
            </div>
            <h3 className="mt-0.5 text-lg sm:text-2xl font-extrabold text-brand tracking-tight leading-snug truncate">
              {customer.name}
            </h3>
          </div>

          <span className="inline-flex items-center gap-1 rounded-xl bg-white/80 border border-amber-200/90 px-2.5 py-1.5 text-[11px] sm:text-xs font-semibold text-amber-900 shrink-0 shadow-2xs">
            <span>{pick('विवरण', 'Details')}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                customerDetailsOpen ? 'rotate-180' : ''
              }`}
            />
          </span>
        </button>

        {customerDetailsOpen && (
          <>
            <div
              onClick={() => setCustomerDetailsOpen(false)}
              className="fixed inset-0 z-30 bg-slate-950/20 backdrop-blur-[1px]"
              aria-hidden="true"
            />
            <div
              role="dialog"
              aria-label={pick('खाताधारक विवरण', 'Account Holder Details')}
              className="absolute left-0 right-0 top-full mt-2 z-40 max-w-md rounded-2xl bg-white border border-amber-200 shadow-xl overflow-hidden animate-sbb-slide-down"
            >
              <div className="bg-amber-50/90 border-b border-amber-200/80 px-4 py-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-brand text-amber-300 flex items-center justify-center shrink-0">
                    <User className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-brand truncate">
                      {pick('खाताधारक विवरण', 'Account Holder Details')}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCustomerDetailsOpen(false)}
                  className="min-h-[32px] min-w-[32px] rounded-lg bg-white border border-amber-200 hover:bg-amber-100/60 flex items-center justify-center text-slate-600 cursor-pointer shrink-0"
                  aria-label={pick('बंद करें', 'Close')}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 space-y-2.5 text-xs sm:text-sm">
                <div className="flex items-start gap-2.5">
                  <User className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-500">
                      {pick('नाम', 'Name')}
                    </div>
                    <div className="font-bold text-slate-900 break-words">
                      {customer.name}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Phone className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-500">
                      {pick('संपर्क नंबर', 'Contact Number')}
                    </div>
                    <div className="font-semibold text-slate-900 tabular-nums">
                      {customer.phone
                        ? formatPhoneDisplay(normalizePhone10(customer.phone))
                        : '—'}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <BookOpen className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-500">
                      {pick('बही नं. / पेज नं.', 'Book No. / Page No.')}
                    </div>
                    <div className="font-semibold text-slate-900 tabular-nums">
                      {pick('बही नं.:', 'Book:')}{' '}
                      {customer.book_number || '—'} ·{' '}
                      {pick('पेज नं.:', 'Page:')}{' '}
                      {customer.page_number || '—'}
                      {folder ? ` · ${folder.name}` : ''}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-500">
                      {pick('पता', 'Address')}
                    </div>
                    <div className="font-medium text-slate-800 leading-relaxed break-words">
                      {customer.address?.trim() ||
                        pick('पता दर्ज नहीं है', 'Address not available')}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Financial Summary: Exact 50/50 Split Card (Left: Large Net Due, Right: Highlighted QR Payment on Maroon) + Collapsible Breakdown */}
      <section className="rounded-2xl overflow-hidden border border-brand-border bg-brand shadow-md">
        {(() => {
          const formattedBalance = formatINR(Math.abs(summary.netBalance));
          const amountSizeClass =
            formattedBalance.length > 9
              ? 'text-[24px] sm:text-4xl lg:text-5xl'
              : formattedBalance.length > 7
              ? 'text-[28px] sm:text-5xl lg:text-6xl'
              : 'text-[33px] sm:text-5xl lg:text-6xl';
          return (
            <div className="grid grid-cols-2 divide-x divide-white/20">
              {/* Left Half (50%): Top Heading, Large Centered Amount, Bottom Subtitle */}
              <div className="px-2.5 pt-3.5 pb-3 sm:px-6 sm:py-5 text-white flex flex-col items-center justify-between text-center min-w-0">
                <div className="inline-flex items-center justify-center gap-1.5 sm:gap-2 text-sm sm:text-xl font-extrabold text-white leading-tight">
                  <Wallet className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300 shrink-0" />
                  <span>
                    {summary.netBalance < 0
                      ? pick('अग्रिम जमा शेष', 'Advance Balance')
                      : pick('कुल बकाया राशि', 'Net Due Amount')}
                  </span>
                </div>
                <div
                  className={`my-2 ${amountSizeClass} font-extrabold text-amber-300 font-mono tabular-nums tracking-tight leading-none whitespace-nowrap`}
                >
                  {formattedBalance}
                </div>
                <div className="text-[11px] sm:text-xs text-white/80 leading-snug">
                  {summary.netBalance === 0
                    ? pick('हिसाब बराबर (₹ 0)', 'Settled (₹ 0)')
                    : summary.netBalance < 0
                    ? pick('ग्राहक का अग्रिम जमा', 'Customer advance credit')
                    : pick('दुकान को देय राशि', 'Payable to shop')}
                </div>
              </div>

              {/* Right Half (50%): Tap to Open QR Code Payment (Maroon Card with High-Contrast Ivory & Gold Highlights) */}
              <button
                type="button"
                onClick={() => {
                  setQrModalOpen(true);
                }}
                className="group px-2.5 py-4 sm:px-6 sm:py-5 text-white hover:bg-white/5 active:bg-white/10 transition-colors flex flex-col items-center justify-center text-center min-w-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-300"
              >
                <span className="w-11 h-11 sm:w-13 sm:h-13 rounded-xl bg-amber-50 border-2 border-amber-300 text-brand flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                  <QrCode className="w-6 h-6 sm:w-7 sm:h-7" />
                </span>
                <div className="mt-2 text-xs sm:text-base font-bold text-white leading-tight">
                  {pick('QR कोड द्वारा भुगतान', 'Pay via QR Code')}
                </div>
                <div className="mt-2 inline-flex items-center gap-0.5 rounded-lg bg-gradient-to-r from-amber-300 to-amber-400 group-hover:from-amber-200 group-hover:to-amber-300 px-2.5 py-1 text-[11px] sm:text-xs font-extrabold text-brand-deep shadow-sm transition-colors">
                  <span>{pick('टैप कर QR खोलें', 'Tap to open QR')}</span>
                  <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                </div>
              </button>
            </div>
          );
        })()}

        {/* Collapsible Dropdown Trigger for Total Purchases & Total Deposits */}
        <button
          type="button"
          onClick={() => setShowBreakdown((prev) => !prev)}
          aria-expanded={showBreakdown}
          className="w-full min-h-[38px] px-4 py-2 bg-brand-deep hover:bg-brand-hover border-t border-white/10 flex items-center justify-center gap-1.5 text-xs sm:text-sm font-semibold text-amber-300 transition-colors cursor-pointer"
        >
          <span>
            {showBreakdown
              ? pick('कुल खरीदारी व जमा छुपाएं', 'Hide Purchases & Deposits')
              : pick('कुल खरीदारी व कुल जमा देखें', 'View Purchases & Deposits')}
          </span>
          <ChevronDown
            className={`w-4 h-4 transition-transform duration-200 ${
              showBreakdown ? 'rotate-180' : ''
            }`}
          />
        </button>

        {/* Expandable Purchases & Deposits 2-Column Row */}
        {showBreakdown && (
          <div className="bg-slate-50 border-t border-slate-200 p-3 sm:p-4 grid grid-cols-2 gap-3 sm:gap-4">
            <div className="rounded-xl bg-white border border-slate-200 p-3.5 sm:p-4">
              <div className="flex items-center justify-between gap-2 text-xs sm:text-sm text-slate-500">
                <span>{pick('कुल खरीदारी', 'Total Purchases')}</span>
                <ArrowUpRight className="w-4 h-4 text-slate-400 shrink-0" />
              </div>
              <div className="mt-1.5 text-lg sm:text-2xl font-bold text-slate-900 font-mono tabular-nums">
                {formatINR(summary.totalGoods)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                {pick('दिया गया सामान', 'Goods Provided')}
              </div>
            </div>

            <div className="rounded-xl bg-white border border-slate-200 p-3.5 sm:p-4">
              <div className="flex items-center justify-between gap-2 text-xs sm:text-sm text-emerald-700 font-medium">
                <span>{pick('कुल जमा', 'Total Deposits')}</span>
                <ArrowDownLeft className="w-4 h-4 text-emerald-600 shrink-0" />
              </div>
              <div className="mt-1.5 text-lg sm:text-2xl font-bold text-emerald-700 font-mono tabular-nums">
                {formatINR(summary.totalDeposit)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                {pick('प्राप्त भुगतान', 'Payment Deposit')}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Scrollable 16:9 Promo / Greeting Banner (GIF / PNG / JPG) */}
      {showPromoBanner && (
        <section>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-bold text-slate-900">
              {pick('विशेष सूचना एवं त्योहार ऑफर', 'Special Offers & Greetings')}
            </h3>
            {promoClickable && (
              <span className="text-xs font-medium text-amber-700">
                {pick('उत्पाद देखने के लिए टैप करें', 'Tap to view product')}
              </span>
            )}
          </div>

          {promoClickable ? (
            <button
              type="button"
              onClick={() =>
                onPromoClick(
                  shopProfile?.promo_linked_product_id ?? null,
                  shopProfile?.promo_target_search ?? null
                )
              }
              className="group relative block w-full aspect-video rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 shadow-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600"
            >
              <img
                src={promoBannerSource}
                alt={pick('विशेष ऑफर बैनर', 'Special Offer Banner')}
                referrerPolicy="no-referrer"
                onError={() => setPromoImgError(true)}
                className="w-full h-full object-cover group-hover:scale-[1.01] transition-transform duration-200"
              />
              <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-xl bg-brand/90 px-3 py-1.5 text-xs font-semibold text-amber-300 backdrop-blur-sm">
                <span>{pick('प्रोडक्ट देखें', 'View Product')}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </span>
            </button>
          ) : (
            <div className="w-full aspect-video rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 shadow-sm cursor-default">
              <img
                src={promoBannerSource}
                alt={pick('बधाई एवं ऑफर बैनर', 'Greeting & Offer Banner')}
                referrerPolicy="no-referrer"
                onError={() => setPromoImgError(true)}
                className="w-full h-full object-cover"
              />
            </div>
          )}
        </section>
      )}

      {/* Transactions Ledger & Filters */}
      <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                  {pick('लेन-देन खाता विवरण', 'Transaction Ledger')}
                </h3>
                <p className="text-xs text-slate-500 tabular-nums">
                  {pick(
                    `कुल ${filteredBills.length} प्रविष्टियाँ`,
                    `Total ${filteredBills.length} entries`
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleDownloadPdf()}
                disabled={pdfLoading}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand hover:bg-brand-hover disabled:opacity-60 px-3 py-2 min-h-[40px] text-xs font-semibold text-amber-300 shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title={pick('PDF स्टेटमेंट डाउनलोड करें', 'Download PDF Statement')}
              >
                {pdfLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileDown className="w-3.5 h-3.5" />
                )}
                <span>
                  {pdfLoading
                    ? pick('PDF बन रहा है...', 'Creating PDF...')
                    : pick('PDF स्टेटमेंट', 'PDF Statement')}
                </span>
              </button>
            </div>
            {pdfError && (
              <p
                role="alert"
                className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-medium text-red-800"
              >
                {pdfError}
              </p>
            )}

            {/* Transaction Type Segmented Tabs + Compact Search Toggle Icon */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {(['ALL', 'GOODS_PROVIDED', 'PAYMENT_DEPOSIT', 'GOODS_RETURNED'] as FilterType[]).map(
                (type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setFilterType(type)}
                    className={`px-3 sm:px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      filterType === type
                        ? 'bg-brand text-amber-300'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {filterLabels[type]}
                  </button>
                )
              )}

              <button
                type="button"
                onClick={() => {
                  if (searchOpen || isSearchActive) {
                    setLedgerSearch('');
                    setSearchOpen(false);
                  } else {
                    setSearchOpen(true);
                    window.requestAnimationFrame(() => {
                      searchInputRef.current?.focus();
                    });
                  }
                }}
                aria-expanded={searchOpen || isSearchActive}
                aria-label={
                  searchOpen || isSearchActive
                    ? pick('खोज बॉक्स बंद करें', 'Close search box')
                    : pick('लेन-देन में खोजें', 'Search ledger entries')
                }
                title={pick('लेन-देन में खोजें', 'Search ledger entries')}
                className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center shrink-0 transition-colors shadow-xs cursor-pointer ${
                  searchOpen || isSearchActive
                    ? 'bg-brand text-amber-300 border border-brand-border'
                    : 'bg-gradient-to-br from-amber-300 to-amber-400 hover:from-amber-200 hover:to-amber-300 text-brand-deep border border-amber-500/40'
                }`}
              >
                {searchOpen || isSearchActive ? (
                  <X className="w-4 h-4" strokeWidth={2.5} />
                ) : (
                  <Search className="w-4 h-4" strokeWidth={2.5} />
                )}
              </button>
            </div>

            {/* Expandable Search Box (Opens only when Search icon is tapped) */}
            {(searchOpen || isSearchActive) && (
              <div className="relative animate-sbb-slide-down">
                <Search className="w-4 h-4 text-brand absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={ledgerSearch}
                  onChange={(e) => setLedgerSearch(e.target.value)}
                  placeholder={pick(
                    'बर्तन, नोट, राशि या तारीख खोजें...',
                    'Search item, note, amount or date...'
                  )}
                  aria-label={pick('लेन-देन में खोजें', 'Search ledger entries')}
                  className="w-full rounded-xl border border-brand/30 bg-white pl-10 pr-9 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-brand focus:outline-none shadow-2xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (ledgerSearch) {
                      setLedgerSearch('');
                      searchInputRef.current?.focus();
                    } else {
                      setSearchOpen(false);
                    }
                  }}
                  aria-label={pick('खोज हटाएं', 'Clear search')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Month-wise Filter */}
            <div className="relative">
              <Calendar className="w-4 h-4 text-brand absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                ref={monthSelectRef}
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                aria-label={pick('महीने के हिसाब से देखें', 'Filter by month')}
                className="w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-9 py-2.5 text-sm font-medium text-slate-800 focus:bg-white focus:border-brand focus:outline-none cursor-pointer"
              >
                <option value="ALL">
                  {pick('सभी महीने (नवीनतम 10)', 'All Months (Latest 10)')}
                </option>
                {availableMonths.map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.label} ({m.count})
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {(selectedMonth !== 'ALL' || isSearchActive) && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-brand-surface border border-amber-200/80 px-3 py-2 text-xs">
                <span className="text-slate-700 font-medium">
                  {selectedMonth !== 'ALL' && (
                    <>
                      {pick('चयनित महीना:', 'Selected Month:')}{' '}
                      <strong className="text-brand">
                        {formatMonthLabel(selectedMonth, lang)}
                      </strong>
                      {isSearchActive ? ' · ' : ' '}
                    </>
                  )}
                  {isSearchActive && (
                    <>
                      {pick('खोज:', 'Search:')}{' '}
                      <strong className="text-brand">
                        “{ledgerSearch.trim()}”
                      </strong>{' '}
                    </>
                  )}
                  ({filteredBills.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMonth('ALL');
                    setLedgerSearch('');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition-colors cursor-pointer"
                >
                  <X className="w-3 h-3" />
                  <span>{pick('फ़िल्टर हटाएं', 'Clear')}</span>
                </button>
              </div>
            )}
          </div>

          {/* Transaction List */}
          {loading && transactions.length === 0 ? (
            <div
              aria-busy="true"
              aria-label={pick('खाता विवरण लोड हो रहा है...', 'Loading ledger...')}
              className="p-3 sm:p-4 space-y-2.5"
            >
              {[0, 1, 2, 3, 4].map((idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200/80 bg-[#FBF9F5] p-3.5 sm:p-4 flex items-center justify-between gap-3"
                >
                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <div className="h-3.5 w-20 rounded-md sbb-shimmer" />
                      <div className="h-3 w-24 rounded-md sbb-shimmer" />
                    </div>
                    <div className="h-4 w-3/4 max-w-[240px] rounded-md sbb-shimmer" />
                    <div className="h-3 w-1/2 max-w-[150px] rounded-md sbb-shimmer" />
                  </div>
                  <div className="space-y-2 text-right shrink-0">
                    <div className="h-5 w-20 rounded-md sbb-shimmer ml-auto" />
                    <div className="h-3 w-14 rounded-md sbb-shimmer ml-auto" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredBills.length === 0 &&
            !(
              hasOpeningBalanceSection &&
              selectedMonth === 'ALL' &&
              filterType === 'ALL' &&
              !isSearchActive
            ) ? (
            <div className="p-10 text-center text-sm text-slate-500">
              {isSearchActive
                ? pick(
                    `"${ledgerSearch.trim()}" से मेल खाने वाला कोई लेन-देन नहीं मिला।`,
                    `No transactions matching "${ledgerSearch.trim()}".`
                  )
                : pick(
                    'इस फ़िल्टर या महीने के अंतर्गत कोई लेन-देन नहीं मिला।',
                    'No transactions found for this filter or month.'
                  )}
            </div>
          ) : (
            (() => {
              const renderBillCard = (bill: LedgerBillGroup) => {
                const isDeposit = bill.type === 'PAYMENT_DEPOSIT';
                const isReturn = bill.type === 'GOODS_RETURNED';
                const isCredit = isDeposit || isReturn;

                const rowThemeClass = isDeposit
                  ? 'bg-emerald-50/60 hover:bg-emerald-50 border-emerald-200/70 border-l-emerald-500'
                  : isReturn
                  ? 'bg-amber-50/60 hover:bg-amber-50 border-amber-200/70 border-l-amber-500'
                  : 'bg-rose-50/55 hover:bg-rose-50 border-rose-200/70 border-l-rose-500';

                const typeLabelClass = isDeposit
                  ? 'font-semibold text-emerald-700'
                  : isReturn
                  ? 'font-semibold text-amber-800'
                  : 'font-semibold text-rose-800';

                const amountClass = isDeposit
                  ? 'text-emerald-700'
                  : isReturn
                  ? 'text-amber-700'
                  : 'text-rose-800';

                // Compact single-line expandable row for Returned Goods (strikethrough item name, tap to view details)
                if (isReturn) {
                  const isReturnExpanded =
                    isSearchActive || Boolean(expandedBillIds[bill.id]);
                  const returnItemNames = bill.items.map(
                    (it) =>
                      (it.item_description || '').trim() ||
                      pick('सामान वापसी', 'Goods Returned')
                  );
                  const compactTitle = bill.isMultiItem
                    ? `${returnItemNames.slice(0, 2).join(', ')}${
                        returnItemNames.length > 2
                          ? ` +${returnItemNames.length - 2}`
                          : ''
                      }`
                    : returnItemNames[0];
                  const hasTimePrecision = /\d{1,2}:\d{2}/.test(
                    (bill.date || '').trim()
                  );

                  return (
                    <div
                      key={bill.id}
                      className={`rounded-xl border border-l-[3px] overflow-hidden transition-colors ${rowThemeClass}`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleBillExpanded(bill.id)}
                        aria-expanded={isReturnExpanded}
                        className="w-full text-left px-3 py-2.5 sm:px-3.5 sm:py-2.5 flex items-center justify-between gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-500/40"
                      >
                        <div className="min-w-0 flex-1 flex items-center gap-2">
                          <RotateCcw className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                          <span className="min-w-0 truncate text-xs sm:text-sm font-semibold text-slate-700 line-through decoration-amber-700/80 decoration-[1.5px]">
                            {compactTitle}
                          </span>
                          <span className="text-[10px] font-bold text-amber-900 bg-amber-100/90 border border-amber-300/70 rounded px-1.5 py-0.5 shrink-0 whitespace-nowrap tabular-nums">
                            {bill.isMultiItem
                              ? pick(
                                  `वापसी · ${bill.items.length}`,
                                  `Return · ${bill.items.length}`
                                )
                              : pick('वापसी', 'Returned')}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="font-mono font-bold text-sm sm:text-base tabular-nums whitespace-nowrap text-amber-700">
                            -{formatINR(bill.totalAmount)}
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 text-amber-800/80 transition-transform duration-200 ${
                              isReturnExpanded ? 'rotate-180' : ''
                            }`}
                          />
                        </div>
                      </button>

                      {isReturnExpanded && (
                        <div className="px-3 pb-3 sm:px-3.5 sm:pb-3.5 pt-0 animate-sbb-fade-in">
                          <div className="rounded-lg bg-white/95 border border-amber-200/80 divide-y divide-slate-100 overflow-hidden shadow-2xs">
                            <div className="px-3 py-2 bg-amber-50/70 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs">
                              <span className="font-bold text-amber-900 inline-flex items-center gap-1.5">
                                <RotateCcw className="w-3 h-3 shrink-0" />
                                <span>
                                  {pick('सामान वापसी विवरण', 'Returned Item Details')}
                                </span>
                              </span>
                              <span className="text-slate-600 font-medium tabular-nums">
                                {pick('वापसी तारीख:', 'Returned On:')}{' '}
                                {hasTimePrecision
                                  ? formatHindiDateTime(bill.date, lang)
                                  : formatHindiDate(bill.date, lang)}
                              </span>
                            </div>

                            {bill.items.map((item, idx) => {
                              const origPurchase = findOriginalPurchaseForReturn(
                                item,
                                purchaseTransactions
                              );
                              return (
                                <div
                                  key={item.id}
                                  className="px-3 py-2.5 space-y-1.5"
                                >
                                  <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0 flex-1">
                                      <div className="text-xs sm:text-sm font-semibold text-slate-800 break-words">
                                        {bill.isMultiItem && (
                                          <span className="text-slate-400 font-mono mr-1.5 tabular-nums">
                                            {idx + 1}.
                                          </span>
                                        )}
                                        <span className="line-through decoration-amber-700/80 decoration-[1.5px]">
                                          {item.item_description ||
                                            pick(
                                              'विवरण उपलब्ध नहीं',
                                              'No description'
                                            )}
                                        </span>
                                      </div>

                                      <div className="mt-1 text-[11px] sm:text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                        {item.quantity != null && (
                                          <span className="tabular-nums">
                                            {pick('मात्रा:', 'Qty:')}{' '}
                                            <strong className="text-slate-800">
                                              {item.quantity}{' '}
                                              {item.unit_type || ''}
                                            </strong>
                                          </span>
                                        )}
                                        {item.unit_price != null &&
                                          item.unit_price > 0 && (
                                            <>
                                              {item.quantity != null && (
                                                <span aria-hidden="true">·</span>
                                              )}
                                              <span className="tabular-nums">
                                                {pick('दर:', 'Rate:')}{' '}
                                                <strong className="text-slate-800">
                                                  {formatINR(item.unit_price)}
                                                </strong>
                                              </span>
                                            </>
                                          )}
                                      </div>
                                    </div>

                                    <div className="text-right font-mono font-bold text-sm sm:text-base tabular-nums whitespace-nowrap shrink-0 text-amber-700">
                                      -{formatINR(item.total_amount)}
                                    </div>
                                  </div>

                                  {origPurchase && (
                                    <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-2.5 py-1.5 text-[11px] text-slate-700 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                      <span className="font-semibold text-slate-500">
                                        {pick('खरीदी विवरण:', 'Original Purchase:')}
                                      </span>
                                      <span className="tabular-nums">
                                        {pick('तारीख:', 'Date:')}{' '}
                                        <strong className="text-slate-900">
                                          {formatHindiDate(
                                            origPurchase.date,
                                            lang
                                          )}
                                        </strong>
                                      </span>
                                      <span aria-hidden="true">·</span>
                                      <span className="tabular-nums">
                                        {pick('राशि:', 'Amount:')}{' '}
                                        <strong className="text-slate-900">
                                          {formatINR(origPurchase.total_amount)}
                                        </strong>
                                      </span>
                                      {origPurchase.quantity != null && (
                                        <>
                                          <span aria-hidden="true">·</span>
                                          <span className="tabular-nums">
                                            {pick('मात्रा:', 'Qty:')}{' '}
                                            {origPurchase.quantity}{' '}
                                            {origPurchase.unit_type || ''}
                                          </span>
                                        </>
                                      )}
                                    </div>
                                  )}

                                  {item.notes && (
                                    <div className="text-[11px] sm:text-xs text-slate-600 bg-amber-50/40 rounded-md px-2 py-1 border border-amber-100">
                                      <span className="font-semibold text-slate-700">
                                        {pick('नोट:', 'Note:')}
                                      </span>{' '}
                                      {item.notes}
                                    </div>
                                  )}
                                </div>
                              );
                            })}

                            <div className="px-3 py-2 bg-slate-50/90 flex items-center justify-between gap-2 text-xs">
                              <span className="font-semibold text-slate-600">
                                {bill.isMultiItem
                                  ? pick(
                                      `कुल वापसी (${bill.items.length} आइटम)`,
                                      `Total Returned (${bill.items.length} items)`
                                    )
                                  : pick(
                                      'वापसी राशि (बकाया से कम)',
                                      'Returned Amount (Deducted)'
                                    )}
                              </span>
                              <span className="font-mono font-extrabold text-sm sm:text-base tabular-nums text-amber-700">
                                -{formatINR(bill.totalAmount)}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                }

                if (!bill.isMultiItem) {
                  const tx = bill.items[0];
                  return (
                    <div
                      key={bill.id}
                      className={`rounded-xl border border-l-[3px] px-3.5 py-3 sm:px-4 sm:py-3.5 flex items-start justify-between gap-3 transition-colors ${rowThemeClass}`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
                          <span>{formatHindiDate(tx.date, lang)}</span>
                          <span aria-hidden="true">·</span>
                          <span className={typeLabelClass}>
                            {getTransactionTypeHindi(tx.type, lang)}
                          </span>
                        </div>
                        <div className="mt-1 text-sm font-semibold text-slate-900 break-words">
                          {tx.item_description ||
                            pick('विवरण उपलब्ध नहीं', 'No description')}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-600 flex flex-wrap items-center gap-x-2">
                          {tx.quantity != null && (
                            <span className="tabular-nums">
                              {pick('मात्रा:', 'Qty:')} {tx.quantity}{' '}
                              {tx.unit_type || ''}
                            </span>
                          )}
                          {tx.unit_price != null && tx.unit_price > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                {pick('दर:', 'Rate:')} {formatINR(tx.unit_price)}
                              </span>
                            </>
                          )}
                          {tx.notes && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{tx.notes}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div
                        className={`text-right font-mono font-extrabold text-lg sm:text-xl leading-tight tabular-nums whitespace-nowrap shrink-0 ${amountClass}`}
                      >
                        {isCredit ? '-' : '+'}
                        {formatINR(tx.total_amount)}
                      </div>
                    </div>
                  );
                }

                const isExpanded =
                  isSearchActive || Boolean(expandedBillIds[bill.id]);
                const itemNames = bill.items
                  .map(
                    (it) =>
                      (it.item_description || '').trim() ||
                      pick('सामान', 'Item')
                  );
                const previewNames = itemNames.slice(0, 3).join(', ');
                const extraNamesCount = Math.max(0, itemNames.length - 3);
                const badgeClass = isReturn
                  ? 'bg-amber-100 text-amber-900 border-amber-300/80'
                  : 'bg-rose-100 text-rose-900 border-rose-300/80';

                return (
                  <div
                    key={bill.id}
                    className={`rounded-xl border border-l-[3px] overflow-hidden transition-colors ${rowThemeClass}`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleBillExpanded(bill.id)}
                      aria-expanded={isExpanded}
                      className="w-full text-left px-3.5 py-3 sm:px-4 sm:py-3.5 flex items-start justify-between gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/30"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
                          <span>{formatHindiDate(bill.date, lang)}</span>
                          <span aria-hidden="true">·</span>
                          <span className={typeLabelClass}>
                            {getTransactionTypeHindi(bill.type, lang)}
                          </span>
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold tabular-nums ${badgeClass}`}
                          >
                            {pick(
                              `${bill.items.length} आइटम`,
                              `${bill.items.length} items`
                            )}
                          </span>
                        </div>
                        <div className="mt-1 text-sm font-semibold text-slate-900 break-words">
                          {previewNames}
                          {extraNamesCount > 0 && (
                            <span className="text-slate-500 font-medium">
                              {' '}
                              {pick(
                                `+${extraNamesCount} और`,
                                `+${extraNamesCount} more`
                              )}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-brand">
                          <span>
                            {isExpanded
                              ? pick('विवरण छुपाएं', 'Hide details')
                              : pick(
                                  'सभी आइटम देखने के लिए टैप करें',
                                  'Tap to view all items'
                                )}
                          </span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform duration-200 ${
                              isExpanded ? 'rotate-180' : ''
                            }`}
                          />
                        </div>
                      </div>

                      <div
                        className={`text-right font-mono font-extrabold text-lg sm:text-xl leading-tight tabular-nums whitespace-nowrap shrink-0 ${amountClass}`}
                      >
                        {isCredit ? '-' : '+'}
                        {formatINR(bill.totalAmount)}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="px-3.5 pb-3.5 sm:px-4 sm:pb-4 pt-0 animate-sbb-fade-in">
                        <div className="rounded-lg bg-white/95 border border-slate-200/80 divide-y divide-slate-100 overflow-hidden shadow-2xs">
                          {bill.items.map((item, idx) => (
                            <div
                              key={item.id}
                              className="px-3 py-2.5 flex items-start justify-between gap-3"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="text-xs sm:text-sm font-semibold text-slate-900 break-words">
                                  <span className="text-slate-400 font-mono mr-1.5 tabular-nums">
                                    {idx + 1}.
                                  </span>
                                  {item.item_description ||
                                    pick('विवरण उपलब्ध नहीं', 'No description')}
                                </div>
                                {(item.quantity != null ||
                                  (item.unit_price != null &&
                                    item.unit_price > 0) ||
                                  item.notes) && (
                                  <div className="mt-0.5 pl-4 text-[11px] sm:text-xs text-slate-600 flex flex-wrap items-center gap-x-2">
                                    {item.quantity != null && (
                                      <span className="tabular-nums">
                                        {pick('मात्रा:', 'Qty:')}{' '}
                                        {item.quantity} {item.unit_type || ''}
                                      </span>
                                    )}
                                    {item.unit_price != null &&
                                      item.unit_price > 0 && (
                                        <>
                                          {item.quantity != null && (
                                            <span aria-hidden="true">·</span>
                                          )}
                                          <span className="tabular-nums">
                                            {pick('दर:', 'Rate:')}{' '}
                                            {formatINR(item.unit_price)}
                                          </span>
                                        </>
                                      )}
                                    {item.notes && (
                                      <>
                                        {(item.quantity != null ||
                                          (item.unit_price != null &&
                                            item.unit_price > 0)) && (
                                          <span aria-hidden="true">·</span>
                                        )}
                                        <span>{item.notes}</span>
                                      </>
                                    )}
                                  </div>
                                )}
                              </div>
                              <div
                                className={`text-right font-mono font-bold text-base sm:text-lg tabular-nums whitespace-nowrap shrink-0 ${amountClass}`}
                              >
                                {formatINR(item.total_amount)}
                              </div>
                            </div>
                          ))}

                          <div className="px-3 py-2 bg-slate-50/90 flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-slate-600">
                              {pick(
                                `कुल (${bill.items.length} आइटम)`,
                                `Total (${bill.items.length} items)`
                              )}
                            </span>
                            <span
                              className={`font-mono font-extrabold text-base sm:text-lg tabular-nums ${amountClass}`}
                            >
                              {isCredit ? '-' : '+'}
                              {formatINR(bill.totalAmount)}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              };

              return (
                <div className="p-3 sm:p-4 space-y-2">
                  {primaryBills.map(renderBillCard)}

                  {/* Collapsible Dropdown for Next Entries (Entries 11 to 20 max in ALL view) */}
                  {dropdownBills.length > 0 && (
                    <div className="pt-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setShowMoreTransactions((prev) => !prev)
                        }
                        aria-expanded={showMoreTransactions}
                        className="w-full min-h-[42px] rounded-xl border border-brand-border/25 bg-brand-surface hover:bg-amber-50/80 px-4 py-2.5 flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold text-brand transition-colors cursor-pointer"
                      >
                        <span>
                          {showMoreTransactions
                            ? pick(
                                'अतिरिक्त लेन-देन छुपाएं',
                                'Hide Extra Transactions'
                              )
                            : pick(
                                `और लेन-देन देखें (अगली ${dropdownBills.length} प्रविष्टियाँ)`,
                                `View More Transactions (Next ${dropdownBills.length})`
                              )}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 transition-transform duration-200 ${
                            showMoreTransactions ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {showMoreTransactions && (
                        <div className="mt-2 space-y-2">
                          {dropdownBills.map(renderBillCard)}
                        </div>
                      )}

                      {hiddenOlderCount > 0 && showMoreTransactions && (
                        <div className="mt-2.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3.5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-600">
                          <span>
                            {pick(
                              `और ${hiddenOlderCount} प्रविष्टियाँ देखने के लिए ऊपर से कोई भी महीना चुनें।`,
                              `Select any month above to view all ${hiddenOlderCount} more entries.`
                            )}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              monthSelectRef.current?.scrollIntoView({
                                behavior: 'smooth',
                                block: 'center',
                              });
                              monthSelectRef.current?.focus();
                            }}
                            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand hover:bg-brand-hover px-3 py-1.5 text-[11px] font-semibold text-amber-300 transition-colors shrink-0 cursor-pointer"
                          >
                            <Calendar className="w-3.5 h-3.5" />
                            <span>{pick('महीना चुनें', 'Select Month')}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Carried-forward Opening Balance row (clean accounting entry, no window mention) */}
                  {hasOpeningBalanceSection &&
                    ledgerMeta &&
                    selectedMonth === 'ALL' &&
                    filterType === 'ALL' &&
                    !isSearchActive && (
                      <div className="rounded-xl bg-amber-50/85 border border-amber-300/80 border-l-[3px] border-l-amber-600 px-3.5 py-3 sm:px-4 flex items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-amber-950">
                            <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                            <span>
                              {ledgerMeta.openingBalance < 0
                                ? pick('पिछला अग्रिम शेष', 'Opening Advance')
                                : pick('पिछला शेष', 'Opening Balance')}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-amber-900/80">
                            {pick(
                              'पिछले खाते का आगे लाया गया शेष',
                              'Previous balance brought forward'
                            )}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <div
                            className={`font-mono font-extrabold text-lg sm:text-xl leading-tight tabular-nums whitespace-nowrap ${
                              ledgerMeta.openingBalance < 0
                                ? 'text-emerald-700'
                                : ledgerMeta.openingBalance > 0
                                ? 'text-brand'
                                : 'text-slate-700'
                            }`}
                          >
                            {ledgerMeta.openingBalance < 0 ? '-' : ''}
                            {formatINR(Math.abs(ledgerMeta.openingBalance))}
                          </div>
                        </div>
                      </div>
                    )}
                </div>
              );
            })()
          )}

          {/* Subtle bottom contact prompt at the end of ledger list */}
          {showEndScrollNotice && (
            <div className="border-t border-slate-200 bg-slate-50/60 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
              <p className="text-xs text-slate-600 leading-relaxed">
                {pick(
                  'इससे अधिक का डेटा मंगवाने के लिए आप दुकानदार से संपर्क करें।',
                  'To request older records, please contact the shopkeeper.'
                )}
              </p>
              <a
                href={olderLedgerWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 min-h-[38px] text-xs font-bold shadow-2xs transition-colors whitespace-nowrap shrink-0"
              >
                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {pick('दुकानदार से संपर्क करें', 'Contact Shopkeeper')}
                </span>
              </a>
            </div>
          )}
      </section>

      {/* Digital / Computerized Ledger Trial Disclaimer */}
      <section
        aria-label={pick('महत्वपूर्ण सूचना', 'Important Note')}
        className="rounded-2xl bg-amber-50/70 border border-amber-200/90 px-4 py-3 sm:px-5 sm:py-3.5"
      >
        <div className="flex items-start gap-2.5">
          <span className="w-7 h-7 rounded-lg bg-amber-100 border border-amber-200 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
            <Info className="w-4 h-4" />
          </span>
          <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed">
            <strong className="font-bold text-amber-950">
              {pick('नोट:', 'Note:')}
            </strong>{' '}
            {pick(
              'यह एक कंप्यूटरीकृत (डिजिटल) बहीखाता प्रणाली है, जो वर्तमान में परीक्षण (ट्रायल) चरण में है। खाता विवरण या बकाया राशि में किसी भी प्रकार की त्रुटि अथवा अंतर प्रतीत होने पर कृपया पुष्टि व सुधार के लिए स्क्रीन के किनारे बने संपर्क आइकॉन (📞) पर टैप करके कॉल या व्हाट्सएप के माध्यम से दुकानदार से संपर्क करें।',
              'This is a computerized (digital) ledger system currently in its trial phase. In case of any entry error or balance discrepancy, please tap the contact icon (📞) on the side of the screen to reach the shopkeeper via Call or WhatsApp for verification and correction.'
            )}
          </p>
        </div>
      </section>

      {/* Tap-to-Open Payment QR Code Modal (portaled to document.body so it always centers over full viewport) */}
      {qrModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={pick('QR कोड द्वारा भुगतान करें', 'Pay via QR Code')}
            onClick={() => setQrModalOpen(false)}
            className="fixed inset-0 z-[70] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 animate-sbb-fade-in"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm max-h-[90vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden animate-sbb-slide-down"
            >
              <div className="bg-brand text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-white/10 text-amber-300 flex items-center justify-center shrink-0">
                    <QrCode className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold text-amber-300 truncate">
                      {pick('QR कोड द्वारा भुगतान करें', 'Pay via QR Code')}
                    </h4>
                    <p className="text-[11px] text-white/80 truncate">
                      {shopName}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setQrModalOpen(false)}
                  className="min-h-[38px] min-w-[38px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white shrink-0 cursor-pointer"
                  aria-label={pick('बंद करें', 'Close')}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 overflow-y-auto">
              {summary.netBalance > 0 && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 flex items-center justify-between text-xs">
                  <span className="font-semibold text-amber-900">
                    {pick('कुल देय बकाया', 'Total Due Balance')}
                  </span>
                  <span className="font-mono font-bold text-brand text-sm tabular-nums">
                    {formatINR(summary.netBalance)}
                  </span>
                </div>
              )}

              {activeQrUrl ? (
                <>
                  <div className="rounded-2xl bg-white border-2 border-amber-200/90 p-3 flex items-center justify-center shadow-inner">
                    <img
                      src={activeQrUrl}
                      alt={`${shopName} UPI QR Code`}
                      referrerPolicy="no-referrer"
                      onError={() => {
                        setFailedQrUrls((prev) => ({
                          ...prev,
                          [activeQrUrl]: true,
                        }));
                      }}
                      className="w-full max-w-[260px] max-h-[320px] object-contain rounded-lg"
                    />
                  </div>

                  <p className="text-center text-xs text-slate-600 leading-relaxed">
                    {pick(
                      'Paytm, PhonePe, Google Pay या किसी भी UPI ऐप से यह QR कोड स्कैन करके भुगतान करें।',
                      'Scan this QR code using Paytm, PhonePe, Google Pay, or any UPI app to pay.'
                    )}
                  </p>
                </>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center space-y-2">
                  <QrCode className="w-9 h-9 text-slate-400 mx-auto" />
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {pick(
                      'दुकान का QR कोड अभी अपडेट किया जा रहा है। नीचे दी गई UPI ID से भुगतान करें या दुकान पर संपर्क करें।',
                      'Shop QR code is currently being updated. Please pay via the UPI ID below or contact the shop.'
                    )}
                  </p>
                  {!effectiveUpiId && (
                    <a
                      href={`tel:${shopPhone.replace(/\s+/g, '')}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 hover:text-amber-800"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span className="tabular-nums">{shopPhone}</span>
                    </a>
                  )}
                </div>
              )}

              <div className="space-y-2.5">
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 border-l-4 border-l-emerald-600 px-3.5 py-3 flex items-start gap-2.5">
                  <MessageCircle className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <p className="text-xs font-medium text-emerald-950 leading-relaxed">
                    {pick(
                      'QR कोड से भुगतान करने के पश्चात पेमेंट का स्क्रीनशॉट या पेमेंट की जानकारी WhatsApp पर दुकानदार को जरूर भेजें।',
                      'After paying via QR code, please make sure to send the payment screenshot or payment details to the shopkeeper on WhatsApp.'
                    )}
                  </p>
                </div>

                {effectiveUpiId && (
                  <p className="text-center text-xs font-semibold text-amber-900 bg-amber-50/90 border border-amber-200 rounded-xl px-3.5 py-2.5 leading-relaxed">
                    {pick(
                      'या नीचे दिए हुए UPI लिंक को कॉपी करके किसी भी UPI ऐप से पेमेंट कर सकते हैं।',
                      'Or copy the UPI link below to pay using any UPI app.'
                    )}
                  </p>
                )}

                {effectiveUpiId && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-semibold text-slate-800 truncate">
                      {effectiveUpiId}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyUpi()}
                      className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 shrink-0 cursor-pointer"
                    >
                      {copiedUpi ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{pick('कॉपी हुआ', 'Copied')}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>{pick('कॉपी', 'Copy')}</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>,
          document.body
        )}
    </div>
  );
};
