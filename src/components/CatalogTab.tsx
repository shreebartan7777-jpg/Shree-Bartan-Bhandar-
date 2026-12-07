import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Banknote,
  BookText,
  Box,
  Coffee,
  CookingPot,
  CupSoda,
  Fingerprint,
  Flame,
  Gift,
  Heart,
  History,
  Info,
  Layers,
  LayoutGrid,
  Menu,
  Mic,
  MicOff,
  PackageSearch,
  Phone,
  Search,
  Settings,
  Shuffle,
  Soup,
  Sparkles,
  Utensils,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {ShopWatermarkPlaceholder} from './ShopWatermarkPlaceholder';
import {APP_VERSION_DISPLAY} from './AboutModal';
import {useLanguage} from '../context/LanguageContext';
import {hapticTap} from '../lib/haptics';
import {
  bilingualProductMatch,
  formatINR,
  getProductPricing,
  isProductCashOnly,
  localizeCatalogText,
  parseImageUris,
} from '../lib/utils';
import type {Product} from '../types/database';

export const CATALOG_ALL_CATEGORY_KEY = '__ALL__';
export const CATALOG_ALL_METAL_KEY = '__ALL_METAL__';

export type CatalogSortOption =
  | 'featured'
  | 'price_asc'
  | 'price_desc'
  | 'discount_desc'
  | 'newest';

interface CatalogTabProps {
  products: Product[];
  loading: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectProduct: (product: Product) => void;
  selectedCategory?: string;
  onSelectedCategoryChange?: (cat: string) => void;
  selectedMetal?: string;
  onSelectedMetalChange?: (metal: string) => void;
  catalogSeed?: number;
  onShuffleSeed?: () => void;
  favoriteIds?: number[];
  onToggleFavorite?: (productId: number) => void;
  recentlyViewedIds?: number[];
  onClearRecentlyViewed?: () => void;
  sortBy?: CatalogSortOption;
  onSortChange?: (sort: CatalogSortOption) => void;
  favoritesOnly?: boolean;
  onFavoritesOnlyChange?: (val: boolean) => void;
  ledgerHidden?: boolean;
  ledgerUnlocked?: boolean;
  onOpenHiddenLedger?: () => void;
  onOpenSettings?: () => void;
  onOpenShopContact?: () => void;
  onOpenAbout?: () => void;
}

const ALL_CATEGORY_KEY = CATALOG_ALL_CATEGORY_KEY;
const ALL_METAL_KEY = CATALOG_ALL_METAL_KEY;

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

/** Deterministic PRNG (Mulberry32) so daily + session catalog order feels fresh without flickering on re-render */
function seededShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let a = seed >>> 0;
  for (let i = arr.length - 1; i > 0; i--) {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    const rand = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    const j = Math.floor(rand * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getDailyBaseSeed(): number {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  return y * 10000 + m * 100 + d;
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function getCategoryIcon(categoryName: string) {
  const lower = categoryName.toLowerCase();
  if (
    lower.includes('गैस') ||
    lower.includes('चूल्हा') ||
    lower.includes('stove') ||
    lower.includes('burner') ||
    lower.includes('gas')
  ) {
    return Flame;
  }
  if (
    lower.includes('कुकर') ||
    lower.includes('cooker') ||
    lower.includes('कड़ाही') ||
    lower.includes('कढ़ाई') ||
    lower.includes('kadhai') ||
    lower.includes('kadai') ||
    lower.includes('पतीला') ||
    lower.includes('पतीले') ||
    lower.includes('गंजी') ||
    lower.includes('भगोना')
  ) {
    return CookingPot;
  }
  if (
    lower.includes('डोंगा') ||
    lower.includes('कैसरोल') ||
    lower.includes('कटोरी') ||
    lower.includes('bowl') ||
    lower.includes('hotpot') ||
    lower.includes('casserole')
  ) {
    return Soup;
  }
  if (
    lower.includes('थाली') ||
    lower.includes('प्लेट') ||
    lower.includes('डिनर') ||
    lower.includes('thali') ||
    lower.includes('dinner') ||
    lower.includes('plate')
  ) {
    return Utensils;
  }
  if (
    lower.includes('चम्मच') ||
    lower.includes('कलछी') ||
    lower.includes('cutlery') ||
    lower.includes('spoon')
  ) {
    return UtensilsCrossed;
  }
  if (
    lower.includes('गिलास') ||
    lower.includes('बोतल') ||
    lower.includes('जग') ||
    lower.includes('लोटा') ||
    lower.includes('bottle') ||
    lower.includes('glass') ||
    lower.includes('jug')
  ) {
    return CupSoda;
  }
  if (
    lower.includes('चाय') ||
    lower.includes('कप') ||
    lower.includes('थर्मस') ||
    lower.includes('flask') ||
    lower.includes('tea') ||
    lower.includes('coffee')
  ) {
    return Coffee;
  }
  if (
    lower.includes('गिफ्ट') ||
    lower.includes('शादी') ||
    lower.includes('gift') ||
    lower.includes('wedding') ||
    lower.includes('combo')
  ) {
    return Gift;
  }
  if (
    lower.includes('पूजा') ||
    lower.includes('पीतल') ||
    lower.includes('तांबा') ||
    lower.includes('कांसा') ||
    lower.includes('pooja') ||
    lower.includes('puja') ||
    lower.includes('brass') ||
    lower.includes('copper')
  ) {
    return Sparkles;
  }
  if (
    lower.includes('डिब्बा') ||
    lower.includes('डब्बा') ||
    lower.includes('टिफिन') ||
    lower.includes('box') ||
    lower.includes('tiffin') ||
    lower.includes('container')
  ) {
    return Box;
  }
  return Layers;
}

interface CategoryGroup {
  name: string;
  products: Product[];
  images: Array<{url: string; alt: string; productId: number}>;
}

interface CategoryShowcaseCardProps {
  group: CategoryGroup;
  cardIndex: number;
  rotationTick: number;
  lang: 'hi' | 'en';
  onOpenCategory: (categoryName: string) => void;
  pick: (hi: string, en: string) => string;
}

const CategoryShowcaseCard: React.FC<CategoryShowcaseCardProps> = ({
  group,
  cardIndex,
  rotationTick,
  lang,
  onOpenCategory,
  pick,
}) => {
  const displayCategoryName = localizeCatalogText(group.name, lang) || group.name;
  const [brokenUrls, setBrokenUrls] = useState<Record<string, boolean>>({});

  // Compute rotating window of up to 4 images so every product in this category surfaces up front
  const displaySlots = useMemo(() => {
    const validImages = group.images.filter((img) => !brokenUrls[img.url]);
    if (validImages.length === 0) {
      return [];
    }
    if (validImages.length <= 4) {
      return validImages;
    }

    // Stagger rotation per card so cards update smoothly rather than all flashing simultaneously
    const step = Math.floor((rotationTick + cardIndex) / 1);
    const rotated = seededShuffle(
      validImages,
      hashString(group.name) + step * 7919
    );
    return rotated.slice(0, 4);
  }, [group.images, group.name, brokenUrls, rotationTick, cardIndex]);

  const extraProductsCount = Math.max(0, group.products.length - 4);
  const countBadgeText =
    extraProductsCount > 0
      ? pick(`+${extraProductsCount} और`, `+${extraProductsCount} more`)
      : pick(
          `${group.products.length} वैरायटी`,
          `${group.products.length} ${group.products.length === 1 ? 'item' : 'items'}`
        );

  return (
    <button
      type="button"
      onClick={() => {
        hapticTap();
        onOpenCategory(group.name);
      }}
      className="group text-left rounded-2xl bg-[#F4EFE6] border border-amber-900/10 hover:border-brand/45 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98] transition-all duration-150 p-2.5 pb-3 flex flex-col justify-start cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
    >
      {/* Strict 1:1 Adaptive 2x2 Product Photo Collage (absolute inset-0 prevents portrait images from stretching card height) */}
      <div className="relative w-full aspect-square overflow-hidden shrink-0">
        {displaySlots.length === 0 && (
          <div className="absolute inset-0 rounded-xl bg-white border border-slate-200/70 overflow-hidden p-1">
            <ShopWatermarkPlaceholder size="sm" className="rounded-lg" />
          </div>
        )}

        {displaySlots.length === 1 && (
          <div className="absolute inset-0 rounded-xl bg-white border border-slate-200/70 overflow-hidden p-1">
            <img
              src={displaySlots[0].url}
              alt={displaySlots[0].alt}
              referrerPolicy="no-referrer"
              onError={() =>
                setBrokenUrls((prev) => ({
                  ...prev,
                  [displaySlots[0].url]: true,
                }))
              }
              className="w-full h-full object-cover object-center rounded-lg group-hover:scale-[1.03] transition-transform duration-300"
            />
          </div>
        )}

        {displaySlots.length === 2 && (
          <div className="absolute inset-0 grid grid-cols-2 grid-rows-1 gap-1.5">
            {displaySlots.map((slot, idx) => (
              <div
                key={`${slot.url}-${idx}`}
                className="min-h-0 min-w-0 rounded-xl bg-white border border-slate-200/70 overflow-hidden p-0.5"
              >
                <img
                  src={slot.url}
                  alt={slot.alt}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setBrokenUrls((prev) => ({...prev, [slot.url]: true}))
                  }
                  className="w-full h-full object-cover rounded-lg"
                />
              </div>
            ))}
          </div>
        )}

        {displaySlots.length === 3 && (
          <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 gap-1.5">
            {displaySlots.map((slot, idx) => (
              <div
                key={`${slot.url}-${idx}`}
                className={`min-h-0 min-w-0 rounded-xl bg-white border border-slate-200/70 overflow-hidden p-0.5 ${
                  idx === 0 ? 'col-span-2' : ''
                }`}
              >
                <img
                  src={slot.url}
                  alt={slot.alt}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setBrokenUrls((prev) => ({...prev, [slot.url]: true}))
                  }
                  className="w-full h-full object-cover rounded-lg"
                />
              </div>
            ))}
          </div>
        )}

        {displaySlots.length >= 4 && (
          <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 gap-1.5">
            {displaySlots.slice(0, 4).map((slot, idx) => (
              <div
                key={`${slot.url}-${idx}`}
                className="min-h-0 min-w-0 rounded-xl bg-white border border-slate-200/70 overflow-hidden p-0.5"
              >
                <img
                  src={slot.url}
                  alt={slot.alt}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setBrokenUrls((prev) => ({...prev, [slot.url]: true}))
                  }
                  className="w-full h-full object-cover rounded-lg transition-opacity duration-300"
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Centered Count Indicator tucked cleanly at bottom of collage */}
      <div className="-mt-3 relative z-10 flex justify-center shrink-0">
        <span className="inline-block rounded-lg bg-white border border-slate-200/90 shadow-xs px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 tabular-nums">
          {countBadgeText}
        </span>
      </div>

      {/* Category Name */}
      <h3 className="mt-1.5 px-1 text-center text-xs sm:text-sm font-bold text-slate-900 leading-snug line-clamp-2 min-h-[2.4rem] flex items-center justify-center">
        {displayCategoryName}
      </h3>
    </button>
  );
};

export const CatalogTab: React.FC<CatalogTabProps> = ({
  products,
  loading,
  searchQuery,
  onSearchChange,
  onSelectProduct,
  selectedCategory: controlledCategory,
  onSelectedCategoryChange,
  selectedMetal: controlledMetal,
  onSelectedMetalChange,
  catalogSeed: controlledSeed,
  onShuffleSeed,
  favoriteIds = [],
  onToggleFavorite,
  recentlyViewedIds = [],
  onClearRecentlyViewed,
  sortBy: controlledSort,
  onSortChange,
  favoritesOnly: controlledFavoritesOnly,
  onFavoritesOnlyChange,
  ledgerHidden = false,
  ledgerUnlocked = false,
  onOpenHiddenLedger,
  onOpenSettings,
  onOpenShopContact,
  onOpenAbout,
}) => {
  const {lang, pick} = useLanguage();
  const [catalogMenuOpen, setCatalogMenuOpen] = useState(false);
  const catalogMenuRef = useRef<HTMLDivElement | null>(null);
  const [internalCategory, setInternalCategory] =
    useState<string>(ALL_CATEGORY_KEY);
  const [internalMetal, setInternalMetal] = useState<string>(ALL_METAL_KEY);
  const [internalSort, setInternalSort] = useState<CatalogSortOption>('featured');
  const [internalFavoritesOnly, setInternalFavoritesOnly] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [rotationTick, setRotationTick] = useState(0);
  // Fresh seed combining today's date + each catalog visit so customers see new utensils & categories every day/visit
  const [internalSeed, setInternalSeed] = useState<number>(
    () => getDailyBaseSeed() * 31 + Math.floor(Math.random() * 997)
  );
  const selectedCategory = controlledCategory ?? internalCategory;
  const setSelectedCategory = onSelectedCategoryChange ?? setInternalCategory;
  const selectedMetal = controlledMetal ?? internalMetal;
  const setSelectedMetal = onSelectedMetalChange ?? setInternalMetal;
  const sortBy = controlledSort ?? internalSort;
  const setSortBy = onSortChange ?? setInternalSort;
  const favoritesOnly = controlledFavoritesOnly ?? internalFavoritesOnly;
  const setFavoritesOnly = onFavoritesOnlyChange ?? setInternalFavoritesOnly;
  const catalogSeed = controlledSeed ?? internalSeed;
  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const topSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!catalogMenuOpen) return;
    const handleOutsideClick = (event: MouseEvent | TouchEvent) => {
      if (
        catalogMenuRef.current &&
        !catalogMenuRef.current.contains(event.target as Node)
      ) {
        setCatalogMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setCatalogMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [catalogMenuOpen]);

  // Smooth periodic image rotation for category collages & multi-photo product cards
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefersReduced =
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        setRotationTick((prev) => prev + 1);
      }
    }, 4500);
    return () => window.clearInterval(timer);
  }, []);

  // Build live category groups directly from Supabase products (automatically reflects any new category added in main app)
  const categoryGroups = useMemo<CategoryGroup[]>(() => {
    const map = new Map<string, Product[]>();
    for (const p of products) {
      const catName = (p.category && p.category.trim()) || 'अन्य बर्तन';
      const existing = map.get(catName);
      if (existing) {
        existing.push(p);
      } else {
        map.set(catName, [p]);
      }
    }

    const groups: CategoryGroup[] = Array.from(map.entries()).map(
      ([name, catProducts]) => {
        const shuffledProds = seededShuffle(
          catProducts,
          catalogSeed + hashString(name)
        );
        // Gather primary image of each product first, then additional gallery images
        const primaryImages: Array<{
          url: string;
          alt: string;
          productId: number;
        }> = [];
        const secondaryImages: Array<{
          url: string;
          alt: string;
          productId: number;
        }> = [];
        const seenUrl = new Set<string>();

        for (const prod of shuffledProds) {
          const imgs = parseImageUris(prod.image_uris, prod.image_uri);
          imgs.forEach((url, idx) => {
            if (seenUrl.has(url)) return;
            seenUrl.add(url);
            const entry = {url, alt: prod.name, productId: prod.id};
            if (idx === 0) {
              primaryImages.push(entry);
            } else {
              secondaryImages.push(entry);
            }
          });
        }

        return {
          name,
          products: shuffledProds,
          images: [...primaryImages, ...secondaryImages],
        };
      }
    );

    // Rotate category showcase order daily + per visit so all categories get front visibility
    return seededShuffle(groups, catalogSeed);
  }, [products, catalogSeed]);

  // If selected category was deleted/emptied in live sync, safely return to All
  useEffect(() => {
    if (selectedCategory === ALL_CATEGORY_KEY) return;
    const exists = categoryGroups.some((g) => g.name === selectedCategory);
    if (!exists && products.length > 0) {
      setSelectedCategory(ALL_CATEGORY_KEY);
      setSelectedMetal(ALL_METAL_KEY);
    }
  }, [categoryGroups, selectedCategory, products.length, setSelectedCategory, setSelectedMetal]);

  const activeCategoryGroup = useMemo(() => {
    if (selectedCategory === ALL_CATEGORY_KEY) return null;
    return categoryGroups.find((g) => g.name === selectedCategory) || null;
  }, [categoryGroups, selectedCategory]);

  // Metal / variety sub-filter inside a selected category (when multiple metal types exist)
  const categoryMetalTypes = useMemo(() => {
    if (!activeCategoryGroup) return [];
    const set = new Set<string>();
    for (const p of activeCategoryGroup.products) {
      if (p.metal_type && p.metal_type.trim()) {
        set.add(p.metal_type.trim());
      }
    }
    return Array.from(set);
  }, [activeCategoryGroup]);

  // Shuffled / sorted products for "Today's Fresh Utensils", Favorites, or selected category/search results
  const visibleProducts = useMemo(() => {
    const q = searchQuery.trim();
    let list: Product[];

    if (q) {
      const base =
        selectedCategory === ALL_CATEGORY_KEY
          ? products
          : products.filter(
              (p) => ((p.category && p.category.trim()) || 'अन्य बर्तन') === selectedCategory
            );
      list = seededShuffle(
        base.filter((p) => bilingualProductMatch(p, q)),
        catalogSeed
      );
    } else if (activeCategoryGroup) {
      list =
        selectedMetal === ALL_METAL_KEY
          ? activeCategoryGroup.products
          : activeCategoryGroup.products.filter(
              (p) => (p.metal_type || '').trim() === selectedMetal
            );
    } else {
      // Home view ("All"): freshly rotated list of all products so no item stays hidden
      list = seededShuffle(products, catalogSeed + 4099);
    }

    if (favoritesOnly) {
      list = list.filter((p) => favoriteSet.has(p.id));
    }

    if (sortBy === 'price_asc') {
      return [...list].sort(
        (a, b) =>
          getProductPricing(a).sellingPrice - getProductPricing(b).sellingPrice
      );
    }
    if (sortBy === 'price_desc') {
      return [...list].sort(
        (a, b) =>
          getProductPricing(b).sellingPrice - getProductPricing(a).sellingPrice
      );
    }
    if (sortBy === 'discount_desc') {
      return [...list].sort(
        (a, b) =>
          getProductPricing(b).savingsPercent -
          getProductPricing(a).savingsPercent
      );
    }
    if (sortBy === 'newest') {
      return [...list].sort((a, b) => {
        const tA = a.created_at ? new Date(a.created_at).getTime() : 0;
        const tB = b.created_at ? new Date(b.created_at).getTime() : 0;
        return tB - tA || b.id - a.id;
      });
    }

    return list;
  }, [
    products,
    searchQuery,
    selectedCategory,
    selectedMetal,
    activeCategoryGroup,
    catalogSeed,
    favoritesOnly,
    favoriteSet,
    sortBy,
  ]);

  const handleSelectCategory = (catName: string) => {
    setSelectedCategory(catName);
    setSelectedMetal(ALL_METAL_KEY);
    topSectionRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  };

  const handleShuffleFresh = () => {
    if (onShuffleSeed) {
      onShuffleSeed();
    } else {
      setInternalSeed((prev) => prev + 137 + Math.floor(Math.random() * 500));
    }
    setRotationTick((prev) => prev + 1);
  };

  const handleVoiceSearch = () => {
    setVoiceMessage('');
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceMessage(
        pick(
          'वॉइस सर्च आपके ब्राउज़र में समर्थित नहीं है (कृपया Google Chrome उपयोग करें)।',
          'Voice search is not supported in this browser (please use Google Chrome).'
        )
      );
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = lang === 'en' ? 'en-IN' : 'hi-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      recognitionRef.current = rec;
      setListening(true);

      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        if (transcript.trim()) {
          onSearchChange(transcript.trim());
        }
        setListening(false);
      };

      rec.onerror = () => {
        setListening(false);
        setVoiceMessage(
          pick(
            'आवाज़ स्पष्ट नहीं सुनाई दी या माइक की अनुमति नहीं है।',
            'Voice was unclear or microphone permission was denied.'
          )
        );
      };

      rec.onend = () => {
        setListening(false);
      };

      rec.start();
    } catch {
      setListening(false);
      setVoiceMessage(
        pick(
          'वॉइस सर्च शुरू करने में समस्या आई।',
          'Could not start voice search.'
        )
      );
    }
  };

  const isSearching = searchQuery.trim().length > 0;
  const savedInCatalogCount = useMemo(
    () => products.filter((p) => favoriteSet.has(p.id)).length,
    [products, favoriteSet]
  );
  const recentlyViewedProducts = useMemo(() => {
    if (!recentlyViewedIds.length || !products.length) return [];
    const byId = new Map<number, Product>();
    for (const p of products) {
      byId.set(p.id, p);
    }
    const list: Product[] = [];
    for (const id of recentlyViewedIds) {
      const match = byId.get(id);
      if (match) {
        list.push(match);
        if (list.length >= 6) break;
      }
    }
    return list;
  }, [recentlyViewedIds, products]);
  const showRecentlyViewedStrip =
    recentlyViewedProducts.length > 0 && !isSearching && !favoritesOnly;
  const showCategoryShowcaseGrid =
    !isSearching &&
    !favoritesOnly &&
    sortBy === 'featured' &&
    selectedCategory === ALL_CATEGORY_KEY &&
    categoryGroups.length > 0;

  return (
    <div ref={topSectionRef} className="space-y-5 pb-8">
      {/* Top Module: Search Bar + Catalog Menu + Live Category Icon Tab Ribbon */}
      <section className="rounded-2xl bg-white border border-slate-200 shadow-xs">
        {/* Search Input with Catalog Menu (when Ledger is hidden) & Built-in Voice Mic */}
        <div className="p-3 sm:p-4 pb-2.5">
          <div className="flex items-center gap-2">
            {ledgerHidden && (
              <div ref={catalogMenuRef} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setCatalogMenuOpen((prev) => !prev)}
                  aria-haspopup="menu"
                  aria-expanded={catalogMenuOpen}
                  aria-label={pick('कैटलॉग मेनू खोलें', 'Open Catalog Menu')}
                  title={pick('मेनू', 'Menu')}
                  className={`min-h-[44px] min-w-[44px] px-2.5 rounded-xl border flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    catalogMenuOpen
                      ? 'bg-brand border-brand text-amber-300 shadow-sm'
                      : 'bg-brand-surface border-brand/20 text-brand hover:bg-brand hover:text-amber-300'
                  }`}
                >
                  <Menu className="w-5 h-5 shrink-0" />
                  <span className="hidden sm:inline text-xs font-bold">
                    {pick('मेनू', 'Menu')}
                  </span>
                </button>

                {catalogMenuOpen && (
                  <div
                    role="menu"
                    aria-label={pick('कैटलॉग मेनू', 'Catalog Menu')}
                    className="absolute left-0 top-full mt-2 w-64 rounded-2xl bg-white border border-slate-200 shadow-2xl ring-1 ring-slate-900/5 overflow-hidden z-40"
                  >
                    <div className="px-3.5 py-2.5 bg-brand text-amber-300 text-xs font-bold flex items-center justify-between">
                      <span>{pick('कैटलॉग मेनू', 'Catalog Menu')}</span>
                      <button
                        type="button"
                        onClick={() => setCatalogMenuOpen(false)}
                        className="p-1 rounded-lg hover:bg-white/10 text-amber-200 cursor-pointer"
                        aria-label={pick('बंद करें', 'Close')}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="p-1.5 divide-y divide-slate-100">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setCatalogMenuOpen(false);
                          onOpenHiddenLedger?.();
                        }}
                        className="w-full rounded-xl px-3 py-2.5 flex items-center justify-between gap-2.5 text-left hover:bg-amber-50/80 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-brand text-amber-300 flex items-center justify-center shrink-0">
                            <BookText className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-slate-900">
                              {pick('बही खाता', 'Ledger')}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {ledgerUnlocked
                                ? pick('अनलॉक है — खाता देखें', 'Unlocked — view ledger')
                                : pick(
                                    'फ़िंगरप्रिंट लगाकर खोलें',
                                    'Open with Fingerprint'
                                  )}
                            </div>
                          </div>
                        </div>
                        <Fingerprint className="w-4 h-4 text-amber-600 shrink-0" />
                      </button>

                      {onOpenSettings && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setCatalogMenuOpen(false);
                            onOpenSettings();
                          }}
                          className="w-full rounded-xl px-3 py-2.5 flex items-center gap-2.5 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                            <Settings className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-800">
                              {pick('सेटिंग्स', 'Settings')}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {pick(
                                'बही खाता छुपाएं / दिखाएं, भाषा',
                                'Show / Hide Ledger, Language'
                              )}
                            </div>
                          </div>
                        </button>
                      )}

                      {onOpenShopContact && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setCatalogMenuOpen(false);
                            onOpenShopContact();
                          }}
                          className="w-full rounded-xl px-3 py-2.5 flex items-center gap-2.5 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                            <Phone className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-800">
                              {pick('दुकान संपर्क', 'Shop Contact')}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {pick('कॉल, WhatsApp व पता', 'Call, WhatsApp & Address')}
                            </div>
                          </div>
                        </button>
                      )}

                      {onOpenAbout && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setCatalogMenuOpen(false);
                            onOpenAbout();
                          }}
                          className="w-full rounded-xl px-3 py-2.5 flex items-center gap-2.5 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                            <Info className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-800">
                              {pick('ऐप के बारे में', 'About App')}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono">
                              {APP_VERSION_DISPLAY}
                            </div>
                          </div>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="relative flex-1 min-w-0 flex items-center rounded-xl border border-slate-300 bg-slate-50 focus-within:bg-white focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/10 transition-colors">
              <Search className="w-4 h-4 text-slate-500 ml-3.5 shrink-0 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={pick(
                  'बर्तन खोजें (कुकर, कढ़ाई, पतीला, डोंगा, स्टील)...',
                  'Search utensils (cooker, kadhai, patila, steel)...'
                )}
                className="w-full min-h-[44px] bg-transparent px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label={pick('खोज साफ करें', 'Clear search')}
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <div className="h-6 w-px bg-slate-200 mx-1 shrink-0" />
              <button
                type="button"
                onClick={handleVoiceSearch}
                className={`min-h-[40px] min-w-[42px] mr-1 rounded-lg flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                  listening
                    ? 'bg-red-600 text-white'
                    : 'text-brand hover:bg-brand-surface'
                }`}
                aria-label={
                  listening
                    ? pick('सुनना बंद करें', 'Stop listening')
                    : pick('बोलकर खोजें', 'Voice search')
                }
                title={pick('बोलकर खोजें', 'Voice Search')}
              >
                {listening ? (
                  <MicOff className="w-4 h-4" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {voiceMessage && (
            <p className="mt-2 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              {voiceMessage}
            </p>
          )}
        </div>

        {/* Live Horizontal Category Icon Ribbon (Dynamically synced from Supabase products.category) */}
        <div
          role="tablist"
          aria-label={pick('बर्तन कैटेगरी', 'Utensil Categories')}
          className="flex items-stretch gap-1 overflow-x-auto no-scrollbar px-2 sm:px-3 pt-1 border-t border-slate-100"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategory === ALL_CATEGORY_KEY}
            onClick={() => handleSelectCategory(ALL_CATEGORY_KEY)}
            className={`relative flex flex-col items-center justify-center gap-1 px-3.5 py-2 min-w-[68px] shrink-0 transition-colors cursor-pointer ${
              selectedCategory === ALL_CATEGORY_KEY
                ? 'text-brand'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <LayoutGrid className="w-5 h-5" />
            <span className="text-[11px] sm:text-xs font-semibold whitespace-nowrap">
              {pick('सभी', 'All')}
            </span>
            {selectedCategory === ALL_CATEGORY_KEY && (
              <span className="absolute bottom-0 left-2 right-2 h-[3px] rounded-t-full bg-brand" />
            )}
          </button>

          {categoryGroups.map((group) => {
            const Icon = getCategoryIcon(group.name);
            const active = selectedCategory === group.name;
            const displayName = localizeCatalogText(group.name, lang) || group.name;
            return (
              <button
                key={group.name}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectCategory(group.name)}
                className={`relative flex flex-col items-center justify-center gap-1 px-3.5 py-2 min-w-[76px] max-w-[140px] shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'text-brand'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="text-[11px] sm:text-xs font-semibold whitespace-nowrap truncate max-w-[120px]">
                  {displayName}
                </span>
                {active && (
                  <span className="absolute bottom-0 left-2 right-2 h-[3px] rounded-t-full bg-brand" />
                )}
              </button>
            );
          })}
        </div>

        {/* Sort & Favorites Filter Strip */}
        <div className="px-3 sm:px-4 py-2.5 bg-slate-50/80 border-t border-slate-100 rounded-b-2xl flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <ArrowUpDown className="w-3.5 h-3.5 text-brand absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as CatalogSortOption)}
              aria-label={pick('बर्तन क्रम बदलें', 'Sort utensils')}
              className="w-full min-h-[38px] rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-brand focus:outline-none cursor-pointer"
            >
              <option value="featured">
                {pick('क्रम: ताज़ा कलेक्शन', 'Sort: Featured')}
              </option>
              <option value="price_asc">
                {pick('कीमत: कम से ज्यादा', 'Price: Low to High')}
              </option>
              <option value="price_desc">
                {pick('कीमत: ज्यादा से कम', 'Price: High to Low')}
              </option>
              <option value="discount_desc">
                {pick('सबसे ज्यादा बचत (% छूट)', 'Highest Savings (% Off)')}
              </option>
              <option value="newest">
                {pick('नया स्टॉक पहले', 'Newest Arrivals')}
              </option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => setFavoritesOnly(!favoritesOnly)}
            aria-pressed={favoritesOnly}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 min-h-[38px] text-xs font-semibold transition-colors cursor-pointer ${
              favoritesOnly
                ? 'bg-rose-600 border-rose-600 text-white shadow-xs'
                : 'bg-white border-slate-200 text-slate-700 hover:border-rose-300 hover:text-rose-700'
            }`}
          >
            <Heart
              className={`w-3.5 h-3.5 ${
                favoritesOnly ? 'fill-white text-white' : 'text-rose-500'
              }`}
            />
            <span>
              {pick('पसंदीदा', 'Favorites')} ({savedInCatalogCount})
            </span>
          </button>
        </div>
      </section>

      {/* Loading State: Shimmer Skeleton Grid */}
      {loading && products.length === 0 ? (
        <section
          aria-busy="true"
          aria-label={pick('बर्तन कैटलॉग लोड हो रहा है...', 'Loading utensils catalog...')}
          className="space-y-3"
        >
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="space-y-1.5">
              <div className="h-5 w-44 rounded-lg sbb-shimmer" />
              <div className="h-3 w-32 rounded-md sbb-shimmer" />
            </div>
            <div className="h-9 w-24 rounded-xl sbb-shimmer" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <div
                key={idx}
                className="rounded-2xl bg-white border border-slate-200/80 overflow-hidden p-2.5 space-y-2.5"
              >
                <div className="w-full aspect-square rounded-xl sbb-shimmer" />
                <div className="space-y-1.5 px-1 pb-1">
                  <div className="h-4 w-4/5 mx-auto rounded-md sbb-shimmer" />
                  <div className="h-3 w-1/2 mx-auto rounded-md sbb-shimmer" />
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <>
          {/* Compact Horizontal Recently Viewed Utensils Strip */}
          {showRecentlyViewedStrip && (
            <section
              aria-label={pick(
                'हाल ही में देखे गए बर्तन',
                'Recently Viewed Utensils'
              )}
              className="rounded-2xl bg-white border border-slate-200/90 shadow-xs px-3 py-2.5 sm:px-3.5 sm:py-3 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <History className="w-4 h-4 text-brand shrink-0" />
                  <h2 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                    {pick('हाल ही में देखे गए बर्तन', 'Recently Viewed')}
                  </h2>
                </div>
                {onClearRecentlyViewed && (
                  <button
                    type="button"
                    onClick={() => {
                      hapticTap();
                      onClearRecentlyViewed();
                    }}
                    className="text-[11px] font-semibold text-slate-500 hover:text-brand px-1.5 py-0.5 rounded-md transition-colors shrink-0 cursor-pointer"
                  >
                    {pick('साफ करें', 'Clear')}
                  </button>
                )}
              </div>

              <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
                {recentlyViewedProducts.map((product) => {
                  const imgs = parseImageUris(
                    product.image_uris,
                    product.image_uri
                  );
                  const primaryImg = imgs[0] || '';
                  const imgKey = `recent-${product.id}-${primaryImg}`;
                  const showImg = Boolean(primaryImg && !failedImages[imgKey]);
                  const pricing = getProductPricing(product);
                  const displayName =
                    localizeCatalogText(product.name, lang) || product.name;

                  return (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => {
                        hapticTap();
                        onSelectProduct(product);
                      }}
                      className="w-[112px] sm:w-[126px] shrink-0 rounded-xl bg-slate-50/90 hover:bg-amber-50/50 border border-slate-200/80 hover:border-brand/40 p-1.5 text-left transition-all active:scale-95 cursor-pointer flex flex-col"
                    >
                      <div className="w-full aspect-square rounded-lg bg-white border border-slate-100 overflow-hidden">
                        {showImg ? (
                          <img
                            src={primaryImg}
                            alt={displayName}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedImages((prev) => ({
                                ...prev,
                                [imgKey]: true,
                              }))
                            }
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <ShopWatermarkPlaceholder size="xs" />
                        )}
                      </div>
                      <p className="mt-1.5 text-[11px] font-semibold text-slate-900 leading-tight truncate">
                        {displayName}
                      </p>
                      <p className="mt-0.5 text-[11px] font-bold text-brand tabular-nums">
                        {pricing.sellingPrice > 0
                          ? formatINR(pricing.sellingPrice)
                          : pick('दुकान पर पूछें', 'Ask price')}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Green Box Area: 2x2 Collage Category Showcase Grid (Shown on "All" view) */}
          {showCategoryShowcaseGrid && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900">
                    {pick('कैटेगरी के अनुसार बर्तन', 'Shop by Category')}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {pick(
                      `${categoryGroups.length} कैटेगरी · ${products.length} बर्तन उपलब्ध`,
                      `${categoryGroups.length} categories · ${products.length} utensils available`
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    handleShuffleFresh();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200 hover:border-brand/40 hover:text-brand active:scale-95 px-3 py-2 min-h-[38px] text-xs font-semibold text-slate-700 transition-all shrink-0 cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>{pick('नया क्रम', 'Shuffle')}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                {categoryGroups.map((group, idx) => (
                  <CategoryShowcaseCard
                    key={group.name}
                    group={group}
                    cardIndex={idx}
                    rotationTick={rotationTick}
                    lang={lang}
                    onOpenCategory={handleSelectCategory}
                    pick={pick}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Selected Category Drill-Down Header (Shows ALL companies & varieties of selected category) */}
          {activeCategoryGroup && !isSearching && (
            <section className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => handleSelectCategory(ALL_CATEGORY_KEY)}
                    className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 cursor-pointer"
                    aria-label={pick('सभी कैटेगरी पर लौटें', 'Back to all categories')}
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="min-w-0">
                    <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                      {localizeCatalogText(activeCategoryGroup.name, lang) ||
                        activeCategoryGroup.name}
                    </h2>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {pick(
                        `सभी कंपनियाँ व वैरायटी · ${visibleProducts.length} उत्पाद`,
                        `All brands & varieties · ${visibleProducts.length} items`
                      )}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleShuffleFresh}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-surface border border-brand-border/20 hover:border-brand/40 px-3 py-2 min-h-[38px] text-xs font-semibold text-brand transition-colors shrink-0 cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>{pick('क्रम बदलें', 'Shuffle')}</span>
                </button>
              </div>

              {categoryMetalTypes.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
                  <button
                    type="button"
                    onClick={() => setSelectedMetal(ALL_METAL_KEY)}
                    className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      selectedMetal === ALL_METAL_KEY
                        ? 'bg-brand text-amber-300'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {pick('सभी धातु/प्रकार', 'All Types')}
                  </button>
                  {categoryMetalTypes.map((metal) => (
                    <button
                      key={metal}
                      type="button"
                      onClick={() => setSelectedMetal(metal)}
                      className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        selectedMetal === metal
                          ? 'bg-brand text-amber-300'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {localizeCatalogText(metal, lang) || metal}
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Section Header for Fresh Picks ("All" view), Favorites, Sorted, or Search Results */}
          {(showCategoryShowcaseGrid ||
            isSearching ||
            favoritesOnly ||
            (sortBy !== 'featured' && selectedCategory === ALL_CATEGORY_KEY)) &&
            visibleProducts.length > 0 && (
              <div className="flex items-center justify-between gap-2 px-0.5 pt-1">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900">
                    {isSearching
                      ? pick(
                          `खोज परिणाम: "${searchQuery.trim()}"`,
                          `Search Results: "${searchQuery.trim()}"`
                        )
                      : favoritesOnly
                      ? pick('आपके पसंदीदा बर्तन', 'Your Favorite Utensils')
                      : sortBy !== 'featured'
                      ? pick('क्रमबद्ध बर्तन सूची', 'Sorted Utensils')
                      : pick('आज के खास बर्तन', "Today's Fresh Utensils")}
                  </h2>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {isSearching || favoritesOnly || sortBy !== 'featured'
                      ? pick(
                          `${visibleProducts.length} बर्तन उपलब्ध`,
                          `${visibleProducts.length} utensils shown`
                        )
                      : pick(
                          'रोज़ाना अपडेट होने वाला ताज़ा कलेक्शन',
                          'Freshly rotated collection updated daily'
                        )}
                  </p>
                </div>
                {(isSearching || favoritesOnly) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (isSearching) onSearchChange('');
                      if (favoritesOnly) setFavoritesOnly(false);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>{pick('हटाएं', 'Clear')}</span>
                  </button>
                )}
              </div>
            )}

          {/* Product Grid */}
          {visibleProducts.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-12 text-center">
              <PackageSearch className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="mt-3 text-sm font-semibold text-slate-800">
                {favoritesOnly
                  ? pick(
                      'अभी कोई बर्तन पसंदीदा में नहीं जुड़ा है',
                      'No utensils saved in Favorites yet'
                    )
                  : pick(
                      'कोई मिलता-जुलता बर्तन नहीं मिला',
                      'No matching utensils found'
                    )}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {favoritesOnly
                  ? pick(
                      'किसी भी बर्तन पर दिल (❤️) आइकॉन दबाकर उसे पसंदीदा में जोड़ें।',
                      'Tap the heart icon on any utensil to save it here.'
                    )
                  : pick(
                      'कृपया खोज शब्द बदलें या "सभी" कैटेगरी चुनें।',
                      'Try a different search term or select the "All" category.'
                    )}
              </p>
              {(searchQuery ||
                favoritesOnly ||
                selectedCategory !== ALL_CATEGORY_KEY) && (
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange('');
                    setFavoritesOnly(false);
                    setSelectedCategory(ALL_CATEGORY_KEY);
                    setSelectedMetal(ALL_METAL_KEY);
                  }}
                  className="mt-4 inline-flex items-center justify-center rounded-xl bg-brand px-4 py-2 min-h-[40px] text-xs font-semibold text-amber-300 hover:bg-brand-hover cursor-pointer"
                >
                  {pick('सभी बर्तन देखें', 'View All Utensils')}
                </button>
              )}
            </div>
          ) : (
            <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {visibleProducts.map((product, prodIdx) => {
                const rawImages = parseImageUris(
                  product.image_uris,
                  product.image_uri
                );
                const validImages = rawImages.filter(
                  (url) => !failedImages[`${product.id}:${url}`]
                );
                // If a product has multiple photos, rotate through them smoothly too
                const activeImageUrl =
                  validImages.length > 0
                    ? validImages[
                        (rotationTick + prodIdx) % validImages.length
                      ]
                    : null;
                const pricing = getProductPricing(product);
                const isFav = favoriteSet.has(product.id);
                const cashOnly = isProductCashOnly(product);

                return (
                  <div
                    key={product.id}
                    className="group relative rounded-2xl bg-white border border-slate-200 overflow-hidden hover:border-amber-500/70 hover:-translate-y-0.5 hover:shadow-md transition-all duration-150 flex flex-col"
                  >
                    {onToggleFavorite && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(product.id);
                        }}
                        aria-pressed={isFav}
                        aria-label={
                          isFav
                            ? pick('पसंदीदा से हटाएं', 'Remove from favorites')
                            : pick('पसंदीदा में जोड़ें', 'Add to favorites')
                        }
                        className={`absolute top-2.5 right-2.5 z-10 min-h-[36px] min-w-[36px] rounded-xl border flex items-center justify-center shadow-xs transition-colors cursor-pointer ${
                          isFav
                            ? 'bg-rose-600 border-rose-600 text-white'
                            : 'bg-white/90 border-slate-200 text-slate-600 hover:text-rose-600 backdrop-blur-xs'
                        }`}
                      >
                        <Heart
                          className={`w-4 h-4 ${isFav ? 'fill-white' : ''}`}
                        />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onSelectProduct(product)}
                      className="text-left flex-1 flex flex-col w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                    >
                      <div className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden shrink-0">
                        {activeImageUrl ? (
                          <img
                            src={activeImageUrl}
                            alt={product.name}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedImages((prev) => ({
                                ...prev,
                                [`${product.id}:${activeImageUrl}`]: true,
                              }))
                            }
                            className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                          />
                        ) : (
                          <ShopWatermarkPlaceholder
                            size="md"
                            className="absolute inset-0"
                          />
                        )}
                        {cashOnly && (
                          <span className="absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1 rounded-lg bg-amber-50/95 border border-amber-400/90 px-2 py-1 text-[10px] sm:text-[11px] font-bold text-amber-950 shadow-xs backdrop-blur-xs">
                            <Banknote className="w-3 h-3 text-amber-700 shrink-0" />
                            <span>{pick('केवल नकद', 'Cash Only')}</span>
                          </span>
                        )}
                      </div>

                      <div className="p-3 sm:p-3.5 flex-1 flex flex-col justify-between gap-2 w-full">
                        <div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {[product.metal_type, product.category]
                              .filter(Boolean)
                              .map((txt) => localizeCatalogText(txt, lang))
                              .filter(Boolean)
                              .join(' · ') || pick('बर्तन', 'Utensil')}
                          </div>
                          <h3 className="mt-1 text-sm sm:text-base font-bold text-slate-900 line-clamp-2 leading-snug">
                            {localizeCatalogText(product.name, lang) || product.name}
                          </h3>
                        </div>

                        <div className="pt-1 border-t border-slate-100 space-y-1">
                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                            <span className="text-base font-bold text-brand font-mono tabular-nums">
                              {formatINR(pricing.sellingPrice)}
                            </span>
                            {pricing.hasDiscount && (
                              <>
                                <span className="text-xs text-slate-400 line-through font-mono tabular-nums">
                                  {formatINR(pricing.mrp)}
                                </span>
                                <span className="text-[11px] font-bold text-emerald-700 tabular-nums">
                                  {pricing.savingsPercent}% {pick('बचत', 'off')}
                                </span>
                              </>
                            )}
                          </div>
                          {cashOnly && (
                            <div className="text-[10px] sm:text-[11px] font-semibold text-amber-800 flex items-center gap-1">
                              <Banknote className="w-3 h-3 shrink-0" />
                              <span className="truncate">
                                {pick(
                                  'केवल नकद · उधारी नहीं',
                                  'Only Cash · No Credit'
                                )}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </button>
                  </div>
                );
              })}
            </section>
          )}
        </>
      )}
    </div>
  );
};
