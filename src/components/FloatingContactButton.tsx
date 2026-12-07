import React, {useCallback, useEffect, useRef, useState} from 'react';
import {MessageCircle, Phone, X} from 'lucide-react';
import {useLanguage} from '../context/LanguageContext';
import type {Customer, ShopProfile} from '../types/database';

interface FloatingContactButtonProps {
  shopProfile: ShopProfile | null;
  customer: Customer | null;
}

type DockSide = 'left' | 'right';

const STORAGE_KEY = 'sbb_contact_edge_tab_v2';
const TAB_WIDTH = 44;
const TAB_HEIGHT = 46;
const TOP_SAFE_MARGIN = 72;
const DRAG_THRESHOLD_PX = 14;

interface SavedEdgePos {
  side: DockSide;
  ry: number;
}

function getBottomSafeMargin(): number {
  if (typeof window === 'undefined') return 84;
  return window.innerWidth < 768 ? 80 : 24;
}

function clampY(y: number): number {
  if (typeof window === 'undefined') return 220;
  const maxY = Math.max(
    TOP_SAFE_MARGIN,
    window.innerHeight - TAB_HEIGHT - getBottomSafeMargin()
  );
  return Math.min(Math.max(TOP_SAFE_MARGIN, y), maxY);
}

function getInitialEdgeState(): {side: DockSide; y: number} {
  if (typeof window === 'undefined') return {side: 'right', y: 220};

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedEdgePos>;
      if (
        (parsed.side === 'left' || parsed.side === 'right') &&
        typeof parsed.ry === 'number' &&
        Number.isFinite(parsed.ry)
      ) {
        const usableH = Math.max(
          1,
          window.innerHeight - TAB_HEIGHT - TOP_SAFE_MARGIN - getBottomSafeMargin()
        );
        return {
          side: parsed.side,
          y: clampY(TOP_SAFE_MARGIN + parsed.ry * usableH),
        };
      }
    }
  } catch {
    // ignore storage errors
  }

  return {
    side: 'right',
    y: clampY(window.innerHeight - TAB_HEIGHT - getBottomSafeMargin() - 12),
  };
}

function saveEdgeState(side: DockSide, y: number): void {
  if (typeof window === 'undefined') return;
  try {
    const usableH = Math.max(
      1,
      window.innerHeight - TAB_HEIGHT - TOP_SAFE_MARGIN - getBottomSafeMargin()
    );
    const ry = Math.min(1, Math.max(0, (y - TOP_SAFE_MARGIN) / usableH));
    localStorage.setItem(STORAGE_KEY, JSON.stringify({side, ry}));
  } catch {
    // ignore storage errors
  }
}

export const FloatingContactButton: React.FC<FloatingContactButtonProps> = ({
  shopProfile,
  customer,
}) => {
  const {lang, pick} = useLanguage();
  const [dock, setDock] = useState<{side: DockSide; y: number}>(() =>
    getInitialEdgeState()
  );
  const [dragPos, setDragPos] = useState<{x: number; y: number} | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const dockRef = useRef(dock);
  useEffect(() => {
    dockRef.current = dock;
  }, [dock]);

  const dragPosRef = useRef(dragPos);
  useEffect(() => {
    dragPosRef.current = dragPos;
  }, [dragPos]);

  const suppressClickUntilRef = useRef(0);
  const dragStateRef = useRef<{
    pointerId: number | null;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    isDragging: boolean;
  }>({
    pointerId: null,
    startClientX: 0,
    startClientY: 0,
    originX: 0,
    originY: 0,
    isDragging: false,
  });

  useEffect(() => {
    const handleResize = () => {
      setDock((prev) => ({
        side: prev.side,
        y: clampY(prev.y),
      }));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const closeMenu = useCallback(() => {
    const state = window.history.state as {sbbContactMenu?: boolean} | null;
    if (state?.sbbContactMenu) {
      window.history.back();
      return;
    }
    setMenuOpen(false);
  }, []);

  // Close tiny flyout if user presses Back button
  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      const state = event.state as {sbbContactMenu?: boolean} | null;
      if (!state?.sbbContactMenu) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const originX =
        dockRef.current.side === 'left'
          ? 0
          : Math.max(0, window.innerWidth - TAB_WIDTH);
      dragStateRef.current = {
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        originX,
        originY: dockRef.current.y,
        isDragging: false,
      };
    },
    []
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      const ds = dragStateRef.current;
      if (ds.pointerId !== e.pointerId) return;

      const dx = e.clientX - ds.startClientX;
      const dy = e.clientY - ds.startClientY;

      if (!ds.isDragging && Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX) {
        ds.isDragging = true;
        setMenuOpen(false);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore pointer capture failures
        }
      }

      if (ds.isDragging) {
        const clampedX = Math.min(
          Math.max(0, ds.originX + dx),
          Math.max(0, window.innerWidth - TAB_WIDTH)
        );
        const clampedY = clampY(ds.originY + dy);
        const nextDrag = {x: clampedX, y: clampedY};
        dragPosRef.current = nextDrag;
        setDragPos(nextDrag);
      }
    },
    []
  );

  const finishDrag = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    const ds = dragStateRef.current;
    if (ds.pointerId !== e.pointerId) return;

    const wasDragging = ds.isDragging;
    ds.pointerId = null;
    ds.isDragging = false;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }

    if (wasDragging && dragPosRef.current) {
      const centerX = dragPosRef.current.x + TAB_WIDTH / 2;
      const nextSide: DockSide =
        centerX < window.innerWidth / 2 ? 'left' : 'right';
      const nextY = clampY(dragPosRef.current.y);
      setDock({side: nextSide, y: nextY});
      saveEdgeState(nextSide, nextY);
      setDragPos(null);
      dragPosRef.current = null;
      suppressClickUntilRef.current = Date.now() + 300;
    } else {
      setDragPos(null);
      dragPosRef.current = null;
    }
  }, []);

  const handleClick = useCallback(() => {
    if (Date.now() < suppressClickUntilRef.current) return;
    if (menuOpen) {
      closeMenu();
      return;
    }
    const currentState =
      (window.history.state as Record<string, unknown> | null) || {};
    if (!currentState.sbbContactMenu) {
      const nextDepth =
        typeof currentState.depth === 'number' ? currentState.depth + 1 : 1;
      window.history.pushState(
        {...currentState, depth: nextDepth, sbbContactMenu: true},
        '',
        window.location.hash || '#contact'
      );
    }
    setMenuOpen(true);
  }, [menuOpen, closeMenu]);

  const shopName =
    shopProfile?.shop_name || pick('श्री बर्तन भंडार', 'Shree Bartan Bhandar');
  const shopPhone = shopProfile?.phone || '+91 78799 97777';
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

  const isDragging = dragPos !== null;

  const containerStyle: React.CSSProperties = isDragging
    ? {
        left: `${dragPos.x}px`,
        top: `${dragPos.y}px`,
      }
    : dock.side === 'left'
    ? {
        left: '0px',
        top: `${dock.y}px`,
      }
    : {
        right: '0px',
        top: `${dock.y}px`,
      };

  const isRight = dock.side === 'right';

  const tabShapeClasses = isDragging
    ? 'rounded-lg border-2 border-amber-400 scale-105 shadow-2xl ring-4 ring-amber-400/25'
    : menuOpen
    ? isRight
      ? 'rounded-none border-y-2 border-l border-r-0 border-amber-400'
      : 'rounded-none border-y-2 border-r border-l-0 border-amber-400'
    : isRight
    ? 'rounded-l-lg rounded-r-none border-y-2 border-l-2 border-r-0 border-amber-400 shadow-lg'
    : 'rounded-r-lg rounded-l-none border-y-2 border-r-2 border-l-0 border-amber-400 shadow-lg';

  return (
    <>
      {/* Transparent click-away layer when compact side flyout is open */}
      {menuOpen && !isDragging && (
        <div
          className="fixed inset-0 z-30"
          onClick={closeMenu}
          aria-hidden="true"
        />
      )}

      <div
        style={containerStyle}
        className={`fixed z-40 flex items-center ${
          isRight ? 'flex-row-reverse' : 'flex-row'
        }`}
      >
        {/* Square Edge-Docked Calling Tab */}
        <button
          type="button"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onClick={handleClick}
          style={{
            width: `${TAB_WIDTH}px`,
            height: `${TAB_HEIGHT}px`,
          }}
          className={`bg-brand hover:bg-brand-hover text-amber-300 flex items-center justify-center touch-none select-none cursor-pointer shrink-0 ${tabShapeClasses} ${
            isDragging
              ? ''
              : 'transition-transform duration-150 ease-out active:scale-95'
          }`}
          aria-expanded={menuOpen}
          aria-label={pick(
            'कॉल या WhatsApp विकल्प खोलें',
            'Open Call or WhatsApp options'
          )}
          title={pick(
            'टैप करें: कॉल / WhatsApp · खींचकर बाएं या दाएं किनारे पर रखें',
            'Tap: Call / WhatsApp · Drag to left or right edge'
          )}
        >
          {menuOpen ? (
            <X className="w-5 h-5" />
          ) : (
            <Phone className="w-5 h-5" />
          )}
        </button>

        {/* Compact Side Flyout with ONLY Call & WhatsApp */}
        {menuOpen && !isDragging && (
          <div
            style={{height: `${TAB_HEIGHT}px`}}
            className={`flex items-stretch overflow-hidden bg-white border-y-2 border-amber-400 shadow-2xl animate-sbb-fade-in ${
              isRight
                ? 'rounded-l-lg border-l-2 border-r-0'
                : 'rounded-r-lg border-r-2 border-l-0'
            }`}
          >
            <a
              href={`tel:${shopPhone.replace(/\s+/g, '')}`}
              onClick={closeMenu}
              className="px-3.5 bg-brand hover:bg-brand-hover text-amber-300 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Phone className="w-3.5 h-3.5 shrink-0" />
              <span>{pick('कॉल', 'Call')}</span>
            </a>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={closeMenu}
              className="px-3.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{pick('व्हाट्सएप', 'WhatsApp')}</span>
            </a>
          </div>
        )}
      </div>
    </>
  );
};
