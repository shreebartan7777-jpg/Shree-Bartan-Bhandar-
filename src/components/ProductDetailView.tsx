import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  Check,
  Clock,
  Heart,
  IndianRupee,
  Layers,
  Lock,
  MessageCircle,
  Minus,
  Package,
  Phone,
  Plus,
  Ruler,
  Share2,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  SBB_WATERMARK_DATA_URI,
  ShopWatermarkPlaceholder,
} from './ShopWatermarkPlaceholder';
import {ImageZoomLightbox} from './ImageZoomLightbox';
import {useLanguage} from '../context/LanguageContext';
import {getPublicWebOrigin, isNativeApp} from '../lib/apiClient';
import {shareNativeContent} from '../lib/nativeAndroid';
import {
  formatINR,
  getCleanProductDescription,
  getProductPricing,
  getProductWarranty,
  getSimilarProducts,
  isAccountRestricted,
  isProductCashOnly,
  localizeCatalogText,
  parseImageUris,
} from '../lib/utils';
import type {Customer, Product, ShopProfile} from '../types/database';

interface ProductDetailViewProps {
  product: Product;
  allProducts?: Product[];
  customer: Customer | null;
  shopProfile: ShopProfile | null;
  isFavorite?: boolean;
  favoriteIds?: number[];
  onToggleFavorite?: (productId: number) => void;
  onSelectProduct?: (product: Product) => void;
  onBack: () => void;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  product,
  allProducts = [],
  customer,
  shopProfile,
  isFavorite = false,
  favoriteIds = [],
  onToggleFavorite,
  onSelectProduct,
  onBack,
}) => {
  const {lang, pick} = useLanguage();
  const images = useMemo(() => {
    const parsed = parseImageUris(product.image_uris, product.image_uri);
    return parsed.length > 0 ? parsed : [SBB_WATERMARK_DATA_URI];
  }, [product.image_uris, product.image_uri]);

  const [activeIdx, setActiveIdx] = useState(0);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const [zoomOpen, setZoomOpen] = useState(false);
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [shareCopied, setShareCopied] = useState(false);
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const mouseDragStartXRef = useRef<number | null>(null);
  const suppressNextClickRef = useRef(false);

  useEffect(() => {
    setActiveIdx(0);
    setQuantity(1);
    setZoomOpen(false);
    setServiceModalOpen(false);
    setShareCopied(false);
    if (carouselRef.current) {
      carouselRef.current.scrollTo({left: 0, behavior: 'auto'});
    }
  }, [product.id]);

  useEffect(() => {
    if (!serviceModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setServiceModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [serviceModalOpen]);

  const openZoom = useCallback(() => {
    setZoomOpen(true);
    const currentState =
      (window.history.state as Record<string, unknown> | null) || {};
    if (!currentState.sbbZoom) {
      const nextDepth =
        typeof currentState.depth === 'number' ? currentState.depth + 1 : 3;
      window.history.pushState(
        {...currentState, depth: nextDepth, sbbZoom: true},
        '',
        `#product-${product.id}-zoom`
      );
    }
  }, [product.id]);

  const closeZoom = useCallback(() => {
    const currentState = window.history.state as {sbbZoom?: boolean} | null;
    if (currentState?.sbbZoom) {
      window.history.back();
    } else {
      setZoomOpen(false);
    }
  }, []);

  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      const state = event.state as {sbbZoom?: boolean} | null;
      if (!state?.sbbZoom) {
        setZoomOpen(false);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const pricing = getProductPricing(product);
  const cashOnly = isProductCashOnly(product);
  const cleanDescription = useMemo(
    () => getCleanProductDescription(product.description),
    [product.description]
  );
  const restricted = customer ? isAccountRestricted(customer.status) : false;
  const shopName =
    shopProfile?.shop_name || pick('श्री बर्तन भंडार', 'Shree Bartan Bhandar');
  const shopPhone = shopProfile?.phone || '+91 78799 97777';
  const cleanShopDigits = shopPhone.replace(/\D/g, '');
  const whatsappNumber =
    cleanShopDigits.length === 10
      ? `91${cleanShopDigits}`
      : cleanShopDigits || '917879997777';

  const safeIdx = activeIdx < images.length ? activeIdx : 0;

  const localizedProductName =
    localizeCatalogText(product.name, lang) || product.name;
  const localizedCategory = product.category?.trim()
    ? localizeCatalogText(product.category, lang) || product.category.trim()
    : pick('बर्तन संग्रह', 'Utensils Collection');
  const metalSpec = product.metal_type?.trim()
    ? localizeCatalogText(product.metal_type, lang) || product.metal_type.trim()
    : pick('उच्च गुणवत्ता धातु', 'Premium Metal');
  const sizeSpec =
    product.size_spec?.trim() ||
    (product.unit
      ? `${pick('मानक', 'Standard')} (${product.unit})`
      : pick('मानक घरेलू साइज', 'Standard Household Size'));
  const warrantySpec =
    getProductWarranty(product) ||
    pick('दुकान मानक वारंटी', 'Standard Shop Warranty');

  const similarProducts = useMemo(
    () => getSimilarProducts(product, allProducts, 16),
    [product, allProducts]
  );
  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const goToSlide = useCallback(
    (idx: number, smooth = true) => {
      const clamped = Math.max(0, Math.min(images.length - 1, idx));
      setActiveIdx(clamped);
      const el = carouselRef.current;
      if (el && el.clientWidth > 0) {
        el.scrollTo({
          left: clamped * el.clientWidth,
          behavior: smooth ? 'smooth' : 'auto',
        });
      }
    },
    [images.length]
  );

  const handleCarouselScroll = useCallback(() => {
    const el = carouselRef.current;
    if (!el || el.clientWidth <= 0) return;
    const nextIdx = Math.round(el.scrollLeft / el.clientWidth);
    const clamped = Math.max(0, Math.min(images.length - 1, nextIdx));
    setActiveIdx((prev) => (prev === clamped ? prev : clamped));
  }, [images.length]);

  const handleCarouselMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0 || images.length <= 1) return;
    mouseDragStartXRef.current = e.clientX;
    suppressNextClickRef.current = false;
  };

  const handleCarouselMouseUp = (e: React.MouseEvent<HTMLDivElement>) => {
    if (mouseDragStartXRef.current === null) return;
    const dx = e.clientX - mouseDragStartXRef.current;
    mouseDragStartXRef.current = null;
    if (Math.abs(dx) > 40) {
      suppressNextClickRef.current = true;
      const nextIdx = dx < 0 ? safeIdx + 1 : safeIdx - 1;
      if (nextIdx >= 0 && nextIdx < images.length) {
        goToSlide(nextIdx, true);
      }
    }
  };

  const handlePhotoClick = () => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    openZoom();
  };

  const productShareUrl = useMemo(() => {
    const origin = getPublicWebOrigin();
    if (!origin) return '';
    return `${origin}/?productId=${encodeURIComponent(String(product.id))}`;
  }, [product.id]);

  const handleShare = async () => {
    const shareUrl = productShareUrl || window.location.href;
    const cashSuffix = cashOnly
      ? ` (${pick('केवल नकद / उधारी नहीं', 'Only Cash / No Credit')})`
      : '';
    const shareText = `${localizedProductName} — ${formatINR(
      pricing.sellingPrice
    )}${cashSuffix} | ${shopName} (${pick('रांझी, जबलपुर', 'Ranjhi, Jabalpur')})`;
    if (isNativeApp()) {
      const shared = await shareNativeContent({
        title: localizedProductName,
        text: shareText,
        url: shareUrl,
      });
      if (shared) return;
    }
    if (navigator.share) {
      try {
        await navigator.share({
          title: localizedProductName,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const whatsappUrl = useMemo(() => {
    const orderProductLabel =
      localizedProductName !== product.name
        ? `${localizedProductName} (${product.name})`
        : product.name;
    const lines =
      lang === 'en'
        ? [
            ...(productShareUrl ? [productShareUrl, ''] : []),
            `Hello ${shopName}, I would like to order this item:`,
            `• Product ID: #${product.id}`,
            `• Product: ${orderProductLabel}`,
            `• Qty: ${quantity} ${product.unit || 'Pcs'}`,
            `• Price: ${formatINR(pricing.sellingPrice)} each (Est. Total: ${formatINR(
              pricing.sellingPrice * quantity
            )})`,
            ...(cashOnly
              ? [`• Payment Terms: Only Cash Available (Not available on credit)`]
              : []),
            `• Metal: ${metalSpec} | Size: ${sizeSpec}`,
            ...(customer
              ? [
                  `--- Customer Details ---`,
                  `• Name: ${customer.name}`,
                  `• Mobile: ${customer.phone || '—'}`,
                  `• Book/Page: ${customer.book_number || '—'} / ${
                    customer.page_number || '—'
                  }`,
                ]
              : [`• Mode: Guest Catalog Inquiry`]),
          ]
        : [
            ...(productShareUrl ? [productShareUrl, ''] : []),
            `नमस्ते ${shopName}, मुझे इस बर्तन के बारे में जानकारी चाहिए:`,
            `• प्रोडक्ट ID: #${product.id}`,
            `• उत्पाद: ${orderProductLabel}`,
            `• मात्रा: ${quantity} ${product.unit || 'Pcs'}`,
            `• मूल्य: ${formatINR(pricing.sellingPrice)} प्रति इकाई (कुल अनुमानित: ${formatINR(
              pricing.sellingPrice * quantity
            )})`,
            ...(cashOnly
              ? [`• भुगतान शर्त: केवल नकद (यह सामान उधारी में उपलब्ध नहीं है)`]
              : []),
            `• धातु: ${metalSpec} | साइज: ${sizeSpec}`,
            ...(customer
              ? [
                  `--- ग्राहक विवरण ---`,
                  `• नाम: ${customer.name}`,
                  `• मोबाइल: ${customer.phone || '—'}`,
                  `• बही/पेज नं.: ${customer.book_number || '—'} / ${
                    customer.page_number || '—'
                  }`,
                ]
              : [`• मोड: गेस्ट कैटलॉग पूछताछ`]),
          ];
    return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
      lines.join('\n')
    )}`;
  }, [
    lang,
    productShareUrl,
    shopName,
    product.id,
    localizedProductName,
    product.name,
    product.unit,
    quantity,
    pricing.sellingPrice,
    cashOnly,
    metalSpec,
    sizeSpec,
    customer,
    whatsappNumber,
  ]);

  return (
    <div className="pb-24 lg:pb-10">
      {/* Top Action Strip */}
      <div className="flex items-center justify-between gap-3 mb-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-xl bg-white border border-slate-200 px-3.5 py-2 min-h-[44px] text-xs sm:text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{pick('कैटलॉग पर वापस', 'Back to Catalog')}</span>
        </button>

        <div className="flex items-center gap-2">
          {onToggleFavorite && (
            <button
              type="button"
              onClick={() => onToggleFavorite(product.id)}
              aria-pressed={isFavorite}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 min-h-[44px] text-xs font-semibold transition-colors cursor-pointer ${
                isFavorite
                  ? 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                  : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
              }`}
            >
              <Heart
                className={`w-4 h-4 ${
                  isFavorite ? 'fill-rose-600 text-rose-600' : 'text-rose-500'
                }`}
              />
              <span>
                {isFavorite
                  ? pick('पसंदीदा', 'Saved')
                  : pick('सहेजें', 'Save')}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleShare()}
            className="inline-flex items-center gap-2 rounded-xl bg-white border border-slate-200 px-3.5 py-2 min-h-[44px] text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            {shareCopied ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" />
                <span>{pick('लिंक कॉपी हुआ', 'Link Copied')}</span>
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4 text-amber-600" />
                <span>{pick('शेयर करें', 'Share')}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Contiguous Product Detail Module */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Swipeable Multi-Photo Carousel + Zoom Trigger */}
        <section className="lg:col-span-6 space-y-3">
          <div className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden bg-slate-50 border border-slate-200">
            <div
              ref={carouselRef}
              onScroll={handleCarouselScroll}
              onMouseDown={handleCarouselMouseDown}
              onMouseUp={handleCarouselMouseUp}
              onMouseLeave={() => {
                mouseDragStartXRef.current = null;
              }}
              aria-label={pick('उत्पाद की फोटो गैलरी (स्वाइप करें)', 'Product photo gallery (swipe to view)')}
              className="flex w-full h-full overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar overscroll-x-contain"
            >
              {images.map((rawUrl, idx) => {
                const isFallback =
                  rawUrl === SBB_WATERMARK_DATA_URI || Boolean(failedUrls[rawUrl]);
                return (
                  <div
                    key={`${rawUrl}-${idx}`}
                    className="w-full h-full shrink-0 snap-center snap-always relative flex items-center justify-center bg-slate-50"
                  >
                    {isFallback ? (
                      <ShopWatermarkPlaceholder
                        size="lg"
                        onClick={handlePhotoClick}
                        className="cursor-zoom-in"
                      />
                    ) : (
                      <img
                        src={rawUrl}
                        alt={`${product.name} — ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        draggable={false}
                        onError={() =>
                          setFailedUrls((prev) => ({
                            ...prev,
                            [rawUrl]: true,
                          }))
                        }
                        onClick={handlePhotoClick}
                        className="w-full h-full object-contain cursor-zoom-in select-none"
                      />
                    )}
                  </div>
                );
              })}
            </div>

          </div>

          {images.length > 1 && (
            <div className="flex items-center justify-between gap-3 px-1">
              <div className="rounded-lg bg-slate-100 border border-slate-200/80 px-2.5 py-1 text-[11px] font-mono font-semibold text-slate-700 tabular-nums shrink-0">
                {safeIdx + 1} / {images.length}
              </div>

              <div
                className="flex items-center gap-1.5 rounded-full bg-slate-100/90 border border-slate-200/70 px-3 py-1.5"
                role="tablist"
                aria-label={pick('फोटो चुनें', 'Choose photo')}
              >
                {images.map((url, idx) => (
                  <button
                    key={`dot-${url}-${idx}`}
                    type="button"
                    role="tab"
                    aria-selected={idx === safeIdx}
                    aria-label={pick(`फोटो ${idx + 1}`, `Photo ${idx + 1}`)}
                    onClick={() => goToSlide(idx, true)}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === safeIdx
                        ? 'w-5 bg-amber-500'
                        : 'w-1.5 bg-slate-300 hover:bg-slate-400'
                    }`}
                  />
                ))}
              </div>

              <div className="w-11 shrink-0" aria-hidden="true" />
            </div>
          )}

          {images.length > 1 && (
            <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
              {images.map((url, idx) => (
                <button
                  key={`${url}-${idx}`}
                  type="button"
                  onClick={() => goToSlide(idx, true)}
                  className={`w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                    idx === safeIdx
                      ? 'border-amber-600 ring-2 ring-amber-500/20'
                      : 'border-slate-200 opacity-75 hover:opacity-100'
                  }`}
                >
                  {url === SBB_WATERMARK_DATA_URI || failedUrls[url] ? (
                    <ShopWatermarkPlaceholder size="xs" />
                  ) : (
                    <img
                      src={url}
                      alt={`${pick('थंबनेल', 'Thumbnail')} ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedUrls((prev) => ({...prev, [url]: true}))
                      }
                      className="w-full h-full object-cover"
                    />
                  )}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Right: Pricing, Technical Specs & Order Module */}
        <section className="lg:col-span-6 space-y-5">
          <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6">
            <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2">
              <span>{localizedCategory}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-emerald-700">
                {pick('स्टॉक में उपलब्ध', 'In Stock')}
              </span>
              {cashOnly && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-bold text-amber-800">
                    {pick('केवल नकद (Only Cash)', 'Only Cash Available')}
                  </span>
                </>
              )}
            </div>

            <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold text-slate-900 leading-snug">
              {localizedProductName}
            </h1>

            {/* Price, MRP & % Savings */}
            <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-3xl font-bold text-brand font-mono tabular-nums">
                {formatINR(pricing.sellingPrice)}
              </span>
              {pricing.hasDiscount && (
                <>
                  <span className="text-base text-slate-400 line-through font-mono tabular-nums">
                    MRP {formatINR(pricing.mrp)}
                  </span>
                  <span className="text-sm font-bold text-emerald-700 tabular-nums">
                    {pick(
                      `${pricing.savingsPercent}% की बचत (${formatINR(pricing.savingsAmount)} बचाएं)`,
                      `${pricing.savingsPercent}% off (Save ${formatINR(pricing.savingsAmount)})`
                    )}
                  </span>
                </>
              )}
            </div>

            {cashOnly && (
              <div className="mt-4 rounded-xl bg-amber-50/90 border border-amber-300 border-l-4 border-l-amber-600 p-3.5 flex items-start gap-3">
                <span className="w-8 h-8 rounded-lg bg-amber-100 border border-amber-200 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
                  <Banknote className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-amber-950">
                    {pick(
                      'केवल नकद में उपलब्ध (Only Cash Available)',
                      'Only Cash Available (No Credit)'
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-amber-900/90 leading-relaxed">
                    {pick(
                      'यह सामान उधारी में उपलब्ध नहीं है। यह प्रोडक्ट सिर्फ नकद (Cash) भुगतान पर ही उपलब्ध होगा।',
                      'This product is not available on credit (udhari) and is available on cash payment only.'
                    )}
                  </p>
                </div>
              </div>
            )}

            {/* Quantity Selector */}
            <div className="mt-5 flex items-center justify-between rounded-xl bg-slate-50 border border-slate-200 px-4 py-2.5">
              <span className="text-xs sm:text-sm font-semibold text-slate-700">
                {pick('मात्रा चुनें', 'Quantity')} ({product.unit || 'Pcs'})
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="min-h-[40px] min-w-[40px] rounded-lg bg-white border border-slate-300 flex items-center justify-center text-slate-800 hover:bg-slate-100 cursor-pointer"
                  aria-label={pick('मात्रा कम करें', 'Decrease quantity')}
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-8 text-center font-mono font-bold text-base tabular-nums text-slate-900">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(25, q + 1))}
                  className="min-h-[40px] min-w-[40px] rounded-lg bg-white border border-slate-300 flex items-center justify-center text-slate-800 hover:bg-slate-100 cursor-pointer"
                  aria-label={pick('मात्रा बढ़ाएं', 'Increase quantity')}
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {cleanDescription && (
              <p className="mt-4 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {cleanDescription}
              </p>
            )}

            {/* Desktop Action Buttons */}
            <div className="hidden lg:block mt-5 pt-5 border-t border-slate-100 space-y-3">
              {restricted ? (
                <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs font-medium text-red-800 flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                  <span>
                    {pick(
                      'आपका खाता अवरुद्ध/निष्क्रिय होने के कारण WhatsApp ऑर्डर लॉक है। कृपया दुकान पर कॉल करें।',
                      'WhatsApp ordering is locked because your account is blocked/inactive. Please call the shop.'
                    )}
                  </span>
                </div>
              ) : null}

              <div className="grid grid-cols-12 gap-3">
                <a
                  href={`tel:${shopPhone.replace(/\s+/g, '')}`}
                  className="col-span-5 min-h-[48px] rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <Phone className="w-4 h-4 text-amber-600" />
                  <span>{pick('कॉल करें', 'Call Shop')}</span>
                </a>

                {restricted ? (
                  <button
                    type="button"
                    disabled
                    className="col-span-7 min-h-[48px] rounded-xl bg-slate-200 text-slate-500 text-sm font-semibold flex items-center justify-center gap-2 cursor-not-allowed"
                  >
                    <Lock className="w-4 h-4" />
                    <span>
                      {pick('WhatsApp पूछताछ लॉक है', 'WhatsApp Enquiry Locked')}
                    </span>
                  </button>
                ) : (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="col-span-7 min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>
                      {pick('WhatsApp पर पूछताछ करें', 'Enquire on WhatsApp')}
                    </span>
                  </a>
                )}
              </div>
              <p className="mt-2.5 text-[11px] text-slate-500 text-center">
                {pick(
                  'यह दुकान का डिजिटल कैटलॉग है — खरीदारी व भुगतान सीधे दुकान पर होता है (कोई इन-ऐप पेमेंट नहीं)।',
                  'Digital store catalog — purchases & payments are completed offline at our shop (no in-app checkout).'
                )}
              </p>
            </div>
          </div>

          {/* Service & Replacement Assurance Strip (Tap to view details) */}
          <button
            type="button"
            onClick={() => setServiceModalOpen(true)}
            aria-label={pick(
              'सेवा एवं रिप्लेसमेंट गारंटी विवरण देखें',
              'View Service & Replacement Assurance details'
            )}
            className="w-full text-left rounded-2xl bg-white border border-slate-200 hover:border-amber-400/80 hover:shadow-xs transition-all px-2.5 py-4 sm:px-5 sm:py-5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <div className="grid grid-cols-4 gap-1.5 sm:gap-3 text-center items-start">
              <div className="flex flex-col items-center">
                <span className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center text-amber-600">
                  <Clock className="w-7 h-7 sm:w-8 sm:h-8" strokeWidth={1.85} />
                </span>
                <span className="mt-1.5 text-[11px] sm:text-xs font-medium text-slate-800 leading-snug">
                  7 Days Issue Resolution
                </span>
              </div>

              <div className="flex flex-col items-center">
                <span className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center text-amber-600">
                  <Package className="w-7 h-7 sm:w-8 sm:h-8" strokeWidth={1.85} />
                </span>
                <span className="mt-1.5 text-[11px] sm:text-xs font-medium text-slate-800 leading-snug">
                  Pick-and-drop service
                </span>
              </div>

              <div className="flex flex-col items-center">
                <span className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center text-amber-600">
                  <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border-2 border-amber-600 flex items-center justify-center">
                    <IndianRupee
                      className="w-4 h-4 sm:w-4.5 sm:h-4.5"
                      strokeWidth={2.2}
                    />
                  </span>
                </span>
                <span className="mt-1.5 text-[11px] sm:text-xs font-medium text-slate-800 leading-snug">
                  Upto 100% Refund
                </span>
              </div>

              <div className="flex flex-col items-center">
                <span className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center text-amber-600">
                  <ShieldCheck
                    className="w-7 h-7 sm:w-8 sm:h-8"
                    strokeWidth={1.85}
                  />
                </span>
                <span className="mt-1.5 text-[11px] sm:text-xs font-medium text-slate-800 leading-snug">
                  Piece-to-Piece Replacement
                </span>
              </div>
            </div>
          </button>

          {/* Technical Specifications */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6">
            <h2 className="text-base font-bold text-slate-900 mb-4">
              {pick('टेक्निकल स्पेसिफिकेशन', 'Technical Specifications')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5 flex items-start gap-3">
                <Layers className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <div className="text-[11px] text-slate-500">
                    {pick('धातु (Metal)', 'Metal Material')}
                  </div>
                  <div className="text-sm font-semibold text-slate-900 mt-0.5">
                    {metalSpec}
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5 flex items-start gap-3">
                <Ruler className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <div className="text-[11px] text-slate-500">
                    {pick('साइज / क्षमता', 'Size / Capacity')}
                  </div>
                  <div className="text-sm font-semibold text-slate-900 mt-0.5">
                    {sizeSpec}
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5 flex items-start gap-3 sm:col-span-2">
                <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <div className="text-[11px] text-slate-500">
                    {pick('वारंटी', 'Warranty')}
                  </div>
                  <div className="text-sm font-semibold text-slate-900 mt-0.5 whitespace-pre-line">
                    {warrantySpec}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Flipkart-style Similar Products & Varieties Grid */}
      {similarProducts.length > 0 && onSelectProduct && (
        <section
          aria-label={pick(
            'मिलते-जुलते बर्तन व अन्य वैरायटी',
            'Similar Utensils & More Varieties'
          )}
          className="mt-8 pt-6 border-t border-slate-200/80 space-y-4"
        >
          <div className="flex items-end justify-between gap-2 px-0.5">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                {pick(
                  'इसी तरह के अन्य बर्तन व वैरायटी',
                  'Similar Utensils & Varieties'
                )}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {localizedCategory} ·{' '}
                {pick(
                  `${similarProducts.length} अन्य विकल्प`,
                  `${similarProducts.length} more options`
                )}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {similarProducts.map((sim) => {
              const simImgs = parseImageUris(sim.image_uris, sim.image_uri);
              const primaryRaw = simImgs[0];
              const simImgUrl =
                primaryRaw && !failedUrls[primaryRaw] ? primaryRaw : null;
              const simPricing = getProductPricing(sim);
              const simCashOnly = isProductCashOnly(sim);
              const simFav = favoriteSet.has(sim.id);
              const simTitle = localizeCatalogText(sim.name, lang) || sim.name;
              const simMeta =
                [sim.metal_type, sim.category]
                  .filter(Boolean)
                  .map((t) => localizeCatalogText(t, lang))
                  .filter(Boolean)
                  .join(' · ') || pick('बर्तन', 'Utensil');

              return (
                <div
                  key={sim.id}
                  className="group relative rounded-2xl bg-white border border-slate-200 overflow-hidden hover:border-amber-500/70 hover:-translate-y-0.5 hover:shadow-md transition-all duration-150 flex flex-col"
                >
                  {onToggleFavorite && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(sim.id);
                      }}
                      aria-pressed={simFav}
                      aria-label={
                        simFav
                          ? pick('पसंदीदा से हटाएं', 'Remove from favorites')
                          : pick('पसंदीदा में जोड़ें', 'Add to favorites')
                      }
                      className={`absolute top-2.5 right-2.5 z-10 min-h-[34px] min-w-[34px] rounded-xl border flex items-center justify-center shadow-xs transition-colors cursor-pointer ${
                        simFav
                          ? 'bg-rose-600 border-rose-600 text-white'
                          : 'bg-white/90 border-slate-200 text-slate-600 hover:text-rose-600 backdrop-blur-xs'
                      }`}
                    >
                      <Heart
                        className={`w-4 h-4 ${simFav ? 'fill-white' : ''}`}
                      />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onSelectProduct(sim)}
                    className="text-left flex-1 flex flex-col w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  >
                    <div className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden shrink-0">
                      {simImgUrl ? (
                        <img
                          src={simImgUrl}
                          alt={simTitle}
                          referrerPolicy="no-referrer"
                          onError={() => {
                            if (primaryRaw) {
                              setFailedUrls((prev) => ({
                                ...prev,
                                [primaryRaw]: true,
                              }));
                            }
                          }}
                          className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                        />
                      ) : (
                        <ShopWatermarkPlaceholder
                          size="md"
                          className="absolute inset-0"
                        />
                      )}
                      {simCashOnly && (
                        <span className="absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1 rounded-lg bg-amber-50/95 border border-amber-400/90 px-2 py-1 text-[10px] font-bold text-amber-950 shadow-xs backdrop-blur-xs">
                          <Banknote className="w-3 h-3 text-amber-700 shrink-0" />
                          <span>{pick('केवल नकद', 'Cash Only')}</span>
                        </span>
                      )}
                    </div>

                    <div className="p-3 sm:p-3.5 flex-1 flex flex-col justify-between gap-2 w-full">
                      <div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {simMeta}
                        </div>
                        <h3 className="mt-1 text-xs sm:text-sm font-bold text-slate-900 line-clamp-2 leading-snug">
                          {simTitle}
                        </h3>
                      </div>

                      <div className="pt-1 border-t border-slate-100">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="text-sm sm:text-base font-bold text-brand font-mono tabular-nums">
                            {formatINR(simPricing.sellingPrice)}
                          </span>
                          {simPricing.hasDiscount && (
                            <>
                              <span className="text-[11px] text-slate-400 line-through font-mono tabular-nums">
                                {formatINR(simPricing.mrp)}
                              </span>
                              <span className="text-[11px] font-bold text-emerald-700 tabular-nums">
                                {simPricing.savingsPercent}%{' '}
                                {pick('बचत', 'off')}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Sticky Bottom Action Bar (Mobile & Tablet) */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-3 py-2.5 pb-safe shadow-lg">
        {restricted && (
          <div className="mb-1.5 text-[11px] font-semibold text-red-700 flex items-center justify-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>
              {pick(
                'खाता अवरुद्ध होने से WhatsApp ऑर्डर लॉक है',
                'WhatsApp orders are locked for restricted accounts'
              )}
            </span>
          </div>
        )}
        <div className="max-w-xl mx-auto grid grid-cols-12 gap-2.5">
          <a
            href={`tel:${shopPhone.replace(/\s+/g, '')}`}
            className="col-span-4 min-h-[46px] rounded-xl border border-slate-300 bg-white text-slate-900 text-xs font-semibold flex items-center justify-center gap-1.5"
          >
            <Phone className="w-4 h-4 text-amber-600" />
            <span>{pick('कॉल', 'Call')}</span>
          </a>

          {restricted ? (
            <button
              type="button"
              disabled
              className="col-span-8 min-h-[46px] rounded-xl bg-slate-200 text-slate-500 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-not-allowed"
            >
              <Lock className="w-4 h-4" />
              <span>
                {pick('WhatsApp पूछताछ लॉक है', 'WhatsApp Enquiry Locked')}
              </span>
            </button>
          ) : (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="col-span-8 min-h-[46px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 shadow-sm"
            >
              <MessageCircle className="w-4 h-4" />
              <span>
                {pick('WhatsApp पूछताछ', 'WhatsApp Enquiry')} (
                {formatINR(pricing.sellingPrice * quantity)})
              </span>
            </a>
          )}
        </div>
      </div>

      {/* Service & Replacement Assurance Popup Modal */}
      {serviceModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={pick(
            'सेवा एवं रिप्लेसमेंट गारंटी',
            'Service & Replacement Assurance'
          )}
          onClick={() => setServiceModalOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden pb-safe"
          >
            {/* Drag Handle (Mobile) */}
            <div className="sm:hidden flex justify-center pt-2.5 pb-1">
              <span className="w-10 h-1 rounded-full bg-slate-300" />
            </div>

            <div className="flex items-center justify-between gap-3 px-5 pt-3 pb-3 sm:pt-5 border-b border-slate-100">
              <h3 className="text-base sm:text-lg font-bold text-slate-900">
                {pick(
                  'सेवा एवं रिप्लेसमेंट गारंटी',
                  'Service & Replacement Assurance'
                )}
              </h3>
              <button
                type="button"
                onClick={() => setServiceModalOpen(false)}
                aria-label={pick('बंद करें', 'Close')}
                className="min-h-[38px] min-w-[38px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 flex flex-col">
                <span className="w-11 h-11 rounded-xl bg-white border border-amber-100 shadow-xs flex items-center justify-center text-amber-600">
                  <Clock className="w-6 h-6" strokeWidth={1.9} />
                </span>
                <div className="mt-3 text-sm sm:text-base font-bold text-slate-900 leading-snug">
                  7 Days Issue Resolution
                </div>
                <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Quick and dedicated support.
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 flex flex-col">
                <span className="w-11 h-11 rounded-xl bg-white border border-amber-100 shadow-xs flex items-center justify-center text-amber-600">
                  <Package className="w-6 h-6" strokeWidth={1.9} />
                </span>
                <div className="mt-3 text-sm sm:text-base font-bold text-slate-900 leading-snug">
                  Pick-and-drop service
                </div>
                <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Repair and replacement made easy.
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 flex flex-col">
                <span className="w-11 h-11 rounded-xl bg-white border border-amber-100 shadow-xs flex items-center justify-center text-amber-600">
                  <span className="w-6 h-6 rounded-full border-2 border-amber-600 flex items-center justify-center">
                    <IndianRupee className="w-3.5 h-3.5" strokeWidth={2.2} />
                  </span>
                </span>
                <div className="mt-3 text-sm sm:text-base font-bold text-slate-900 leading-snug">
                  Up to 100% refund or replacement
                </div>
                <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  If issue isn&apos;t resolved within 7 days.
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 flex flex-col">
                <span className="w-11 h-11 rounded-xl bg-white border border-amber-100 shadow-xs flex items-center justify-center text-amber-600">
                  <ShieldCheck className="w-6 h-6" strokeWidth={1.9} />
                </span>
                <div className="mt-3 text-sm sm:text-base font-bold text-slate-900 leading-snug">
                  Piece-to-Piece Replacement
                </div>
                <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Only Stainless Steel Utensils.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Pinch-to-Zoom Lightbox */}
      <ImageZoomLightbox
        open={zoomOpen}
        images={images}
        initialIndex={safeIdx}
        title={localizedProductName}
        subtitle={formatINR(pricing.sellingPrice)}
        onIndexChange={(idx) => goToSlide(idx, false)}
        onClose={closeZoom}
      />
    </div>
  );
};
