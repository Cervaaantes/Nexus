import React, { useEffect, useMemo, useRef, useState } from 'react';
import { UserCheck, UserPlus, X } from 'lucide-react';
import type { Customer } from '../types/pos';
import { formatCurrency, normalizeTxt } from '../utils/posHelpers';

interface CustomerPickerProps {
  customers: Customer[];
  selectedCustomerId: string;
  onSelect: (id: string, name: string) => void;
  onCreateNew: (prefillName?: string) => void;
  compact?: boolean;
}

export const CustomerPicker: React.FC<CustomerPickerProps> = ({
  customers,
  selectedCustomerId,
  onSelect,
  onCreateNew,
  compact = false,
}) => {
  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId),
    [customers, selectedCustomerId]
  );
  const displayName =
    selectedCustomerId === 'General' || !selectedCustomer
      ? 'Cliente General'
      : selectedCustomer.nombre;

  const [query, setQuery] = useState(displayName);
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setQuery(displayName);
  }, [displayName]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setQuery((prev) => (prev.trim() === '' ? 'Cliente General' : displayName));
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [displayName]);

  const isShowingDefault =
    normalizeTxt(query.trim()) === normalizeTxt(displayName) || query.trim() === '';

  const quickResults = useMemo(() => {
    if (isShowingDefault) {
      return customers.slice(0, 3);
    }
    const q = normalizeTxt(query.trim());
    return customers
      .filter((c) => normalizeTxt(c.nombre).includes(q) || normalizeTxt(c.telefono).includes(q))
      .slice(0, 5);
  }, [customers, isShowingDefault, query]);

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    e.currentTarget.select();
    setIsOpen(true);
  };

  const handleBlurRestore = () => {
    setTimeout(() => {
      if (containerRef.current?.contains(document.activeElement)) return;
      if (query.trim() === '') {
        onSelect('General', 'Cliente General');
        setQuery('Cliente General');
      } else {
        setQuery(displayName);
      }
      setIsOpen(false);
    }, 150);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      const trimmed = query.trim();
      if (!trimmed || normalizeTxt(trimmed) === 'cliente general') {
        onSelect('General', 'Cliente General');
        setQuery('Cliente General');
        setIsOpen(false);
        e.currentTarget.blur();
        return;
      }
      if (quickResults.length > 0) {
        const pick = quickResults[0];
        onSelect(pick.id, pick.nombre);
        setQuery(pick.nombre);
        setIsOpen(false);
        e.currentTarget.blur();
      } else {
        setIsOpen(false);
        onCreateNew(trimmed);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setIsOpen(false);
      setQuery(displayName);
      e.currentTarget.blur();
    }
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="flex items-center gap-1.5">
        <div className="relative min-w-0 flex-1">
          <UserCheck className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-indigo-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onFocus={handleFocus}
            onClick={(e) => e.currentTarget.select()}
            onBlur={handleBlurRestore}
            onKeyDown={handleKeyDown}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsOpen(true);
            }}
            placeholder="Buscar o elegir cliente..."
            autoComplete="off"
            className={`w-full rounded-xl border border-slate-800 bg-slate-950 pl-9 pr-8 text-sm font-medium text-slate-100 placeholder:text-slate-500 transition-colors focus:border-indigo-500 focus:outline-none ${
              compact ? 'h-10' : 'h-11'
            }`}
          />
          {selectedCustomerId !== 'General' && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onSelect('General', 'Cliente General');
                setQuery('Cliente General');
                setIsOpen(false);
              }}
              title="Restablecer a Cliente General"
              className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() =>
            onCreateNew(
              isShowingDefault || query.trim() === 'Cliente General' ? '' : query.trim()
            )
          }
          title="Agregar cliente"
          aria-label="Agregar cliente"
          className={`flex shrink-0 items-center justify-center rounded-xl border border-indigo-500/35 bg-indigo-600/20 text-indigo-300 transition-colors hover:bg-indigo-600 hover:text-white ${
            compact ? 'h-10 w-10' : 'h-11 w-11'
          }`}
        >
          <UserPlus className="h-4 w-4" />
        </button>
      </div>

      {isOpen && (
        <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 rounded-2xl border border-slate-700 bg-slate-900 p-1.5 shadow-2xl">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onSelect('General', 'Cliente General');
              setQuery('Cliente General');
              setIsOpen(false);
            }}
            className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition-colors ${
              selectedCustomerId === 'General'
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'text-emerald-400 hover:bg-slate-800'
            }`}
          >
            <span>Cliente General</span>
            <span className="text-[11px] text-slate-400">Mostrador</span>
          </button>

          {quickResults.map((c) => {
            const debt = parseFloat(String(c.deuda ?? c.deudaTotal ?? 0)) || 0;
            return (
              <button
                key={c.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onSelect(c.id, c.nombre);
                  setQuery(c.nombre);
                  setIsOpen(false);
                }}
                className={`mt-0.5 flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs transition-colors ${
                  selectedCustomerId === c.id
                    ? 'bg-indigo-600/25 text-white'
                    : 'text-slate-200 hover:bg-slate-800'
                }`}
              >
                <span className="truncate font-semibold">{c.nombre}</span>
                <span className="ml-auto flex shrink-0 items-center gap-1.5">
                  {debt > 0 && (
                    <span className="rounded-md bg-rose-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-300 tabular-nums">
                      Debe {formatCurrency(debt)}
                    </span>
                  )}
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {c.telefono || 'Sin tel.'}
                  </span>
                </span>
              </button>
            );
          })}

          {!isShowingDefault && quickResults.length === 0 && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setIsOpen(false);
                onCreateNew(query.trim());
              }}
              className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-700 px-3 py-2.5 text-xs font-semibold text-indigo-400 hover:border-indigo-500 hover:bg-slate-800"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Registrar &ldquo;{query.trim()}&rdquo;</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
