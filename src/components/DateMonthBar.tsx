import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  type DateRangePreset,
  getDateRangeBounds,
  getLocalDateKey,
  MONTH_NAMES,
} from '../utils/posHelpers';

interface DateMonthBarProps {
  monthDate: Date;
  exactDate: string;
  onChangeMonth: (next: Date) => void;
  onChangeExactDate: (isoDate: string) => void;
  onSelectHoy?: () => void;
  hoyActive?: boolean;
  activePreset?: DateRangePreset | 'custom';
  onSelectPreset?: (preset: DateRangePreset) => void;
  showTodos?: boolean;
  todosActive?: boolean;
  onSelectTodos?: () => void;
  hideHoy?: boolean;
  hideDatePicker?: boolean;
  /** Earliest selectable date (e.g. first sale/record). When null (no records), clamps to today. */
  minDate?: Date | null;
  /** Latest selectable date. Defaults to today (no future months or dates). */
  maxDate?: Date;
  accent?: 'indigo' | 'amber' | 'rose' | 'emerald';
  className?: string;
}

const ACCENT_CLASSES: Record<
  NonNullable<DateMonthBarProps['accent']>,
  {
    activeBtn: string;
    arrow: string;
    monthActive: string;
    calActive: string;
    daySelected: string;
  }
> = {
  indigo: {
    activeBtn: 'bg-indigo-600 text-white shadow-sm',
    arrow: 'text-indigo-300 hover:bg-slate-700/80 hover:text-indigo-200',
    monthActive: 'bg-indigo-500/25 text-indigo-200',
    calActive: 'border-indigo-300/80 bg-indigo-500/45 text-white',
    daySelected: 'bg-indigo-500 text-white shadow-sm',
  },
  amber: {
    activeBtn: 'bg-amber-600 text-white shadow-sm',
    arrow: 'text-amber-300 hover:bg-slate-700/80 hover:text-amber-200',
    monthActive: 'bg-amber-500/25 text-amber-200',
    calActive: 'border-amber-300/80 bg-amber-500/45 text-white',
    daySelected: 'bg-amber-500 text-slate-950 font-extrabold shadow-sm',
  },
  rose: {
    activeBtn: 'bg-rose-600 text-white shadow-sm',
    arrow: 'text-rose-300 hover:bg-slate-700/80 hover:text-rose-200',
    monthActive: 'bg-rose-500/25 text-rose-200',
    calActive: 'border-rose-300/80 bg-rose-500/45 text-white',
    daySelected: 'bg-rose-500 text-white shadow-sm',
  },
  emerald: {
    activeBtn: 'bg-emerald-600 text-white shadow-sm',
    arrow: 'text-emerald-300 hover:bg-slate-700/80 hover:text-emerald-200',
    monthActive: 'bg-emerald-500/25 text-emerald-200',
    calActive: 'border-emerald-300/80 bg-emerald-500/45 text-white',
    daySelected: 'bg-emerald-500 text-slate-950 font-extrabold shadow-sm',
  },
};

const WEEK_DAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const POPOVER_WIDTH = 272;
const POPOVER_HEIGHT_EST = 312;

function parseIsoDate(iso: string): Date | null {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getMonthIndex(d: Date): number {
  return d.getFullYear() * 12 + d.getMonth();
}

export const DateMonthBar: React.FC<DateMonthBarProps> = ({
  monthDate,
  exactDate,
  onChangeMonth,
  onChangeExactDate,
  onSelectHoy,
  hoyActive,
  activePreset,
  onSelectPreset,
  showTodos = false,
  todosActive = false,
  onSelectTodos,
  hideHoy = false,
  hideDatePicker = false,
  minDate,
  maxDate,
  accent = 'indigo',
  className = '',
}) => {
  const calBtnRef = useRef<HTMLButtonElement>(null);
  const presetBtnRef = useRef<HTMLButtonElement>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [presetOpen, setPresetOpen] = useState(false);
  const [popoverPos, setPopoverPos] = useState<{ top: number; left: number }>({
    top: 64,
    left: 16,
  });
  const [presetPos, setPresetPos] = useState<{ top: number; left: number }>({
    top: 64,
    left: 16,
  });

  const now = new Date();
  const effectiveMaxDate = maxDate ?? now;
  const maxDateKey = getLocalDateKey(effectiveMaxDate);
  const maxMonthVal = getMonthIndex(effectiveMaxDate);

  // If minDate is null (no records yet), lock earliest selectable month/day to today.
  // If minDate is undefined, only cap the future at maxDate.
  const effectiveMinDate =
    minDate === undefined
      ? null
      : minDate === null || minDate.getTime() > effectiveMaxDate.getTime()
        ? effectiveMaxDate
        : minDate;
  const minDateKey = effectiveMinDate ? getLocalDateKey(effectiveMinDate) : '';
  const minMonthVal = effectiveMinDate ? getMonthIndex(effectiveMinDate) : -Infinity;

  const clampMonth = (d: Date): Date => {
    const val = getMonthIndex(d);
    if (val < minMonthVal && effectiveMinDate) {
      return new Date(effectiveMinDate.getFullYear(), effectiveMinDate.getMonth(), 1);
    }
    if (val > maxMonthVal) {
      return new Date(effectiveMaxDate.getFullYear(), effectiveMaxDate.getMonth(), 1);
    }
    return new Date(d.getFullYear(), d.getMonth(), 1);
  };

  const [viewMonth, setViewMonth] = useState<Date>(() => {
    const parsed = exactDate ? parseIsoDate(exactDate) : null;
    return clampMonth(parsed ?? monthDate);
  });

  const styles = ACCENT_CLASSES[accent];
  const todayKey = getLocalDateKey(now);
  const isHoyActive =
    onSelectPreset && activePreset
      ? activePreset === 'hoy' ||
        activePreset === 'ayer' ||
        activePreset === 'semana' ||
        activePreset === 'semana_pasada' ||
        activePreset === 'todos'
      : hoyActive !== undefined
        ? hoyActive
        : exactDate === todayKey;

  const presetButtonLabel = useMemo(() => {
    if (!onSelectPreset || !activePreset) return 'Hoy';
    switch (activePreset) {
      case 'ayer':
        return 'Ayer';
      case 'semana':
        return 'Esta semana';
      case 'semana_pasada':
        return 'Sem. pasada';
      case 'todos':
        return 'Todo';
      default:
        return 'Hoy';
    }
  }, [onSelectPreset, activePreset]);

  const presetOptions = useMemo(() => {
    const fmt = (d: Date) =>
      `${d.getDate()} ${MONTH_NAMES[d.getMonth()].slice(0, 3).toLowerCase()}`;
    const items: Array<{ id: DateRangePreset; label: string; hint: string }> = [
      { id: 'hoy', label: 'Hoy', hint: fmt(now) },
      { id: 'ayer', label: 'Ayer', hint: fmt(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)) },
      {
        id: 'semana',
        label: 'Esta semana',
        hint: (() => {
          const b = getDateRangeBounds('semana', now);
          return b ? `${fmt(b.start)} - ${fmt(now)}` : '';
        })(),
      },
      {
        id: 'semana_pasada',
        label: 'Semana pasada',
        hint: (() => {
          const b = getDateRangeBounds('semana_pasada', now);
          return b ? `${fmt(b.start)} - ${fmt(b.end)}` : '';
        })(),
      },
      { id: 'mes', label: 'Este mes', hint: MONTH_NAMES[now.getMonth()] },
      {
        id: 'mes_pasado',
        label: 'Mes pasado',
        hint: MONTH_NAMES[new Date(now.getFullYear(), now.getMonth() - 1, 1).getMonth()],
      },
      { id: 'todos', label: 'Todo el historial', hint: 'Siempre' },
    ];
    return items;
  }, [todayKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const currentMonthVal = getMonthIndex(monthDate);
  const canGoPrevMonth = currentMonthVal > minMonthVal;
  const canGoNextMonth = currentMonthVal < maxMonthVal;

  const viewMonthVal = getMonthIndex(viewMonth);
  const canViewPrevMonth = viewMonthVal > minMonthVal;
  const canViewNextMonth = viewMonthVal < maxMonthVal;

  const formatShortExact = (iso: string) => {
    const parts = iso.split('-');
    if (parts.length !== 3) return iso;
    return `${parts[2]}/${parts[1]}`;
  };

  const updatePopoverPosition = () => {
    const btn = calBtnRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const left = Math.max(8, Math.min(rect.right - POPOVER_WIDTH, vw - POPOVER_WIDTH - 8));
    const spaceBelow = vh - rect.bottom - 12;
    const top =
      spaceBelow >= POPOVER_HEIGHT_EST || rect.top < POPOVER_HEIGHT_EST
        ? Math.min(rect.bottom + 8, vh - POPOVER_HEIGHT_EST - 8)
        : Math.max(8, rect.top - POPOVER_HEIGHT_EST - 8);
    setPopoverPos({ top, left });
  };

  const updatePresetPosition = () => {
    const btn = presetBtnRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const menuWidth = 228;
    const left = Math.max(8, Math.min(rect.left, vw - menuWidth - 8));
    const top = Math.min(rect.bottom + 8, window.innerHeight - 290);
    setPresetPos({ top, left });
  };

  const handleTogglePicker = () => {
    setPresetOpen(false);
    if (!pickerOpen) {
      const parsed = exactDate ? parseIsoDate(exactDate) : null;
      setViewMonth(clampMonth(parsed ?? monthDate));
      updatePopoverPosition();
    }
    setPickerOpen((prev) => !prev);
  };

  const handleTogglePresetMenu = () => {
    setPickerOpen(false);
    if (!presetOpen) {
      updatePresetPosition();
    }
    setPresetOpen((prev) => !prev);
  };

  useEffect(() => {
    if (!pickerOpen && !presetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPickerOpen(false);
        setPresetOpen(false);
      }
    };
    const onResizeOrScroll = () => {
      if (pickerOpen) updatePopoverPosition();
      if (presetOpen) updatePresetPosition();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResizeOrScroll);
    window.addEventListener('scroll', onResizeOrScroll, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResizeOrScroll);
      window.removeEventListener('scroll', onResizeOrScroll, true);
    };
  }, [pickerOpen, presetOpen]);

  const calendarDays = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstOfMonth = new Date(year, month, 1);
    const startOffset = (firstOfMonth.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthLastDay = new Date(year, month, 0).getDate();

    const cells: { date: Date; iso: string; dayNum: number; inMonth: boolean }[] = [];

    for (let i = startOffset - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, prevMonthLastDay - i);
      cells.push({ date: d, iso: toIsoDate(d), dayNum: d.getDate(), inMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      cells.push({ date: d, iso: toIsoDate(d), dayNum: day, inMonth: true });
    }
    const remaining = (7 - (cells.length % 7)) % 7;
    for (let day = 1; day <= remaining; day++) {
      const d = new Date(year, month + 1, day);
      cells.push({ date: d, iso: toIsoDate(d), dayNum: day, inMonth: false });
    }
    return cells;
  }, [viewMonth]);

  const selectDateAndClose = (iso: string) => {
    if ((minDateKey && iso < minDateKey) || iso > maxDateKey) return;
    onChangeExactDate(iso);
    setPickerOpen(false);
  };

  return (
    <div
      className={`inline-flex h-10 max-w-full items-center gap-0.5 rounded-2xl border border-slate-500/40 bg-slate-800/90 px-1 text-xs shadow-sm sm:h-11 sm:gap-1 sm:px-1.5 ${className}`}
    >
      {showTodos && onSelectTodos && (
        <button
          type="button"
          onClick={onSelectTodos}
          className={`h-8 shrink-0 rounded-xl px-2 text-[11px] font-bold transition-colors whitespace-nowrap sm:px-2.5 sm:text-xs ${
            todosActive
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-200 hover:bg-slate-700/80 hover:text-white'
          }`}
        >
          Todos
        </button>
      )}

      {!hideHoy && (
        <button
          ref={presetBtnRef}
          type="button"
          onClick={() => {
            if (onSelectPreset) {
              handleTogglePresetMenu();
            } else if (onSelectHoy) {
              onSelectHoy();
            } else {
              onChangeExactDate(todayKey);
            }
          }}
          aria-expanded={onSelectPreset ? presetOpen : undefined}
          className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-xl px-2 text-[11px] font-bold transition-colors whitespace-nowrap sm:px-2.5 sm:text-xs ${
            isHoyActive
              ? styles.activeBtn
              : 'text-slate-200 hover:bg-slate-700/80 hover:text-white'
          }`}
        >
          <span>{presetButtonLabel}</span>
          {onSelectPreset && (
            <ChevronDown
              className={`h-3 w-3 transition-transform ${presetOpen ? 'rotate-180' : ''}`}
            />
          )}
        </button>
      )}

      <button
        type="button"
        disabled={!canGoPrevMonth}
        onClick={() => {
          if (!canGoPrevMonth) return;
          onChangeExactDate('');
          onChangeMonth(clampMonth(new Date(monthDate.getFullYear(), monthDate.getMonth() - 1, 1)));
        }}
        aria-label="Mes anterior"
        className={`flex h-8 w-7 shrink-0 items-center justify-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-30 sm:w-8 ${styles.arrow}`}
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={() => {
          if (exactDate) onChangeExactDate('');
          onChangeMonth(clampMonth(monthDate));
        }}
        className={`h-8 shrink-0 rounded-xl px-1.5 text-center text-[11px] font-bold whitespace-nowrap transition-colors sm:px-2 sm:text-xs ${
          !exactDate && !todosActive && !isHoyActive
            ? styles.monthActive
            : 'text-slate-100 hover:text-white'
        }`}
      >
        {MONTH_NAMES[monthDate.getMonth()].slice(0, 3)} {monthDate.getFullYear()}
      </button>

      <button
        type="button"
        disabled={!canGoNextMonth}
        onClick={() => {
          if (!canGoNextMonth) return;
          onChangeExactDate('');
          onChangeMonth(clampMonth(new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 1)));
        }}
        aria-label="Mes siguiente"
        className={`flex h-8 w-7 shrink-0 items-center justify-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-30 sm:w-8 ${styles.arrow}`}
      >
        <ChevronRight className="h-4 w-4" />
      </button>

      {!hideDatePicker && (
        <div className="flex shrink-0 items-center gap-0.5 pl-0.5">
          <button
            ref={calBtnRef}
            type="button"
            onClick={handleTogglePicker}
            title="Elegir día exacto"
            aria-label="Elegir día exacto"
            aria-expanded={pickerOpen}
            className={`flex h-8 items-center gap-1 rounded-xl border px-2 text-[11px] font-bold whitespace-nowrap shadow-sm transition-colors ${
              exactDate || pickerOpen
                ? `cal-btn-active bg-indigo-600 border-indigo-400 text-white`
                : 'cal-btn-idle'
            }`}
          >
            <Calendar className="h-4 w-4 shrink-0" />
            {exactDate && <span className="font-mono tabular-nums">{formatShortExact(exactDate)}</span>}
          </button>

          {exactDate && (
            <button
              type="button"
              onClick={() => onChangeExactDate('')}
              title="Quitar fecha"
              aria-label="Quitar fecha"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-rose-400 hover:bg-slate-700/80"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {pickerOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[120]">
            <div
              className="fixed inset-0 bg-slate-950/40 backdrop-blur-[1px]"
              onClick={() => setPickerOpen(false)}
            />
            <div
              role="dialog"
              aria-label="Seleccionar fecha"
              style={{ top: popoverPos.top, left: popoverPos.left, width: POPOVER_WIDTH }}
              className="fixed z-[121] rounded-2xl border border-slate-500/40 bg-slate-900 p-3 text-slate-100 shadow-2xl shadow-black/50"
            >
              <div className="mb-2.5 flex items-center justify-between gap-1">
                <button
                  type="button"
                  disabled={!canViewPrevMonth}
                  onClick={() =>
                    canViewPrevMonth &&
                    setViewMonth((prev) =>
                      clampMonth(new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
                    )
                  }
                  aria-label="Mes anterior del calendario"
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-800 text-slate-100 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="font-display text-xs font-bold text-white">
                  {MONTH_NAMES[viewMonth.getMonth()]} {viewMonth.getFullYear()}
                </span>
                <button
                  type="button"
                  disabled={!canViewNextMonth}
                  onClick={() =>
                    canViewNextMonth &&
                    setViewMonth((prev) =>
                      clampMonth(new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
                    )
                  }
                  aria-label="Mes siguiente del calendario"
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-800 text-slate-100 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400">
                {WEEK_DAYS.map((d, idx) => (
                  <span key={`${d}-${idx}`} className="py-1">
                    {d}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {calendarDays.map((cell) => {
                  const isDisabled =
                    (minDateKey !== '' && cell.iso < minDateKey) || cell.iso > maxDateKey;
                  const isSelected = exactDate === cell.iso;
                  const isToday = cell.iso === todayKey;
                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      disabled={isDisabled}
                      onClick={() => selectDateAndClose(cell.iso)}
                      className={`flex h-8 w-full items-center justify-center rounded-xl text-xs font-semibold tabular-nums transition-colors ${
                        isDisabled
                          ? 'cursor-not-allowed text-slate-500/35'
                          : isSelected
                            ? styles.daySelected
                            : isToday
                              ? 'bg-slate-800 font-bold text-indigo-300 ring-1 ring-indigo-400/70 hover:bg-slate-700'
                              : cell.inMonth
                                ? 'text-slate-100 hover:bg-slate-800'
                                : 'text-slate-400/60 hover:bg-slate-800/60 hover:text-slate-200'
                      }`}
                    >
                      {cell.dayNum}
                    </button>
                  );
                })}
              </div>

              <div className="mt-2.5 flex items-center justify-between border-t border-slate-800 pt-2">
                <button
                  type="button"
                  onClick={() => selectDateAndClose(todayKey)}
                  className="rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-indigo-300 hover:bg-slate-700"
                >
                  Hoy
                </button>
                {exactDate ? (
                  <button
                    type="button"
                    onClick={() => {
                      onChangeExactDate('');
                      setPickerOpen(false);
                    }}
                    className="rounded-lg px-2.5 py-1 text-[11px] font-bold text-rose-400 hover:bg-slate-800"
                  >
                    Quitar fecha
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPickerOpen(false)}
                    className="rounded-lg px-2.5 py-1 text-[11px] font-semibold text-slate-400 hover:bg-slate-800"
                  >
                    Cerrar
                  </button>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {presetOpen &&
        onSelectPreset &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[120]">
            <div
              className="fixed inset-0 bg-slate-950/35 backdrop-blur-[1px]"
              onClick={() => setPresetOpen(false)}
            />
            <div
              role="menu"
              aria-label="Seleccionar período"
              style={{ top: presetPos.top, left: presetPos.left, width: 228 }}
              className="fixed z-[121] space-y-1 rounded-2xl border border-slate-600/50 bg-slate-900 p-1.5 text-slate-100 shadow-2xl shadow-black/60"
            >
              {presetOptions.map((opt) => {
                const isSelected = activePreset === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onSelectPreset(opt.id);
                      setPresetOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                      isSelected
                        ? styles.activeBtn
                        : 'text-slate-200 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <span className="font-bold">{opt.label}</span>
                    <span
                      className={`text-[10px] ${
                        isSelected ? 'text-white/85' : 'text-slate-400'
                      }`}
                    >
                      {opt.hint}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
