import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Package, X } from 'lucide-react';
import type { Product } from '../types/pos';
import { formatCurrency, getCostPrice, isItemPrepared, isItemUnlimited, normalizeTxt } from '../utils/posHelpers';

interface ProductAutocompleteProps {
  products: Product[];
  selectedProductId: string;
  onSelect: (product: Product | null) => void;
  placeholder?: string;
}

export const ProductAutocomplete: React.FC<ProductAutocompleteProps> = ({
  products,
  selectedProductId,
  onSelect,
  placeholder = 'Buscar producto...',
}) => {
  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) || null,
    [products, selectedProductId]
  );

  const [query, setQuery] = useState(selectedProduct?.nombre || '');
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(selectedProduct?.nombre || '');
  }, [selectedProduct]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const candidates = useMemo(() => {
    const base = products.filter((p) => !p.isRecipe && !isItemPrepared(p) && !isItemUnlimited(p));
    const q = normalizeTxt(query.trim());
    if (!q || (selectedProduct && normalizeTxt(selectedProduct.nombre) === q)) {
      return base.slice(0, 5);
    }
    return base
      .filter((p) => normalizeTxt(p.nombre).includes(q) || normalizeTxt(p.codigo).includes(q))
      .slice(0, 6);
  }, [products, query, selectedProduct]);

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative">
        <Package className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-indigo-400" />
        <input
          type="text"
          value={query}
          onFocus={(e) => {
            e.currentTarget.select();
            setIsOpen(true);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            if (selectedProductId) onSelect(null);
            setIsOpen(true);
          }}
          placeholder={placeholder}
          autoComplete="off"
          className="h-11 w-full rounded-2xl border border-slate-800 bg-slate-950 pl-10 pr-10 text-sm font-medium text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              onSelect(null);
              setIsOpen(true);
            }}
            className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {isOpen && (
        <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-56 overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-1.5 shadow-2xl">
          {candidates.length === 0 ? (
            <p className="px-3 py-3 text-center text-xs text-slate-500">Sin coincidencias</p>
          ) : (
            candidates.map((p) => (
              <button
                key={p.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onSelect(p);
                  setQuery(p.nombre);
                  setIsOpen(false);
                }}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs text-slate-200 hover:bg-slate-800"
              >
                <span className="truncate font-semibold">{p.nombre}</span>
                <span className="ml-2 shrink-0 font-mono text-[11px] text-slate-400 tabular-nums">
                  {p.stockTotal} pzs · {formatCurrency(getCostPrice(p))}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
};
