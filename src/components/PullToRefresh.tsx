import React, {useEffect, useRef, useState} from 'react';
import {Check, RefreshCw} from 'lucide-react';
import {useLanguage} from '../context/LanguageContext';
import {hapticMedium, hapticSuccess} from '../lib/haptics';

interface PullToRefreshProps {
  enabled: boolean;
  refreshing: boolean;
  onRefresh: () => Promise<void>;
}

const PULL_THRESHOLD = 64;
const MAX_PULL_DISTANCE = 108;

function hasScrolledAncestor(target: EventTarget | null): boolean {
  let node = target instanceof HTMLElement ? target : null;
  while (node && node !== document.body && node !== document.documentElement) {
    if (node.scrollTop > 0) {
      const style = window.getComputedStyle(node);
      const overflowY = style.overflowY;
      if (overflowY === 'auto' || overflowY === 'scroll') {
        return true;
      }
    }
    node = node.parentElement;
  }
  return false;
}

export const PullToRefresh: React.FC<PullToRefreshProps> = ({
  enabled,
  refreshing,
  onRefresh,
}) => {
  const {pick} = useLanguage();
  const [pullDistance, setPullDistance] = useState(0);
  const [phase, setPhase] = useState<'idle' | 'pulling' | 'refreshing' | 'done'>(
    'idle'
  );

  const enabledRef = useRef(enabled);
  const refreshingRef = useRef(refreshing);
  const onRefreshRef = useRef(onRefresh);
  const pullDistanceRef = useRef(0);
  const trackingRef = useRef(false);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const thresholdCrossedRef = useRef(false);
  const doneTimerRef = useRef<number | null>(null);

  enabledRef.current = enabled;
  refreshingRef.current = refreshing;
  onRefreshRef.current = onRefresh;

  useEffect(() => {
    const clearDoneTimer = () => {
      if (doneTimerRef.current !== null) {
        window.clearTimeout(doneTimerRef.current);
        doneTimerRef.current = null;
      }
    };

    const resetPull = () => {
      trackingRef.current = false;
      thresholdCrossedRef.current = false;
      pullDistanceRef.current = 0;
      setPullDistance(0);
      setPhase((prev) => (prev === 'pulling' ? 'idle' : prev));
    };

    const onTouchStart = (e: TouchEvent) => {
      if (!enabledRef.current || refreshingRef.current) return;
      if (e.touches.length !== 1) return;
      if (window.scrollY > 2) return;
      if (
        document.querySelector('[role="dialog"], [data-pinch-zoom-stage="true"]')
      ) {
        return;
      }
      if (hasScrolledAncestor(e.target)) return;

      const touch = e.touches[0];
      if (!touch) return;
      startXRef.current = touch.clientX;
      startYRef.current = touch.clientY;
      trackingRef.current = true;
      thresholdCrossedRef.current = false;
      pullDistanceRef.current = 0;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!trackingRef.current || !enabledRef.current || refreshingRef.current) {
        return;
      }
      if (e.touches.length !== 1) {
        resetPull();
        return;
      }
      if (window.scrollY > 2) {
        resetPull();
        return;
      }

      const touch = e.touches[0];
      if (!touch) return;
      const dx = touch.clientX - startXRef.current;
      const dy = touch.clientY - startYRef.current;

      // Cancel if user scrolls normally upward or swipes horizontally
      if (dy <= 0) {
        if (pullDistanceRef.current > 0) {
          resetPull();
        }
        return;
      }
      if (pullDistanceRef.current === 0 && Math.abs(dx) > Math.abs(dy)) {
        trackingRef.current = false;
        return;
      }

      if (dy > 8) {
        if (e.cancelable) {
          e.preventDefault();
        }
        clearDoneTimer();
        // Smooth rubber-band damping
        const damped = Math.min(
          MAX_PULL_DISTANCE,
          Math.round((dy - 8) * 0.48)
        );
        pullDistanceRef.current = damped;
        setPullDistance(damped);
        setPhase('pulling');

        if (damped >= PULL_THRESHOLD && !thresholdCrossedRef.current) {
          thresholdCrossedRef.current = true;
          hapticMedium();
        } else if (damped < PULL_THRESHOLD && thresholdCrossedRef.current) {
          thresholdCrossedRef.current = false;
        }
      }
    };

    const onTouchEnd = () => {
      if (!trackingRef.current) return;
      trackingRef.current = false;
      thresholdCrossedRef.current = false;
      const pulled = pullDistanceRef.current;

      if (pulled >= PULL_THRESHOLD && enabledRef.current && !refreshingRef.current) {
        pullDistanceRef.current = PULL_THRESHOLD;
        setPullDistance(PULL_THRESHOLD);
        setPhase('refreshing');

        const minSpin = new Promise((resolve) =>
          window.setTimeout(resolve, 380)
        );

        void Promise.all([
          Promise.resolve(onRefreshRef.current()).catch(() => {
            // handled upstream
          }),
          minSpin,
        ]).finally(() => {
          setPhase('done');
          hapticSuccess();
          clearDoneTimer();
          doneTimerRef.current = window.setTimeout(() => {
            pullDistanceRef.current = 0;
            setPullDistance(0);
            setPhase('idle');
            doneTimerRef.current = null;
          }, 680);
        });
      } else {
        pullDistanceRef.current = 0;
        setPullDistance(0);
        setPhase('idle');
      }
    };

    window.addEventListener('touchstart', onTouchStart, {passive: true});
    window.addEventListener('touchmove', onTouchMove, {passive: false});
    window.addEventListener('touchend', onTouchEnd, {passive: true});
    window.addEventListener('touchcancel', onTouchEnd, {passive: true});

    return () => {
      clearDoneTimer();
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
    };
  }, []);

  if (phase === 'idle' && pullDistance === 0) {
    return null;
  }

  const readyToRelease = pullDistance >= PULL_THRESHOLD;
  const progress = Math.min(1, pullDistance / PULL_THRESHOLD);
  const translateY =
    phase === 'refreshing' || phase === 'done'
      ? 12
      : Math.max(-24, Math.min(24, pullDistance * 0.35 - 12));

  return (
    <div
      aria-live="polite"
      className="fixed top-[72px] left-1/2 z-40 pointer-events-none"
      style={{
        opacity: phase === 'pulling' ? Math.max(0.25, progress) : 1,
        transform: `translate(-50%, ${translateY}px) scale(${
          phase === 'pulling' ? (0.92 + progress * 0.08).toFixed(3) : 1
        })`,
        transition:
          phase === 'pulling'
            ? 'none'
            : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1), opacity 180ms ease',
      }}
    >
      <div className="inline-flex items-center gap-2 rounded-full bg-brand text-white border border-amber-400/60 shadow-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap">
        <span
          className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
            phase === 'done'
              ? 'bg-emerald-500 text-white'
              : 'bg-amber-400/20 text-amber-300'
          }`}
        >
          {phase === 'done' ? (
            <Check className="w-3.5 h-3.5" strokeWidth={2.75} />
          ) : (
            <RefreshCw
              className={`w-3.5 h-3.5 ${
                phase === 'refreshing' ? 'animate-spin' : ''
              }`}
              style={
                phase === 'pulling'
                  ? {transform: `rotate(${Math.round(progress * 270)}deg)`}
                  : undefined
              }
            />
          )}
        </span>
        <span className="text-amber-100">
          {phase === 'refreshing'
            ? pick('डेटा ताज़ा हो रहा है...', 'Refreshing data...')
            : phase === 'done'
            ? pick('अपडेट हो गया', 'Updated')
            : readyToRelease
            ? pick('छोड़ें, पेज रीफ्रेश होगा', 'Release to refresh')
            : pick('रीफ्रेश के लिए नीचे खींचें', 'Pull down to refresh')}
        </span>
      </div>
    </div>
  );
};
