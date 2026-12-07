import React, {useCallback, useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {
  ExternalLink,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {SBB_WATERMARK_DATA_URI} from './ShopWatermarkPlaceholder';
import {useLanguage} from '../context/LanguageContext';

interface ImageZoomLightboxProps {
  open: boolean;
  images: string[];
  initialIndex?: number;
  title: string;
  subtitle?: string;
  onIndexChange?: (idx: number) => void;
  onClose: () => void;
  onOpenDetails?: () => void;
  detailsButtonLabel?: string;
}

const MIN_SCALE = 1;
const MAX_SCALE = 4;

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function getTouchDistance(t1: Touch, t2: Touch): number {
  const dx = t1.clientX - t2.clientX;
  const dy = t1.clientY - t2.clientY;
  return Math.hypot(dx, dy);
}

function getTouchMidpoint(t1: Touch, t2: Touch): {x: number; y: number} {
  return {
    x: (t1.clientX + t2.clientX) / 2,
    y: (t1.clientY + t2.clientY) / 2,
  };
}

export const ImageZoomLightbox: React.FC<ImageZoomLightboxProps> = ({
  open,
  images,
  initialIndex = 0,
  title,
  subtitle,
  onIndexChange,
  onClose,
  onOpenDetails,
  detailsButtonLabel,
}) => {
  const {pick} = useLanguage();
  const safeImages = images.length > 0 ? images : [SBB_WATERMARK_DATA_URI];

  const [activeIdx, setActiveIdx] = useState(
    clamp(initialIndex, 0, Math.max(0, safeImages.length - 1))
  );
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const [displayScale, setDisplayScale] = useState(1);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  // Live transform state kept in refs for 60fps pinch & pan without React re-renders per frame
  const transformRef = useRef({scale: 1, tx: 0, ty: 0});
  const gestureRef = useRef<{
    mode: 'none' | 'pan' | 'pinch' | 'swipe';
    startX: number;
    startY: number;
    startTx: number;
    startTy: number;
    startScale: number;
    startDist: number;
    startMidX: number;
    startMidY: number;
  }>({
    mode: 'none',
    startX: 0,
    startY: 0,
    startTx: 0,
    startTy: 0,
    startScale: 1,
    startDist: 0,
    startMidX: 0,
    startMidY: 0,
  });
  const lastTapTimeRef = useRef(0);
  const activeIdxRef = useRef(activeIdx);
  activeIdxRef.current = activeIdx;
  const imagesLenRef = useRef(safeImages.length);
  imagesLenRef.current = safeImages.length;

  const clampTranslation = useCallback((scale: number, tx: number, ty: number) => {
    if (scale <= 1.01) {
      return {tx: 0, ty: 0};
    }
    const stage = stageRef.current;
    const img = imgRef.current;
    if (!stage || !img) {
      return {tx, ty};
    }
    const baseW = img.offsetWidth || stage.clientWidth;
    const baseH = img.offsetHeight || stage.clientHeight;
    const maxX = Math.max(0, (baseW * scale - stage.clientWidth) / 2 + 40);
    const maxY = Math.max(0, (baseH * scale - stage.clientHeight) / 2 + 40);
    return {
      tx: clamp(tx, -maxX, maxX),
      ty: clamp(ty, -maxY, maxY),
    };
  }, []);

  const applyTransform = useCallback(
    (scale: number, tx: number, ty: number, animate = false) => {
      const clampedScale = clamp(scale, MIN_SCALE, MAX_SCALE);
      const bounded = clampTranslation(clampedScale, tx, ty);
      transformRef.current = {
        scale: clampedScale,
        tx: bounded.tx,
        ty: bounded.ty,
      };
      const img = imgRef.current;
      if (img) {
        img.style.transition = animate
          ? 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)'
          : 'none';
        img.style.transform = `translate3d(${bounded.tx}px, ${bounded.ty}px, 0) scale(${clampedScale})`;
      }
      setDisplayScale(Math.round(clampedScale * 10) / 10);
    },
    [clampTranslation]
  );

  const resetZoom = useCallback(
    (animate = true) => {
      applyTransform(1, 0, 0, animate);
    },
    [applyTransform]
  );

  const wasOpenRef = useRef(false);
  const onIndexChangeRef = useRef(onIndexChange);
  onIndexChangeRef.current = onIndexChange;

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    if (!wasOpenRef.current) {
      wasOpenRef.current = true;
      setActiveIdx(clamp(initialIndex, 0, Math.max(0, safeImages.length - 1)));
      transformRef.current = {scale: 1, tx: 0, ty: 0};
      setDisplayScale(1);
      requestAnimationFrame(() => {
        applyTransform(1, 0, 0, false);
      });
    }
  }, [open, initialIndex, safeImages.length, applyTransform]);

  // Reset zoom cleanly when switching between images & notify parent
  useEffect(() => {
    if (!open) return;
    applyTransform(1, 0, 0, false);
    onIndexChangeRef.current?.(activeIdx);
  }, [activeIdx, open, applyTransform]);

  // Close on Escape key & navigate with arrow keys
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && safeImages.length > 1) {
        setActiveIdx((prev) => (prev === 0 ? safeImages.length - 1 : prev - 1));
      } else if (e.key === 'ArrowRight' && safeImages.length > 1) {
        setActiveIdx((prev) => (prev === safeImages.length - 1 ? 0 : prev + 1));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose, safeImages.length]);

  // Attach native non-passive touch & wheel listeners directly to the zoom stage
  useEffect(() => {
    if (!open) return;
    const stage = stageRef.current;
    if (!stage) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        const dist = getTouchDistance(e.touches[0], e.touches[1]);
        const mid = getTouchMidpoint(e.touches[0], e.touches[1]);
        gestureRef.current = {
          mode: 'pinch',
          startX: mid.x,
          startY: mid.y,
          startTx: transformRef.current.tx,
          startTy: transformRef.current.ty,
          startScale: transformRef.current.scale,
          startDist: Math.max(dist, 1),
          startMidX: mid.x,
          startMidY: mid.y,
        };
      } else if (e.touches.length === 1) {
        const touch = e.touches[0];
        const isZoomed = transformRef.current.scale > 1.02;
        gestureRef.current = {
          mode: isZoomed ? 'pan' : 'swipe',
          startX: touch.clientX,
          startY: touch.clientY,
          startTx: transformRef.current.tx,
          startTy: transformRef.current.ty,
          startScale: transformRef.current.scale,
          startDist: 0,
          startMidX: 0,
          startMidY: 0,
        };
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      const g = gestureRef.current;
      if (e.touches.length === 2) {
        e.preventDefault();
        if (g.mode !== 'pinch') {
          const dist = getTouchDistance(e.touches[0], e.touches[1]);
          const mid = getTouchMidpoint(e.touches[0], e.touches[1]);
          gestureRef.current = {
            mode: 'pinch',
            startX: mid.x,
            startY: mid.y,
            startTx: transformRef.current.tx,
            startTy: transformRef.current.ty,
            startScale: transformRef.current.scale,
            startDist: Math.max(dist, 1),
            startMidX: mid.x,
            startMidY: mid.y,
          };
          return;
        }

        const dist = getTouchDistance(e.touches[0], e.touches[1]);
        const mid = getTouchMidpoint(e.touches[0], e.touches[1]);
        const nextScale = clamp(
          g.startScale * (dist / g.startDist),
          MIN_SCALE,
          MAX_SCALE
        );

        const rect = stage.getBoundingClientRect();
        const stageCenterX = rect.left + rect.width / 2;
        const stageCenterY = rect.top + rect.height / 2;
        const focalX = g.startMidX - stageCenterX;
        const focalY = g.startMidY - stageCenterY;
        const scaleRatio = nextScale / g.startScale;

        const nextTx =
          (g.startTx - focalX) * scaleRatio +
          focalX +
          (mid.x - g.startMidX);
        const nextTy =
          (g.startTy - focalY) * scaleRatio +
          focalY +
          (mid.y - g.startMidY);

        applyTransform(nextScale, nextTx, nextTy, false);
      } else if (e.touches.length === 1 && g.mode === 'pan') {
        e.preventDefault();
        const touch = e.touches[0];
        const dx = touch.clientX - g.startX;
        const dy = touch.clientY - g.startY;
        applyTransform(
          transformRef.current.scale,
          g.startTx + dx,
          g.startTy + dy,
          false
        );
      } else if (
        e.touches.length === 1 &&
        g.mode === 'swipe' &&
        imagesLenRef.current > 1
      ) {
        const touch = e.touches[0];
        const dx = touch.clientX - g.startX;
        const dy = touch.clientY - g.startY;
        if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
          e.preventDefault();
          const img = imgRef.current;
          if (img) {
            img.style.transition = 'none';
            img.style.transform = `translate3d(${dx * 0.65}px, 0, 0) scale(1)`;
          }
        }
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      const g = gestureRef.current;

      if (e.touches.length === 1 && g.mode === 'pinch') {
        // Smooth handoff from 2-finger pinch to 1-finger pan
        const remaining = e.touches[0];
        gestureRef.current = {
          mode: transformRef.current.scale > 1.02 ? 'pan' : 'none',
          startX: remaining.clientX,
          startY: remaining.clientY,
          startTx: transformRef.current.tx,
          startTy: transformRef.current.ty,
          startScale: transformRef.current.scale,
          startDist: 0,
          startMidX: 0,
          startMidY: 0,
        };
        return;
      }

      if (e.touches.length === 0) {
        if (g.mode === 'swipe' && e.changedTouches.length === 1) {
          const touch = e.changedTouches[0];
          const dx = touch.clientX - g.startX;
          const dy = touch.clientY - g.startY;

          // Horizontal swipe to switch photos when not zoomed
          if (
            imagesLenRef.current > 1 &&
            Math.abs(dx) > 42 &&
            Math.abs(dx) > Math.abs(dy) * 1.2
          ) {
            if (dx < 0) {
              setActiveIdx((prev) =>
                prev === imagesLenRef.current - 1 ? 0 : prev + 1
              );
            } else {
              setActiveIdx((prev) =>
                prev === 0 ? imagesLenRef.current - 1 : prev - 1
              );
            }
            gestureRef.current.mode = 'none';
            return;
          }

          // Snap back smoothly if horizontal drag was too short to change slide
          if (Math.abs(dx) > 8 && imagesLenRef.current > 1) {
            applyTransform(1, 0, 0, true);
          }

          // Double-tap to zoom in / reset
          if (Math.abs(dx) < 12 && Math.abs(dy) < 12) {
            const now = Date.now();
            if (now - lastTapTimeRef.current < 300) {
              lastTapTimeRef.current = 0;
              if (transformRef.current.scale > 1.1) {
                resetZoom(true);
              } else {
                const rect = stage.getBoundingClientRect();
                const offsetX = touch.clientX - (rect.left + rect.width / 2);
                const offsetY = touch.clientY - (rect.top + rect.height / 2);
                applyTransform(2.5, -offsetX * 1.2, -offsetY * 1.2, true);
              }
            } else {
              lastTapTimeRef.current = now;
            }
          }
        } else if (g.mode === 'pan' && e.changedTouches.length === 1) {
          const touch = e.changedTouches[0];
          const dx = touch.clientX - g.startX;
          const dy = touch.clientY - g.startY;
          if (Math.abs(dx) < 12 && Math.abs(dy) < 12) {
            const now = Date.now();
            if (now - lastTapTimeRef.current < 300) {
              lastTapTimeRef.current = 0;
              resetZoom(true);
            } else {
              lastTapTimeRef.current = now;
            }
          }
        } else if (g.mode === 'pinch' && transformRef.current.scale <= 1.05) {
          resetZoom(true);
        }

        gestureRef.current.mode = 'none';
      }
    };

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.35 : -0.35;
      const next = clamp(
        transformRef.current.scale + delta,
        MIN_SCALE,
        MAX_SCALE
      );
      if (next <= 1.02) {
        resetZoom(true);
      } else {
        applyTransform(next, transformRef.current.tx, transformRef.current.ty, false);
      }
    };

    stage.addEventListener('touchstart', handleTouchStart, {passive: false});
    stage.addEventListener('touchmove', handleTouchMove, {passive: false});
    stage.addEventListener('touchend', handleTouchEnd, {passive: true});
    stage.addEventListener('touchcancel', handleTouchEnd, {passive: true});
    stage.addEventListener('wheel', handleWheel, {passive: false});

    return () => {
      stage.removeEventListener('touchstart', handleTouchStart);
      stage.removeEventListener('touchmove', handleTouchMove);
      stage.removeEventListener('touchend', handleTouchEnd);
      stage.removeEventListener('touchcancel', handleTouchEnd);
      stage.removeEventListener('wheel', handleWheel);
    };
  }, [open, applyTransform, resetZoom]);

  if (!open) return null;

  const safeIdx = activeIdx < safeImages.length ? activeIdx : 0;
  const rawUrl = safeImages[safeIdx] || SBB_WATERMARK_DATA_URI;
  const currentUrl = failedUrls[rawUrl] ? SBB_WATERMARK_DATA_URI : rawUrl;

  const handleStepZoom = (direction: 'in' | 'out') => {
    const cur = transformRef.current.scale;
    const next =
      direction === 'in'
        ? clamp(cur + 0.75, MIN_SCALE, MAX_SCALE)
        : clamp(cur - 0.75, MIN_SCALE, MAX_SCALE);
    if (next <= 1.05) {
      resetZoom(true);
    } else {
      applyTransform(next, transformRef.current.tx, transformRef.current.ty, true);
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-pinch-zoom-stage="true"
      className="fixed inset-0 z-[70] bg-slate-950/96 flex flex-col select-none"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 px-3 sm:px-4 py-3 text-white border-b border-white/10 shrink-0">
        <div className="min-w-0 flex-1">
          <div className="text-xs sm:text-sm font-bold truncate">{title}</div>
          <div className="text-[11px] text-slate-300 flex items-center gap-2 truncate">
            {subtitle && <span className="truncate">{subtitle}</span>}
            {safeImages.length > 1 && (
              <span className="font-mono text-amber-300 shrink-0">
                {safeIdx + 1} / {safeImages.length}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => handleStepZoom('out')}
            disabled={displayScale <= 1}
            aria-label={pick('ज़ूम कम करें', 'Zoom out')}
            className="min-h-[38px] min-w-[38px] rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 flex items-center justify-center cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="px-1.5 text-xs font-mono font-semibold text-amber-300 tabular-nums min-w-[40px] text-center">
            {displayScale.toFixed(1)}x
          </span>
          <button
            type="button"
            onClick={() => handleStepZoom('in')}
            disabled={displayScale >= MAX_SCALE}
            aria-label={pick('ज़ूम बढ़ाएं', 'Zoom in')}
            className="min-h-[38px] min-w-[38px] rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 flex items-center justify-center cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          {displayScale > 1.05 && (
            <button
              type="button"
              onClick={() => resetZoom(true)}
              aria-label={pick('रीसेट करें', 'Reset zoom')}
              className="min-h-[38px] min-w-[38px] rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={pick('बंद करें', 'Close')}
            className="min-h-[38px] min-w-[38px] rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer ml-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Interactive Pinch-to-Zoom Stage */}
      <div
        ref={stageRef}
        data-pinch-zoom-stage="true"
        className="relative flex-1 overflow-hidden flex items-center justify-center touch-none p-3 sm:p-6"
      >
        <img
          ref={imgRef}
          src={currentUrl}
          alt={title}
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() =>
            setFailedUrls((prev) => ({
              ...prev,
              [rawUrl]: true,
            }))
          }
          className="max-h-full max-w-full object-contain will-change-transform origin-center"
        />
      </div>

      {/* Bottom Controls: Thumbnails + Pinch Hint + Optional View Details CTA */}
      <div className="px-4 py-3 pb-safe border-t border-white/10 bg-slate-950/90 shrink-0 space-y-2.5">
        {safeImages.length > 1 && (
          <div className="flex items-center justify-center gap-2 overflow-x-auto no-scrollbar">
            {safeImages.map((url, idx) => (
              <button
                key={`${url}-${idx}`}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={`w-12 h-12 rounded-lg overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                  idx === safeIdx
                    ? 'border-amber-400 scale-105'
                    : 'border-white/20 opacity-60 hover:opacity-100'
                }`}
              >
                <img
                  src={failedUrls[url] ? SBB_WATERMARK_DATA_URI : url}
                  alt={`${title} ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedUrls((prev) => ({...prev, [url]: true}))
                  }
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-slate-300">
            {safeImages.length > 1
              ? pick(
                  'स्वाइप करके फोटो बदलें · दो उँगलियों से ज़ूम करें',
                  'Swipe to change photo · Pinch or double-tap to zoom'
                )
              : pick(
                  'दो उँगलियों से ज़ूम करें या डबल-टैप करें',
                  'Pinch with two fingers or double-tap to zoom'
                )}
          </span>

          {onOpenDetails && (
            <button
              type="button"
              onClick={onOpenDetails}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-300 to-amber-400 hover:from-amber-400 hover:to-amber-500 text-brand-deep px-3.5 py-2 min-h-[38px] text-xs font-bold shadow-xs cursor-pointer"
            >
              <span>
                {detailsButtonLabel ||
                  pick('पूरा विवरण व ऑर्डर देखें', 'View Details & Order')}
              </span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
