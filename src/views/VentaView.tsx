import React, { useMemo, useState } from 'react';
import {
  Barcode,
  ChevronDown,
  ChevronUp,
  Filter,
  Infinity as InfinityIcon,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Utensils,
  Zap,
} from 'lucide-react';
import type { BusinessId, Customer, PaymentMethod, Product, Sale, SaleItem } from '../types/pos';
import {
  formatCurrency,
  getSalePrice,
  isItemUnlimited,
  normalizeTxt,
} from '../utils/posHelpers';
import { CustomerPicker } from '../components/CustomerPicker';
import { SearchBar } from '../components/SearchBar';

interface VentaViewProps {
  business: BusinessId;
  products: Product[];
  customers: Customer[];
  sales: Sale[];
  categories: string[];
  cart: SaleItem[];
  selectedCustomerId: string;
  activeTable: string;
  isSubmitting: boolean;
  onSelectCustomer: (id: string, name: string) => void;
  onCreateCustomer: (prefillName?: string) => void;
  onAddProduct: (product: Product) => void;
  onUpdateQty: (index: number, delta: number) => void;
  onClearCart: () => void;
  onOpenCustomItem: () => void;
  onOpenScanner: () => void;
  onOpenTables: () => void;
  onOpenCheckout: (method?: PaymentMethod) => void;
}

export const VentaView: React.FC<VentaViewProps> = ({
  business,
  products,
  customers,
  sales,
  categories,
  cart,
  selectedCustomerId,
  activeTable,
  isSubmitting,
  onSelectCustomer,
  onCreateCustomer,
  onAddProduct,
  onUpdateQty,
  onClearCart,
  onOpenCustomItem,
  onOpenScanner,
  onOpenTables,
  onOpenCheckout,
}) => {
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('Todos');
  const [catOpen, setCatOpen] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  const popularityMap = useMemo(() => {
    const map: Record<string, number> = {};
    sales.forEach((s) => {
      (s.items || []).forEach((it) => {
        map[it.nombre] = (map[it.nombre] || 0) + (it.qty || 1);
      });
    });
    return map;
  }, [sales]);

  const filteredProducts = useMemo(() => {
    const q = normalizeTxt(search.trim());
    let list = products.filter((p) => {
      const matchText =
        !q || normalizeTxt(p.nombre).includes(q) || normalizeTxt(p.codigo).includes(q);
      const matchCat =
        activeCategory === 'Todos' ||
        normalizeTxt(p.categoria).includes(normalizeTxt(activeCategory));
      return matchText && matchCat;
    });
    list = [...list].sort((a, b) => (popularityMap[b.nombre] || 0) - (popularityMap[a.nombre] || 0));
    return list;
  }, [products, search, activeCategory, popularityMap]);

  const total = useMemo(
    () => cart.reduce((acc, it) => acc + it.price * it.qty, 0),
    [cart]
  );
  const itemCount = useMemo(() => cart.reduce((acc, it) => acc + it.qty, 0), [cart]);

  const handleSearchSubmit = (val: string) => {
    const trimmed = val.trim();
    if (!trimmed) return;
    const exactBarcode = products.find(
      (p) => p.codigo && normalizeTxt(p.codigo) === normalizeTxt(trimmed)
    );
    if (exactBarcode) {
      onAddProduct(exactBarcode);
      setSearch('');
      return;
    }
    if (filteredProducts.length === 1) {
      onAddProduct(filteredProducts[0]);
      setSearch('');
    }
  };

  return (
    <section className="flex flex-1 flex-col overflow-hidden md:flex-row">
      {/* Left / Main Catalog Area */}
      <div className="flex flex-1 flex-col overflow-hidden border-slate-800 p-3 sm:p-4 md:border-r">
        {/* Top Controls Row */}
        <div className="z-20 mb-2.5 flex flex-col gap-2 shrink-0">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <SearchBar
              value={search}
              onChange={setSearch}
              onSubmit={handleSearchSubmit}
              placeholder="Buscar producto o código..."
              className="flex-1"
            />
            <button
              type="button"
              onClick={onOpenCustomItem}
              className="btn-premium-amber flex h-11 shrink-0 items-center gap-1 rounded-2xl px-3 text-xs font-bold text-white transition-all whitespace-nowrap"
              title="Venta libre"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Libre</span>
            </button>
            <button
              type="button"
              onClick={onOpenScanner}
              aria-label="Escanear código"
              title="Escanear código"
              className="btn-premium-indigo flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white transition-all"
            >
              <Barcode className="h-4 w-4" />
            </button>

            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setCatOpen((v) => !v)}
                className="flex h-11 items-center gap-1.5 rounded-2xl border border-slate-700 bg-slate-900 px-3 text-xs font-bold text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
              >
                <Filter className="h-3.5 w-3.5 text-indigo-400" />
                <span className="max-w-[72px] truncate sm:max-w-[110px]">{activeCategory}</span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>
              {catOpen && (
                <div className="absolute right-0 top-[calc(100%+6px)] z-50 max-h-60 w-48 overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-1.5 shadow-2xl">
                  {['Todos', ...categories].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setActiveCategory(cat);
                        setCatOpen(false);
                      }}
                      className={`block w-full rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors ${
                        activeCategory === cat
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Mobile Customer Picker + Optional Mesas (Nexus Bar only) */}
          <div className="flex items-center gap-2 md:hidden">
            <div className="flex-1">
              <CustomerPicker
                customers={customers}
                selectedCustomerId={selectedCustomerId}
                onSelect={onSelectCustomer}
                onCreateNew={onCreateCustomer}
                compact
              />
            </div>
            {business === 'drinks' && (
              <button
                type="button"
                onClick={onOpenTables}
                className="flex h-10 shrink-0 items-center gap-1 rounded-xl border border-amber-500/30 bg-amber-500/15 px-2.5 text-xs font-bold text-amber-300 whitespace-nowrap"
              >
                <Utensils className="h-3.5 w-3.5" />
                <span className="max-w-[68px] truncate">{activeTable}</span>
              </button>
            )}
          </div>
        </div>

        {/* Product Grid */}
        <div className="flex-1 overflow-y-auto pb-20 md:pb-2">
          {filteredProducts.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 text-center">
              <p className="text-sm font-semibold text-slate-400">Sin productos</p>
              <p className="mt-1 text-xs text-slate-500">
                Ajusta la búsqueda o agrega un concepto libre.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 sm:gap-2.5">
              {filteredProducts.map((p) => {
                const stock = Number(p.stockTotal || 0);
                const unlimited = isItemUnlimited(p);
                const low = !p.isRecipe && !unlimited && stock <= (p.stockMinimo || 5);
                const empty = !p.isRecipe && !unlimited && stock <= 0;

                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onAddProduct(p)}
                    className={`surface-card flex min-h-[96px] flex-col justify-between rounded-2xl border p-3 text-left transition-all active:scale-[0.98] ${
                      empty
                        ? 'border-rose-500/35 bg-rose-950/15 hover:border-rose-400/60'
                        : low
                          ? 'border-amber-500/35 bg-slate-900/95 hover:border-amber-400/60'
                          : 'border-white/[0.06] bg-slate-900/90 hover:border-indigo-400/55 hover:bg-slate-800/80'
                    }`}
                  >
                    <span className="line-clamp-2 text-xs font-semibold leading-snug text-slate-100">
                      {p.nombre}
                    </span>
                    <div className="mt-2 flex w-full items-end justify-between gap-1">
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          empty
                            ? 'font-bold text-rose-400'
                            : low
                              ? 'font-bold text-amber-400'
                              : 'text-slate-400'
                        }`}
                      >
                        {unlimited ? (
                          <InfinityIcon className="h-3.5 w-3.5 text-amber-400" />
                        ) : (
                          `${stock} pzs`
                        )}
                      </span>
                      <span className="font-mono text-xs font-bold text-indigo-400 tabular-nums">
                        {formatCurrency(getSalePrice(p))}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Desktop Right Ticket Panel */}
      <aside className="hidden w-80 shrink-0 flex-col justify-between bg-slate-900/70 p-4 md:flex lg:w-96">
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2.5">
            <div className="flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-indigo-400" />
              <span className="font-display text-sm font-bold text-white">Ticket</span>
              {business === 'drinks' && (
                <button
                  type="button"
                  onClick={onOpenTables}
                  className="rounded-lg border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-amber-300 hover:bg-amber-500/25"
                >
                  {activeTable}
                </button>
              )}
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={onClearCart}
                className="flex items-center gap-1 text-xs font-semibold text-rose-400 hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Vaciar</span>
              </button>
            )}
          </div>

          <div className="mb-3 shrink-0">
            <CustomerPicker
              customers={customers}
              selectedCustomerId={selectedCustomerId}
              onSelect={onSelectCustomer}
              onCreateNew={onCreateCustomer}
              compact
            />
          </div>

          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-0.5">
            {cart.length === 0 ? (
              <div className="flex h-36 items-center justify-center rounded-2xl border border-dashed border-slate-800 text-xs text-slate-500">
                Toca un producto para agregarlo
              </div>
            ) : (
              cart.map((it, idx) => (
                <div
                  key={it.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-950 p-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-100">{it.nombre}</p>
                    <p className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {formatCurrency(it.price)} c/u
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onUpdateQty(idx, -1)}
                      aria-label="Restar"
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-6 text-center font-mono text-xs font-bold text-white tabular-nums">
                      {it.qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateQty(idx, 1)}
                      aria-label="Sumar"
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <span className="min-w-[60px] text-right font-mono text-xs font-bold text-indigo-400 tabular-nums">
                    {formatCurrency(it.price * it.qty)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Desktop Checkout (Single Green Cobrar Button) */}
        <div className="mt-3 shrink-0 space-y-2.5 border-t border-slate-800 pt-3">
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-semibold text-slate-400">
              Total ({itemCount} {itemCount === 1 ? 'art.' : 'arts.'})
            </span>
            <span className="font-mono text-xl font-extrabold text-emerald-400 tabular-nums">
              {formatCurrency(total)}
            </span>
          </div>

          <button
            type="button"
            disabled={cart.length === 0 || isSubmitting}
            onClick={() => onOpenCheckout('Efectivo')}
            className="btn-premium-emerald flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold uppercase tracking-wide text-white transition-all disabled:opacity-40 disabled:shadow-none"
          >
            <Zap className="h-4 w-4" />
            <span>Cobrar</span>
          </button>
        </div>
      </aside>

      {/* Mobile Expandable Cart Sheet */}
      {mobileCartOpen && (
        <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/70 backdrop-blur-sm md:hidden">
          <div className="max-h-[75vh] space-y-3 rounded-t-3xl border-t border-slate-800 bg-slate-900 p-4">
            <div className="mx-auto h-1 w-10 rounded-full bg-slate-700" />
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="font-display text-sm font-bold text-white">
                Ticket ({itemCount})
              </span>
              <div className="flex items-center gap-3">
                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearCart}
                    className="text-xs font-semibold text-rose-400"
                  >
                    Vaciar
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMobileCartOpen(false)}
                  className="rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200"
                >
                  Cerrar
                </button>
              </div>
            </div>

            <div className="max-h-[38vh] space-y-2 overflow-y-auto">
              {cart.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">Ticket vacío</p>
              ) : (
                cart.map((it, idx) => (
                  <div
                    key={it.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-950 p-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-white">{it.nombre}</p>
                      <p className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {formatCurrency(it.price)} c/u
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(idx, -1)}
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800 text-white"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center font-mono text-xs font-bold text-white tabular-nums">
                        {it.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(idx, 1)}
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800 text-white"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <span className="min-w-[56px] text-right font-mono text-xs font-bold text-indigo-400 tabular-nums">
                      {formatCurrency(it.price * it.qty)}
                    </span>
                  </div>
                ))
              )}
            </div>

            {/* Single Cobrar button inside mobile drawer */}
            <button
              type="button"
              disabled={cart.length === 0 || isSubmitting}
              onClick={() => {
                setMobileCartOpen(false);
                onOpenCheckout('Efectivo');
              }}
              className="btn-premium-emerald flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl text-xs font-extrabold uppercase tracking-wide text-white transition-all disabled:opacity-40 disabled:shadow-none"
            >
              <Zap className="h-4 w-4" />
              <span>Cobrar ({formatCurrency(total)})</span>
            </button>
          </div>
        </div>
      )}

      {/* Compact Mobile Bottom Bar (<= 15% mobile height) */}
      <div className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-between gap-2 border-t border-white/[0.07] bg-slate-900/90 px-3 py-2 backdrop-blur-xl shadow-[0_-6px_24px_-8px_rgba(0,0,0,0.8)] md:hidden">
        <button
          type="button"
          onClick={() => setMobileCartOpen((v) => !v)}
          className="flex min-h-[44px] items-center gap-2 rounded-xl px-2 text-left"
        >
          <ChevronUp
            className={`h-4 w-4 text-slate-400 transition-transform ${
              mobileCartOpen ? 'rotate-180' : ''
            }`}
          />
          <div>
            <span className="block text-[10px] font-medium text-slate-400">
              Ticket ({itemCount})
            </span>
            <span className="font-mono text-base font-extrabold text-emerald-400 tabular-nums">
              {formatCurrency(total)}
            </span>
          </div>
        </button>

        <button
          type="button"
          disabled={cart.length === 0 || isSubmitting}
          onClick={() => onOpenCheckout('Efectivo')}
          className="btn-premium-emerald flex min-h-[44px] items-center gap-1.5 rounded-xl px-5 text-xs font-extrabold uppercase text-white transition-all disabled:opacity-40 disabled:shadow-none"
        >
          <Zap className="h-4 w-4" />
          <span>Cobrar</span>
        </button>
      </div>
    </section>
  );
};
