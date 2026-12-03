import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MoreVertical } from 'lucide-react';

export interface ActionMenuItem {
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  tone?: 'default' | 'indigo' | 'cyan' | 'amber' | 'danger';
  disabled?: boolean;
}

interface ActionMenuProps {
  items: ActionMenuItem[];
  ariaLabel?: string;
  size?: 'xs' | 'sm' | 'md';
  buttonClassName?: string;
}

const SIZE_CLASSES: Record<NonNullable<ActionMenuProps['size']>, string> = {
  xs: 'h-7 w-7 rounded-lg',
  sm: 'h-9 w-9 rounded-xl',
  md: 'h-10 w-10 rounded-xl',
};

const TONE_CLASSES: Record<NonNullable<ActionMenuItem['tone']>, string> = {
  default: 'text-slate-200 hover:bg-slate-800/80',
  indigo: 'text-indigo-400 hover:bg-indigo-500/12',
  cyan: 'text-cyan-400 hover:bg-cyan-500/12',
  amber: 'text-amber-400 hover:bg-amber-500/12',
  danger: 'text-rose-400 hover:bg-rose-500/12',
};

export const ActionMenu: React.FC<ActionMenuProps> = ({
  items,
  ariaLabel = 'Opciones',
  size = 'sm',
  buttonClassName,
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; ready: boolean }>({
    top: 0,
    left: 0,
    ready: false,
  });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const visibleItems = items.filter((item) => item && item.label);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const menuWidth = menu?.offsetWidth || 184;
    const menuHeight = menu?.offsetHeight || Math.max(48, visibleItems.length * 40 + 12);
    const pad = 10;
    const gap = 6;

    // Align right edge with trigger right edge, clamped within viewport
    let left = rect.right - menuWidth;
    if (left < pad) left = pad;
    if (left + menuWidth > window.innerWidth - pad) {
      left = Math.max(pad, window.innerWidth - menuWidth - pad);
    }

    // Prefer opening below; flip above if near bottom and space above is larger
    const spaceBelow = window.innerHeight - rect.bottom - pad;
    const spaceAbove = rect.top - pad;
    let top = rect.bottom + gap;
    if (spaceBelow < menuHeight + gap && spaceAbove > spaceBelow) {
      top = Math.max(pad, rect.top - menuHeight - gap);
    } else if (top + menuHeight > window.innerHeight - pad) {
      top = Math.max(pad, window.innerHeight - menuHeight - pad);
    }

    setCoords({ top, left, ready: true });
  }, [visibleItems.length]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    const handleScrollOrResize = (e: Event) => {
      if (e.type === 'scroll' && menuRef.current?.contains(e.target as Node | null)) {
        return;
      }
      setOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [open]);

  if (visibleItems.length === 0) return null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="menu"
        className={
          buttonClassName ||
          `nexus-header-chip inline-flex shrink-0 items-center justify-center border border-white/[0.08] bg-slate-900/85 text-slate-300 transition-all hover:border-indigo-400/40 hover:bg-slate-800 hover:text-white ${SIZE_CLASSES[size]}`
        }
      >
        <MoreVertical className={size === 'xs' ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            onClick={(e) => e.stopPropagation()}
            style={{
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              opacity: coords.ready ? 1 : 0,
            }}
            className="nexus-popover nexus-pop-in fixed z-[90] min-w-[184px] rounded-2xl border p-1.5"
          >
            {visibleItems.map((item, idx) => {
              const prevItem = idx > 0 ? visibleItems[idx - 1] : null;
              const showDangerDivider = item.tone === 'danger' && prevItem && prevItem.tone !== 'danger';
              return (
                <React.Fragment key={`${item.label}-${idx}`}>
                  {showDangerDivider && (
                    <div className="my-1 border-t border-white/[0.07]" role="separator" />
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpen(false);
                      item.onClick();
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors disabled:opacity-45 ${
                      TONE_CLASSES[item.tone || 'default']
                    }`}
                  >
                    {item.icon && <span className="shrink-0 opacity-90">{item.icon}</span>}
                    <span className="whitespace-nowrap">{item.label}</span>
                  </button>
                </React.Fragment>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
};
