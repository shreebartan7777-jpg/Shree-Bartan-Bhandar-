import React, {useCallback, useEffect, useRef, useState} from 'react';
import {useLanguage} from '../context/LanguageContext';

const EMBLEM_SRC = '/sbb-icon-512.png';

interface GoldMote {
  left: string;
  top: string;
  size: string;
  delay: string;
  duration: string;
}

const GOLD_MOTES: GoldMote[] = [
  {left: '16%', top: '26%', size: 'w-1.5 h-1.5', delay: '120ms', duration: '2100ms'},
  {left: '82%', top: '22%', size: 'w-2 h-2', delay: '260ms', duration: '2200ms'},
  {left: '24%', top: '68%', size: 'w-2 h-2', delay: '380ms', duration: '2050ms'},
  {left: '76%', top: '66%', size: 'w-1.5 h-1.5', delay: '180ms', duration: '2150ms'},
  {left: '12%', top: '48%', size: 'w-1 h-1', delay: '440ms', duration: '1950ms'},
  {left: '88%', top: '45%', size: 'w-1.5 h-1.5', delay: '300ms', duration: '2100ms'},
  {left: '34%', top: '18%', size: 'w-1 h-1', delay: '500ms', duration: '1900ms'},
  {left: '66%', top: '76%', size: 'w-1.5 h-1.5', delay: '340ms', duration: '2000ms'},
];

export function SplashIntro({onFinish}: {onFinish?: () => void} = {}) {
  const {pick} = useLanguage();
  const [phase, setPhase] = useState<'playing' | 'exiting' | 'done'>('playing');
  const [emblemFailed, setEmblemFailed] = useState(false);

  const exitingRef = useRef(false);
  const autoExitTimerRef = useRef<number | null>(null);
  const unmountTimerRef = useRef<number | null>(null);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const triggerExit = useCallback(() => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    if (autoExitTimerRef.current !== null) {
      window.clearTimeout(autoExitTimerRef.current);
      autoExitTimerRef.current = null;
    }
    setPhase('exiting');
    unmountTimerRef.current = window.setTimeout(() => {
      setPhase('done');
      onFinishRef.current?.();
    }, 500);
  }, []);

  // Lock background scroll while splash screen is visible
  useEffect(() => {
    if (phase === 'done') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [phase]);

  // Smooth 2.35s royal splash timing (instant, offline-safe, reduced-motion aware)
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    autoExitTimerRef.current = window.setTimeout(
      () => {
        triggerExit();
      },
      prefersReduced ? 900 : 2350
    );

    return () => {
      if (autoExitTimerRef.current !== null) {
        window.clearTimeout(autoExitTimerRef.current);
        autoExitTimerRef.current = null;
      }
      if (unmountTimerRef.current !== null) {
        window.clearTimeout(unmountTimerRef.current);
        unmountTimerRef.current = null;
      }
    };
  }, [triggerExit]);

  if (phase === 'done') return null;

  return (
    <div
      role="presentation"
      aria-label={pick('श्री बर्तन भंडार', 'Shree Bartan Bhandar')}
      className={`fixed inset-0 z-[100] w-full h-[100dvh] bg-[#550A1F] overflow-hidden flex flex-col items-center justify-center px-6 select-none transition-all duration-500 ease-out ${
        phase === 'exiting'
          ? 'opacity-0 scale-[1.04] pointer-events-none'
          : 'opacity-100 scale-100'
      }`}
    >
      {/* Warm royal maroon & antique gold radial studio backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_44%,rgba(138,32,54,0.65)_0%,rgba(85,10,31,0.96)_58%,rgba(52,5,18,1)_100%)]"
      />

      {/* Ambient floating golden dust motes */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {GOLD_MOTES.map((mote, index) => (
          <span
            key={index}
            className={`absolute rounded-full bg-amber-300/80 shadow-[0_0_10px_rgba(251,191,36,0.75)] ${mote.size}`}
            style={{
              left: mote.left,
              top: mote.top,
              animation: `sbbSplashSparkle ${mote.duration} ease-in-out ${mote.delay} both`,
            }}
          />
        ))}
      </div>

      {/* Centerpiece Royal Golden Medallion + Animated Filigree Halo */}
      <div className="relative z-10 flex flex-col items-center text-center max-w-sm w-full">
        <div className="relative flex items-center justify-center w-56 h-56 sm:w-64 sm:h-64">
          {/* Warm 24K golden back-glow */}
          <div
            aria-hidden="true"
            className="animate-sbb-splash-aura pointer-events-none absolute -inset-7 rounded-full bg-[radial-gradient(circle,rgba(245,199,107,0.34)_0%,rgba(217,119,6,0.12)_45%,transparent_72%)]"
          />

          {/* Slow-turning ornamental outer gold filigree ring */}
          <svg
            aria-hidden="true"
            viewBox="0 0 260 260"
            className="animate-sbb-splash-ring pointer-events-none absolute -inset-4 w-[calc(100%+2rem)] h-[calc(100%+2rem)]"
          >
            <defs>
              <linearGradient id="sbbHaloGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.9" />
                <stop offset="50%" stopColor="#D97706" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#FCD34D" stopOpacity="0.9" />
              </linearGradient>
            </defs>
            <circle
              cx="130"
              cy="130"
              r="122"
              fill="none"
              stroke="url(#sbbHaloGrad)"
              strokeWidth="1.25"
              strokeDasharray="6 8"
            />
            <circle
              cx="130"
              cy="130"
              r="114"
              fill="none"
              stroke="url(#sbbHaloGrad)"
              strokeOpacity="0.4"
              strokeWidth="0.9"
            />
          </svg>

          {/* Emblem Frame with Sweeping 24K Gold Metallic Sheen */}
          <div className="animate-sbb-splash-emblem relative w-full h-full rounded-full overflow-hidden shadow-[0_18px_48px_rgba(24,2,8,0.65)] ring-1 ring-amber-300/35 bg-[#550A1F] flex items-center justify-center">
            {!emblemFailed ? (
              <img
                src={EMBLEM_SRC}
                alt={pick('श्री बर्तन भंडार लोगो', 'Shree Bartan Bhandar Logo')}
                referrerPolicy="no-referrer"
                onError={() => setEmblemFailed(true)}
                className="w-full h-full object-cover scale-[1.03]"
              />
            ) : (
              <div className="flex flex-col items-center justify-center px-4 text-center">
                <span
                  className="text-4xl font-extrabold text-amber-300 leading-tight"
                  style={{fontFamily: 'var(--font-display)'}}
                >
                  श्री बर्तन
                </span>
                <span
                  className="text-3xl font-extrabold text-amber-400 leading-tight"
                  style={{fontFamily: 'var(--font-display)'}}
                >
                  भंडार
                </span>
              </div>
            )}

            {/* Diagonal 24K metallic gold shimmer pass */}
            <div
              aria-hidden="true"
              className="animate-sbb-splash-sheen pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-amber-100/45 to-transparent"
            />
          </div>
        </div>

        {/* Royal Devanagari Brand Signature */}
        <h1
          className="animate-sbb-splash-text mt-7 text-3xl sm:text-4xl font-extrabold tracking-wide text-transparent bg-clip-text bg-gradient-to-b from-amber-100 via-amber-300 to-amber-500 leading-[1.35] pt-1 drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]"
          style={{fontFamily: 'var(--font-display)'}}
        >
          {pick('श्री बर्तन भंडार', 'Shree Bartan Bhandar')}
        </h1>

        {/* Ornamental Golden Hairline Divider */}
        <div
          aria-hidden="true"
          className="animate-sbb-splash-line mt-2.5 flex items-center justify-center gap-2.5 w-44"
        >
          <span className="h-[1px] flex-1 bg-gradient-to-r from-transparent to-amber-400/80" />
          <span className="w-1.5 h-1.5 rotate-45 bg-amber-300/90" />
          <span className="h-[1px] flex-1 bg-gradient-to-l from-transparent to-amber-400/80" />
        </div>

        {/* Clean Unboxed Location & Digital Ledger Subtitle */}
        <p className="animate-sbb-splash-subtext mt-2.5 text-xs sm:text-sm font-medium text-amber-100/85 tracking-wide">
          {pick('रांझी · जबलपुर', 'Ranjhi · Jabalpur')}
        </p>

        {/* Subtle Golden Progress Hairline */}
        <div
          aria-hidden="true"
          className="mt-7 w-32 h-[2px] rounded-full bg-white/15 overflow-hidden"
        >
          <div className="animate-sbb-splash-progress h-full w-full bg-gradient-to-r from-amber-500 via-amber-200 to-amber-400" />
        </div>
      </div>

      {/* Quiet Accessible Skip Action */}
      <button
        type="button"
        onClick={triggerExit}
        className="absolute z-20 right-4 top-[max(1rem,env(safe-area-inset-top))] min-h-[44px] px-4 rounded-xl text-xs font-semibold text-amber-200/90 hover:text-amber-100 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 transition-colors cursor-pointer"
      >
        {pick('आगे बढ़ें', 'Skip')}
      </button>
    </div>
  );
}
