import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';

const PULL_THRESHOLD = 72;
const MAX_PULL_DISTANCE = 104;

function canStartPull(target: EventTarget | null, root: HTMLElement | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.closest('.fixed, input, textarea, select, [contenteditable="true"], [data-no-ptr="true"]')) {
    return false;
  }
  let el: HTMLElement | null = target;
  while (el) {
    if (el.scrollTop > 2) {
      return false;
    }
    if (el === root) break;
    el = el.parentElement;
  }
  return true;
}

export function usePullToRefresh(
  containerRef: React.RefObject<HTMLElement | null>,
  options: {
    disabled?: boolean;
    onRefresh: () => void | Promise<void>;
  }
) {
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const disabledRef = useRef(Boolean(options.disabled));
  const onRefreshRef = useRef(options.onRefresh);
  const pullDistanceRef = useRef(0);
  const refreshingRef = useRef(false);

  disabledRef.current = Boolean(options.disabled);
  onRefreshRef.current = options.onRefresh;
  pullDistanceRef.current = pullDistance;
  refreshingRef.current = refreshing;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let tracking = false;
    let startX = 0;
    let startY = 0;
    let lock: 'none' | 'vertical' | 'ignored' = 'none';

    const resetGesture = () => {
      tracking = false;
      lock = 'none';
      if (!refreshingRef.current) {
        setPullDistance(0);
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (disabledRef.current || refreshingRef.current || e.touches.length !== 1) {
        tracking = false;
        return;
      }
      if (!canStartPull(e.target, el)) {
        tracking = false;
        return;
      }
      tracking = true;
      lock = 'none';
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!tracking || refreshingRef.current || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;

      if (lock === 'none') {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (dy <= 0 || Math.abs(dx) > Math.abs(dy) * 0.9) {
          lock = 'ignored';
          tracking = false;
          setPullDistance(0);
          return;
        }
        lock = 'vertical';
      }

      if (lock === 'vertical') {
        if (dy <= 0) {
          setPullDistance(0);
          return;
        }
        const damped = Math.min(MAX_PULL_DISTANCE, dy * 0.46);
        setPullDistance(damped);
      }
    };

    const onTouchEnd = () => {
      if (!tracking) return;
      const current = pullDistanceRef.current;
      tracking = false;
      lock = 'none';

      if (current >= PULL_THRESHOLD && !refreshingRef.current) {
        setRefreshing(true);
        setPullDistance(62);
        void Promise.resolve(onRefreshRef.current()).catch(() => {
          setRefreshing(false);
          setPullDistance(0);
        });
      } else {
        setPullDistance(0);
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: true });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', resetGesture, { passive: true });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', resetGesture);
    };
  }, [containerRef]);

  return {
    pullDistance,
    refreshing,
    ready: pullDistance >= PULL_THRESHOLD,
    progress: Math.min(1, pullDistance / PULL_THRESHOLD),
  };
}

interface PullToRefreshIndicatorProps {
  pullDistance: number;
  refreshing: boolean;
  ready: boolean;
  progress: number;
}

export const PullToRefreshIndicator: React.FC<PullToRefreshIndicatorProps> = ({
  pullDistance,
  refreshing,
  ready,
  progress,
}) => {
  if (pullDistance <= 4 && !refreshing) return null;

  const translateY = refreshing ? 10 : Math.max(-24, pullDistance - 42);
  const opacity = refreshing ? 1 : Math.min(1, progress * 1.15);

  return (
    <div
      aria-live="polite"
      style={{
        transform: `translate(-50%, ${translateY}px)`,
        opacity,
      }}
      className="pointer-events-none absolute left-1/2 top-0 z-40 flex items-center gap-2 rounded-full border border-indigo-400/35 bg-slate-900/95 px-3.5 py-1.5 text-xs font-bold shadow-xl backdrop-blur-md transition-[opacity] duration-150"
    >
      <RefreshCw
        style={!refreshing ? { transform: `rotate(${Math.round(progress * 260)}deg)` } : undefined}
        className={`h-3.5 w-3.5 shrink-0 ${
          refreshing
            ? 'animate-spin text-emerald-400'
            : ready
              ? 'text-emerald-400'
              : 'text-indigo-400'
        }`}
      />
      <span className={ready || refreshing ? 'text-emerald-300' : 'text-slate-200'}>
        {refreshing
          ? 'Recargando...'
          : ready
            ? 'Suelta para recargar'
            : 'Desliza para recargar'}
      </span>
    </div>
  );
};
